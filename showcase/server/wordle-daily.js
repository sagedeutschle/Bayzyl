function sanitizeText(value, maxLength) {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function dateLabelInTimeZone(date = new Date(), timeZone = 'America/New_York') {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function sanitizeDailyWordPayload(payload, expectedDate = dateLabelInTimeZone()) {
  if (!payload || typeof payload !== 'object') throw { code: 'wordleFormat' };
  const answer = sanitizeText(payload.answer || '', 12).toLowerCase().replace(/[^a-z]/g, '');
  if (answer.length !== 5) throw { code: 'wordleFormat' };
  const date = sanitizeText(payload.date || '', 20);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw { code: 'wordleFormat' };
  if (date !== expectedDate) {
    throw Object.assign(new Error('stale daily word'), { code: 'wordleStale' });
  }
  const sourceName = sanitizeText(payload.sourceName || '', 32);
  return sourceName ? { answer, date, sourceName } : { answer, date };
}

export function readCurrentDailyWordCache(cache, now = new Date()) {
  if (!cache?.payload || now.getTime() >= cache.expiresAt) return null;
  return cache.payload.date === dateLabelInTimeZone(now) ? cache.payload : null;
}

// A puzzle releases at the player's local midnight. At most three calendar
// dates are active anywhere between UTC-12 and UTC+14 at a given instant.
// Missing dates preserve the existing New York contract for older clients.
export function resolveDailyWordDate(requestedDate, now = new Date()) {
  if (requestedDate === undefined || requestedDate === null) return dateLabelInTimeZone(now);
  if (typeof requestedDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(requestedDate)) {
    throw Object.assign(new Error('invalid daily date'), { code: 'wordleDate' });
  }
  const parsed = new Date(`${requestedDate}T00:00:00Z`);
  const firstActive = new Date(now.getTime() - 12 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const lastActive = new Date(now.getTime() + 14 * 60 * 60 * 1000).toISOString().slice(0, 10);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== requestedDate
      || requestedDate < firstActive || requestedDate > lastActive) {
    throw Object.assign(new Error('inactive daily date'), { code: 'wordleDate' });
  }
  return requestedDate;
}

function boundedDuration(value, fallback, minimum, maximum) {
  return Number.isFinite(Number(value))
    ? Math.max(minimum, Math.min(maximum, Number(value)))
    : fallback;
}

// The second source: the copy of the day's word that the daily broker publishes.
// It holds one date (the New York day), so it can only stand in for that date.
export const DAILY_WORD_FALLBACK_URL = 'https://cmufcjysgbiqhohozkrf.supabase.co/storage/v1/object/public/kaleidoscope-public/wordle/daily.json';
const FALLBACK_CACHE_MS = 60 * 1000;

function httpsUrl(value) {
  if (typeof value !== 'string') return null;
  try {
    return new URL(value).protocol === 'https:' ? value : null;
  } catch {
    return null;
  }
}

// WORDLE_FALLBACK_URL: "off" disables the second source, an https URL replaces
// it, and anything else (unset included) keeps the standard copy.
export function dailyWordOptionsFromEnv(env = process.env) {
  const configured = env.WORDLE_FALLBACK_URL;
  return {
    timeoutMs: env.WORDLE_TIMEOUT_MS,
    cacheMs: env.WORDLE_CACHE_MS,
    fallbackUrl: configured === 'off' ? null : (httpsUrl(configured) ?? DAILY_WORD_FALLBACK_URL),
  };
}

// Both fetches fit in the one request budget, because the apps stop waiting at 8 s.
export function dailyWordBudget(timeoutMs, hasFallback) {
  if (!hasFallback) return { primaryMs: timeoutMs, fallbackMs: 0 };
  const fallbackMs = Math.max(1, Math.round(timeoutMs * 0.4));
  return { primaryMs: Math.max(1, timeoutMs - fallbackMs), fallbackMs };
}

export function createDailyWordService({
  fetchImpl = globalThis.fetch,
  now = () => new Date(),
  timeoutMs = 6000,
  cacheMs = 5 * 60 * 1000,
  fallbackUrl = null,
  onFallback = () => {},
} = {}) {
  const requestTimeout = boundedDuration(timeoutMs, 6000, 1, 10_000);
  const cacheDuration = boundedDuration(cacheMs, 5 * 60 * 1000, 1000, 5 * 60 * 1000);
  const secondSource = httpsUrl(fallbackUrl);
  const budget = dailyWordBudget(requestTimeout, Boolean(secondSource));
  const maxPayloadBytes = 32 * 1024;
  const cache = new Map();
  const pending = new Map();
  const origins = new WeakMap();
  const unavailable = () => Object.assign(new Error('daily upstream unavailable'), { code: 'wordleFetch' });

  // One bounded JSON read: a time limit, a size limit, no redirects, and every
  // failure that is not a format or date finding reported as retryable.
  async function readBoundedJSON(url, limitMs, interpret) {
    const controller = new AbortController();
    let timer;
    let reader;
    const timeout = new Promise((_resolve, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        if (reader) void reader.cancel().catch(() => {});
        reject(unavailable());
      }, limitMs);
    });
    const request = (async () => {
      const response = await fetchImpl(url, {
        headers: { 'user-agent': 'prismet.xyz', accept: 'application/json' },
        redirect: 'error',
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!response.ok || Number(response.headers.get('content-length')) > maxPayloadBytes) throw unavailable();
      reader = response.body?.getReader();
      if (!reader) throw unavailable();
      const chunks = [];
      let size = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > maxPayloadBytes) throw unavailable();
        chunks.push(value);
      }
      return interpret(JSON.parse(Buffer.concat(chunks, size).toString('utf8')));
    })();
    try {
      return await Promise.race([request, timeout]);
    } catch (error) {
      if (['wordleFormat', 'wordleStale'].includes(error?.code)) throw error;
      throw unavailable();
    } finally {
      clearTimeout(timer);
      controller.abort();
      if (reader) void reader.cancel().catch(() => {});
    }
  }

  function fetchReleasedWord(date) {
    return readBoundedJSON(`https://www.nytimes.com/svc/wordle/v2/${date}.json`, budget.primaryMs, payload => {
      if (!payload || typeof payload.solution !== 'string' || !/^[a-z]{5}$/i.test(payload.solution)
          || typeof payload.print_date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(payload.print_date)) {
        throw Object.assign(new Error('invalid released daily word'), { code: 'wordleFormat' });
      }
      if (payload.print_date !== date) throw Object.assign(new Error('wrong daily date'), { code: 'wordleStale' });
      return Object.freeze({ answer: payload.solution.toLowerCase(), date, sourceName: 'Daily' });
    });
  }

  function fetchSecondSource(date) {
    const target = new URL(secondSource);
    target.searchParams.set('v', String(now().getTime())); // a new URL each read, so a CDN cannot serve an older copy
    return readBoundedJSON(target.href, budget.fallbackMs, payload => {
      if (!payload || typeof payload.answer !== 'string' || !/^[a-z]{5}$/i.test(payload.answer) || payload.date !== date) {
        throw unavailable();
      }
      return Object.freeze({ answer: payload.answer.toLowerCase(), date, sourceName: 'Daily' });
    });
  }

  async function fetchDailyWord(date) {
    try {
      return { payload: await fetchReleasedWord(date), origin: 'primary' };
    } catch (failure) {
      if (!secondSource) throw failure;
      let payload;
      try {
        payload = await fetchSecondSource(date);
      } catch {
        throw failure; // the first source's failure stays the reported one
      }
      try {
        onFallback({ date, code: failure?.code || 'wordleFetch' });
      } catch {
        // reporting must never cost the player the word
      }
      return { payload, origin: 'fallback' };
    }
  }

  const resolveDate = requestedDate => resolveDailyWordDate(requestedDate, now());
  return {
    resolveDate,
    // 'primary' or 'fallback' for a payload this service returned.
    originOf: payload => origins.get(payload),
    async getDailyWord(requestedDate) {
      const date = resolveDate(requestedDate);
      const cached = cache.get(date);
      if (cached && now().getTime() < cached.expiresAt) return cached.payload;
      if (pending.has(date)) return pending.get(date);
      if (pending.size >= 3) throw Object.assign(new Error('daily fetch capacity'), { code: 'wordleFetch' });
      const request = fetchDailyWord(date).then(({ payload, origin }) => {
        origins.set(payload, origin);
        // A second-source answer is kept briefly, so the first source is tried again soon.
        const keepMs = origin === 'fallback' ? Math.min(cacheDuration, FALLBACK_CACHE_MS) : cacheDuration;
        cache.delete(date);
        if (cache.size >= 3) cache.delete(cache.keys().next().value);
        cache.set(date, { payload, expiresAt: now().getTime() + keepMs });
        return payload;
      }).finally(() => pending.delete(date));
      pending.set(date, request);
      return request;
    },
  };
}
