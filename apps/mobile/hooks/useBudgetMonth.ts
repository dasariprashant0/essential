import { budgetMonth, getSettings, type BudgetMonth, type Month } from '@munshi/db';
import { useFocusEffect } from 'expo-router';
import { addDatabaseChangeListener } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';

import { useDb } from '@/db';
import { deviceTimeZone } from '@/lib/format';

/** The salary plan for a month, or null when there is no plan yet. Recomputed on focus and on writes. */
export function useBudgetMonth(month: Month): { data: BudgetMonth | null; loaded: boolean } {
  const { db } = useDb();
  const [state, setState] = useState<{ data: BudgetMonth | null; loaded: boolean }>({
    data: null,
    loaded: false,
  });

  const load = useCallback(() => {
    const data = budgetMonth(db, month, {
      tz: deviceTimeZone(),
      now: Date.now(),
      paidLeaves: getSettings(db).paidLeaves,
    });
    setState({ data, loaded: true });
  }, [db, month]);

  useFocusEffect(load);
  useEffect(() => {
    const sub = addDatabaseChangeListener(load);
    return () => sub.remove();
  }, [load]);

  return state;
}
