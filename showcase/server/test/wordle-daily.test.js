import assert from 'node:assert/strict';
import test from 'node:test';
import * as daily from '../wordle-daily.js';

const instant = new Date('2026-11-03T01:00:00Z'); // Nov 2 in New York, Nov 3 in Tokyo.
const released = (date, solution = 'crane') => new Response(JSON.stringify({
  id: 12345, solution, print_date: date, days_since_launch: 1962, editor: 'Editor',
}), { headers: { 'content-type': 'application/json' } });
const code = expected => error => error?.code === expected;
function service(options = {}) {
  assert.equal(typeof daily.createDailyWordService, 'function', 'the daily service must resolve the released puzzle by requested date');
  return daily.createDailyWordService({ now: () => instant, ...options });
}

test('legacy requests retain the New York date while local-date requests can advance immediately', () => {
  assert.equal(daily.resolveDailyWordDate?.(undefined, instant), '2026-11-02');
  assert.equal(daily.resolveDailyWordDate?.('2026-11-03', instant), '2026-11-03');
});

test('date requests reject malformed, nonexistent, duplicate-shaped, and inactive dates', () => {
  for (const date of ['', '2026-11-3', '2026-11-31', '2026-11-01', '2026-11-04', ' 2026-11-02', ['2026-11-02']]) {
    assert.throws(() => daily.resolveDailyWordDate?.(date, instant), code('wordleDate'), String(date));
  }
});

test('date bounds cover all currently active local dates at UTC minus 12 through plus 14', () => {
  const now = new Date('2026-11-03T11:00:00Z');
  for (const date of ['2026-11-02', '2026-11-03', '2026-11-04']) {
    assert.equal(daily.resolveDailyWordDate?.(date, now), date);
  }
  assert.throws(() => daily.resolveDailyWordDate?.('2026-11-05', now), code('wordleDate'));
});

test('the public released-puzzle payload maps to the existing response without exposing other upstream fields', async () => {
  const daily = service({ fetchImpl: async url => {
    assert.equal(url, 'https://www.nytimes.com/svc/wordle/v2/2026-11-03.json');
    return released('2026-11-03', 'CRANE');
  } });
  assert.deepEqual(await daily.getDailyWord('2026-11-03'), { answer: 'crane', date: '2026-11-03', sourceName: 'Daily' });
});

test('date-keyed cache cannot return the previous puzzle at a local or New York midnight', async () => {
  let now = instant;
  let fetches = 0;
  const daily = service({ now: () => now, fetchImpl: async url => {
    fetches++;
    return url.endsWith('2026-11-02.json') ? released('2026-11-02', 'slate') : released('2026-11-03', 'crane');
  } });
  assert.equal((await daily.getDailyWord()).answer, 'slate');
  assert.equal((await daily.getDailyWord('2026-11-03')).answer, 'crane');
  assert.equal((await daily.getDailyWord('2026-11-02')).answer, 'slate');
  assert.equal(fetches, 2, 'repeat reads reuse only the matching date');
  now = new Date('2026-11-03T05:00:00Z');
  assert.equal((await daily.getDailyWord()).date, '2026-11-03');
});

test('successful cache entries expire and refresh instead of pinning a corrected answer all day', async () => {
  let now = instant;
  let fetches = 0;
  const daily = service({ now: () => now, cacheMs: 1000, fetchImpl: async () => released('2026-11-03', ++fetches === 1 ? 'slate' : 'crane') });
  assert.equal((await daily.getDailyWord('2026-11-03')).answer, 'slate');
  now = new Date(instant.getTime() + 1001);
  assert.equal((await daily.getDailyWord('2026-11-03')).answer, 'crane');
});

test('a failed or wrong-date fetch never becomes a cached daily answer', async () => {
  let fetches = 0;
  const daily = service({ fetchImpl: async () => ++fetches === 1 ? released('2026-11-02') : released('2026-11-03') });
  await assert.rejects(daily.getDailyWord('2026-11-03'), code('wordleStale'));
  assert.equal((await daily.getDailyWord('2026-11-03')).date, '2026-11-03');
  assert.equal(fetches, 2);
});

test('only an exact five-letter ASCII solution and matching print date are accepted', async () => {
  for (const payload of [
    { solution: 'c!rane', print_date: '2026-11-03' },
    { solution: 'caféx', print_date: '2026-11-03' },
    { solution: 12345, print_date: '2026-11-03' },
    { answer: 'crane', date: '2026-11-03' },
    { solution: 'crane', print_date: '2026-11-3' },
  ]) {
    const daily = service({ fetchImpl: async () => new Response(JSON.stringify(payload)) });
    await assert.rejects(daily.getDailyWord('2026-11-03'), error => ['wordleFormat', 'wordleStale'].includes(error?.code));
  }
});

test('upstream HTTP failures and invalid JSON remain retryable failures', async () => {
  for (const response of [new Response('denied', { status: 403 }), new Response('not json')]) {
    const daily = service({ fetchImpl: async () => response });
    await assert.rejects(daily.getDailyWord('2026-11-03'), code('wordleFetch'));
  }
});

test('upstream bodies exceeding 32 KiB are cancelled while streaming', async () => {
  let cancelled = false;
  const daily = service({ fetchImpl: async () => new Response(new ReadableStream({
    start(controller) { controller.enqueue(new Uint8Array(17_000)); controller.enqueue(new Uint8Array(17_000)); },
    cancel() { cancelled = true; },
  })) });
  await assert.rejects(daily.getDailyWord('2026-11-03'), code('wordleFetch'));
  assert.equal(cancelled, true);
});

test('upstream timeout aborts the request and does not poison the next attempt', async () => {
  let fetches = 0;
  let aborted = false;
  const daily = service({ timeoutMs: 20, fetchImpl: async (_url, { signal }) => {
    if (++fetches > 1) return released('2026-11-03');
    return new Promise((_resolve, reject) => signal.addEventListener('abort', () => { aborted = true; reject(signal.reason); }, { once: true }));
  } });
  await assert.rejects(daily.getDailyWord('2026-11-03'), code('wordleFetch'));
  assert.equal(aborted, true);
  assert.equal((await daily.getDailyWord('2026-11-03')).answer, 'crane');
});

test('concurrent requests for the same date share one bounded upstream fetch', async () => {
  let finish;
  let fetches = 0;
  const daily = service({ fetchImpl: () => { fetches++; return new Promise(resolve => { finish = resolve; }); } });
  const first = daily.getDailyWord('2026-11-03');
  const second = daily.getDailyWord('2026-11-03');
  finish(released('2026-11-03'));
  assert.deepEqual(await first, await second);
  assert.equal(fetches, 1);
});

// --- Second source -----------------------------------------------------------
// The daily broker publishes its own copy of the day's word. The service reads
// that copy only when the released-puzzle fetch fails, and only for the same date.
const SECOND = 'https://second.example/wordle/daily.json';
const isSecond = url => String(url).startsWith(SECOND);
const brokered = (date, answer = 'crane') => new Response(JSON.stringify({ answer, date, sourceName: 'Daily' }), {
  headers: { 'content-type': 'application/json' },
});
const denied = () => new Response('denied', { status: 403 });
const hangUntilAborted = (signal, onAbort) => new Promise((_resolve, reject) => {
  signal.addEventListener('abort', () => { onAbort(); reject(signal.reason); }, { once: true });
});

test('a failed released-puzzle fetch is answered from the second source with the same contract', async () => {
  const seen = [];
  const daily = service({ fallbackUrl: SECOND, fetchImpl: async (url, init) => {
    seen.push({ url: String(url), init });
    return isSecond(url) ? brokered('2026-11-03') : denied();
  } });
  const word = await daily.getDailyWord('2026-11-03');
  assert.deepEqual(word, { answer: 'crane', date: '2026-11-03', sourceName: 'Daily' });
  assert.equal(daily.originOf(word), 'fallback');
  assert.equal(seen.length, 2);
  const second = new URL(seen[1].url);
  assert.equal(second.origin + second.pathname, SECOND);
  assert.match(second.searchParams.get('v') ?? '', /^\d+$/, 'a unique query keeps a CDN from serving an older copy');
  assert.equal(seen[1].init.redirect, 'error');
});

test('a healthy released-puzzle fetch never reads the second source', async () => {
  let secondReads = 0;
  const daily = service({ fallbackUrl: SECOND, fetchImpl: async url => {
    if (isSecond(url)) { secondReads++; return brokered('2026-11-03', 'slate'); }
    return released('2026-11-03');
  } });
  const word = await daily.getDailyWord('2026-11-03');
  assert.equal(word.answer, 'crane');
  assert.equal(daily.originOf(word), 'primary');
  assert.equal(secondReads, 0);
});

test('the second source is refused unless it holds a five-letter answer for exactly the requested date', async () => {
  const refused = [
    () => brokered('2026-11-02'), // the copy still holds the previous day
    () => brokered('2026-11-03', 'c!rane'),
    () => brokered('2026-11-03', 'cranes'),
    () => brokered('2026-11-03', 'caféx'),
    () => new Response(JSON.stringify({ answer: 12345, date: '2026-11-03' })),
    () => new Response(JSON.stringify([{ answer: 'crane', date: '2026-11-03' }])),
    () => released('2026-11-03'), // the first source's shape is not this source's shape
    () => new Response('not json'),
    () => new Response('missing', { status: 404 }),
    () => new Response(new Uint8Array(40_000)),
  ];
  for (const [index, reply] of refused.entries()) {
    const daily = service({ fallbackUrl: SECOND, fetchImpl: async url => (isSecond(url) ? reply() : denied()) });
    await assert.rejects(daily.getDailyWord('2026-11-03'), code('wordleFetch'), `case ${index}`);
  }
});

test('a wrong-date released puzzle also falls through to the second source', async () => {
  const daily = service({ fallbackUrl: SECOND, fetchImpl: async url => (isSecond(url) ? brokered('2026-11-03') : released('2026-11-02', 'slate')) });
  const word = await daily.getDailyWord('2026-11-03');
  assert.deepEqual(word, { answer: 'crane', date: '2026-11-03', sourceName: 'Daily' });
  assert.equal(daily.originOf(word), 'fallback');
});

test('when both sources fail the released-puzzle failure code is kept', async () => {
  const daily = service({ fallbackUrl: SECOND, fetchImpl: async url => (isSecond(url) ? new Response('missing', { status: 404 }) : released('2026-11-02')) });
  await assert.rejects(daily.getDailyWord('2026-11-03'), code('wordleStale'));
});

test('a second-source answer is cached for at most a minute so the released-puzzle fetch is retried', async () => {
  let now = instant;
  let firstReads = 0;
  let healthy = false;
  const daily = service({ now: () => now, fallbackUrl: SECOND, fetchImpl: async url => {
    if (isSecond(url)) return brokered('2026-11-03', 'slate');
    firstReads++;
    return healthy ? released('2026-11-03', 'crane') : denied();
  } });
  assert.equal((await daily.getDailyWord('2026-11-03')).answer, 'slate');
  now = new Date(instant.getTime() + 59_000);
  assert.equal((await daily.getDailyWord('2026-11-03')).answer, 'slate');
  assert.equal(firstReads, 1, 'inside the minute the cached answer is reused');
  healthy = true;
  now = new Date(instant.getTime() + 61_000);
  const word = await daily.getDailyWord('2026-11-03');
  assert.equal(word.answer, 'crane');
  assert.equal(daily.originOf(word), 'primary');
  assert.equal(firstReads, 2);
});

test('with a second source the two fetches share one request budget', () => {
  assert.deepEqual(daily.dailyWordBudget(6000, false), { primaryMs: 6000, fallbackMs: 0 });
  const shared = daily.dailyWordBudget(6000, true);
  assert.equal(shared.primaryMs + shared.fallbackMs, 6000, 'the apps stop waiting at 8 s');
  assert.ok(shared.primaryMs >= 3000 && shared.fallbackMs >= 2000, JSON.stringify(shared));
});

test('a hung released-puzzle fetch is cut off and the second source still answers', async () => {
  let firstAborted = false;
  const daily = service({ timeoutMs: 50, fallbackUrl: SECOND, fetchImpl: async (url, { signal }) => {
    if (isSecond(url)) {
      assert.equal(firstAborted, true, 'the first fetch ends before the second starts');
      return brokered('2026-11-03');
    }
    return hangUntilAborted(signal, () => { firstAborted = true; });
  } });
  assert.equal((await daily.getDailyWord('2026-11-03')).answer, 'crane');
});

test('two hung sources end as one retryable failure with both fetches aborted', async () => {
  const aborted = [];
  const daily = service({ timeoutMs: 40, fallbackUrl: SECOND, fetchImpl: async (url, { signal }) => (
    hangUntilAborted(signal, () => aborted.push(isSecond(url) ? 'second' : 'first'))
  ) });
  await assert.rejects(daily.getDailyWord('2026-11-03'), code('wordleFetch'));
  assert.deepEqual(aborted, ['first', 'second']);
});

test('each second-source answer is reported so a failing first source is never silent', async () => {
  const reports = [];
  const daily = service({ fallbackUrl: SECOND, onFallback: report => reports.push(report), fetchImpl: async url => (isSecond(url) ? brokered('2026-11-03') : denied()) });
  await daily.getDailyWord('2026-11-03');
  assert.deepEqual(reports, [{ date: '2026-11-03', code: 'wordleFetch' }]);
});

test('the server takes the second source from its environment and has it on by default', () => {
  const standard = daily.DAILY_WORD_FALLBACK_URL;
  assert.match(String(standard), /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/kaleidoscope-public\/wordle\/daily\.json$/);
  assert.equal(daily.dailyWordOptionsFromEnv({}).fallbackUrl, standard);
  assert.equal(daily.dailyWordOptionsFromEnv({ WORDLE_FALLBACK_URL: 'off' }).fallbackUrl, null);
  assert.equal(daily.dailyWordOptionsFromEnv({ WORDLE_FALLBACK_URL: 'https://example.org/daily.json' }).fallbackUrl, 'https://example.org/daily.json');
  for (const unusable of ['', 'http://example.org/daily.json', 'javascript:alert(1)', 'not a url']) {
    assert.equal(daily.dailyWordOptionsFromEnv({ WORDLE_FALLBACK_URL: unusable }).fallbackUrl, standard, unusable);
  }
  assert.deepEqual(daily.dailyWordOptionsFromEnv({ WORDLE_TIMEOUT_MS: '4000', WORDLE_CACHE_MS: '2000' }), {
    timeoutMs: '4000', cacheMs: '2000', fallbackUrl: standard,
  });
});
