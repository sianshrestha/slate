/**
 * Waits until the user has stopped typing.
 *
 * @packageDocumentation
 */
import { useEffect, useState } from 'react';

/**
 * Follows a value with a delay and skips what changes again in the meantime.
 *
 * @param value - The value.
 * @param delay - Time without a change, in milliseconds.
 * @returns The last value that stayed that long.
 */
export function useDebounced<T>(value: T, delay: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => {
      setSettled(value);
    }, delay);
    return () => {
      clearTimeout(timer);
    };
  }, [value, delay]);
  return settled;
}
