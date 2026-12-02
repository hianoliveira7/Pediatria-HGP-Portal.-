import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  QueryConstraint,
  Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  db,
  OperationType,
  handleFirestoreError,
  convertFirestoreTimestamps,
  getStoredToken,
  refreshCurrentIdToken,
  signOutFirebase,
  subscribeFirebaseAuth,
  getCachedCurrentProfile,
  syncTeamDirectoryEntry,
  markPresenceOffline,
} from './firebase.ts';

type FilterSpec = {
  op: 'eq' | 'neq' | 'is' | 'in' | 'lte' | 'gte' | 'gt' | 'lt' | 'ilike' | 'like' | 'or';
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

const sanitizeDocId = (raw: string): string => {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_');
  if (!cleaned) {
    return typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `doc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }
  return cleaned.slice(0, 128);
};

const generateDocId = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
};

const makeFileDocId = (bucket: string, filePath: string): string => {
  const clean = String(filePath).replace(/\.\./g, '').replace(/^\/+/, '');
  const raw = `${bucket}__${clean}`.replace(/[^a-zA-Z0-9_-]/g, '_');
  if (raw.length <= 120) return raw;
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    hash = (hash * 31 + raw.charCodeAt(i)) >>> 0;
  }
  return `${raw.slice(0, 100)}_${hash.toString(36)}`;
};

const isCurrentUserAdmin = (): boolean => {
  const cached = getCachedCurrentProfile();
  if (cached && String(cached.role || '').toLowerCase() === 'admin') return true;
  const email = (auth.currentUser?.email || '').trim().toLowerCase();
  return email === 'hianoliveiraft@gmail.com';
};

const ALLOWED_FIELDS_BY_TABLE: Record<string, Set<string>> = {
  profiles: new Set([
    'id', 'uid', 'email', 'full_name', 'role', 'is_approved', 'avatar_url',
    'phone', 'professional_register', 'birth_date', 'specialty',
    'emergency_contact', 'status', 'status_updated_at', 'last_seen_at', 'created_at',
  ]),
  team_directory: new Set([
    'id', 'full_name', 'role', 'is_approved', 'avatar_url',
    'professional_register', 'specialty', 'status', 'status_updated_at',
    'last_seen_at', 'updated_at',
  ]),
  admissions: new Set([
    'id', 'patient_name', 'posto', 'leito', 'birth_date', 'age', 'height_cm', 'gender',
    'ims_score', 'mrc_score', 'is_vm', 'modo_ventilatorio', 'data_intubacao',
    'rima_labial', 'ett_number', 'has_cuff', 'other_device', 'diagnostico', 'comorbidades',
    'peso_ideal_estimado', 'vc_ideal_6ml', 'vc_ideal_7ml', 'vc_ideal_8ml',
    'created_by', 'creator_name', 'is_active', 'outcome_date', 'data_extubacao',
    'created_at', 'server_created_at', 'updated_at',
  ]),
  evolutions: new Set([
    'id', 'admission_id', 'created_by', 'posto', 'leito', 'turno', 'medico', 'enfermeiro',
    'is_sedated', 'rass', 'glasgow', 'nivel_independencia', 'ritmo_cardiaco', 'hemodinamica',
    'dvas', 'is_vm', 'is_vni', 'modo_vm', 'parametros_vm', 'tipo_via_aerea', 'outro_disp',
    'tqt_ar_ambiente', 'marcadores_resp', 'padrao_resp', 'spo2', 'esforco_resp',
    'ausculta_pulmonar', 'exames_imagem', 'raio_x', 'fss_score', 'ims_score', 'forca_muscular',
    'metas_motoras', 'metas_resp', 'obs_matutino', 'obs_vespertino', 'obs_noite',
    'tre_elegivel', 'data_tre', 'motivo_nao_tre', 'fim_vm', 'motivo_fim_vm',
    'falha_extubacao', 'data_falha_ext', 'motivo_falha_ext', 'houve_aspiracao', 'data_aspiracao',
    'desfecho_plantao', 'data_desfecho', 'condutas_motoras', 'condutas_resp',
    'nova_intubacao', 'motivo_nova_intubacao', 'is_reintubacao', 'motivo_reintubacao',
    'is_falha_extubacao_reint', 'created_at', 'server_created_at', 'updated_at',
  ]),
  announcements: new Set([
    'id', 'title', 'message', 'priority', 'active', 'created_at', 'updated_at',
  ]),
  roster: new Set([
    'id', 'month_year', 'date', 'period', 'staff', 'created_at', 'updated_at',
  ]),
  documents: new Set([
    'id', 'title', 'folder_name', 'file_path', 'category', 'created_at',
  ]),
  user_tasks: new Set([
    'id', 'sender_id', 'sender_name', 'sender_role', 'recipient_id',
    'patient_name', 'message', 'is_read', 'created_at', 'updated_at',
  ]),
  chat_messages: new Set([
    'id', 'sender_id', 'sender_name', 'message', 'created_at',
  ]),
  private_messages: new Set([
    'id', 'sender_id', 'recipient_id', 'message', 'is_read', 'created_at',
  ]),
  staff_catalog: new Set(['id', 'name', 'type', 'created_at']),
  conducts: new Set(['id', 'name', 'type', 'created_at']),
  goals: new Set(['id', 'name', 'type', 'created_at']),
  sheet_config: new Set(['id', 'category', 'label']),
  password_reset_requests: new Set([
    'id', 'user_id', 'email', 'full_name', 'new_password_plain', 'status', 'created_at', 'resolved_at',
  ]),
  icu_care_units: new Set([
    'id', 'name', 'bed_range', 'bed_count', 'census_reference_shift',
    'census_reference_hour', 'census_consolidation_mode', 'is_active', 'created_at', 'updated_at',
  ]),
  icu_indicator_permissions: new Set([
    'user_id', 'indicator_role', 'updated_by_id', 'updated_by_name', 'updated_at',
  ]),
  icu_indicator_shifts: new Set([
    'id', 'professional_id', 'professional_name', 'unit_id', 'unit_name',
    'shift_date', 'shift_type', 'status',
    'patients_hospitalized', 'patients_on_mv', 'patients_intubated_tot',
    'patients_tracheostomized', 'respiratory_conducts', 'patients_tqt_off_mv',
    'patients_oxygen_therapy', 'patients_niv', 'patients_weaning_eligible',
    'patients_sbt_performed', 'patients_sbt_failed', 'extubations_planned',
    'extubations_medical_decision', 'extubations_unplanned', 'reintubations_under_48h',
    'eligible_extubations_48h_completed', 'extubations_48h_pending_followup',
    'tqt_returned_mv_under_72h', 'tqt_weanings_72h_completed',
    'tqt_weanings_72h_pending_followup', 'mobilization_indicated',
    'mobilized_out_of_bed', 'sat_in_bed_above_45', 'sat_in_armchair',
    'ambulated', 'therapeutic_walk', 'resistance_or_cycle_exercises',
    'submitted_at', 'validated_at', 'validated_by_id', 'validated_by_name',
    'return_justification', 'correction_requested_at', 'correction_requested_reason',
    'created_at', 'updated_at',
  ]),
  icu_indicator_audit_logs: new Set([
    'id', 'shift_id', 'action', 'actor_id', 'actor_name', 'actor_role',
    'previous_status', 'new_status', 'details', 'justification', 'snapshot_json', 'created_at',
  ]),
};

const INT_FIELDS = new Set([
  'ims_score', 'mrc_score', 'glasgow', 'fss_score', 'forca_muscular', 'bed_count',
  'patients_hospitalized', 'patients_on_mv', 'patients_intubated_tot',
  'patients_tracheostomized', 'respiratory_conducts', 'patients_tqt_off_mv',
  'patients_oxygen_therapy', 'patients_niv', 'patients_weaning_eligible',
  'patients_sbt_performed', 'patients_sbt_failed', 'extubations_planned',
  'extubations_medical_decision', 'extubations_unplanned', 'reintubations_under_48h',
  'eligible_extubations_48h_completed', 'extubations_48h_pending_followup',
  'tqt_returned_mv_under_72h', 'tqt_weanings_72h_completed',
  'tqt_weanings_72h_pending_followup', 'mobilization_indicated',
  'mobilized_out_of_bed', 'sat_in_bed_above_45', 'sat_in_armchair',
  'ambulated', 'therapeutic_walk', 'resistance_or_cycle_exercises',
]);

const FLOAT_FIELDS = new Set([
  'height_cm', 'rima_labial', 'ett_number', 'peso_ideal_estimado',
  'vc_ideal_6ml', 'vc_ideal_7ml', 'vc_ideal_8ml',
]);

const sanitizeForTable = (table: string, raw: Record<string, any>): Record<string, any> => {
  const allowed = ALLOWED_FIELDS_BY_TABLE[table];
  const out: Record<string, any> = {};
  for (const [key, val] of Object.entries(raw || {})) {
    if (val === undefined) continue;
    if (allowed && !allowed.has(key)) continue;
    if (INT_FIELDS.has(key)) {
      if (val === null || val === '') {
        out[key] = null;
      } else {
        const n = Number(val);
        out[key] = Number.isFinite(n) ? Math.round(n) : null;
      }
      continue;
    }
    if (FLOAT_FIELDS.has(key)) {
      if (val === null || val === '') {
        out[key] = null;
      } else {
        const n = Number(val);
        out[key] = Number.isFinite(n) ? n : null;
      }
      continue;
    }
    out[key] = val;
  }
  return out;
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

const likePatternToRegex = (pattern: string, caseInsensitive: boolean): RegExp => {
  const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.');
  return new RegExp(`^${escaped}$`, caseInsensitive ? 'i' : '');
};

const evaluateOrPredicate = (row: any, expr: string): boolean => {
  const trimmed = expr.trim();
  if (trimmed.startsWith('and(') && trimmed.endsWith(')')) {
    const inner = trimmed.slice(4, -1);
    return splitTopLevelOr(inner).every((sub) => evaluateOrPredicate(row, sub));
  }
  if (trimmed.startsWith('or(') && trimmed.endsWith(')')) {
    const inner = trimmed.slice(3, -1);
    return splitTopLevelOr(inner).some((sub) => evaluateOrPredicate(row, sub));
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
  const cell = row?.[col];

  switch (op) {
    case 'eq':
      return String(cell ?? '') === valRaw;
    case 'neq':
      return String(cell ?? '') !== valRaw;
    case 'is':
      if (valRaw === 'null') return cell === null || cell === undefined;
      if (valRaw === 'true') return cell === true;
      if (valRaw === 'false') return cell === false;
      return cell === valRaw;
    case 'gte':
      return cell !== null && cell !== undefined && String(cell) >= valRaw;
    case 'lte':
      return cell !== null && cell !== undefined && String(cell) <= valRaw;
    case 'gt':
      return cell !== null && cell !== undefined && String(cell) > valRaw;
    case 'lt':
      return cell !== null && cell !== undefined && String(cell) < valRaw;
    case 'ilike':
      return likePatternToRegex(valRaw.includes('%') ? valRaw : `%${valRaw}%`, true).test(String(cell ?? ''));
    case 'like':
      return likePatternToRegex(valRaw.includes('%') ? valRaw : `%${valRaw}%`, false).test(String(cell ?? ''));
    default:
      return true;
  }
};

const matchesFilters = (row: any, filters: FilterSpec[]): boolean => {
  return filters.every((f) => {
    if (f.op === 'or' && typeof f.val === 'string') {
      return splitTopLevelOr(f.val).some((branch) => evaluateOrPredicate(row, branch));
    }
    if (!f.col) return true;
    const cell = row?.[f.col];
    switch (f.op) {
      case 'eq':
        return cell === f.val || (cell !== null && cell !== undefined && String(cell) === String(f.val));
      case 'neq':
        return cell !== f.val && String(cell ?? '') !== String(f.val ?? '');
      case 'is':
        if (f.val === null || f.val === 'null') return cell === null || cell === undefined;
        return cell === f.val;
      case 'in':
        return Array.isArray(f.val) && f.val.some((v) => cell === v || String(cell ?? '') === String(v));
      case 'lte':
        return cell !== null && cell !== undefined && String(cell) <= String(f.val);
      case 'gte':
        return cell !== null && cell !== undefined && String(cell) >= String(f.val);
      case 'gt':
        return cell !== null && cell !== undefined && String(cell) > String(f.val);
      case 'lt':
        return cell !== null && cell !== undefined && String(cell) < String(f.val);
      case 'ilike': {
        const p = String(f.val ?? '');
        return likePatternToRegex(p.includes('%') ? p : `%${p}%`, true).test(String(cell ?? ''));
      }
      case 'like': {
        const p = String(f.val ?? '');
        return likePatternToRegex(p.includes('%') ? p : `%${p}%`, false).test(String(cell ?? ''));
      }
      default:
        return true;
    }
  });
};

const sortRows = (rows: any[], orders: Array<{ col: string; ascending: boolean }>): any[] => {
  if (!orders.length) return rows;
  return [...rows].sort((a, b) => {
    for (const o of orders) {
      const va = a?.[o.col];
      const vb = b?.[o.col];
      if (va === vb) continue;
      if (va === null || va === undefined) return o.ascending ? 1 : -1;
      if (vb === null || vb === undefined) return o.ascending ? -1 : 1;
      let cmp = 0;
      if (typeof va === 'number' && typeof vb === 'number') {
        cmp = va - vb;
      } else if (typeof va === 'boolean' && typeof vb === 'boolean') {
        cmp = Number(va) - Number(vb);
      } else {
        cmp = String(va).localeCompare(String(vb));
      }
      if (cmp !== 0) return o.ascending ? cmp : -cmp;
    }
    return 0;
  });
};

const matchRealtimeFilterStr = (filter: string | undefined, row: any): boolean => {
  if (!filter) return true;
  const eqIdx = filter.indexOf('=eq.');
  if (eqIdx > 0) {
    const col = filter.slice(0, eqIdx);
    const val = filter.slice(eqIdx + 4);
    return String(row?.[col] ?? '') === val;
  }
  return true;
};

const compressAvatarImage = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSize = 320;
        let width = img.width;
        let height = img.height;
        if (width > height && width > maxSize) {
          height = Math.round((height * maxSize) / width);
          width = maxSize;
        } else if (height > maxSize) {
          width = Math.round((width * maxSize) / height);
          height = maxSize;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Falha ao processar imagem de avatar.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error('Arquivo de imagem inválido.'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Falha ao ler arquivo de imagem.'));
    reader.readAsDataURL(file);
  });
};

export const resolveStoredDocumentBlobUrl = async (filePath: string): Promise<string> => {
  if (!filePath || !filePath.startsWith('firestore-file://')) {
    return filePath;
  }
  const withoutScheme = filePath.slice('firestore-file://'.length);
  const slashIdx = withoutScheme.indexOf('/');
  if (slashIdx <= 0) {
    throw new Error('Caminho de documento inválido.');
  }
  const bucket = withoutScheme.slice(0, slashIdx);
  const cleanPath = withoutScheme.slice(slashIdx + 1);
  const fileId = makeFileDocId(bucket, cleanPath);
  const docPath = `uploaded_files/${fileId}`;

  let headerSnap;
  try {
    headerSnap = await getDoc(doc(db, 'uploaded_files', fileId));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }

  if (!headerSnap.exists()) {
    throw new Error('Arquivo não encontrado no armazenamento.');
  }

  const header = headerSnap.data();
  let base64 = String(header.data_base64 || '');

  if (!base64 && Number(header.total_chunks || 0) > 0) {
    const chunksPath = `uploaded_files/${fileId}/chunks`;
    let chunksSnap;
    try {
      chunksSnap = await getDocs(collection(db, 'uploaded_files', fileId, 'chunks'));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, chunksPath);
    }
    const ordered = chunksSnap.docs
      .map((d) => d.data())
      .sort((a, b) => Number(a.index) - Number(b.index));
    base64 = ordered.map((c) => String(c.data || '')).join('');
  }

  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: header.content_type || 'application/pdf' });
  return URL.createObjectURL(blob);
};

export const createFirestoreClient = () => {
  const activeChannelUnsubscribers = new Map<any, Unsubscribe[]>();
  const presenceSyncCallbacks = new Set<() => void>();
  let presenceStateMap: Record<string, any[]> = {};
  const rawPresenceEntries = new Map<string, { lastSeenMs: number; iso: string }>();
  let serverClockOffsetMs = 0;
  let presenceTimer: ReturnType<typeof setInterval> | null = null;
  let presenceSweepTimer: ReturnType<typeof setInterval> | null = null;
  let presenceUnsubs: Unsubscribe[] = [];
  let presenceListenersAttached = false;

  const PRESENCE_HEARTBEAT_MS = 20_000;
  const PRESENCE_TTL_MS = 75_000;

  const notifyPresenceCallbacks = () => {
    presenceSyncCallbacks.forEach((cb) => {
      try {
        cb();
      } catch (err) {
        console.error('Presence callback error:', err);
      }
    });
  };

  const recomputePresenceState = (forceNotify = false) => {
    const nowApprox = Date.now() + serverClockOffsetMs;
    const cutoff = nowApprox - PRESENCE_TTL_MS;
    const nextMap: Record<string, any[]> = {};

    rawPresenceEntries.forEach((entry, docId) => {
      if (entry.lastSeenMs >= cutoff) {
        nextMap[docId] = [{ online_at: entry.iso }];
      }
    });

    const uid = auth.currentUser?.uid;
    if (uid && !nextMap[uid]) {
      nextMap[uid] = [{ online_at: new Date().toISOString() }];
    }

    const prevKeys = Object.keys(presenceStateMap).sort();
    const nextKeys = Object.keys(nextMap).sort();
    const changed =
      forceNotify ||
      prevKeys.length !== nextKeys.length ||
      prevKeys.some((k, idx) => k !== nextKeys[idx]);

    presenceStateMap = nextMap;
    if (changed) {
      notifyPresenceCallbacks();
    }
  };

  const updatePresenceMap = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    try {
      await updateDoc(doc(db, 'profiles', uid), { last_seen_at: serverTimestamp() });
      await setDoc(
        doc(db, 'team_directory', uid),
        { last_seen_at: serverTimestamp(), updated_at: serverTimestamp() },
        { merge: true }
      );
    } catch {
      // Ignore heartbeat transient errors if user just signed out
    }
  };

  const handleVisibilityOrFocus = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      void updatePresenceMap();
      recomputePresenceState();
    }
  };

  const handlePageUnload = () => {
    void markPresenceOffline(true);
  };

  const ensurePresenceSubscription = () => {
    if (presenceUnsubs.length > 0 || !auth.currentUser) return;

    const q = query(collection(db, 'team_directory'), where('is_approved', '==', true));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const uid = auth.currentUser?.uid;
        rawPresenceEntries.clear();
        snapshot.docs.forEach((d) => {
          const data = convertFirestoreTimestamps(d.data());
          if (!data.last_seen_at) return;
          const ms = new Date(data.last_seen_at).getTime();
          if (!Number.isFinite(ms)) return;
          if (d.id === uid && !d.metadata.hasPendingWrites) {
            const estimatedOffset = ms - Date.now();
            if (Math.abs(estimatedOffset) < 24 * 60 * 60 * 1000) {
              serverClockOffsetMs = estimatedOffset;
            }
          }
          rawPresenceEntries.set(d.id, { lastSeenMs: ms, iso: String(data.last_seen_at) });
        });
        recomputePresenceState(true);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'team_directory');
      }
    );
    presenceUnsubs.push(unsub);
    void updatePresenceMap();
    presenceTimer = setInterval(() => {
      void updatePresenceMap();
    }, PRESENCE_HEARTBEAT_MS);
    presenceSweepTimer = setInterval(() => {
      recomputePresenceState(false);
    }, 5_000);

    if (typeof window !== 'undefined' && typeof document !== 'undefined' && !presenceListenersAttached) {
      document.addEventListener('visibilitychange', handleVisibilityOrFocus);
      window.addEventListener('focus', handleVisibilityOrFocus);
      window.addEventListener('pagehide', handlePageUnload);
      window.addEventListener('beforeunload', handlePageUnload);
      presenceListenersAttached = true;
    }
  };

  const stopPresenceIfUnused = () => {
    if (presenceSyncCallbacks.size === 0) {
      presenceUnsubs.forEach((u) => u());
      presenceUnsubs = [];
      if (presenceTimer) {
        clearInterval(presenceTimer);
        presenceTimer = null;
      }
      if (presenceSweepTimer) {
        clearInterval(presenceSweepTimer);
        presenceSweepTimer = null;
      }
      if (typeof window !== 'undefined' && typeof document !== 'undefined' && presenceListenersAttached) {
        document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
        window.removeEventListener('focus', handleVisibilityOrFocus);
        window.removeEventListener('pagehide', handlePageUnload);
        window.removeEventListener('beforeunload', handlePageUnload);
        presenceListenersAttached = false;
      }
      rawPresenceEntries.clear();
      presenceStateMap = {};
      serverClockOffsetMs = 0;
    }
  };

  const resolveCollectionForSelect = (table: string, filters: FilterSpec[]): string => {
    if (table === 'profiles') {
      const idOrUidFilter = filters.find(
        (f) => f.op === 'eq' && (f.col === 'id' || f.col === 'uid') && f.val
      );
      if (idOrUidFilter) return 'profiles';
      return isCurrentUserAdmin() ? 'profiles' : 'team_directory';
    }
    return table;
  };

  const fetchCollectionRows = async (table: string, filters: FilterSpec[]): Promise<any[]> => {
    const targetCollection = resolveCollectionForSelect(table, filters);
    const uid = auth.currentUser?.uid;

    const docIdKey = targetCollection === 'icu_indicator_permissions' ? 'user_id' : 'id';
    const idFilter = filters.find(
      (f) =>
        f.op === 'eq' &&
        (f.col === docIdKey || ((targetCollection === 'profiles' || targetCollection === 'team_directory') && f.col === 'uid')) &&
        f.val
    );

    if (idFilter && /^[a-zA-Z0-9_-]+$/.test(String(idFilter.val))) {
      const docId = String(idFilter.val);
      const docPath = `${targetCollection}/${docId}`;
      try {
        const snap = await getDoc(doc(db, targetCollection, docId));
        if (snap.exists()) {
          return [convertFirestoreTimestamps({ ...snap.data(), [docIdKey]: snap.id })];
        }
        if (targetCollection === 'profiles' || targetCollection === 'team_directory') {
          return [];
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, docPath);
      }
    }

    if (table === 'private_messages') {
      if (!uid) return [];
      const [sentSnap, receivedSnap] = await Promise.all([
        getDocs(query(collection(db, 'private_messages'), where('sender_id', '==', uid))).catch((e) =>
          handleFirestoreError(e, OperationType.LIST, 'private_messages')
        ),
        getDocs(query(collection(db, 'private_messages'), where('recipient_id', '==', uid))).catch((e) =>
          handleFirestoreError(e, OperationType.LIST, 'private_messages')
        ),
      ]);
      const merged = new Map<string, any>();
      sentSnap.docs.forEach((d) => merged.set(d.id, convertFirestoreTimestamps({ ...d.data(), id: d.id })));
      receivedSnap.docs.forEach((d) => merged.set(d.id, convertFirestoreTimestamps({ ...d.data(), id: d.id })));
      return Array.from(merged.values());
    }

    const constraints: QueryConstraint[] = [];

    if (targetCollection === 'team_directory') {
      constraints.push(where('is_approved', '==', true));
    } else if (table === 'announcements' && !isCurrentUserAdmin()) {
      constraints.push(where('active', '==', true));
    } else if (table === 'user_tasks') {
      const recipFilter = filters.find((f) => f.op === 'eq' && f.col === 'recipient_id' && f.val);
      const senderFilter = filters.find((f) => f.op === 'eq' && f.col === 'sender_id' && f.val);
      if (recipFilter) {
        constraints.push(where('recipient_id', '==', String(recipFilter.val)));
      } else if (senderFilter) {
        constraints.push(where('sender_id', '==', String(senderFilter.val)));
      } else if (!isCurrentUserAdmin() && uid) {
        constraints.push(where('recipient_id', '==', uid));
      }
    } else {
      // Push simple eq filters that align with indexed fields
      for (const f of filters) {
        if (f.op === 'eq' && f.col && f.val !== undefined && f.val !== null) {
          constraints.push(where(f.col, '==', f.val));
          break;
        }
      }
    }

    const q = constraints.length > 0
      ? query(collection(db, targetCollection), ...constraints)
      : collection(db, targetCollection);

    try {
      const snap = await getDocs(q);
      return snap.docs.map((d) => convertFirestoreTimestamps({ ...d.data(), id: d.id }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, targetCollection);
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
      const uid = auth.currentUser?.uid || null;

      if (operation === 'select') {
        const rawRows = await fetchCollectionRows(table, filters);
        let filtered = rawRows.filter((r) => matchesFilters(r, filters));
        filtered = sortRows(filtered, orders);
        if (rangeSpec) {
          filtered = filtered.slice(rangeSpec.from, rangeSpec.to + 1);
        } else if (typeof limitCount === 'number' && limitCount > 0) {
          filtered = filtered.slice(0, limitCount);
        }
        if (returnMode === 'single') {
          if (filtered.length === 0) {
            return {
              data: null,
              error: { message: 'Registro não encontrado.', code: 'PGRST116' },
            };
          }
          return { data: filtered[0], error: null };
        }
        if (returnMode === 'maybeSingle') {
          return { data: filtered[0] ?? null, error: null };
        }
        return { data: filtered, error: null };
      }

      if (operation === 'insert') {
        const items = Array.isArray(payload) ? payload : [payload];
        const inserted: any[] = [];

        for (const rawItem of items) {
          const item = { ...rawItem };
          const idKey = table === 'icu_indicator_permissions' ? 'user_id' : 'id';
          const docId = item[idKey] ? sanitizeDocId(String(item[idKey])) : generateDocId();

          const clean = sanitizeForTable(table, item);
          if (table === 'icu_indicator_permissions') {
            clean.user_id = docId;
            clean.updated_at = serverTimestamp();
          } else {
            clean.id = docId;
          }

          if (table === 'admissions' || table === 'evolutions') {
            clean.created_at = item.created_at || new Date().toISOString();
            clean.server_created_at = serverTimestamp();
            clean.updated_at = serverTimestamp();
            if (!clean.created_by && uid) clean.created_by = uid;
            if (table === 'admissions' && clean.is_active === undefined) clean.is_active = true;
          } else if (table === 'sheet_config') {
            // sheet_config has no created_at column
          } else {
            clean.created_at = serverTimestamp();
            if (table === 'icu_care_units' || table === 'icu_indicator_shifts') {
              clean.updated_at = serverTimestamp();
            }
          }

          if (table === 'chat_messages') {
            clean.sender_id = uid || clean.sender_id;
          } else if (table === 'private_messages') {
            clean.sender_id = uid || clean.sender_id;
            if (clean.is_read === undefined) clean.is_read = false;
          } else if (table === 'user_tasks') {
            if (clean.is_read === undefined) clean.is_read = false;
            if (clean.sender_id === undefined) clean.sender_id = uid;
          } else if (table === 'announcements') {
            if (clean.active === undefined) clean.active = true;
            if (!clean.priority) clean.priority = 'media';
          } else if (table === 'documents') {
            if (!clean.folder_name) clean.folder_name = 'Geral';
          } else if (table === 'password_reset_requests') {
            if (!clean.status) clean.status = 'pending';
          } else if (table === 'icu_indicator_audit_logs') {
            clean.actor_id = uid || clean.actor_id;
            if (clean.snapshot_json && typeof clean.snapshot_json === 'object') {
              clean.snapshot_json = convertFirestoreTimestamps(clean.snapshot_json);
            }
          }

          const docPath = `${table}/${docId}`;
          try {
            await setDoc(doc(db, table, docId), clean);
            const snap = await getDoc(doc(db, table, docId));
            inserted.push(snap.exists() ? convertFirestoreTimestamps({ ...snap.data(), id: snap.id }) : { ...item, id: docId });
          } catch (error) {
            handleFirestoreError(error, OperationType.CREATE, docPath);
          }
        }

        if (returnMode === 'single' || returnMode === 'maybeSingle') {
          return { data: inserted[0] ?? null, error: null };
        }
        return { data: inserted, error: null };
      }

      if (operation === 'upsert') {
        const items = Array.isArray(payload) ? payload : [payload];
        const results: any[] = [];
        const conflictKey = upsertOnConflict || 'id';

        for (const rawItem of items) {
          const item = { ...rawItem };
          const docId = item[conflictKey] ? sanitizeDocId(String(item[conflictKey])) : generateDocId();
          const docRef = doc(db, table, docId);
          const docPath = `${table}/${docId}`;

          let existingSnap;
          try {
            existingSnap = await getDoc(docRef);
          } catch (error) {
            handleFirestoreError(error, OperationType.GET, docPath);
          }

          const clean = sanitizeForTable(table, item);
          if (conflictKey === 'user_id') {
            clean.user_id = docId;
          } else {
            clean.id = docId;
          }

          if (existingSnap.exists()) {
            delete clean.created_at;
            delete clean.server_created_at;
            if (
              table === 'icu_care_units' ||
              table === 'icu_indicator_permissions' ||
              table === 'icu_indicator_shifts' ||
              table === 'admissions' ||
              table === 'evolutions' ||
              table === 'team_directory'
            ) {
              clean.updated_at = serverTimestamp();
            }
            try {
              await updateDoc(docRef, clean);
              const fresh = await getDoc(docRef);
              results.push(convertFirestoreTimestamps({ ...fresh.data(), id: fresh.id }));
            } catch (error) {
              handleFirestoreError(error, OperationType.UPDATE, docPath);
            }
          } else {
            if (table === 'icu_care_units' || table === 'icu_indicator_shifts') {
              clean.created_at = serverTimestamp();
              clean.updated_at = serverTimestamp();
            } else if (table === 'icu_indicator_permissions') {
              clean.updated_at = serverTimestamp();
            } else if (table === 'admissions' || table === 'evolutions') {
              clean.created_at = item.created_at || new Date().toISOString();
              clean.server_created_at = serverTimestamp();
              clean.updated_at = serverTimestamp();
            } else if (table !== 'sheet_config') {
              clean.created_at = serverTimestamp();
            }
            try {
              await setDoc(docRef, clean);
              const fresh = await getDoc(docRef);
              results.push(convertFirestoreTimestamps({ ...fresh.data(), id: fresh.id }));
            } catch (error) {
              handleFirestoreError(error, OperationType.CREATE, docPath);
            }
          }
        }

        if (returnMode === 'single' || returnMode === 'maybeSingle') {
          return { data: results[0] ?? null, error: null };
        }
        return { data: results, error: null };
      }

      if (operation === 'update') {
        const targets = (await fetchCollectionRows(table, filters)).filter((r) => matchesFilters(r, filters));
        const updatedRows: any[] = [];

        const cleanBase = sanitizeForTable(table, payload || {});
        delete cleanBase.id;
        delete cleanBase.uid;
        delete cleanBase.created_at;
        delete cleanBase.server_created_at;

        if (table === 'profiles') {
          if (cleanBase.status !== undefined) {
            cleanBase.status_updated_at = serverTimestamp();
          }
          cleanBase.last_seen_at = serverTimestamp();
        } else if (
          table === 'admissions' ||
          table === 'evolutions' ||
          table === 'announcements' ||
          table === 'roster' ||
          table === 'user_tasks' ||
          table === 'icu_care_units' ||
          table === 'icu_indicator_permissions' ||
          table === 'icu_indicator_shifts'
        ) {
          cleanBase.updated_at = serverTimestamp();
        }

        if (targets.length === 0) {
          const hasIdFilter = filters.some((f) => f.op === 'eq' && (f.col === 'id' || f.col === 'user_id' || f.col === 'uid'));
          if (hasIdFilter || returnMode === 'single') {
            return { data: null, error: { message: 'Registro não encontrado para atualização.', code: 'PGRST116' } };
          }
          return { data: [], error: null };
        }

        for (const row of targets) {
          const docId = String(row.id || row.user_id);
          const docPath = `${table}/${docId}`;
          let rowPayload: Record<string, any> = { ...cleanBase };

          let rawAdmissionSnapshot: Record<string, any> | null = null;
          if (table === 'admissions') {
            try {
              const rawSnap = await getDoc(doc(db, table, docId));
              if (rawSnap.exists()) {
                const rawData = rawSnap.data() || {};
                rawAdmissionSnapshot = rawData;
                const allowedKeys = ALLOWED_FIELDS_BY_TABLE.admissions;
                for (const k of Object.keys(rawData)) {
                  if (!allowedKeys.has(k) && !(k in rowPayload)) {
                    rowPayload[k] = deleteField();
                  }
                }
                if (rawData.id !== docId) {
                  rowPayload.id = docId;
                }
                const hasValidServerCreatedAt =
                  rawData.server_created_at instanceof Timestamp ||
                  typeof rawData.server_created_at?.toDate === 'function';
                if (!hasValidServerCreatedAt) {
                  rowPayload.server_created_at = serverTimestamp();
                }

                let resolvedCreatedAt = rawData.created_at;
                if (resolvedCreatedAt instanceof Timestamp || typeof resolvedCreatedAt?.toDate === 'function') {
                  resolvedCreatedAt = resolvedCreatedAt.toDate().toISOString();
                } else if (resolvedCreatedAt !== undefined && resolvedCreatedAt !== null && typeof resolvedCreatedAt !== 'string') {
                  resolvedCreatedAt = String(resolvedCreatedAt);
                }
                if (typeof resolvedCreatedAt !== 'string' || resolvedCreatedAt.trim().length < 8) {
                  resolvedCreatedAt = new Date().toISOString();
                } else if (resolvedCreatedAt.length > 64) {
                  resolvedCreatedAt = resolvedCreatedAt.slice(0, 64);
                }
                if (resolvedCreatedAt !== rawData.created_at) {
                  rowPayload.created_at = resolvedCreatedAt;
                }

                const requiredStrFallbacks: Record<string, { max: number; fallback: string }> = {
                  patient_name: { max: 200, fallback: 'Paciente' },
                  posto: { max: 20, fallback: 'A' },
                  leito: { max: 20, fallback: '1' },
                };
                for (const [reqKey, cfg] of Object.entries(requiredStrFallbacks)) {
                  const candidate = reqKey in rowPayload ? rowPayload[reqKey] : rawData[reqKey];
                  let strVal = candidate === undefined || candidate === null ? '' : String(candidate).trim();
                  if (!strVal) strVal = cfg.fallback;
                  if (strVal.length > cfg.max) strVal = strVal.slice(0, cfg.max);
                  if (reqKey in rowPayload || strVal !== rawData[reqKey]) {
                    rowPayload[reqKey] = strVal;
                  }
                }

                const optStrMaxLengths: Record<string, number> = {
                  birth_date: 40,
                  age: 60,
                  gender: 40,
                  modo_ventilatorio: 80,
                  data_intubacao: 64,
                  other_device: 120,
                  diagnostico: 3000,
                  comorbidades: 3000,
                  created_by: 128,
                  creator_name: 150,
                  outcome_date: 64,
                  data_extubacao: 64,
                };
                for (const [strField, maxLen] of Object.entries(optStrMaxLengths)) {
                  if (strField in rowPayload) {
                    const pv = rowPayload[strField];
                    if (pv !== null && pv !== undefined) {
                      const s = typeof pv?.toDate === 'function' ? pv.toDate().toISOString() : String(pv);
                      rowPayload[strField] = s.length > maxLen ? s.slice(0, maxLen) : s;
                    }
                    continue;
                  }
                  const v = rawData[strField];
                  if (v === undefined || v === null) continue;
                  if (v instanceof Timestamp || typeof v?.toDate === 'function') {
                    rowPayload[strField] = v.toDate().toISOString().slice(0, maxLen);
                  } else if (typeof v !== 'string') {
                    rowPayload[strField] = String(v).slice(0, maxLen);
                  } else if (v.length > maxLen) {
                    rowPayload[strField] = v.slice(0, maxLen);
                  }
                }

                for (const boolField of ['is_vm', 'has_cuff']) {
                  if (boolField in rowPayload) {
                    const pv = rowPayload[boolField];
                    if (pv !== null && pv !== undefined && typeof pv !== 'boolean') {
                      rowPayload[boolField] = Boolean(pv);
                    }
                    continue;
                  }
                  const v = rawData[boolField];
                  if (v === undefined || v === null || typeof v === 'boolean') continue;
                  if (typeof v === 'string') {
                    const normalized = v.trim().toLowerCase();
                    if (normalized === '') rowPayload[boolField] = null;
                    else if (normalized === 'true' || normalized === 'sim' || normalized === '1') rowPayload[boolField] = true;
                    else if (normalized === 'false' || normalized === 'nao' || normalized === 'não' || normalized === '0') rowPayload[boolField] = false;
                    else rowPayload[boolField] = Boolean(v);
                  } else if (typeof v === 'number') {
                    rowPayload[boolField] = v !== 0;
                  } else {
                    rowPayload[boolField] = null;
                  }
                }

                for (const intField of ['ims_score', 'mrc_score']) {
                  if (intField in rowPayload) continue;
                  const v = rawData[intField];
                  if (v === undefined || v === null) continue;
                  if (typeof v === 'string' && v.trim() === '') {
                    rowPayload[intField] = null;
                  } else if (typeof v !== 'number' || !Number.isInteger(v)) {
                    const n = Number(v);
                    rowPayload[intField] = Number.isFinite(n) ? Math.round(n) : null;
                  }
                }

                for (const numField of ['height_cm', 'rima_labial', 'ett_number', 'peso_ideal_estimado', 'vc_ideal_6ml', 'vc_ideal_7ml', 'vc_ideal_8ml']) {
                  if (numField in rowPayload) continue;
                  const v = rawData[numField];
                  if (v === undefined || v === null) continue;
                  if (typeof v === 'string' && v.trim() === '') {
                    rowPayload[numField] = null;
                  } else if (typeof v !== 'number' || !Number.isFinite(v)) {
                    const n = Number(v);
                    rowPayload[numField] = Number.isFinite(n) ? n : null;
                  }
                }

                if (!('is_active' in rowPayload) && typeof rawData.is_active !== 'boolean') {
                  rowPayload.is_active = Boolean(rawData.is_active ?? true);
                }
              }
            } catch (preReadErr) {
              console.warn('Admission pre-read normalization skipped:', preReadErr);
            }
          }

          try {
            await updateDoc(doc(db, table, docId), rowPayload);
            const freshSnap = await getDoc(doc(db, table, docId));
            const converted = convertFirestoreTimestamps({ ...freshSnap.data(), id: freshSnap.id });
            updatedRows.push(converted);

            if (table === 'profiles') {
              if (converted.is_approved === true || converted.role === 'admin') {
                await syncTeamDirectoryEntry(converted).catch(() => {});
              } else {
                await deleteDoc(doc(db, 'team_directory', docId)).catch(() => {});
              }
            }
          } catch (error) {
            if (table === 'admissions') {
              const mergedShape: Record<string, any> = { ...(rawAdmissionSnapshot || {}), ...rowPayload };
              const fieldTypes = Object.fromEntries(
                Object.entries(mergedShape).map(([k, v]) => [
                  k,
                  v === null
                    ? 'null'
                    : v instanceof Timestamp
                      ? 'Timestamp'
                      : typeof v === 'string'
                        ? `string(${v.length})`
                        : typeof v,
                ])
              );
              console.error('Admission update diagnostics (PII-free):', {
                docPath,
                updatedKeys: Object.keys(rowPayload),
                rawHasId: rawAdmissionSnapshot ? 'id' in rawAdmissionSnapshot : null,
                rawIdType: rawAdmissionSnapshot ? typeof rawAdmissionSnapshot.id : null,
                rawIdMatchesDocId: rawAdmissionSnapshot ? rawAdmissionSnapshot.id === docId : null,
                fieldTypes,
              });
            }
            handleFirestoreError(error, OperationType.UPDATE, docPath);
          }
        }

        if (returnMode === 'single') {
          if (updatedRows.length === 0) {
            return { data: null, error: { message: 'Registro não encontrado.', code: 'PGRST116' } };
          }
          return { data: updatedRows[0], error: null };
        }
        if (returnMode === 'maybeSingle') {
          return { data: updatedRows[0] ?? null, error: null };
        }
        return { data: updatedRows, error: null };
      }

      if (operation === 'delete') {
        const targets = (await fetchCollectionRows(table, filters)).filter((r) => matchesFilters(r, filters));
        const deletedRows: any[] = [];
        for (const row of targets) {
          const docId = String(row.id);
          const docPath = `${table}/${docId}`;
          try {
            await deleteDoc(doc(db, table, docId));
            if (table === 'profiles') {
              await deleteDoc(doc(db, 'team_directory', docId)).catch(() => {});
            }
            deletedRows.push(row);
          } catch (error) {
            handleFirestoreError(error, OperationType.DELETE, docPath);
          }
        }
        return { data: deletedRows, error: null };
      }

      return { data: null, error: { message: `Operação inválida: ${operation}` } };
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
      gt: (col: string, val: any) => {
        filters.push({ op: 'gt', col, val });
        return builder;
      },
      lt: (col: string, val: any) => {
        filters.push({ op: 'lt', col, val });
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

  const lastPublicUrlByKey = new Map<string, string>();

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
      return { data: null, error: { message: 'Operação gerenciada via conta Google.' } };
    },
    storage: {
      from: (bucket: string) => ({
        upload: async (filePath: string, file: File) => {
          const uid = auth.currentUser?.uid;
          if (!uid) {
            return { data: null, error: { message: 'Usuário não autenticado.' } };
          }
          const cleanPath = String(filePath).replace(/\.\./g, '').replace(/^\/+/, '');
          const fileId = makeFileDocId(bucket, cleanPath);
          const docPath = `uploaded_files/${fileId}`;

          if (bucket === 'avatars') {
            const dataUrl = await compressAvatarImage(file);
            const idx = dataUrl.indexOf(',');
            const base64 = idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
            try {
              await setDoc(doc(db, 'uploaded_files', fileId), {
                id: fileId,
                bucket: 'avatars',
                path: cleanPath,
                content_type: 'image/jpeg',
                data_base64: base64,
                total_chunks: 0,
                created_by: uid,
                created_at: serverTimestamp(),
              });
            } catch (error) {
              handleFirestoreError(error, OperationType.WRITE, docPath);
            }
            lastPublicUrlByKey.set(`${bucket}:${cleanPath}`, dataUrl);
            return { data: { path: cleanPath }, error: null };
          }

          // Documents bucket: chunk if larger than 650KB base64
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const result = String(reader.result || '');
              const idx = result.indexOf(',');
              resolve(idx >= 0 ? result.slice(idx + 1) : result);
            };
            reader.onerror = () => reject(new Error('Falha ao ler arquivo.'));
            reader.readAsDataURL(file);
          });

          const chunkSize = 650_000;
          if (base64.length <= chunkSize) {
            try {
              await setDoc(doc(db, 'uploaded_files', fileId), {
                id: fileId,
                bucket: 'documents',
                path: cleanPath,
                content_type: file.type || 'application/pdf',
                data_base64: base64,
                total_chunks: 0,
                created_by: uid,
                created_at: serverTimestamp(),
              });
            } catch (error) {
              handleFirestoreError(error, OperationType.WRITE, docPath);
            }
          } else {
            const chunks: string[] = [];
            for (let i = 0; i < base64.length; i += chunkSize) {
              chunks.push(base64.slice(i, i + chunkSize));
            }
            if (chunks.length > 60) {
              return {
                data: null,
                error: { message: 'Documento muito grande. O tamanho máximo permitido é ~28 MB.' },
              };
            }
            try {
              await setDoc(doc(db, 'uploaded_files', fileId), {
                id: fileId,
                bucket: 'documents',
                path: cleanPath,
                content_type: file.type || 'application/pdf',
                data_base64: null,
                total_chunks: chunks.length,
                created_by: uid,
                created_at: serverTimestamp(),
              });
              for (let i = 0; i < chunks.length; i++) {
                await setDoc(doc(db, 'uploaded_files', fileId, 'chunks', `chunk_${i}`), {
                  index: i,
                  data: chunks[i],
                  created_by: uid,
                  created_at: serverTimestamp(),
                });
              }
            } catch (error) {
              handleFirestoreError(error, OperationType.WRITE, docPath);
            }
          }

          return { data: { path: cleanPath }, error: null };
        },
        getPublicUrl: (filePath: string) => {
          const clean = String(filePath).replace(/\.\./g, '').replace(/^\/+/, '');
          const cached = lastPublicUrlByKey.get(`${bucket}:${clean}`);
          if (cached) {
            return { data: { publicUrl: cached } };
          }
          return { data: { publicUrl: `firestore-file://${bucket}/${clean}` } };
        },
        remove: async (paths: string[]) => {
          for (const p of paths) {
            const clean = String(p).replace(/\.\./g, '').replace(/^\/+/, '');
            const fileId = makeFileDocId(bucket, clean);
            const docPath = `uploaded_files/${fileId}`;
            try {
              const chunksSnap = await getDocs(collection(db, 'uploaded_files', fileId, 'chunks'));
              for (const c of chunksSnap.docs) {
                await deleteDoc(doc(db, 'uploaded_files', fileId, 'chunks', c.id));
              }
              await deleteDoc(doc(db, 'uploaded_files', fileId));
            } catch (error) {
              handleFirestoreError(error, OperationType.DELETE, docPath);
            }
          }
          return { data: paths, error: null };
        },
      }),
    },
    channel: (_name: string, _opts?: any) => {
      const subs: Array<{ table: string; event: string; filter?: string; callback: (payload: any) => void }> = [];
      const localPresenceCallbacks: Array<() => void> = [];

      const ch: any = {
        on: (type: string, filter: any, callback: (payload?: any) => void) => {
          if (type === 'presence' && filter?.event === 'sync') {
            const wrapped = () => callback();
            localPresenceCallbacks.push(wrapped);
            presenceSyncCallbacks.add(wrapped);
          } else {
            subs.push({
              table: filter.table,
              event: filter.event || '*',
              filter: filter.filter,
              callback,
            });
          }
          return ch;
        },
        presenceState: () => presenceStateMap,
        track: async (_meta: any) => {
          ensurePresenceSubscription();
          await updatePresenceMap();
          return 'ok';
        },
        subscribe: (cb?: (status: string) => void) => {
          const unsubs: Unsubscribe[] = [];
          const uid = auth.currentUser?.uid;

          if (localPresenceCallbacks.length > 0) {
            ensurePresenceSubscription();
          }

          subs.forEach((sub) => {
            if (!uid) return;
            let targetCollection = sub.table;
            let q;

            if (sub.table === 'profiles') {
              targetCollection = 'team_directory';
              q = query(collection(db, 'team_directory'), where('is_approved', '==', true));
            } else if (sub.table === 'announcements') {
              q = isCurrentUserAdmin()
                ? collection(db, 'announcements')
                : query(collection(db, 'announcements'), where('active', '==', true));
            } else if (sub.table === 'user_tasks') {
              q = query(collection(db, 'user_tasks'), where('recipient_id', '==', uid));
            } else if (sub.table === 'private_messages') {
              q = query(collection(db, 'private_messages'), where('recipient_id', '==', uid));
            } else if (sub.table === 'chat_messages') {
              q = query(collection(db, 'chat_messages'), orderBy('created_at', 'desc'), limit(50));
            } else {
              q = collection(db, targetCollection);
            }

            let isInitial = true;
            const unsub = onSnapshot(
              q,
              (snapshot) => {
                if (isInitial) {
                  isInitial = false;
                  return;
                }
                snapshot.docChanges().forEach((change) => {
                  const rowData = convertFirestoreTimestamps({ ...change.doc.data(), id: change.doc.id });
                  const eventType =
                    change.type === 'added'
                      ? 'INSERT'
                      : change.type === 'modified'
                        ? 'UPDATE'
                        : 'DELETE';
                  if (sub.event !== '*' && sub.event !== eventType) return;
                  if (!matchRealtimeFilterStr(sub.filter, rowData)) return;
                  try {
                    sub.callback({
                      new: eventType === 'DELETE' ? null : rowData,
                      old: eventType === 'DELETE' ? rowData : null,
                      eventType,
                      table: sub.table,
                    });
                  } catch (err) {
                    console.error('Realtime callback error:', err);
                  }
                });
              },
              (error) => {
                handleFirestoreError(error, OperationType.GET, targetCollection);
              }
            );
            unsubs.push(unsub);
          });

          activeChannelUnsubscribers.set(ch, unsubs);
          if (cb) {
            setTimeout(() => cb('SUBSCRIBED'), 0);
          }
          return ch;
        },
        unsubscribe: () => {
          const unsubs = activeChannelUnsubscribers.get(ch) || [];
          unsubs.forEach((u) => u());
          activeChannelUnsubscribers.delete(ch);
          localPresenceCallbacks.forEach((cb) => presenceSyncCallbacks.delete(cb));
          stopPresenceIfUnused();
        },
      };
      return ch;
    },
    removeChannel: (ch: any) => {
      if (ch?.unsubscribe) {
        ch.unsubscribe();
      }
    },
  };
};
