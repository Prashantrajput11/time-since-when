import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { today as currentDate, type CivilDate } from '@/domain/calculations';

/**
 * Today's date, kept current: it changes at midnight while the app is open and is
 * checked again whenever the app comes back to the foreground (time zone or clock
 * changes included).
 */
export function useToday(): CivilDate {
  const [today, setToday] = useState(currentDate);

  useEffect(() => {
    const refresh = () => setToday(currentDate());

    let timer: ReturnType<typeof setTimeout>;
    const scheduleMidnight = () => {
      const now = new Date();
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      // A second late, so the new day has certainly started.
      timer = setTimeout(
        () => {
          refresh();
          scheduleMidnight();
        },
        nextMidnight.getTime() - now.getTime() + 1000,
      );
    };
    scheduleMidnight();

    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      refresh();
      clearTimeout(timer);
      scheduleMidnight();
    });

    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);

  return today;
}
