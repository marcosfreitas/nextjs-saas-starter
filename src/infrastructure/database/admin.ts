import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';
import { timedFetch } from './timed-fetch';
import { assertEnv } from '@/shared/config/assert-env';

export function createAdminClient() {
  return createClient<Database>(
    assertEnv('NEXT_PUBLIC_SUPABASE_URL'),
    assertEnv('SUPABASE_SERVICE_ROLE_KEY'),
    { global: { fetch: timedFetch } }
  );
}
