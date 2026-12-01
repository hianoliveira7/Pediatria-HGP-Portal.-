import { createFirestoreClient } from '../src/lib/firestoreClient';

export const isLocalMode = false;

export const supabase: any = createFirestoreClient();
