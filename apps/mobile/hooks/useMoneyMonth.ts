import { getSettings, moneyMonth, type Month, type MoneyMonth, type Settings } from '@munshi/db';
import { useFocusEffect } from 'expo-router';
import { addDatabaseChangeListener } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';

import { useDb } from '@/db';
import { deviceTimeZone } from '@/lib/format';

/** The Money tab's month, recomputed on focus and whenever the database changes. */
export function useMoneyMonth(month: Month): { data: MoneyMonth | null; settings: Settings } {
  const { db } = useDb();
  const [state, setState] = useState<{ data: MoneyMonth | null; settings: Settings }>(() => ({
    data: null,
    settings: getSettings(db),
  }));

  const load = useCallback(() => {
    const settings = getSettings(db);
    const data = moneyMonth(db, month, {
      tz: deviceTimeZone(),
      now: Date.now(),
      paidLeaves: settings.paidLeaves,
    });
    setState({ data, settings });
  }, [db, month]);

  // Focus covers the first load and month changes; the listener covers writes made elsewhere.
  useFocusEffect(load);
  useEffect(() => {
    const sub = addDatabaseChangeListener(load);
    return () => sub.remove();
  }, [load]);

  return state;
}

/** Device settings with a setter that re-reads after each write. */
export function useSettings() {
  const { db } = useDb();
  const [settings, setSettings] = useState(() => getSettings(db));
  const refresh = useCallback(() => setSettings(getSettings(db)), [db]);
  useFocusEffect(refresh);
  return { db, settings, refresh };
}
