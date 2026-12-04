import Constants from 'expo-constants';
import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';

import { useDb } from '@/db';
import { loadSample } from '@/lib/sample';

/** lifedesk-preview://sample fills a fresh install with sample data. Ignored in production builds. */
export default function SampleScreen() {
  const appDb = useDb();
  const [done, setDone] = useState(false);
  const allowed = Constants.expoConfig?.extra?.variant !== 'production';

  useEffect(() => {
    if (!allowed) return;
    void loadSample(appDb.db, appDb.ctx).then(() => setDone(true));
  }, [allowed, appDb]);

  if (!allowed || done) return <Redirect href="/" />;
  return null;
}
