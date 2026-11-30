// Cliente compatível com a API do Supabase para persistência local quando o servidor remoto estiver indisponível.

type AuthEvent = 'SIGNED_IN' | 'SIGNED_OUT' | 'USER_UPDATED';
type AuthCallback = (event: AuthEvent, session: any) => void;

interface StoredAuthUser {
  id: string;
  email: string;
  password: string;
  user_metadata?: Record<string, any>;
}

const STORAGE_PREFIX = 'fisioped_local_';
const SESSION_KEY = `${STORAGE_PREFIX}session`;
const AUTH_USERS_KEY = `${STORAGE_PREFIX}auth_users`;
const STORAGE_FILES_KEY = `${STORAGE_PREFIX}storage_files`;

const DEFAULT_ADMIN_AVATAR =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="28" fill="#4f46e5"/><text x="60" y="72" text-anchor="middle" font-family="Arial,sans-serif" font-size="42" font-weight="bold" fill="#ffffff">HO</text></svg>`
  );

const readJson = <T,>(key: string, fallback: T): T => {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

const writeJson = (key: string, value: any) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
};

const getTableKey = (table: string) => `${STORAGE_PREFIX}table_${table}`;

const seedInitialData = () => {
  const users = readJson<StoredAuthUser[]>(AUTH_USERS_KEY, []);
  const profiles = readJson<any[]>(getTableKey('profiles'), []);

  if (users.length === 0 && profiles.length === 0) {
    const adminId = 'local-admin-hian';
    const now = new Date().toISOString();

    writeJson(AUTH_USERS_KEY, [
      {
        id: adminId,
        email: 'hianoliveiraft@gmail.com',
        password: '',
        user_metadata: {
          full_name: 'Hian Oliveira',
          role: 'admin',
          is_approved: true,
        },
      },
    ]);

    writeJson(getTableKey('profiles'), [
      {
        id: adminId,
        email: 'hianoliveiraft@gmail.com',
        full_name: 'Hian Oliveira',
        role: 'admin',
        is_approved: true,
        avatar_url: DEFAULT_ADMIN_AVATAR,
        phone: '(63) 99999-0000',
        professional_register: 'CREFITO-123456-F',
        birth_date: '1995-01-01',
        specialty: 'Terapia Intensiva Pediátrica',
        emergency_contact: 'Coordenação UTI Pediátrica',
        status: 'Disponível',
        status_updated_at: now,
        created_at: now,
      },
    ]);
  }
};

const generateId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

const evalSinglePredicate = (row: any, expr: string): boolean => {
  const trimmed = expr.trim();
  if (trimmed.startsWith('and(') && trimmed.endsWith(')')) {
    const inner = trimmed.slice(4, -1);
    const parts = inner.split(',');
    return parts.every((p) => evalSinglePredicate(row, p));
  }
  if (trimmed.startsWith('or(') && trimmed.endsWith(')')) {
    const inner = trimmed.slice(3, -1);
    const parts = inner.split(',');
    return parts.some((p) => evalSinglePredicate(row, p));
  }

  const firstDot = trimmed.indexOf('.');
  if (firstDot === -1) return true;
  const col = trimmed.slice(0, firstDot);
  const rest = trimmed.slice(firstDot + 1);
  const secondDot = rest.indexOf('.');
  if (secondDot === -1) return true;
  const op = rest.slice(0, secondDot);
  const rawToken = rest.slice(secondDot + 1);
  const valRaw = rawToken.startsWith('"') && rawToken.endsWith('"') ? rawToken.slice(1, -1) : rawToken;
  const rowVal = row?.[col];

  switch (op) {
    case 'eq':
      return String(rowVal ?? '') === valRaw;
    case 'neq':
      return String(rowVal ?? '') !== valRaw;
    case 'is':
      if (valRaw === 'null') return rowVal === null || rowVal === undefined;
      if (valRaw === 'true') return rowVal === true;
      if (valRaw === 'false') return rowVal === false;
      return rowVal === valRaw;
    case 'gte':
      return rowVal != null && String(rowVal) >= valRaw;
    case 'lte':
      return rowVal != null && String(rowVal) <= valRaw;
    case 'gt':
      return rowVal != null && String(rowVal) > valRaw;
    case 'lt':
      return rowVal != null && String(rowVal) < valRaw;
    case 'ilike': {
      const clean = valRaw.replace(/%/g, '').toLowerCase();
      return String(rowVal ?? '').toLowerCase().includes(clean);
    }
    case 'like': {
      const clean = valRaw.replace(/%/g, '');
      return String(rowVal ?? '').includes(clean);
    }
    default:
      return true;
  }
};

const splitTopLevelOr = (expr: string): string[] => {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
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

export const createLocalSupabaseClient = () => {
  seedInitialData();

  const authListeners = new Set<AuthCallback>();
  const realtimeChannels = new Set<{
    table: string;
    event: string;
    filter?: string;
    callback: (payload: any) => void;
  }>();
  const presenceTrackers = new Map<string, {
    presenceKey: string;
    state: Record<string, any[]>;
    syncCallbacks: Set<() => void>;
  }>();

  const emitAuth = (event: AuthEvent, session: any) => {
    authListeners.forEach((cb) => {
      try {
        cb(event, session);
      } catch (err) {
        console.error('Auth listener error:', err);
      }
    });
  };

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

  const createQueryBuilder = (table: string) => {
    let operation: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
    let payload: any = null;
    let upsertOnConflict = 'id';
    let filters: Array<(row: any) => boolean> = [];
    const orderSpecs: Array<{ col: string; ascending: boolean }> = [];
    let limitCount: number | null = null;
    let rangeSpec: { from: number; to: number } | null = null;
    let returnMode: 'many' | 'single' | 'maybeSingle' = 'many';

    const execute = async () => {
      let rows = readJson<any[]>(getTableKey(table), []);

      if (operation === 'insert') {
        const items = Array.isArray(payload) ? payload : [payload];
        const inserted = items.map((item) => ({
          id: item.id ?? (table === 'announcements' ? Date.now() + Math.floor(Math.random() * 1000) : generateId()),
          created_at: item.created_at ?? new Date().toISOString(),
          ...item,
        }));
        rows = [...rows, ...inserted];
        writeJson(getTableKey(table), rows);
        inserted.forEach((r) => emitChange('INSERT', table, r));

        if (returnMode === 'single') {
          return { data: inserted[0] ?? null, error: inserted[0] ? null : { message: 'Registro não encontrado.' } };
        }
        if (returnMode === 'maybeSingle') {
          return { data: inserted[0] ?? null, error: null };
        }
        return { data: inserted, error: null };
      }

      if (operation === 'upsert') {
        const items = Array.isArray(payload) ? payload : [payload];
        const upserted: any[] = [];
        const nextRows = [...rows];

        items.forEach((item) => {
          const conflictVal = item?.[upsertOnConflict];
          const existingIdx = conflictVal !== undefined
            ? nextRows.findIndex((r) => r?.[upsertOnConflict] === conflictVal)
            : -1;
          if (existingIdx >= 0) {
            const updated = { ...nextRows[existingIdx], ...item };
            nextRows[existingIdx] = updated;
            upserted.push(updated);
            emitChange('UPDATE', table, updated, nextRows[existingIdx]);
          } else {
            const created = {
              id: item.id ?? generateId(),
              created_at: item.created_at ?? new Date().toISOString(),
              ...item,
            };
            nextRows.push(created);
            upserted.push(created);
            emitChange('INSERT', table, created);
          }
        });
        writeJson(getTableKey(table), nextRows);
        if (returnMode === 'single') {
          return { data: upserted[0] ?? null, error: upserted[0] ? null : { message: 'Registro não encontrado.' } };
        }
        if (returnMode === 'maybeSingle') {
          return { data: upserted[0] ?? null, error: null };
        }
        return { data: upserted, error: null };
      }

      if (operation === 'update') {
        const updatedRows: any[] = [];
        rows = rows.map((row) => {
          if (filters.every((fn) => fn(row))) {
            const next = { ...row, ...payload };
            updatedRows.push({ next, prev: row });
            return next;
          }
          return row;
        });
        writeJson(getTableKey(table), rows);
        updatedRows.forEach(({ next, prev }) => emitChange('UPDATE', table, next, prev));
        const resData = updatedRows.map((u) => u.next);
        if (returnMode === 'single') {
          return { data: resData[0] ?? null, error: resData[0] ? null : { message: 'Registro não encontrado.' } };
        }
        if (returnMode === 'maybeSingle') {
          return { data: resData[0] ?? null, error: null };
        }
        return { data: resData, error: null };
      }

      if (operation === 'delete') {
        const deleted: any[] = [];
        const remaining = rows.filter((row) => {
          const match = filters.every((fn) => fn(row));
          if (match) deleted.push(row);
          return !match;
        });
        writeJson(getTableKey(table), remaining);
        deleted.forEach((d) => emitChange('DELETE', table, null, d));
        return { data: deleted, error: null };
      }

      // SELECT
      let result = rows.filter((row) => filters.every((fn) => fn(row)));

      if (orderSpecs.length > 0) {
        result = [...result].sort((a, b) => {
          for (const { col, ascending } of orderSpecs) {
            const va = a?.[col];
            const vb = b?.[col];
            if (va == null && vb == null) continue;
            if (va == null) return ascending ? -1 : 1;
            if (vb == null) return ascending ? 1 : -1;
            if (va < vb) return ascending ? -1 : 1;
            if (va > vb) return ascending ? 1 : -1;
          }
          return 0;
        });
      }

      if (rangeSpec) {
        result = result.slice(rangeSpec.from, rangeSpec.to + 1);
      } else if (limitCount !== null) {
        result = result.slice(0, limitCount);
      }

      if (returnMode === 'single') {
        if (result.length === 0) {
          return { data: null, error: { message: 'Registro não encontrado.' } };
        }
        return { data: result[0], error: null };
      }
      if (returnMode === 'maybeSingle') {
        return { data: result[0] ?? null, error: null };
      }
      return { data: result, error: null };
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
        filters.push((row) => row?.[col] === val);
        return builder;
      },
      neq: (col: string, val: any) => {
        filters.push((row) => row?.[col] !== val);
        return builder;
      },
      is: (col: string, val: any) => {
        filters.push((row) => (val === null ? row?.[col] == null : row?.[col] === val));
        return builder;
      },
      in: (col: string, values: any[]) => {
        const set = new Set(values);
        filters.push((row) => set.has(row?.[col]));
        return builder;
      },
      lte: (col: string, val: any) => {
        filters.push((row) => row?.[col] != null && String(row[col]) <= String(val));
        return builder;
      },
      gte: (col: string, val: any) => {
        filters.push((row) => row?.[col] != null && String(row[col]) >= String(val));
        return builder;
      },
      ilike: (col: string, pattern: string) => {
        const clean = pattern.replace(/%/g, '').toLowerCase();
        filters.push((row) => String(row?.[col] ?? '').toLowerCase().includes(clean));
        return builder;
      },
      like: (col: string, pattern: string) => {
        const clean = pattern.replace(/%/g, '');
        filters.push((row) => String(row?.[col] ?? '').includes(clean));
        return builder;
      },
      or: (expr: string) => {
        const branches = splitTopLevelOr(expr);
        filters.push((row) => branches.some((b) => evalSinglePredicate(row, b)));
        return builder;
      },
      order: (col: string, opts?: { ascending?: boolean }) => {
        orderSpecs.push({ col, ascending: opts?.ascending !== false });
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
        const session = readJson<any>(SESSION_KEY, null);
        return { data: { session }, error: null };
      },
      onAuthStateChange: (callback: AuthCallback) => {
        authListeners.add(callback);
        return {
          data: {
            subscription: {
              unsubscribe: () => {
                authListeners.delete(callback);
              },
            },
          },
        };
      },
      signUp: async ({ email, password, options }: { email: string; password: string; options?: { data?: any } }) => {
        const normalizedEmail = email.trim().toLowerCase();
        const users = readJson<StoredAuthUser[]>(AUTH_USERS_KEY, []);
        if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
          return { data: { user: null, session: null }, error: { message: 'Este e-mail já está cadastrado.' } };
        }

        const userId = generateId();
        const meta = options?.data || {};
        const newUser: StoredAuthUser = {
          id: userId,
          email: normalizedEmail,
          password,
          user_metadata: meta,
        };
        writeJson(AUTH_USERS_KEY, [...users, newUser]);

        const profiles = readJson<any[]>(getTableKey('profiles'), []);
        const newProfile = {
          id: userId,
          email: normalizedEmail,
          full_name: meta.full_name || normalizedEmail.split('@')[0],
          role: meta.role || 'user',
          is_approved: meta.is_approved === true,
          status: 'Disponível',
          created_at: new Date().toISOString(),
        };
        writeJson(getTableKey('profiles'), [...profiles, newProfile]);

        const session = { user: { id: userId, email: normalizedEmail, user_metadata: meta } };
        writeJson(SESSION_KEY, session);
        return { data: { user: session.user, session }, error: null };
      },
      signInWithPassword: async ({ email, password }: { email: string; password: string }) => {
        const normalizedEmail = email.trim().toLowerCase();
        const users = readJson<StoredAuthUser[]>(AUTH_USERS_KEY, []);
        const userIndex = users.findIndex((u) => u.email.toLowerCase() === normalizedEmail);

        if (userIndex === -1) {
          return {
            data: { user: null, session: null },
            error: { message: 'E-mail ou senha inválidos. Cadastre-se ou use o acesso rápido.' },
          };
        }

        const user = users[userIndex];
        if (user.id === 'local-admin-hian' && !user.password) {
          users[userIndex] = { ...user, password };
          writeJson(AUTH_USERS_KEY, users);
        } else if (user.password !== password) {
          return {
            data: { user: null, session: null },
            error: { message: 'E-mail ou senha inválidos.' },
          };
        }

        const session = {
          user: { id: user.id, email: user.email, user_metadata: user.user_metadata },
        };
        writeJson(SESSION_KEY, session);
        emitAuth('SIGNED_IN', session);
        return { data: { user: session.user, session }, error: null };
      },
      signOut: async (_opts?: any) => {
        window.localStorage.removeItem(SESSION_KEY);
        emitAuth('SIGNED_OUT', null);
        return { error: null };
      },
      updateUser: async ({ password }: { password?: string }) => {
        const session = readJson<any>(SESSION_KEY, null);
        if (!session?.user?.id) {
          return { data: { user: null }, error: { message: 'Usuário não autenticado.' } };
        }
        if (password) {
          const users = readJson<StoredAuthUser[]>(AUTH_USERS_KEY, []);
          const next = users.map((u) => (u.id === session.user.id ? { ...u, password } : u));
          writeJson(AUTH_USERS_KEY, next);
        }
        return { data: { user: session.user }, error: null };
      },
    },
    from: (table: string) => createQueryBuilder(table),
    rpc: async (fnName: string, args: Record<string, any> = {}) => {
      if (fnName === 'approve_password_reset') {
        const { request_id } = args;
        const requests = readJson<any[]>(getTableKey('password_reset_requests'), []);
        const reqIdx = requests.findIndex((r) => r.id === request_id);
        if (reqIdx === -1) {
          return { data: null, error: { message: 'Solicitação de redefinição não encontrada.' } };
        }
        const req = requests[reqIdx];
        const users = readJson<StoredAuthUser[]>(AUTH_USERS_KEY, []);
        const nextUsers = users.map((u) => {
          if (u.email.toLowerCase() === String(req.email || '').toLowerCase() || u.id === req.user_id) {
            return { ...u, password: req.new_password_plain };
          }
          return u;
        });
        writeJson(AUTH_USERS_KEY, nextUsers);
        requests[reqIdx] = {
          ...req,
          status: 'approved',
          resolved_at: new Date().toISOString(),
        };
        writeJson(getTableKey('password_reset_requests'), requests);
        return { data: true, error: null };
      }
      return { data: null, error: null };
    },
    storage: {
      from: (bucket: string) => ({
        upload: async (path: string, file: File, _opts?: any) => {
          const fullKey = `${bucket}/${path}`;
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error('Falha ao ler arquivo.'));
            reader.readAsDataURL(file);
          });
          const files = readJson<Record<string, string>>(STORAGE_FILES_KEY, {});
          files[fullKey] = dataUrl;
          writeJson(STORAGE_FILES_KEY, files);
          return { data: { path }, error: null };
        },
        getPublicUrl: (path: string) => {
          const fullKey = `${bucket}/${path}`;
          const files = readJson<Record<string, string>>(STORAGE_FILES_KEY, {});
          return { data: { publicUrl: files[fullKey] || '' } };
        },
        remove: async (paths: string[]) => {
          const files = readJson<Record<string, string>>(STORAGE_FILES_KEY, {});
          paths.forEach((p) => {
            delete files[`${bucket}/${p}`];
          });
          writeJson(STORAGE_FILES_KEY, files);
          return { data: paths, error: null };
        },
      }),
    },
    channel: (name: string, opts?: any) => {
      const registered: Array<{ table: string; event: string; filter?: string; callback: (payload: any) => void }> = [];
      const presenceKey = opts?.config?.presence?.key || readJson<any>(SESSION_KEY, null)?.user?.id || 'local-user';
      if (!presenceTrackers.has(name)) {
        presenceTrackers.set(name, { presenceKey, state: {}, syncCallbacks: new Set() });
      }
      const tracker = presenceTrackers.get(name)!;

      const ch: any = {
        on: (type: string, filter: any, callback: (payload?: any) => void) => {
          if (type === 'presence' && filter?.event === 'sync') {
            tracker.syncCallbacks.add(() => callback());
          } else {
            const sub = { table: filter.table, event: filter.event || '*', filter: filter.filter, callback };
            registered.push(sub);
            realtimeChannels.add(sub);
          }
          return ch;
        },
        presenceState: () => tracker.state,
        track: async (meta: any) => {
          tracker.state[presenceKey] = [meta];
          tracker.syncCallbacks.forEach((cb) => {
            try {
              cb();
            } catch (err) {
              console.error('Presence sync error:', err);
            }
          });
          return 'ok';
        },
        subscribe: (cb?: (status: string) => void) => {
          if (cb) {
            setTimeout(() => cb('SUBSCRIBED'), 0);
          }
          return ch;
        },
        unsubscribe: () => {
          registered.forEach((sub) => realtimeChannels.delete(sub));
          tracker.syncCallbacks.clear();
          delete tracker.state[presenceKey];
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
      }
    },
  };
};
