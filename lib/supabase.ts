import { createCloudSqlClient } from '../src/lib/cloudsqlClient';

export const isLocalMode = false;

export const supabase: any = createCloudSqlClient();
