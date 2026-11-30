import {
  auth,
  getStoredToken,
  refreshCurrentIdToken,
  signOutFirebase,
  subscribeFirebaseAuth,
} from './firebase.ts';

type FilterSpec = {
  op: 'eq' | 'neq' | 'is' | 'in' | 'lte' | 'gte' | 'ilike' | 'like' | 'or';
  col?: string;
  val?: any;
};

export const authorizedFetch = async (url: string, init: RequestInit = {}): Promise<Response> => {
  let token = getStoredToken();
  if (!token && auth.currentUser) {
    token = await refreshCurrentIdToken();
  }

  const headers = new Headers(init.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!headers.has('Content-Type') && init.body && typeof init.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }

  let response = await fetch(url, { ...init, headers });

  if (response.status === 401 && auth.currentUser) {
    const freshToken = await refreshCurrentIdToken(true);
    if (freshToken) {
      headers.set('Authorization', `Bearer ${freshToken}`);
      response = await fetch(url, { ...init, headers });
    }
  }

  return response;
};

const parseApiResponse = async (res: Response) => {
  const rawText = await res.text().catch(() => '');
  try {
    return { data: rawText ? JSON.parse(rawText) : {}, rawText };
  } catch {
    return { data: {}, rawText };
  }
};

export const syncFirebaseProfileWithServer = async (fullName?: string) => {
  const res = await authorizedFetch('/api/auth/sync', {
    method: 'POST',
    body: JSON.stringify({ full_name: fullName }),
  });
  const { data, rawText } = await parseApiResponse(res);
  if (!res.ok) {
    const fallback = `Erro ao sincronizar perfil com o servidor (HTTP ${res.status})${rawText ? `: ${rawText.replace(/<[^>]*>/g, ' ').trim().slice(0, 100)}` : '.'}`;
    const err: any = new Error(data?.error || fallback);
    err.code = data?.code;
    err.status = res.status;
    throw err;
  }
  return data.profile;
};

export const registerAccessRequestWithServer = async (payload: {
  full_name: string;
  professional_register: string;
  phone: string;
  specialty: string;
}) => {
  const res = await authorizedFetch('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const { data, rawText } = await parseApiResponse(res);
  if (!res.ok) {
    const fallback = `Erro ao enviar solicitação de cadastro (HTTP ${res.status})${rawText ? `: ${rawText.replace(/<[^>]*>/g, ' ').trim().slice(0, 100)}` : '.'}`;
    const err: any = new Error(data?.error || fallback);
    err.code = data?.code;
    err.status = res.status;
    throw err;
  }
  return data as { profile: any; alreadyApproved: boolean };
};

const matchFilterStr = (filter: string | undefined, row: any): boolean => {
  if (!filter) return true;
  const eqIdx = filter.indexOf('=eq.');
  if (eqIdx > 0) {
    const col = filter.slice(0, eqIdx);
    const val = filter.slice(eqIdx + 4);
    return String(row?.[col] ?? '') === val;
  }
  return true;
};

export const createCloudSqlClient = () => {
  const realtimeChannels = new Set<{
    table: string;
    event: string;
    filter?: string;
    callback: (payload: any) => void;
  }>();

  const presenceSyncCallbacks = new Set<() => void>();
  let presenceStateMap: Record<string, any[]> = {};
  let pollingTimer: ReturnType<typeof setInterval> | null = null;
  const seenIdsByTable: Record<string, Set<string>> = {};

  const emitChange = (eventType: 'INSERT' | 'UPDATE' | 'DELETE', table: string, row: any, oldRow?: any) => {
    realtimeChannels.forEach((sub) => {
      if (sub.table === table && (sub.event === eventType || sub.event === '*')) {
        if (!matchFilterStr(sub.filter, row || oldRow)) return;
        try {
          sub.callback({ new: row, old: oldRow, eventType, table });
        } catch (err) {
          console.error('Realtime listener error:', err);
        }
      }
    });
  };

  const runRealtimePoll = async () => {
    if (!auth.currentUser || (realtimeChannels.size === 0 && presenceSyncCallbacks.size === 0)) {
      return;
    }

    try {
      const watchedTables = new Set<string>();
      realtimeChannels.forEach((c) => watchedTables.add(c.table));

      if (presenceSyncCallbacks.size > 0) {
        await authorizedFetch('/api/auth/heartbeat', { method: 'POST' }).catch(() => {});
        watchedTables.add('profiles');
      }

      const pollTable = async (table: string, limitCount = 50) => {
        const res = await authorizedFetch('/api/db/query', {
          method: 'POST',
          body: JSON.stringify({
            table,
            operation: 'select',
            orders: [{ col: 'created_at', ascending: false }],
            limitCount,
          }),
        });
        if (!res.ok) return [];
        const json = await res.json().catch(() => ({ data: [] }));
        return Array.isArray(json.data) ? json.data : [];
      };

      for (const table of ['chat_messages', 'private_messages', 'user_tasks', 'announcements']) {
        if (!watchedTables.has(table)) continue;
        const rows = await pollTable(table, 30);
        if (!seenIdsByTable[table]) {
          seenIdsByTable[table] = new Set(rows.map((r: any) => String(r.id)));
          continue;
        }
        const seen = seenIdsByTable[table];
        const fresh = rows.filter((r: any) => !seen.has(String(r.id))).reverse();
        fresh.forEach((r: any) => {
          seen.add(String(r.id));
          emitChange('INSERT', table, r);
        });
      }

      if (watchedTables.has('profiles')) {
        const profilesRows = await pollTable('profiles', 200);
        const cutoff = Date.now() - 45_000;
        const nextPresence: Record<string, any[]> = {};
        profilesRows.forEach((p: any) => {
          if (p.last_seen_at && new Date(p.last_seen_at).getTime() >= cutoff) {
            nextPresence[p.id] = [{ online_at: p.last_seen_at }];
          }
        });
        presenceStateMap = nextPresence;
        presenceSyncCallbacks.forEach((cb) => {
          try {
            cb();
          } catch (err) {
            console.error('Presence sync error:', err);
          }
        });
      }
    } catch {
      // Ignore transient poll errors silently
    }
  };

  const ensurePolling = () => {
    if (pollingTimer) return;
    pollingTimer = setInterval(runRealtimePoll, 5000);
  };

  const stopPollingIfIdle = () => {
    if (realtimeChannels.size === 0 && presenceSyncCallbacks.size === 0 && pollingTimer) {
      clearInterval(pollingTimer);
      pollingTimer = null;
    }
  };

  const createQueryBuilder = (table: string) => {
    let operation: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
    let payload: any = null;
    let upsertOnConflict = 'id';
    const filters: FilterSpec[] = [];
    const orders: Array<{ col: string; ascending: boolean }> = [];
    let limitCount: number | null = null;
    let rangeSpec: { from: number; to: number } | null = null;
    let returnMode: 'many' | 'single' | 'maybeSingle' = 'many';

    const execute = async () => {
      try {
        const res = await authorizedFetch('/api/db/query', {
          method: 'POST',
          body: JSON.stringify({
            table,
            operation,
            payload,
            onConflict: upsertOnConflict,
            filters,
            orders,
            limitCount,
            rangeSpec,
            returnMode,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          return {
            data: null,
            error: {
              message: json?.error || `Erro na operação (${res.status})`,
              code: res.status === 404 ? 'PGRST116' : String(res.status),
            },
          };
        }

        const resultData = json.data;
        if (operation === 'insert' || operation === 'upsert') {
          const arr = Array.isArray(resultData) ? resultData : resultData ? [resultData] : [];
          if (!seenIdsByTable[table]) seenIdsByTable[table] = new Set();
          arr.forEach((r: any) => {
            if (r?.id) seenIdsByTable[table].add(String(r.id));
            emitChange('INSERT', table, r);
          });
        } else if (operation === 'update') {
          const arr = Array.isArray(resultData) ? resultData : resultData ? [resultData] : [];
          arr.forEach((r: any) => emitChange('UPDATE', table, r));
        } else if (operation === 'delete') {
          const arr = Array.isArray(resultData) ? resultData : resultData ? [resultData] : [];
          arr.forEach((r: any) => emitChange('DELETE', table, null, r));
        }

        return { data: resultData, error: null };
      } catch (err: any) {
        return {
          data: null,
          error: { message: err?.message || 'Erro de comunicação com o banco de dados.' },
        };
      }
    };

    const builder: any = {
      select: (_cols?: string) => builder,
      insert: (data: any) => {
        operation = 'insert';
        payload = data;
        return builder;
      },
      update: (data: any) => {
        operation = 'update';
        payload = data;
        return builder;
      },
      upsert: (data: any, opts?: { onConflict?: string }) => {
        operation = 'upsert';
        payload = data;
        upsertOnConflict = opts?.onConflict || 'id';
        return builder;
      },
      delete: () => {
        operation = 'delete';
        return builder;
      },
      eq: (col: string, val: any) => {
        filters.push({ op: 'eq', col, val });
        return builder;
      },
      neq: (col: string, val: any) => {
        filters.push({ op: 'neq', col, val });
        return builder;
      },
      is: (col: string, val: any) => {
        filters.push({ op: 'is', col, val });
        return builder;
      },
      in: (col: string, values: any[]) => {
        filters.push({ op: 'in', col, val: values });
        return builder;
      },
      lte: (col: string, val: any) => {
        filters.push({ op: 'lte', col, val });
        return builder;
      },
      gte: (col: string, val: any) => {
        filters.push({ op: 'gte', col, val });
        return builder;
      },
      ilike: (col: string, pattern: string) => {
        filters.push({ op: 'ilike', col, val: pattern });
        return builder;
      },
      like: (col: string, pattern: string) => {
        filters.push({ op: 'like', col, val: pattern });
        return builder;
      },
      or: (expr: string) => {
        filters.push({ op: 'or', val: expr });
        return builder;
      },
      order: (col: string, opts?: { ascending?: boolean }) => {
        orders.push({ col, ascending: opts?.ascending !== false });
        return builder;
      },
      limit: (n: number) => {
        limitCount = n;
        return builder;
      },
      range: (from: number, to: number) => {
        rangeSpec = { from, to };
        return builder;
      },
      single: () => {
        returnMode = 'single';
        return execute();
      },
      maybeSingle: () => {
        returnMode = 'maybeSingle';
        return execute();
      },
      then: (resolve: any, reject: any) => execute().then(resolve, reject),
    };

    return builder;
  };

  return {
    auth: {
      getSession: async () => {
        const user = auth.currentUser;
        return {
          data: {
            session: user ? { user: { id: user.uid, email: user.email } } : null,
          },
          error: null,
        };
      },
      onAuthStateChange: (callback: (event: string, session: any) => void) => {
        const unsubscribe = subscribeFirebaseAuth((user) => {
          if (user) {
            callback('SIGNED_IN', { user: { id: user.uid, email: user.email } });
          } else {
            callback('SIGNED_OUT', null);
          }
        });
        return {
          data: {
            subscription: {
              unsubscribe,
            },
          },
        };
      },
      signOut: async () => {
        await signOutFirebase();
        return { error: null };
      },
      updateUser: async () => {
        return {
          data: { user: null },
          error: { message: 'A senha da conta Google é gerenciada diretamente pelo Google.' },
        };
      },
    },
    from: (table: string) => createQueryBuilder(table),
    rpc: async (_fnName: string, _args: Record<string, any> = {}) => {
      return { data: null, error: { message: 'Operação não aplicável com login Google.' } };
    },
    storage: {
      from: (bucket: string) => ({
        upload: async (filePath: string, file: File) => {
          const dataBase64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const result = String(reader.result || '');
              const idx = result.indexOf(',');
              resolve(idx >= 0 ? result.slice(idx + 1) : result);
            };
            reader.onerror = () => reject(new Error('Falha ao ler arquivo.'));
            reader.readAsDataURL(file);
          });

          const res = await authorizedFetch(`/api/storage/${encodeURIComponent(bucket)}/upload`, {
            method: 'POST',
            body: JSON.stringify({
              path: filePath,
              contentType: file.type || 'application/octet-stream',
              dataBase64,
            }),
          });
          const json = await res.json().catch(() => ({}));
          if (!res.ok) {
            return { data: null, error: { message: json?.error || 'Erro ao enviar arquivo.' } };
          }
          return { data: { path: json.path }, error: null };
        },
        getPublicUrl: (filePath: string) => {
          const clean = String(filePath).replace(/^\/+/, '');
          return { data: { publicUrl: `/api/files/${encodeURIComponent(bucket)}/${clean}` } };
        },
        remove: async (paths: string[]) => {
          const res = await authorizedFetch(`/api/storage/${encodeURIComponent(bucket)}/remove`, {
            method: 'POST',
            body: JSON.stringify({ paths }),
          });
          if (!res.ok) {
            return { data: null, error: { message: 'Erro ao remover arquivo.' } };
          }
          return { data: paths, error: null };
        },
      }),
    },
    channel: (_name: string, _opts?: any) => {
      const registered: Array<{ table: string; event: string; filter?: string; callback: (payload: any) => void }> = [];
      const localPresenceCallbacks: Array<() => void> = [];

      const ch: any = {
        on: (type: string, filter: any, callback: (payload?: any) => void) => {
          if (type === 'presence' && filter?.event === 'sync') {
            const wrapped = () => callback();
            localPresenceCallbacks.push(wrapped);
            presenceSyncCallbacks.add(wrapped);
          } else {
            const sub = { table: filter.table, event: filter.event || '*', filter: filter.filter, callback };
            registered.push(sub);
            realtimeChannels.add(sub);
          }
          return ch;
        },
        presenceState: () => presenceStateMap,
        track: async (meta: any) => {
          const uid = auth.currentUser?.uid;
          if (uid) {
            presenceStateMap[uid] = [meta];
            await authorizedFetch('/api/auth/heartbeat', { method: 'POST' }).catch(() => {});
            presenceSyncCallbacks.forEach((cb) => cb());
          }
          return 'ok';
        },
        subscribe: (cb?: (status: string) => void) => {
          ensurePolling();
          runRealtimePoll();
          if (cb) {
            setTimeout(() => cb('SUBSCRIBED'), 0);
          }
          return ch;
        },
        unsubscribe: () => {
          registered.forEach((sub) => realtimeChannels.delete(sub));
          localPresenceCallbacks.forEach((cb) => presenceSyncCallbacks.delete(cb));
          stopPollingIfIdle();
        },
        _subs: registered,
      };
      return ch;
    },
    removeChannel: (ch: any) => {
      if (ch?.unsubscribe) {
        ch.unsubscribe();
      } else if (ch?._subs) {
        ch._subs.forEach((sub: any) => realtimeChannels.delete(sub));
        stopPollingIfIdle();
      }
    },
  };
};
