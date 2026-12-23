/**
 * HTTP access to Open-Meteo. The service is free and needs no key (ADR-0010).
 *
 * @packageDocumentation
 */

/** Longest wait for an answer, including its body. */
const TIMEOUT_MS = 4000;

/**
 * Requests JSON from Open-Meteo.
 *
 * @param url - The complete URL.
 * @param fetchFn - `fetch`, or a replacement in tests.
 * @returns The parsed body, still to be validated.
 * @throws {Error} If the service is unreachable, too slow, or answers with an error.
 */
export async function requestJson(url: URL, fetchFn: typeof fetch): Promise<unknown> {
  const response = await fetchFn(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Open-Meteo answered with status ${response.status}`);
  return response.json();
}
