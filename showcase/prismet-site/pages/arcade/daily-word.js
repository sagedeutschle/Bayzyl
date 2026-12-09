// The Wordgame daily board plays the day's word from this site's own feed, /api/wordle.
// No browser globals at import time, so the rules below are checked directly in Node.
const WORD = /^[a-z]{5}$/;
export const DAILY_WORD_TIMEOUT_MS = 8000;

// The player's own calendar day. The daily word changes at the player's midnight, not at UTC midnight.
export function localDate(now = new Date()) {
  const two = (value) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

// 'expired': the feed no longer serves that day. 'unavailable': anything else; a retry can succeed.
const failure = (code) => Object.assign(new Error(`daily word ${code}`), { code });

// Resolves to the lower-case word for exactly that date, or rejects with one of the two codes above.
export async function fetchDailyWord(date, { fetchImpl = globalThis.fetch, timeoutMs = DAILY_WORD_TIMEOUT_MS } = {}) {
  const control = new AbortController();
  const timer = setTimeout(() => control.abort(), timeoutMs);
  try {
    const response = await fetchImpl(`/api/wordle?date=${date}`, { signal: control.signal, cache: 'no-store', headers: { accept: 'application/json' } });
    if (response.status === 400) throw failure('expired');
    if (!response.ok) throw failure('unavailable');
    const payload = await response.json();
    const answer = typeof payload?.answer === 'string' ? payload.answer.toLowerCase() : '';
    if (!WORD.test(answer) || payload.date !== date) throw failure('unavailable');
    return answer;
  } catch (error) {
    throw error?.code === 'expired' ? error : failure('unavailable');
  } finally {
    clearTimeout(timer);
    // Releases a reply whose body was never read. After a full read this does nothing.
    control.abort();
  }
}
