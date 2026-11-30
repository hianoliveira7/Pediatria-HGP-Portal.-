import express from 'express';
import {
  and,
  asc,
  desc,
  eq,
  gt,
  gte,
  ilike,
  inArray,
  isNull,
  like,
  lt,
  lte,
  ne,
  or,
  SQL,
} from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  admissions,
  announcements,
  chatMessages,
  conducts,
  documents,
  evolutions,
  goals,
  icuCareUnits,
  icuIndicatorAuditLogs,
  icuIndicatorPermissions,
  icuIndicatorShifts,
  passwordResetRequests,
  privateMessages,
  profiles,
  roster,
  sheetConfig,
  staffCatalog,
  uploadedFiles,
  userTasks,
} from '../db/schema.ts';
import { getExistingOrBootstrapAdminUser, registerAccessRequest } from '../db/users.ts';
import { AuthRequest, requireApproved, requireAuth } from '../middleware/auth.ts';

const router = express.Router();

const TABLE_REGISTRY: Record<string, any> = {
  profiles,
  admissions,
  evolutions,
  announcements,
  roster,
  documents,
  user_tasks: userTasks,
  chat_messages: chatMessages,
  private_messages: privateMessages,
  staff_catalog: staffCatalog,
  conducts,
  goals,
  sheet_config: sheetConfig,
  password_reset_requests: passwordResetRequests,
  icu_care_units: icuCareUnits,
  icu_indicator_permissions: icuIndicatorPermissions,
  icu_indicator_shifts: icuIndicatorShifts,
  icu_indicator_audit_logs: icuIndicatorAuditLogs,
};

const ADMIN_ONLY_MUTATION_TABLES = new Set([
  'announcements',
  'documents',
  'staff_catalog',
  'conducts',
  'goals',
  'password_reset_requests',
  'icu_indicator_permissions',
]);

const TIMESTAMP_COLUMNS = new Set([
  'created_at',
  'updated_at',
  'outcome_date',
  'data_extubacao',
  'status_updated_at',
  'last_seen_at',
  'resolved_at',
]);

const NUMBER_COLUMNS = new Set([
  'id',
  'height_cm',
  'ims_score',
  'mrc_score',
  'rima_labial',
  'ett_number',
  'peso_ideal_estimado',
  'vc_ideal_6ml',
  'vc_ideal_7ml',
  'vc_ideal_8ml',
  'glasgow',
  'fss_score',
  'forca_muscular',
  'bed_count',
  'patients_hospitalized',
  'patients_on_mv',
  'patients_intubated_tot',
  'patients_tracheostomized',
  'respiratory_conducts',
  'patients_tqt_off_mv',
  'patients_oxygen_therapy',
  'patients_niv',
  'patients_weaning_eligible',
  'patients_sbt_performed',
  'patients_sbt_failed',
  'extubations_planned',
  'extubations_medical_decision',
  'extubations_unplanned',
  'reintubations_under_48h',
  'eligible_extubations_48h_completed',
  'extubations_48h_pending_followup',
  'tqt_returned_mv_under_72h',
  'tqt_weanings_72h_completed',
  'tqt_weanings_72h_pending_followup',
  'mobilization_indicated',
  'mobilized_out_of_bed',
  'sat_in_bed_above_45',
  'sat_in_armchair',
  'ambulated',
  'therapeutic_walk',
  'resistance_or_cycle_exercises',
]);

const BOOLEAN_COLUMNS = new Set([
  'is_approved',
  'is_vm',
  'has_cuff',
  'is_active',
  'is_sedated',
  'tqt_ar_ambiente',
  'tre_elegivel',
  'fim_vm',
  'falha_extubacao',
  'houve_aspiracao',
  'nova_intubacao',
  'is_reintubacao',
  'is_falha_extubacao_reint',
  'active',
  'is_read',
]);

const UUID_COLUMNS = new Set(['admission_id', 'shift_id']);

const getTableColumn = (tableName: string, tableObj: any, colName: string) => {
  if (!colName || colName.startsWith('_') || colName === '$inferSelect' || colName === '$inferInsert') {
    return null;
  }
  const col = tableObj[colName];
  if (!col || typeof col !== 'object' || !('name' in col)) {
    return null;
  }
  return col;
};

const coerceValue = (tableName: string, col: string, val: any): any => {
  if (val === undefined) return undefined;
  if (val === null) return null;

  if (TIMESTAMP_COLUMNS.has(col)) {
    if (val instanceof Date) return val;
    if (val === '') return null;
    const parsed = new Date(String(val));
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }

  if (UUID_COLUMNS.has(col) || (col === 'id' && tableName !== 'announcements' && tableName !== 'staff_catalog' && tableName !== 'conducts' && tableName !== 'goals' && tableName !== 'sheet_config' && tableName !== 'profiles' && tableName !== 'icu_care_units')) {
    if (val === '') return null;
    return String(val);
  }

  if (NUMBER_COLUMNS.has(col)) {
    if (col === 'id' && !['announcements', 'staff_catalog', 'conducts', 'goals', 'sheet_config'].includes(tableName)) {
      return val;
    }
    if (val === '') return null;
    const n = Number(val);
    return Number.isNaN(n) ? null : n;
  }

  if (BOOLEAN_COLUMNS.has(col)) {
    if (typeof val === 'boolean') return val;
    if (val === 'true') return true;
    if (val === 'false') return false;
    return Boolean(val);
  }

  return val;
};

const sanitizePayloadRow = (tableName: string, tableObj: any, rawRow: Record<string, any>) => {
  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(rawRow || {})) {
    if (!getTableColumn(tableName, tableObj, key)) continue;
    const coerced = coerceValue(tableName, key, value);
    if (coerced !== undefined) {
      clean[key] = coerced;
    }
  }
  return clean;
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

const buildSinglePredicate = (tableName: string, tableObj: any, expr: string): SQL | undefined => {
  const trimmed = expr.trim();
  if (trimmed.startsWith('and(') && trimmed.endsWith(')')) {
    const inner = trimmed.slice(4, -1);
    const parts = splitTopLevelOr(inner)
      .map((p) => buildSinglePredicate(tableName, tableObj, p))
      .filter((x): x is SQL => Boolean(x));
    return parts.length > 0 ? and(...parts) : undefined;
  }
  if (trimmed.startsWith('or(') && trimmed.endsWith(')')) {
    const inner = trimmed.slice(3, -1);
    const parts = splitTopLevelOr(inner)
      .map((p) => buildSinglePredicate(tableName, tableObj, p))
      .filter((x): x is SQL => Boolean(x));
    return parts.length > 0 ? or(...parts) : undefined;
  }

  const firstDot = trimmed.indexOf('.');
  if (firstDot === -1) return undefined;
  const colName = trimmed.slice(0, firstDot);
  const col = getTableColumn(tableName, tableObj, colName);
  if (!col) return undefined;

  const rest = trimmed.slice(firstDot + 1);
  const secondDot = rest.indexOf('.');
  if (secondDot === -1) return undefined;
  const op = rest.slice(0, secondDot);
  const rawToken = rest.slice(secondDot + 1);
  const valRaw = rawToken.startsWith('"') && rawToken.endsWith('"') ? rawToken.slice(1, -1) : rawToken;
  const val = coerceValue(tableName, colName, valRaw);

  switch (op) {
    case 'eq':
      return eq(col, val);
    case 'neq':
      return ne(col, val);
    case 'is':
      if (valRaw === 'null') return isNull(col);
      if (valRaw === 'true') return eq(col, true);
      if (valRaw === 'false') return eq(col, false);
      return eq(col, val);
    case 'gte':
      return gte(col, val);
    case 'lte':
      return lte(col, val);
    case 'gt':
      return gt(col, val);
    case 'lt':
      return lt(col, val);
    case 'ilike':
      return ilike(col, valRaw.includes('%') ? valRaw : `%${valRaw}%`);
    case 'like':
      return like(col, valRaw.includes('%') ? valRaw : `%${valRaw}%`);
    default:
      return undefined;
  }
};

interface FilterSpec {
  op: 'eq' | 'neq' | 'is' | 'in' | 'lte' | 'gte' | 'gt' | 'lt' | 'ilike' | 'like' | 'or';
  col?: string;
  val?: any;
}

const buildWhereConditions = (tableName: string, tableObj: any, filters: FilterSpec[] = []): SQL[] => {
  const clauses: SQL[] = [];
  for (const f of filters) {
    if (f.op === 'or' && typeof f.val === 'string') {
      const branches = splitTopLevelOr(f.val)
        .map((b) => buildSinglePredicate(tableName, tableObj, b))
        .filter((x): x is SQL => Boolean(x));
      if (branches.length > 0) {
        const combined = or(...branches);
        if (combined) clauses.push(combined);
      }
      continue;
    }

    if (!f.col) continue;
    const col = getTableColumn(tableName, tableObj, f.col);
    if (!col) continue;

    switch (f.op) {
      case 'eq':
        clauses.push(eq(col, coerceValue(tableName, f.col, f.val)));
        break;
      case 'neq':
        clauses.push(ne(col, coerceValue(tableName, f.col, f.val)));
        break;
      case 'is':
        if (f.val === null || f.val === 'null') {
          clauses.push(isNull(col));
        } else {
          clauses.push(eq(col, coerceValue(tableName, f.col, f.val)));
        }
        break;
      case 'in':
        if (Array.isArray(f.val) && f.val.length > 0) {
          clauses.push(
            inArray(
              col,
              f.val.map((v) => coerceValue(tableName, f.col!, v))
            )
          );
        }
        break;
      case 'lte':
        clauses.push(lte(col, coerceValue(tableName, f.col, f.val)));
        break;
      case 'gte':
        clauses.push(gte(col, coerceValue(tableName, f.col, f.val)));
        break;
      case 'gt':
        clauses.push(gt(col, coerceValue(tableName, f.col, f.val)));
        break;
      case 'lt':
        clauses.push(lt(col, coerceValue(tableName, f.col, f.val)));
        break;
      case 'ilike': {
        const pattern = String(f.val ?? '');
        clauses.push(ilike(col, pattern.includes('%') ? pattern : `%${pattern}%`));
        break;
      }
      case 'like': {
        const pattern = String(f.val ?? '');
        clauses.push(like(col, pattern.includes('%') ? pattern : `%${pattern}%`));
        break;
      }
    }
  }
  return clauses;
};

// Check existing approved/pending user (or bootstrap initial admin only)
router.post('/auth/sync', requireAuth, async (req: AuthRequest, res) => {
  try {
    const decoded = req.user!;
    const email = decoded.email || '';
    const fullName = decoded.name || (req.body?.full_name ? String(req.body.full_name) : '');
    const avatarUrl = decoded.picture || undefined;
    const profile = await getExistingOrBootstrapAdminUser(decoded.uid, email, fullName, avatarUrl);
    if (!profile) {
      return res.status(403).json({
        code: 'NOT_REGISTERED',
        error: 'Conta não cadastrada. Preencha a aba "Solicitar Cadastro" para enviar sua solicitação ao Administrador.',
      });
    }
    return res.json({ profile });
  } catch (error: any) {
    console.error('Error in POST /api/auth/sync:', error);
    return res.status(500).json({ error: error.message || 'Erro ao sincronizar perfil do usuário.' });
  }
});

// Submit explicit access registration request (requires Admin approval)
router.post('/auth/register', requireAuth, async (req: AuthRequest, res) => {
  try {
    const decoded = req.user!;
    const email = decoded.email || '';
    const full_name = String(req.body?.full_name || '').trim();
    const professional_register = String(req.body?.professional_register || '').trim();
    const phone = String(req.body?.phone || '').trim();
    const specialty = String(req.body?.specialty || '').trim();

    if (full_name.length < 3 || !professional_register || !phone || !specialty) {
      return res.status(400).json({
        error: 'Preencha todos os campos obrigatórios: Nome completo, CREFITO, Telefone e Especialidade.',
      });
    }

    const result = await registerAccessRequest(decoded.uid, email, {
      full_name,
      professional_register,
      phone,
      specialty,
      avatarUrl: decoded.picture || undefined,
    });

    return res.json(result);
  } catch (error: any) {
    console.error('Error in POST /api/auth/register:', error);
    return res.status(500).json({ error: error.message || 'Erro ao registrar solicitação de cadastro.' });
  }
});

// Update user heartbeat / online presence timestamp
router.post('/auth/heartbeat', requireAuth, requireApproved, async (req: AuthRequest, res) => {
  try {
    await db
      .update(profiles)
      .set({ last_seen_at: new Date() })
      .where(eq(profiles.uid, req.user!.uid));
    return res.json({ ok: true });
  } catch (error) {
    console.error('Error updating heartbeat:', error);
    return res.status(500).json({ error: 'Erro ao atualizar presença.' });
  }
});

// Unified query endpoint backed exclusively by Drizzle ORM
router.post('/db/query', requireAuth, requireApproved, async (req: AuthRequest, res) => {
  try {
    const {
      table,
      operation = 'select',
      payload,
      onConflict,
      filters = [],
      orders = [],
      limitCount,
      rangeSpec,
      returnMode = 'many',
    } = req.body || {};

    const tableObj = TABLE_REGISTRY[table];
    if (!tableObj) {
      return res.status(400).json({ error: `Tabela não suportada: ${String(table)}` });
    }

    const callerRole = (req.profile?.role || 'user').toLowerCase();
    const isAdmin = callerRole === 'admin';
    const callerId = req.profile!.id;

    // Authorization boundaries
    if (table === 'password_reset_requests' && !isAdmin) {
      return res.status(403).json({ error: 'Apenas administradores podem gerenciar redefinições.' });
    }
    if (operation !== 'select' && ADMIN_ONLY_MUTATION_TABLES.has(table) && !isAdmin) {
      return res.status(403).json({ error: 'Permissão de administrador necessária para esta operação.' });
    }
    if (table === 'profiles' && operation === 'delete' && !isAdmin) {
      return res.status(403).json({ error: 'Apenas administradores podem excluir usuários.' });
    }
    if (table === 'profiles' && operation === 'upsert' && !isAdmin) {
      return res.status(403).json({ error: 'Apenas administradores podem criar ou sobrescrever perfis.' });
    }

    const whereConditions = buildWhereConditions(table, tableObj, filters);

    if (table === 'private_messages') {
      const ownershipClause = or(
        eq(privateMessages.sender_id, callerId),
        eq(privateMessages.recipient_id, callerId)
      );
      if (ownershipClause) whereConditions.push(ownershipClause);
    }

    if (table === 'user_tasks' && !isAdmin) {
      const taskOwnershipClause = or(
        eq(userTasks.sender_id, callerId),
        eq(userTasks.recipient_id, callerId)
      );
      if (taskOwnershipClause) whereConditions.push(taskOwnershipClause);
    }

    const whereExpr = whereConditions.length > 0 ? and(...whereConditions) : undefined;

    if (operation === 'select') {
      let query: any = db.select().from(tableObj);
      if (whereExpr) {
        query = query.where(whereExpr);
      }

      if (Array.isArray(orders) && orders.length > 0) {
        const orderClauses: any[] = [];
        for (const o of orders) {
          const col = getTableColumn(table, tableObj, o.col);
          if (col) {
            orderClauses.push(o.ascending === false ? desc(col) : asc(col));
          }
        }
        if (orderClauses.length > 0) {
          query = query.orderBy(...orderClauses);
        }
      }

      if (rangeSpec && typeof rangeSpec.from === 'number' && typeof rangeSpec.to === 'number') {
        const size = Math.min(5000, Math.max(1, rangeSpec.to - rangeSpec.from + 1));
        query = query.limit(size).offset(Math.max(0, rangeSpec.from));
      } else if (typeof limitCount === 'number' && limitCount > 0) {
        query = query.limit(Math.min(limitCount, 5000));
      }

      const rows = await query;
      if (returnMode === 'single') {
        if (rows.length === 0) {
          return res.status(404).json({ error: 'Registro não encontrado.' });
        }
        return res.json({ data: rows[0] });
      }
      if (returnMode === 'maybeSingle') {
        return res.json({ data: rows[0] ?? null });
      }
      return res.json({ data: rows });
    }

    if (operation === 'insert') {
      const items = (Array.isArray(payload) ? payload : [payload]).map((item) => {
        const clean = sanitizePayloadRow(table, tableObj, item);
        if (table === 'chat_messages') {
          clean.sender_id = callerId;
          clean.sender_name = req.profile!.full_name;
        }
        if (table === 'private_messages') {
          clean.sender_id = callerId;
        }
        if (table === 'user_tasks') {
          clean.sender_id = callerId;
        }
        if (table === 'admissions' && !clean.created_by) {
          clean.created_by = callerId;
        }
        return clean;
      });

      const inserted = await db.insert(tableObj).values(items).returning();
      if (returnMode === 'single') {
        return res.json({ data: inserted[0] ?? null });
      }
      if (returnMode === 'maybeSingle') {
        return res.json({ data: inserted[0] ?? null });
      }
      return res.json({ data: inserted });
    }

    if (operation === 'upsert') {
      const items = (Array.isArray(payload) ? payload : [payload]).map((item) =>
        sanitizePayloadRow(table, tableObj, item)
      );
      const conflictColName = typeof onConflict === 'string' ? onConflict : 'id';
      const conflictCol = getTableColumn(table, tableObj, conflictColName);
      if (!conflictCol) {
        return res.status(400).json({ error: 'Coluna de conflito inválida.' });
      }

      const results: any[] = [];
      for (const item of items) {
        const updateSet = { ...item };
        delete updateSet[conflictColName];
        if (Object.keys(updateSet).length === 0) {
          const rows = (await db
            .insert(tableObj)
            .values(item)
            .onConflictDoNothing({ target: conflictCol })
            .returning()) as any[];
          if (rows[0]) results.push(rows[0]);
        } else {
          const rows = (await db
            .insert(tableObj)
            .values(item)
            .onConflictDoUpdate({ target: conflictCol, set: updateSet })
            .returning()) as any[];
          if (rows[0]) results.push(rows[0]);
        }
      }

      if (returnMode === 'single') {
        return res.json({ data: results[0] ?? null });
      }
      if (returnMode === 'maybeSingle') {
        return res.json({ data: results[0] ?? null });
      }
      return res.json({ data: results });
    }

    if (operation === 'update') {
      const cleanUpdate = sanitizePayloadRow(table, tableObj, payload || {});
      if (table === 'profiles') {
        const targetIdFilter = filters.find((f: FilterSpec) => f.op === 'eq' && f.col === 'id');
        const targetId = targetIdFilter?.val;
        if (!isAdmin && targetId !== callerId) {
          return res.status(403).json({ error: 'Você só pode atualizar seu próprio perfil.' });
        }
        if (!isAdmin) {
          delete cleanUpdate.role;
          delete cleanUpdate.is_approved;
          delete cleanUpdate.uid;
          delete cleanUpdate.id;
        }
      }

      if (Object.keys(cleanUpdate).length === 0) {
        return res.json({ data: returnMode === 'many' ? [] : null });
      }

      let query: any = db.update(tableObj).set(cleanUpdate);
      if (whereExpr) {
        query = query.where(whereExpr);
      }
      const updated = await query.returning();
      if (returnMode === 'single') {
        if (updated.length === 0) {
          return res.status(404).json({ error: 'Registro não encontrado.' });
        }
        return res.json({ data: updated[0] });
      }
      if (returnMode === 'maybeSingle') {
        return res.json({ data: updated[0] ?? null });
      }
      return res.json({ data: updated });
    }

    if (operation === 'delete') {
      let query: any = db.delete(tableObj);
      if (whereExpr) {
        query = query.where(whereExpr);
      }
      const deleted = await query.returning();
      return res.json({ data: deleted });
    }

    return res.status(400).json({ error: `Operação inválida: ${String(operation)}` });
  } catch (error: any) {
    console.error('Database query failed in /api/db/query:', error);
    return res.status(500).json({ error: 'Erro ao executar operação no banco de dados.' });
  }
});

// Upload file into PostgreSQL uploaded_files table
router.post('/storage/:bucket/upload', requireAuth, requireApproved, async (req: AuthRequest, res) => {
  try {
    const bucket = String(req.params.bucket || '');
    if (!['avatars', 'documents'].includes(bucket)) {
      return res.status(400).json({ error: 'Bucket inválido.' });
    }
    if (bucket === 'documents' && (req.profile?.role || '').toLowerCase() !== 'admin') {
      return res.status(403).json({ error: 'Apenas administradores podem enviar documentos.' });
    }

    const { path: rawPath, contentType, dataBase64 } = req.body || {};
    if (!rawPath || !dataBase64) {
      return res.status(400).json({ error: 'Arquivo e caminho são obrigatórios.' });
    }

    const cleanPath = String(rawPath).replace(/\.\./g, '').replace(/^\/+/, '');
    if (!cleanPath) {
      return res.status(400).json({ error: 'Caminho inválido.' });
    }

    const isAdmin = (req.profile?.role || '').toLowerCase() === 'admin';
    if (bucket === 'avatars' && !isAdmin) {
      const callerId = req.profile!.id;
      if (!cleanPath.startsWith(`${callerId}-`) && !cleanPath.startsWith(`${callerId}/`)) {
        return res.status(403).json({ error: 'Você só pode enviar seu próprio avatar.' });
      }
    }

    const safeContentType = String(contentType || 'application/octet-stream').toLowerCase().split(';')[0].trim();
    const allowedAvatarTypes = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']);
    const allowedDocTypes = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
    if (bucket === 'avatars' && !allowedAvatarTypes.has(safeContentType)) {
      return res.status(400).json({ error: 'Formato de imagem inválido. Utilize PNG, JPG, WEBP ou GIF.' });
    }
    if (bucket === 'documents' && !allowedDocTypes.has(safeContentType)) {
      return res.status(400).json({ error: 'Formato de documento inválido. Utilize PDF ou imagem.' });
    }

    const existing = await db
      .select({ id: uploadedFiles.id })
      .from(uploadedFiles)
      .where(and(eq(uploadedFiles.bucket, bucket), eq(uploadedFiles.path, cleanPath)))
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(uploadedFiles)
        .set({
          content_type: safeContentType,
          data_base64: String(dataBase64),
        })
        .where(eq(uploadedFiles.id, existing[0].id));
    } else {
      await db.insert(uploadedFiles).values({
        bucket,
        path: cleanPath,
        content_type: safeContentType,
        data_base64: String(dataBase64),
      });
    }

    return res.json({ path: cleanPath });
  } catch (error) {
    console.error('Error uploading file to Cloud SQL:', error);
    return res.status(500).json({ error: 'Erro ao salvar arquivo no banco de dados.' });
  }
});

router.post('/storage/:bucket/remove', requireAuth, requireApproved, async (req: AuthRequest, res) => {
  try {
    const bucket = String(req.params.bucket || '');
    if (!['avatars', 'documents'].includes(bucket)) {
      return res.status(400).json({ error: 'Bucket inválido.' });
    }
    if (bucket === 'documents' && (req.profile?.role || '').toLowerCase() !== 'admin') {
      return res.status(403).json({ error: 'Apenas administradores podem remover documentos.' });
    }

    const paths: string[] = Array.isArray(req.body?.paths) ? req.body.paths : [];
    for (const p of paths) {
      const cleanPath = String(p).replace(/\.\./g, '').replace(/^\/+/, '');
      await db
        .delete(uploadedFiles)
        .where(and(eq(uploadedFiles.bucket, bucket), eq(uploadedFiles.path, cleanPath)));
    }
    return res.json({ removed: paths });
  } catch (error) {
    console.error('Error removing file from Cloud SQL:', error);
    return res.status(500).json({ error: 'Erro ao remover arquivo.' });
  }
});

// Serve stored avatars and PDFs from Cloud SQL
router.get('/files/:bucket/*filePath', async (req, res) => {
  try {
    const bucket = String(req.params.bucket || '');
    const rawFilePath = req.params.filePath;
    const joinedPath = Array.isArray(rawFilePath) ? rawFilePath.join('/') : String(rawFilePath || '');
    const filePath = joinedPath.replace(/\.\./g, '').replace(/^\/+/, '');
    if (!['avatars', 'documents'].includes(bucket) || !filePath) {
      return res.status(404).send('Not found');
    }

    const [file] = await db
      .select()
      .from(uploadedFiles)
      .where(and(eq(uploadedFiles.bucket, bucket), eq(uploadedFiles.path, filePath)))
      .limit(1);

    if (!file) {
      return res.status(404).send('Not found');
    }

    const buffer = Buffer.from(file.data_base64, 'base64');
    const inlineSafeTypes = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif', 'application/pdf']);
    const mime = String(file.content_type || '').toLowerCase().split(';')[0].trim();
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (inlineSafeTypes.has(mime)) {
      res.setHeader('Content-Type', mime);
    } else {
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', 'attachment');
    }
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.send(buffer);
  } catch (error) {
    console.error('Error reading stored file:', error);
    return res.status(500).send('Error reading file');
  }
});

export default router;
