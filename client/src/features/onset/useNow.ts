/**
 * The current time, kept up to date.
 *
 * @packageDocumentation
 */
import { useEffect, useState } from 'react';

const TICK_MS = 10_000;

/**
 * Follows the clock. Phones stop timers while their screen is off, so the time is also read when
 * the page becomes visible again.
 *
 * @returns The time, at most ten seconds old.
 */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const update = () => {
      setNow(new Date());
    };
    const timer = setInterval(update, TICK_MS);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return now;
}
