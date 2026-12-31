/** The mocked API. A test adds the answers it needs with `api.use(...)`. */
import { setupServer } from 'msw/node';

export const api = setupServer();

/**
 * An answer that arrives when the test says so. A fixed delay can be over before a busy machine has
 * done the next click.
 *
 * @returns The answer to wait for and the function that lets it arrive.
 */
export function heldAnswer<Value = void>() {
  let release: (value: Value) => void = () => undefined;
  const answer = new Promise<Value>((resolve) => {
    release = resolve;
  });
  return { answer, release };
}
