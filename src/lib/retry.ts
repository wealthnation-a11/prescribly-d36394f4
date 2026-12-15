/**
 * Runs a request again after short pauses when it fails, so a brief connection
 * drop does not surface as an error. Throws the last failure once the pauses run out.
 */
export const DEFAULT_RETRY_DELAYS_MS = [600, 1500];

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function retryAsync<T>(
  run: () => Promise<T>,
  delaysMs: number[] = DEFAULT_RETRY_DELAYS_MS,
  sleep: (ms: number) => Promise<void> = wait,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= delaysMs.length; attempt += 1) {
    try {
      return await run();
    } catch (err) {
      lastError = err;
      if (attempt < delaysMs.length) await sleep(delaysMs[attempt]);
    }
  }
  throw lastError;
}
