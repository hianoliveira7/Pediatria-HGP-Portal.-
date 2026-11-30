import { supabase } from '../lib/supabase';
import { authorizedFetch } from '../src/lib/cloudsqlClient';
import { UserProfile } from '../types';
import {
  AuditActionType,
  CareIndicatorAuditLog,
  CareIndicatorShift,
  CareUnitConfig,
  ComputedIndicatorSummary,
  DailyConsolidationRow,
  DailyShiftSnapshotView,
  DashboardFilters,
  DEFAULT_POSTOS,
  INDICATOR_FIELDS,
  IndicatorNumericMetrics,
  IndicatorPermissionEntry,
  IndicatorRole,
  IndicatorShiftType,
  PostoComparisonItem,
  ValidationRuleIssue,
} from '../types/careIndicators';
import { differenceInCalendarDays, parseISO } from 'date-fns';

const isTableMissingError = (error: any): boolean => {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist')
  );
};

let useServerFallbackCache: boolean | null = null;

export const resetStorageDetection = () => {
  useServerFallbackCache = null;
};

export const isUsingNativeSupabaseTables = async (): Promise<boolean> => {
  if (useServerFallbackCache !== null) return !useServerFallbackCache;
  const { error } = await supabase.from('icu_care_units').select('id').limit(1);
  if (isTableMissingError(error)) {
    useServerFallbackCache = true;
    return false;
  }
  useServerFallbackCache = false;
  return true;
};

async function apiJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await authorizedFetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Erro na requisição (${res.status})`);
  }
  return data as T;
}

// ============================================================================
// PERMISSÕES DO MÓDULO
// ============================================================================

export const resolveUserIndicatorRole = async (user: UserProfile | null): Promise<IndicatorRole> => {
  if (!user) return 'FISIOTERAPEUTA';
  try {
    const permissions = await fetchIndicatorPermissions();
    const match = permissions.find((p) => p.user_id === user.id);
    if (match) return match.indicator_role;
  } catch {
    // Fallback para perfil padrão
  }
  return user.role === 'admin' ? 'ADMINISTRADOR' : 'FISIOTERAPEUTA';
};

export const fetchIndicatorPermissions = async (): Promise<IndicatorPermissionEntry[]> => {
  const native = await isUsingNativeSupabaseTables();
  if (native) {
    const { data, error } = await supabase.from('icu_indicator_permissions').select('*');
    if (!error) return (data || []) as IndicatorPermissionEntry[];
    if (!isTableMissingError(error)) throw error;
    useServerFallbackCache = true;
  }
  return apiJson<IndicatorPermissionEntry[]>('/api/care-indicators/permissions');
};

export const saveIndicatorPermission = async (
  userId: string,
  indicatorRole: IndicatorRole,
  actor: { id: string; name: string; role: string }
): Promise<IndicatorPermissionEntry> => {
  const native = await isUsingNativeSupabaseTables();
  if (native) {
    const now = new Date().toISOString();
    const payload = {
      user_id: userId,
      indicator_role: indicatorRole,
      updated_by_id: actor.id,
      updated_by_name: actor.name,
      updated_at: now,
    };
    const { data, error } = await supabase
      .from('icu_indicator_permissions')
      .upsert(payload, { onConflict: 'user_id' })
      .select()
      .single();
    if (!error) {
      await supabase.from('icu_indicator_audit_logs').insert([
        {
          shift_id: null,
          action: 'PERMISSAO_ATUALIZADA',
          actor_id: actor.id,
          actor_name: actor.name,
          actor_role: actor.role,
          details: `Permissão do usuário ${userId} alterada para ${indicatorRole}.`,
        },
      ]);
      return data as IndicatorPermissionEntry;
    }
    if (!isTableMissingError(error)) throw error;
    useServerFallbackCache = true;
  }
  return apiJson<IndicatorPermissionEntry>('/api/care-indicators/permissions', {
    method: 'POST',
    body: JSON.stringify({ user_id: userId, indicator_role: indicatorRole, actor }),
  });
};

// ============================================================================
// UNIDADES DE TERAPIA INTENSIVA CONFIGURÁVEIS
// ============================================================================

const ensureDefaultPostosInSupabase = async () => {
  const { error } = await supabase.from('icu_care_units').upsert(DEFAULT_POSTOS, { onConflict: 'id' });
  if (error) {
    // Fallback caso a tabela icu_care_units no Supabase ainda não possua a coluna opcional bed_range
    const cleanPostos = DEFAULT_POSTOS.map(({ bed_range, ...rest }) => rest);
    await supabase.from('icu_care_units').upsert(cleanPostos, { onConflict: 'id' });
  }
};

export const fetchCareUnits = async (): Promise<CareUnitConfig[]> => {
  const native = await isUsingNativeSupabaseTables();
  if (native) {
    const { data, error } = await supabase.from('icu_care_units').select('*').order('name');
    if (!error) {
      const hasAllPostos =
        data &&
        Array.isArray(data) &&
        ['posto-a', 'posto-b'].every((pid, idx) => {
          const expectedName = idx === 0 ? 'Posto A' : 'Posto B';
          return data.some((u: any) => u.id === pid || u.name === expectedName);
        });
      if (hasAllPostos && data.length === 2) {
        return data.map((u: any) => {
          const defaultMatch = DEFAULT_POSTOS.find((dp) => dp.id === u.id || dp.name === u.name);
          return {
            ...u,
            bed_range: u.bed_range || defaultMatch?.bed_range || undefined,
            census_reference_hour: u.census_reference_hour || '08:00',
            census_consolidation_mode: u.census_consolidation_mode || 'daily_mean',
          };
        }) as CareUnitConfig[];
      }
      await ensureDefaultPostosInSupabase();
      return DEFAULT_POSTOS;
    }
    if (!isTableMissingError(error)) throw error;
    useServerFallbackCache = true;
  }
  return apiJson<CareUnitConfig[]>('/api/care-indicators/units');
};

export const saveCareUnit = async (
  unit: Partial<CareUnitConfig> & { name: string },
  actor: { id: string; name: string; role: string }
): Promise<CareUnitConfig> => {
  const native = await isUsingNativeSupabaseTables();
  if (native) {
    const now = new Date().toISOString();
    const id =
      unit.id ||
      unit.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
    const payload: Record<string, any> = {
      id,
      name: unit.name.trim(),
      bed_range: unit.bed_range?.trim() || null,
      bed_count: Math.max(0, Number(unit.bed_count ?? 0) || 0),
      census_reference_shift: unit.census_reference_shift === 'Noite' ? 'Noite' : 'Manhã',
      census_reference_hour: String(unit.census_reference_hour || '08:00').trim(),
      census_consolidation_mode:
        unit.census_consolidation_mode === 'reference_shift' ? 'reference_shift' : 'daily_mean',
      is_active: unit.is_active !== false,
      updated_at: now,
    };
    let { data, error } = await supabase
      .from('icu_care_units')
      .upsert(payload, { onConflict: 'id' })
      .select()
      .single();

    if (error && String(error.code) === 'PGRST204') {
      const { bed_range, ...cleanPayload } = payload;
      const retry = await supabase
        .from('icu_care_units')
        .upsert(cleanPayload, { onConflict: 'id' })
        .select()
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (!error && data) {
      await supabase.from('icu_indicator_audit_logs').insert([
        {
          shift_id: null,
          action: 'UNIDADE_ATUALIZADA',
          actor_id: actor.id,
          actor_name: actor.name,
          actor_role: actor.role,
          details: `Posto "${payload.name}" atualizado (${payload.bed_count} leitos operacionais, ref: ${payload.census_reference_shift} ${payload.census_reference_hour}, modo: ${payload.census_consolidation_mode}, ${payload.is_active ? 'Ativo' : 'Inativo'}).`,
        },
      ]);
      return {
        ...data,
        bed_range: data.bed_range || unit.bed_range || undefined,
      } as CareUnitConfig;
    }
    if (!isTableMissingError(error)) throw error;
    useServerFallbackCache = true;
  }
  return apiJson<CareUnitConfig>('/api/care-indicators/units', {
    method: 'POST',
    body: JSON.stringify({ ...unit, actor }),
  });
};

// ============================================================================
// REGISTROS DE PLANTÕES E AUDITORIA
// ============================================================================

export const fetchIndicatorShifts = async (professionalId?: string): Promise<CareIndicatorShift[]> => {
  const native = await isUsingNativeSupabaseTables();
  if (native) {
    let q = supabase
      .from('icu_indicator_shifts')
      .select('*')
      .order('shift_date', { ascending: false })
      .order('updated_at', { ascending: false });
    if (professionalId) {
      q = q.eq('professional_id', professionalId);
    }
    const { data, error } = await q;
    if (!error) return (data || []) as CareIndicatorShift[];
    if (!isTableMissingError(error)) throw error;
    useServerFallbackCache = true;
  }
  const url = professionalId
    ? `/api/care-indicators/shifts?professional_id=${encodeURIComponent(professionalId)}`
    : '/api/care-indicators/shifts';
  return apiJson<CareIndicatorShift[]>(url);
};

export const fetchIndicatorAuditLogs = async (shiftId?: string): Promise<CareIndicatorAuditLog[]> => {
  const native = await isUsingNativeSupabaseTables();
  if (native) {
    let q = supabase
      .from('icu_indicator_audit_logs')
      .select('*')
      .order('created_at', { ascending: false });
    if (shiftId) {
      q = q.eq('shift_id', shiftId);
    }
    const { data, error } = await q;
    if (!error) return (data || []) as CareIndicatorAuditLog[];
    if (!isTableMissingError(error)) throw error;
    useServerFallbackCache = true;
  }
  const url = shiftId
    ? `/api/care-indicators/audit?shift_id=${encodeURIComponent(shiftId)}`
    : '/api/care-indicators/audit';
  return apiJson<CareIndicatorAuditLog[]>(url);
};

export const checkDuplicateShift = async (params: {
  professionalId: string;
  unitId: string;
  shiftDate: string;
  shiftType: IndicatorShiftType;
  excludeShiftId?: string;
}): Promise<CareIndicatorShift | null> => {
  const all = await fetchIndicatorShifts(params.professionalId);
  return (
    all.find(
      (s) =>
        s.id !== params.excludeShiftId &&
        s.professional_id === params.professionalId &&
        s.unit_id === params.unitId &&
        s.shift_date === params.shiftDate &&
        s.shift_type === params.shiftType
    ) || null
  );
};

export const saveIndicatorShift = async (params: {
  shift: Partial<CareIndicatorShift> & {
    professional_id: string;
    professional_name: string;
    unit_id: string;
    unit_name: string;
    shift_date: string;
    shift_type: IndicatorShiftType;
    status: CareIndicatorShift['status'];
  };
  audit: {
    action: AuditActionType;
    actor_id: string;
    actor_name: string;
    actor_role: string;
    details: string;
    justification?: string | null;
  };
}): Promise<CareIndicatorShift> => {
  const native = await isUsingNativeSupabaseTables();
  if (native) {
    const now = new Date().toISOString();

    // Garante que o Posto selecionado exista na tabela icu_care_units para nunca violar a FK icu_indicator_shifts_unit_id_fkey
    const unitFallback = DEFAULT_POSTOS.find((p) => p.id === params.shift.unit_id) || {
      id: params.shift.unit_id,
      name: params.shift.unit_name || 'Posto A',
      bed_count: 10,
      census_reference_shift: 'Manhã' as const,
      census_reference_hour: '08:00',
      census_consolidation_mode: 'daily_mean' as const,
      is_active: true,
      created_at: now,
      updated_at: now,
    };
    const { bed_range: _br, ...cleanUnitRecord } = unitFallback as any;
    await supabase.from('icu_care_units').upsert([cleanUnitRecord], { onConflict: 'id' });

    const dup = await checkDuplicateShift({
      professionalId: params.shift.professional_id,
      unitId: params.shift.unit_id,
      shiftDate: params.shift.shift_date,
      shiftType: params.shift.shift_type,
      excludeShiftId: params.shift.id,
    });

    const targetShiftId = params.shift.id || dup?.id;

    if (targetShiftId) {
      const { data: existing, error: fetchErr } = await supabase
        .from('icu_indicator_shifts')
        .select('*')
        .eq('id', targetShiftId)
        .single();
      if (fetchErr) throw fetchErr;

      const { id, created_at, ...updateFields } = params.shift as any;
      const { data: updated, error: updErr } = await supabase
        .from('icu_indicator_shifts')
        .update({ ...updateFields, updated_at: now })
        .eq('id', targetShiftId)
        .select()
        .single();
      if (updErr) throw updErr;

      await supabase.from('icu_indicator_audit_logs').insert([
        {
          shift_id: updated.id,
          action: params.audit.action,
          actor_id: params.audit.actor_id,
          actor_name: params.audit.actor_name,
          actor_role: params.audit.actor_role,
          previous_status: existing.status,
          new_status: updated.status,
          details: params.audit.details,
          justification: params.audit.justification || null,
          snapshot_json: updated,
        },
      ]);
      return updated as CareIndicatorShift;
    } else {
      const { id, ...insertFields } = params.shift as any;
      const { data: inserted, error: insErr } = await supabase
        .from('icu_indicator_shifts')
        .insert([{ ...insertFields, created_at: now, updated_at: now }])
        .select()
        .single();
      if (insErr) throw insErr;

      await supabase.from('icu_indicator_audit_logs').insert([
        {
          shift_id: inserted.id,
          action: params.audit.action,
          actor_id: params.audit.actor_id,
          actor_name: params.audit.actor_name,
          actor_role: params.audit.actor_role,
          previous_status: null,
          new_status: inserted.status,
          details: params.audit.details,
          justification: params.audit.justification || null,
          snapshot_json: inserted,
        },
      ]);
      return inserted as CareIndicatorShift;
    }
  }

  return apiJson<CareIndicatorShift>('/api/care-indicators/shifts', {
    method: 'POST',
    body: JSON.stringify(params),
  });
};

export const deleteIndicatorShift = async (params: {
  shiftId: string;
  audit: {
    actor_id: string;
    actor_name: string;
    actor_role: string;
    justification?: string | null;
  };
}): Promise<boolean> => {
  const native = await isUsingNativeSupabaseTables();
  if (native) {
    // 1. Fetch shift snapshot for audit log
    const { data: existing } = await supabase
      .from('icu_indicator_shifts')
      .select('*')
      .eq('id', params.shiftId)
      .single();

    // 2. Delete the shift
    const { error: delErr } = await supabase
      .from('icu_indicator_shifts')
      .delete()
      .eq('id', params.shiftId);

    if (delErr) {
      if (!isTableMissingError(delErr)) throw delErr;
      useServerFallbackCache = true;
    } else {
      // 3. Register audit log
      if (existing) {
        try {
          await supabase.from('icu_indicator_audit_logs').insert([
            {
              shift_id: null,
              action: 'REGISTRO_EXCLUIDO',
              actor_id: params.audit.actor_id,
              actor_name: params.audit.actor_name,
              actor_role: params.audit.actor_role,
              previous_status: existing.status,
              new_status: 'EXCLUIDO',
              details: `Registro do plantão de ${existing.shift_date} (${existing.shift_type} - ${existing.unit_name}) do profissional ${existing.professional_name} foi excluído por ${params.audit.actor_name}.`,
              justification: params.audit.justification || null,
              snapshot_json: existing,
            },
          ]);
        } catch (auditErr) {
          console.error('Erro ao salvar log de auditoria de exclusão:', auditErr);
        }
      }
      return true;
    }
  }

  // Fallback express backend
  await apiJson(`/api/care-indicators/shifts/${encodeURIComponent(params.shiftId)}`, {
    method: 'DELETE',
    body: JSON.stringify(params.audit),
  });
  return true;
};

// ============================================================================
// MOTOR DE VALIDAÇÃO AUTOMÁTICA (REGRAS CLÍNICAS E DENOMINADORES)
// ============================================================================

export const getMissingMetricFields = (metrics: IndicatorNumericMetrics): (keyof IndicatorNumericMetrics)[] => {
  return INDICATOR_FIELDS.filter(
    (f) => !f.optional && (metrics[f.key] === null || metrics[f.key] === undefined)
  ).map((f) => f.key);
};

export const validateShiftIndicators = (metrics: IndicatorNumericMetrics): ValidationRuleIssue[] => {
  const issues: ValidationRuleIssue[] = [];
  const val = (k: keyof IndicatorNumericMetrics): number | null => {
    const v = metrics[k];
    return typeof v === 'number' && !Number.isNaN(v) ? v : null;
  };

  const hosp = val('patients_hospitalized');
  const vm = val('patients_on_mv');
  const tot = val('patients_intubated_tot');
  const tqt = val('patients_tracheostomized');
  const tqtOffVm = val('patients_tqt_off_mv');
  const weaningElig = val('patients_weaning_eligible');
  const sbtPerf = val('patients_sbt_performed');
  const sbtFail = val('patients_sbt_failed');
  const extPlanned = val('extubations_planned');
  const extMed = val('extubations_medical_decision');
  const extUnplanned = val('extubations_unplanned');
  const reint48 = val('reintubations_under_48h');
  const extCompleted48 = val('eligible_extubations_48h_completed');
  const tqtReturn72 = val('tqt_returned_mv_under_72h');
  const tqtCompleted72 = val('tqt_weanings_72h_completed');
  const mobInd = val('mobilization_indicated');
  const mobOut = val('mobilized_out_of_bed');

  // Regra 1: Pacientes em VM <= Internados
  if (vm !== null && hosp !== null && vm > hosp) {
    issues.push({
      id: 'vm_gt_hosp',
      severity: 'error',
      step: 2,
      fields: ['patients_on_mv', 'patients_hospitalized'],
      message: `Pacientes em VM (${vm}) não podem superar o total de pacientes internados (${hosp}).`,
    });
  }

  // Regra 2: Pacientes intubados <= Pacientes em VM
  if (tot !== null && vm !== null && tot > vm) {
    issues.push({
      id: 'tot_gt_vm',
      severity: 'error',
      step: 2,
      fields: ['patients_intubated_tot', 'patients_on_mv'],
      message: `Pacientes intubados (TOT: ${tot}) não podem superar pacientes em VM (${vm}).`,
    });
  }

  // Regra 3: TQT fora da VM <= Total TQT
  if (tqtOffVm !== null && tqt !== null && tqtOffVm > tqt) {
    issues.push({
      id: 'tqt_off_gt_tqt',
      severity: 'error',
      step: 2,
      fields: ['patients_tqt_off_mv', 'patients_tracheostomized'],
      message: `Pacientes em TQT fora da VM (${tqtOffVm}) não podem superar o total de pacientes em TQT (${tqt}).`,
    });
  }

  // Alerta clínico adicional: TOT + TQT em VM vs VM total
  if (vm !== null && tot !== null && tqt !== null && tqtOffVm !== null && tqtOffVm <= tqt) {
    const tqtOnVm = tqt - tqtOffVm;
    if (tot + tqtOnVm > vm) {
      issues.push({
        id: 'tot_plus_tqtonvm_gt_vm',
        severity: 'warning',
        step: 2,
        fields: ['patients_intubated_tot', 'patients_tracheostomized', 'patients_tqt_off_mv', 'patients_on_mv'],
        message: `Atenção: TOT (${tot}) + TQT em VM (${tqtOnVm}) totalizam ${tot + tqtOnVm}, valor superior aos ${vm} pacientes em VM informados.`,
      });
    }
  }

  // Regra 4: Critérios para desmame <= Pacientes em VM
  if (weaningElig !== null && vm !== null && weaningElig > vm) {
    issues.push({
      id: 'weaning_gt_vm',
      severity: 'error',
      step: 3,
      fields: ['patients_weaning_eligible', 'patients_on_mv'],
      message: `Pacientes com critérios para desmame (${weaningElig}) não podem superar pacientes em VM (${vm}).`,
    });
  }

  // Regra 5: Realizaram TRE <= Pacientes em VM
  if (sbtPerf !== null && vm !== null && sbtPerf > vm) {
    issues.push({
      id: 'sbt_gt_vm',
      severity: 'error',
      step: 3,
      fields: ['patients_sbt_performed', 'patients_on_mv'],
      message: `Pacientes que realizaram TRE (${sbtPerf}) não podem superar pacientes em VM (${vm}).`,
    });
  }

  // Regra 6: Falhas no TRE <= TRE realizados
  if (sbtFail !== null && sbtPerf !== null && sbtFail > sbtPerf) {
    issues.push({
      id: 'sbt_fail_gt_perf',
      severity: 'error',
      step: 3,
      fields: ['patients_sbt_failed', 'patients_sbt_performed'],
      message: `Falhas no TRE (${sbtFail}) não podem superar o número de TRE realizados (${sbtPerf}).`,
    });
  }

  // Regra 7: Reintubações < 48h <= Extubações elegíveis com acompanhamento de 48h concluído
  if (reint48 !== null && extCompleted48 !== null && reint48 > extCompleted48) {
    issues.push({
      id: 'reint_gt_completed_48h',
      severity: 'error',
      step: 3,
      fields: ['reintubations_under_48h', 'eligible_extubations_48h_completed'],
      message: `Reintubações em até 48h (${reint48}) não podem superar as extubações elegíveis com acompanhamento de 48h concluído (${extCompleted48}).`,
    });
  }

  // Regra 8: Retorno à VM em TQT < 72h <= Retiradas TQT com acompanhamento de 72h concluído
  if (tqtReturn72 !== null && tqtCompleted72 !== null && tqtReturn72 > tqtCompleted72) {
    issues.push({
      id: 'tqt_return_gt_completed_72h',
      severity: 'error',
      step: 3,
      fields: ['tqt_returned_mv_under_72h', 'tqt_weanings_72h_completed'],
      message: `Retornos à VM em TQT < 72h (${tqtReturn72}) não podem superar as retiradas da VM em TQT com acompanhamento de 72h concluído (${tqtCompleted72}).`,
    });
  }

  // Alerta informativo: reintubações vs extubações do mesmo turno
  if (reint48 !== null && extPlanned !== null && extMed !== null && extUnplanned !== null) {
    const totalExt = extPlanned + extMed + extUnplanned;
    if (reint48 > totalExt && reint48 > 0) {
      issues.push({
        id: 'reint_gt_shift_ext',
        severity: 'warning',
        step: 3,
        fields: ['reintubations_under_48h'],
        message: `Observação: Reintubações < 48h (${reint48}) excedem as extubações ocorridas neste turno (${totalExt}). Certifique-se de registrar o denominador de extubações que concluíram 48h.`,
      });
    }
  }

  // Regra 9: Mobilizados fora do leito <= Indicação de mobilização
  if (mobOut !== null && mobInd !== null && mobOut > mobInd) {
    issues.push({
      id: 'mob_out_gt_ind',
      severity: 'error',
      step: 4,
      fields: ['mobilized_out_of_bed', 'mobilization_indicated'],
      message: `Pacientes que mobilizaram fora do leito (${mobOut}) não podem superar pacientes com indicação de mobilização (${mobInd}).`,
    });
  }

  return issues;
};

// ============================================================================
// MOTOR DE CONSOLIDAÇÃO E CÁLCULOS OFICIAIS (3 NÍVEIS + CONTROLE DE QUALIDADE)
// ============================================================================

const MONTH_ABBR = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

const STATUS_PRIORITY: Record<CareIndicatorShift['status'], number> = {
  APROVADO: 4,
  AGUARDANDO_VALIDACAO: 3,
  DEVOLVIDO_CORRECAO: 2,
  RASCUNHO: 1,
};

const isFiniteNumber = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && !Number.isNaN(v);

/**
 * Remove registros duplicados mantendo apenas o registro de maior prioridade/atualização
 * para a mesma chave (professional_id, unit_id, shift_date, shift_type).
 */
export const deduplicateIndicatorShifts = (
  shifts: CareIndicatorShift[]
): { unique: CareIndicatorShift[]; duplicatesIgnored: number } => {
  const map = new Map<string, CareIndicatorShift>();
  let duplicatesIgnored = 0;

  shifts.forEach((s) => {
    const key = `${s.professional_id}::${s.unit_id}::${s.shift_date}::${s.shift_type}`;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, s);
      return;
    }
    duplicatesIgnored += 1;
    const pNew = STATUS_PRIORITY[s.status] || 0;
    const pOld = STATUS_PRIORITY[existing.status] || 0;
    if (pNew > pOld || (pNew === pOld && String(s.updated_at).localeCompare(String(existing.updated_at)) > 0)) {
      map.set(key, s);
    }
  });

  return { unique: Array.from(map.values()), duplicatesIgnored };
};

export const filterIndicatorShifts = (
  shifts: CareIndicatorShift[],
  filters: DashboardFilters
): CareIndicatorShift[] => {
  return shifts.filter((s) => {
    if (filters.startDate && s.shift_date < filters.startDate) return false;
    if (filters.endDate && s.shift_date > filters.endDate) return false;

    if (filters.month !== 'ALL') {
      const m = Number(s.shift_date.split('-')[1]) - 1;
      if (m !== filters.month) return false;
    }
    if (filters.year) {
      const y = Number(s.shift_date.split('-')[0]);
      if (y !== filters.year) return false;
    }
    if (filters.unitId !== 'ALL' && s.unit_id !== filters.unitId) return false;
    if (filters.shiftType !== 'ALL' && s.shift_type !== filters.shiftType) return false;
    if (filters.professionalId !== 'ALL' && s.professional_id !== filters.professionalId) return false;

    if (filters.status === 'ENVIADOS' || filters.status === 'APROVADO') {
      if (s.status !== 'APROVADO' && s.status !== 'AGUARDANDO_VALIDACAO') return false;
    } else if (filters.status !== 'ALL' && s.status !== filters.status) {
      return false;
    }

    return true;
  });
};

type CensusMetricKey =
  | 'patients_hospitalized'
  | 'patients_on_mv'
  | 'patients_intubated_tot'
  | 'patients_tracheostomized'
  | 'patients_tqt_off_mv'
  | 'patients_oxygen_therapy';

const CENSUS_KEYS: CensusMetricKey[] = [
  'patients_hospitalized',
  'patients_on_mv',
  'patients_intubated_tot',
  'patients_tracheostomized',
  'patients_tqt_off_mv',
  'patients_oxygen_therapy',
];

/**
 * Consolida um indicador de censo no mesmo dia para o mesmo Posto:
 * O turno da Noite é continuação do turno da Manhã (não soma pacientes duplicados).
 * Ex.: Manhã = 10 e Noite = 10 -> 10 no dia; Manhã = 8 e Noite = 10 -> 10 no dia (Math.max).
 */
const resolveDailyCensusMetricValue = (
  dayShifts: CareIndicatorShift[],
  key: CensusMetricKey,
  _unit: CareUnitConfig | undefined,
  shiftFilter: DashboardFilters['shiftType']
): number | null => {
  if (shiftFilter === 'Manhã' || shiftFilter === 'Noite') {
    const match = dayShifts
      .filter((s) => s.shift_type === shiftFilter && isFiniteNumber(s[key]))
      .map((s) => Number(s[key]));
    if (match.length === 0) return null;
    return Math.max(...match);
  }

  // Observação do turno Manhã e do turno Noite naquele dia no mesmo Posto
  const validVals = dayShifts
    .filter((s) => isFiniteNumber(s[key]))
    .map((s) => Number(s[key]));

  if (validVals.length === 0) return null;
  return Math.max(...validVals);
};

const toShiftSnapshot = (list: CareIndicatorShift[]): DailyShiftSnapshotView | null => {
  if (list.length === 0) return null;
  const s = list[0];
  return {
    patients_hospitalized: isFiniteNumber(s.patients_hospitalized) ? s.patients_hospitalized : null,
    patients_on_mv: isFiniteNumber(s.patients_on_mv) ? s.patients_on_mv : null,
    respiratory_conducts: isFiniteNumber(s.respiratory_conducts) ? s.respiratory_conducts : null,
    sbt_performed: isFiniteNumber(s.patients_sbt_performed) ? s.patients_sbt_performed : null,
    mobilized_out_of_bed: isFiniteNumber(s.mobilized_out_of_bed) ? s.mobilized_out_of_bed : null,
    professional_name: list.map((x) => x.professional_name).join(', '),
  };
};

export const computeIndicatorSummary = (
  allShifts: CareIndicatorShift[],
  units: CareUnitConfig[],
  filters: DashboardFilters
): ComputedIndicatorSummary => {
  // 1. Deduplicação global antes de qualquer filtragem
  const { unique: dedupedAll, duplicatesIgnored } = deduplicateIndicatorShifts(allShifts);

  // 2. Escopo sem filtro de status (para contagem de fila e auditoria de qualidade)
  const scopedWithoutStatus = filterIndicatorShifts(dedupedAll, { ...filters, status: 'ALL' });
  const awaitingValidationCount = scopedWithoutStatus.filter((s) => s.status === 'AGUARDANDO_VALIDACAO').length;
  const returnedForCorrectionCount = scopedWithoutStatus.filter((s) => s.status === 'DEVOLVIDO_CORRECAO').length;
  const approvedCount = scopedWithoutStatus.filter((s) => s.status === 'APROVADO').length;
  const draftCount = scopedWithoutStatus.filter((s) => s.status === 'RASCUNHO').length;

  // 3. Filtragem aplicada pelo usuário (relatórios oficiais usam APENAS APROVADO)
  const filtered = filterIndicatorShifts(dedupedAll, filters);

  // Nunca considerar RASCUNHO nos KPIs assistenciais a menos que o usuário filtre explicitamente por RASCUNHO
  const calculationShifts =
    filters.status === 'RASCUNHO'
      ? filtered
      : filtered.filter((s) => s.status !== 'RASCUNHO');

  // 4. Somas de procedimentos, eventos e contagens por plantão (sem transformar null em 0)
  const totals = {} as Record<keyof IndicatorNumericMetrics, number>;
  INDICATOR_FIELDS.forEach((f) => {
    totals[f.key] = 0;
  });

  let incompleteRecordsCount = 0;
  let inconsistentRecordsCount = 0;

  calculationShifts.forEach((s) => {
    if (getMissingMetricFields(s).length > 0) incompleteRecordsCount += 1;
    if (validateShiftIndicators(s).some((i) => i.severity === 'error')) inconsistentRecordsCount += 1;

    INDICATOR_FIELDS.forEach((f) => {
      const val = s[f.key];
      if (isFiniteNumber(val)) {
        totals[f.key] += val;
      }
    });
  });

  // 5. Consolidação Diária por (unit_id, shift_date)
  const unitMap = new Map<string, CareUnitConfig>();
  units.forEach((u) => unitMap.set(u.id, u));

  const byUnitDate = new Map<string, CareIndicatorShift[]>();
  calculationShifts.forEach((s) => {
    const key = `${s.unit_id}::${s.shift_date}`;
    if (!byUnitDate.has(key)) byUnitDate.set(key, []);
    byUnitDate.get(key)!.push(s);
  });

  const censusAccumulators: Record<CensusMetricKey, { sum: number; validDays: number }> = {
    patients_hospitalized: { sum: 0, validDays: 0 },
    patients_on_mv: { sum: 0, validDays: 0 },
    patients_intubated_tot: { sum: 0, validDays: 0 },
    patients_tracheostomized: { sum: 0, validDays: 0 },
    patients_tqt_off_mv: { sum: 0, validDays: 0 },
    patients_oxygen_therapy: { sum: 0, validDays: 0 },
  };

  let patientDays = 0;
  let mvPatientDays = 0;
  let availableBedDays = 0;
  let censusDaysCount = 0;

  const dailyConsolidation: DailyConsolidationRow[] = [];

  Array.from(byUnitDate.entries())
    .sort((a, b) => a[0].split('::')[1].localeCompare(b[0].split('::')[1]))
    .forEach(([key, dayShifts]) => {
      const [unitId, date] = key.split('::');
      const unit = unitMap.get(unitId);

      const resolved: Record<CensusMetricKey, number | null> = {
        patients_hospitalized: resolveDailyCensusMetricValue(dayShifts, 'patients_hospitalized', unit, filters.shiftType),
        patients_on_mv: resolveDailyCensusMetricValue(dayShifts, 'patients_on_mv', unit, filters.shiftType),
        patients_intubated_tot: resolveDailyCensusMetricValue(dayShifts, 'patients_intubated_tot', unit, filters.shiftType),
        patients_tracheostomized: resolveDailyCensusMetricValue(dayShifts, 'patients_tracheostomized', unit, filters.shiftType),
        patients_tqt_off_mv: resolveDailyCensusMetricValue(dayShifts, 'patients_tqt_off_mv', unit, filters.shiftType),
        patients_oxygen_therapy: resolveDailyCensusMetricValue(dayShifts, 'patients_oxygen_therapy', unit, filters.shiftType),
      };

      CENSUS_KEYS.forEach((ck) => {
        const v = resolved[ck];
        if (v !== null) {
          censusAccumulators[ck].sum += v;
          censusAccumulators[ck].validDays += 1;
        }
      });

      if (resolved.patients_hospitalized !== null) {
        censusDaysCount += 1;
        patientDays += resolved.patients_hospitalized;
        if (resolved.patients_on_mv !== null) {
          mvPatientDays += resolved.patients_on_mv;
        }
        if (unit && unit.bed_count > 0) {
          availableBedDays += unit.bed_count;
        }
      }

      const parts = date.split('-');
      const label = parts.length === 3 ? `${parts[2]}/${parts[1]}` : date;
      const morningList = dayShifts.filter((d) => d.shift_type === 'Manhã');
      const nightList = dayShifts.filter((d) => d.shift_type === 'Noite');

      const dayRespiratoryConducts = dayShifts.reduce(
        (acc, s) => acc + (isFiniteNumber(s.respiratory_conducts) ? s.respiratory_conducts : 0),
        0
      );
      const dayExtubationsTotal = dayShifts.reduce(
        (acc, s) =>
          acc +
          (isFiniteNumber(s.extubations_planned) ? s.extubations_planned : 0) +
          (isFiniteNumber(s.extubations_medical_decision) ? s.extubations_medical_decision : 0) +
          (isFiniteNumber(s.extubations_unplanned) ? s.extubations_unplanned : 0),
        0
      );
      const dayMobilizedOutOfBed = dayShifts.reduce(
        (acc, s) => acc + (isFiniteNumber(s.mobilized_out_of_bed) ? s.mobilized_out_of_bed : 0),
        0
      );

      dailyConsolidation.push({
        date,
        label,
        unitName: unit?.name || dayShifts[0]?.unit_name || unitId,
        morning: toShiftSnapshot(morningList),
        night: toShiftSnapshot(nightList),
        consolidatedHospitalized: resolved.patients_hospitalized,
        consolidatedMv: resolved.patients_on_mv,
        consolidatedTot: resolved.patients_intubated_tot,
        consolidatedTqt: resolved.patients_tracheostomized,
        consolidatedTqtOffVm: resolved.patients_tqt_off_mv,
        consolidatedO2: resolved.patients_oxygen_therapy,
        dayRespiratoryConducts,
        dayExtubationsTotal,
        dayMobilizedOutOfBed,
      });
    });

  // Garante que os totais dos indicadores de Censo reflitam a regra de continuação (Math.max entre Manhã e Noite no mesmo dia/posto)
  CENSUS_KEYS.forEach((ck) => {
    totals[ck] = censusAccumulators[ck].sum;
  });

  const avgCensus = (ck: CensusMetricKey): number | null => {
    const acc = censusAccumulators[ck];
    return acc.validDays > 0 ? acc.sum / acc.validDays : null;
  };

  const avgDailyHospitalized = avgCensus('patients_hospitalized');
  const avgDailyMv = avgCensus('patients_on_mv');
  const avgDailyIntubatedTot = avgCensus('patients_intubated_tot');
  const avgDailyTracheostomized = avgCensus('patients_tracheostomized');
  const avgDailyTqtOffVm = avgCensus('patients_tqt_off_mv');
  const avgDailyOxygenTherapy = avgCensus('patients_oxygen_therapy');

  // 6. Plantões esperados e lacunas no período selecionado
  let daysInPeriod = 0;
  if (filters.startDate && filters.endDate) {
    try {
      const d1 = parseISO(filters.startDate);
      const d2 = parseISO(filters.endDate);
      daysInPeriod = Math.max(0, differenceInCalendarDays(d2, d1) + 1);
    } catch {
      daysInPeriod = 0;
    }
  } else if (filters.month !== 'ALL' && filters.year) {
    daysInPeriod = new Date(filters.year, filters.month + 1, 0).getDate();
  } else if (filters.year) {
    daysInPeriod =
      (filters.year % 4 === 0 && filters.year % 100 !== 0) || filters.year % 400 === 0 ? 366 : 365;
  }

  const activeUnits = units.filter((u) => u.is_active);
  const targetUnits =
    filters.unitId === 'ALL'
      ? activeUnits.length > 0
        ? activeUnits
        : units
      : units.filter((u) => u.id === filters.unitId);
  const shiftFactor = filters.shiftType === 'ALL' ? 2 : 1;
  const expectedShifts = daysInPeriod * Math.max(1, targetUnits.length) * shiftFactor;

  // Detecção de plantões ausentes até a data de hoje (não marca dias futuros como ausentes)
  const missingShiftExamples: string[] = [];
  let missingShiftSlotsCount = 0;
  if (filters.startDate && filters.endDate && daysInPeriod > 0 && daysInPeriod <= 95) {
    const todayIso = new Date().toISOString().split('T')[0];
    const effectiveEnd = filters.endDate < todayIso ? filters.endDate : todayIso;
    if (filters.startDate <= effectiveEnd) {
      const existingSlotSet = new Set(
        calculationShifts.map((s) => `${s.unit_id}::${s.shift_date}::${s.shift_type}`)
      );
      const checkShifts: IndicatorShiftType[] =
        filters.shiftType === 'ALL' ? ['Manhã', 'Noite'] : [filters.shiftType];
      const cursor = parseISO(filters.startDate);
      const endObj = parseISO(effectiveEnd);
      while (cursor <= endObj) {
        const y = cursor.getFullYear();
        const m = String(cursor.getMonth() + 1).padStart(2, '0');
        const d = String(cursor.getDate()).padStart(2, '0');
        const iso = `${y}-${m}-${d}`;
        targetUnits.forEach((u) => {
          checkShifts.forEach((st) => {
            if (!existingSlotSet.has(`${u.id}::${iso}::${st}`)) {
              missingShiftSlotsCount += 1;
              if (missingShiftExamples.length < 6) {
                missingShiftExamples.push(`${d}/${m} (${st})`);
              }
            }
          });
        });
        cursor.setDate(cursor.getDate() + 1);
      }
    }
  }

  // 7. Cálculos da Ventilação Mecânica (Seção 3)
  const sbtPerformed = totals.patients_sbt_performed;
  const sbtFailed = totals.patients_sbt_failed;
  const sbtSuccessfulCount = Math.max(0, sbtPerformed - sbtFailed);
  const sbtSuccessRate = sbtPerformed > 0 ? (sbtSuccessfulCount / sbtPerformed) * 100 : null;
  const sbtFailureRate = sbtPerformed > 0 ? (sbtFailed / sbtPerformed) * 100 : null;

  const totalExtubations =
    totals.extubations_planned + totals.extubations_medical_decision + totals.extubations_unplanned;

  // Denominador explícito de acompanhamento concluído de 48h (exclui eventos em acompanhamento!)
  const eligibleExtubations48h = totals.eligible_extubations_48h_completed;
  const reintubations48 = totals.reintubations_under_48h;
  const reintubationRate =
    eligibleExtubations48h > 0 ? (reintubations48 / eligibleExtubations48h) * 100 : null;

  // Denominador explícito de acompanhamento concluído de 72h em TQT
  const tqtWeanings72h = totals.tqt_weanings_72h_completed;
  const tqtReturned72h = totals.tqt_returned_mv_under_72h;
  const tqtReturnMvRate = tqtWeanings72h > 0 ? (tqtReturned72h / tqtWeanings72h) * 100 : null;

  // 8. Cálculos de Taxa de Ocupação e VM (Seção 5)
  const occupancyRate =
    availableBedDays > 0 && censusDaysCount > 0 ? (patientDays / availableBedDays) * 100 : null;
  const mvUtilizationRate = patientDays > 0 ? (mvPatientDays / patientDays) * 100 : null;

  // 9. Cálculos de Mobilização (Seção 4 — sem somar modalidades que podem se sobrepor)
  const mobIndicated = totals.mobilization_indicated;
  const mobOut = totals.mobilized_out_of_bed;
  const mobilizationIndicatedNotMobilized = Math.max(0, mobIndicated - mobOut);
  const mobilizationCoverageRate = mobIndicated > 0 ? (mobOut / mobIndicated) * 100 : null;
  const armchairRate = mobIndicated > 0 ? (totals.sat_in_armchair / mobIndicated) * 100 : null;
  const ambulationRate = mobIndicated > 0 ? (totals.ambulated / mobIndicated) * 100 : null;
  const therapeuticWalkRate =
    mobIndicated > 0 ? (totals.therapeutic_walk / mobIndicated) * 100 : null;
  const totalTherapeuticExercises = totals.resistance_or_cycle_exercises;

  // 10. Série diária agregada (quando houver múltiplas unidades no mesmo dia)
  const dailyByDate = new Map<
    string,
    {
      date: string;
      label: string;
      hospitalized: number;
      mv: number;
      respiratoryConducts: number;
      mobilizedOutOfBed: number;
      sbtPerformed: number;
      extubationsTotal: number;
    }
  >();

  dailyConsolidation.forEach((row) => {
    const existing = dailyByDate.get(row.date) || {
      date: row.date,
      label: row.label,
      hospitalized: 0,
      mv: 0,
      respiratoryConducts: 0,
      mobilizedOutOfBed: 0,
      sbtPerformed: 0,
      extubationsTotal: 0,
    };
    existing.hospitalized += row.consolidatedHospitalized ?? 0;
    existing.mv += row.consolidatedMv ?? 0;
    existing.respiratoryConducts += row.dayRespiratoryConducts;
    existing.mobilizedOutOfBed += row.dayMobilizedOutOfBed;
    existing.extubationsTotal += row.dayExtubationsTotal;
    dailyByDate.set(row.date, existing);
  });

  calculationShifts.forEach((s) => {
    const entry = dailyByDate.get(s.shift_date);
    if (entry && isFiniteNumber(s.patients_sbt_performed)) {
      entry.sbtPerformed += s.patients_sbt_performed;
    }
  });

  const dailySeries = Array.from(dailyByDate.values()).sort((a, b) => a.date.localeCompare(b.date));

  // 11. Comparativo Manhã vs Noite
  const morningShifts = calculationShifts.filter((s) => s.shift_type === 'Manhã');
  const nightShifts = calculationShifts.filter((s) => s.shift_type === 'Noite');
  const avgShiftKey = (arr: CareIndicatorShift[], key: keyof IndicatorNumericMetrics): number | null => {
    const valid = arr.filter((s) => isFiniteNumber(s[key])).map((s) => Number(s[key]));
    if (valid.length === 0) return null;
    return valid.reduce((a, b) => a + b, 0) / valid.length;
  };
  const sumShiftKey = (arr: CareIndicatorShift[], key: keyof IndicatorNumericMetrics): number =>
    arr.reduce((acc, s) => acc + (isFiniteNumber(s[key]) ? s[key] : 0), 0);

  const shiftComparison = {
    morningCount: morningShifts.length,
    nightCount: nightShifts.length,
    morningAvgHospitalized: avgShiftKey(morningShifts, 'patients_hospitalized'),
    nightAvgHospitalized: avgShiftKey(nightShifts, 'patients_hospitalized'),
    morningAvgMv: avgShiftKey(morningShifts, 'patients_on_mv'),
    nightAvgMv: avgShiftKey(nightShifts, 'patients_on_mv'),
    morningConducts: sumShiftKey(morningShifts, 'respiratory_conducts'),
    nightConducts: sumShiftKey(nightShifts, 'respiratory_conducts'),
    morningMobilized: sumShiftKey(morningShifts, 'mobilized_out_of_bed'),
    nightMobilized: sumShiftKey(nightShifts, 'mobilized_out_of_bed'),
    morningSbt: sumShiftKey(morningShifts, 'patients_sbt_performed'),
    nightSbt: sumShiftKey(nightShifts, 'patients_sbt_performed'),
  };

  // 12. Consolidação Anual (12 meses do ano filtrado, usando registros do mesmo critério de status)
  const yearFiltered = filterIndicatorShifts(dedupedAll, {
    ...filters,
    startDate: '',
    endDate: '',
    month: 'ALL',
  }).filter((s) => (filters.status === 'RASCUNHO' ? true : s.status !== 'RASCUNHO'));

  const monthlySeries = MONTH_ABBR.map((monthLabel, monthIndex) => {
    const monthShifts = yearFiltered.filter((s) => Number(s.shift_date.split('-')[1]) - 1 === monthIndex);
    const byUnitDayMonth = new Map<string, CareIndicatorShift[]>();
    monthShifts.forEach((s) => {
      const k = `${s.unit_id}::${s.shift_date}`;
      if (!byUnitDayMonth.has(k)) byUnitDayMonth.set(k, []);
      byUnitDayMonth.get(k)!.push(s);
    });

    let mHospSum = 0;
    let mHospDays = 0;
    let mMvSum = 0;
    let mMvDays = 0;
    let mBedDays = 0;

    byUnitDayMonth.forEach((dayList, k) => {
      const [uId] = k.split('::');
      const u = unitMap.get(uId);
      const hVal = resolveDailyCensusMetricValue(dayList, 'patients_hospitalized', u, filters.shiftType);
      const mvVal = resolveDailyCensusMetricValue(dayList, 'patients_on_mv', u, filters.shiftType);
      if (hVal !== null) {
        mHospSum += hVal;
        mHospDays += 1;
        if (u && u.bed_count > 0) mBedDays += u.bed_count;
      }
      if (mvVal !== null) {
        mMvSum += mvVal;
        mMvDays += 1;
      }
    });

    const mSbtPerf = sumShiftKey(monthShifts, 'patients_sbt_performed');
    const mSbtFail = sumShiftKey(monthShifts, 'patients_sbt_failed');
    const mMobInd = sumShiftKey(monthShifts, 'mobilization_indicated');
    const mMobOut = sumShiftKey(monthShifts, 'mobilized_out_of_bed');

    return {
      monthIndex,
      monthLabel,
      shiftsCount: monthShifts.length,
      avgHospitalized: mHospDays > 0 ? mHospSum / mHospDays : null,
      avgMv: mMvDays > 0 ? mMvSum / mMvDays : null,
      respiratoryConducts: sumShiftKey(monthShifts, 'respiratory_conducts'),
      mobilizedOutOfBed: mMobOut,
      sbtSuccessRate: mSbtPerf > 0 ? (Math.max(0, mSbtPerf - mSbtFail) / mSbtPerf) * 100 : null,
      mobilizationCoverageRate: mMobInd > 0 ? (mMobOut / mMobInd) * 100 : null,
      occupancyRate: mBedDays > 0 && mHospDays > 0 ? (mHospSum / mBedDays) * 100 : null,
    };
  });

  // 13. Comparativo entre Postos (calculado no recorte de data/turno/situação para todos os Postos)
  const allPostoShifts = filterIndicatorShifts(dedupedAll, {
    ...filters,
    unitId: 'ALL',
  }).filter((s) => (filters.status === 'RASCUNHO' ? true : s.status !== 'RASCUNHO'));

  const postoEntries = new Map<string, CareUnitConfig>();
  units.forEach((u) => {
    if (u.is_active || allPostoShifts.some((s) => s.unit_id === u.id)) {
      postoEntries.set(u.id, u);
    }
  });
  allPostoShifts.forEach((s) => {
    if (!postoEntries.has(s.unit_id)) {
      postoEntries.set(s.unit_id, {
        id: s.unit_id,
        name: s.unit_name || s.unit_id,
        bed_count: 10,
        census_reference_shift: 'Manhã',
        census_reference_hour: '08:00',
        census_consolidation_mode: 'daily_mean',
        is_active: true,
      });
    }
  });

  const postoComparison: PostoComparisonItem[] = Array.from(postoEntries.values())
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true }))
    .map((u) => {
      const pShifts = allPostoShifts.filter((s) => s.unit_id === u.id);
      const byDay = new Map<string, CareIndicatorShift[]>();
      pShifts.forEach((s) => {
        if (!byDay.has(s.shift_date)) byDay.set(s.shift_date, []);
        byDay.get(s.shift_date)!.push(s);
      });

      let pHospSum = 0;
      let pHospDays = 0;
      let pMvSum = 0;
      let pMvDays = 0;
      let pBedDays = 0;

      byDay.forEach((dayList) => {
        const hVal = resolveDailyCensusMetricValue(dayList, 'patients_hospitalized', u, filters.shiftType);
        const mvVal = resolveDailyCensusMetricValue(dayList, 'patients_on_mv', u, filters.shiftType);
        if (hVal !== null) {
          pHospSum += hVal;
          pHospDays += 1;
          if (u.bed_count > 0) pBedDays += u.bed_count;
        }
        if (mvVal !== null) {
          pMvSum += mvVal;
          pMvDays += 1;
        }
      });

      const pSbtPerf = sumShiftKey(pShifts, 'patients_sbt_performed');
      const pSbtFail = sumShiftKey(pShifts, 'patients_sbt_failed');
      const pElig48 = sumShiftKey(pShifts, 'eligible_extubations_48h_completed');
      const pReint48 = sumShiftKey(pShifts, 'reintubations_under_48h');
      const pTqt72 = sumShiftKey(pShifts, 'tqt_weanings_72h_completed');
      const pTqtRet72 = sumShiftKey(pShifts, 'tqt_returned_mv_under_72h');
      const pMobInd = sumShiftKey(pShifts, 'mobilization_indicated');
      const pMobOut = sumShiftKey(pShifts, 'mobilized_out_of_bed');

      return {
        unitId: u.id,
        unitName: u.name,
        bedRange: u.bed_range,
        bedCount: u.bed_count,
        shiftsRecorded: pShifts.length,
        expectedShifts: daysInPeriod * shiftFactor,
        censusDaysCount: pHospDays,
        avgDailyHospitalized: pHospDays > 0 ? pHospSum / pHospDays : null,
        avgDailyMv: pMvDays > 0 ? pMvSum / pMvDays : null,
        occupancyRate: pBedDays > 0 && pHospDays > 0 ? (pHospSum / pBedDays) * 100 : null,
        mvUtilizationRate: pHospSum > 0 && pMvDays > 0 ? (pMvSum / pHospSum) * 100 : null,
        totalRespiratoryConducts: sumShiftKey(pShifts, 'respiratory_conducts'),
        sbtPerformed: pSbtPerf,
        sbtSuccessRate: pSbtPerf > 0 ? (Math.max(0, pSbtPerf - pSbtFail) / pSbtPerf) * 100 : null,
        reintubationRate: pElig48 > 0 ? (pReint48 / pElig48) * 100 : null,
        tqtReturnMvRate: pTqt72 > 0 ? (pTqtRet72 / pTqt72) * 100 : null,
        mobilizationIndicated: pMobInd,
        mobilizedOutOfBed: pMobOut,
        mobilizationCoverageRate: pMobInd > 0 ? (pMobOut / pMobInd) * 100 : null,
      };
    });

  // 14. Diagnóstico do Controle de Qualidade (Seção 8)
  const denominators = {
    occupancy: {
      num: Number(patientDays.toFixed(1)),
      den: availableBedDays,
      formula: '(Pacientes-dia / Leitos-dia operacionais) × 100',
    },
    mvUtilization: {
      num: Number(mvPatientDays.toFixed(1)),
      den: Number(patientDays.toFixed(1)),
      formula: '(Pacientes-dia em VM / Pacientes-dia) × 100',
    },
    sbtSuccess: {
      num: sbtSuccessfulCount,
      den: sbtPerformed,
      formula: '((TRE realizados - Falhas no TRE) / TRE realizados) × 100',
    },
    sbtFailure: {
      num: sbtFailed,
      den: sbtPerformed,
      formula: '(Falhas no TRE / TRE realizados) × 100',
    },
    reintubation: {
      num: reintubations48,
      den: eligibleExtubations48h,
      formula: '(Reintubações < 48h / Extubações elegíveis com acomp. 48h concluído) × 100',
    },
    tqtReturnMv: {
      num: tqtReturned72h,
      den: tqtWeanings72h,
      formula: '(Retornos à VM < 72h / Retiradas em TQT com acomp. 72h concluído) × 100',
    },
    mobilizationCoverage: {
      num: mobOut,
      den: mobIndicated,
      formula: '(Mobilizados fora do leito / Indicação de mobilização) × 100',
    },
    armchair: {
      num: totals.sat_in_armchair,
      den: mobIndicated,
      formula: '(Sedestação na poltrona / Indicação de mobilização) × 100',
    },
    ambulation: {
      num: totals.ambulated,
      den: mobIndicated,
      formula: '(Deambulação / Indicação de mobilização) × 100',
    },
    therapeuticWalk: {
      num: totals.therapeutic_walk,
      den: mobIndicated,
      formula: '(Passeio terapêutico / Indicação de mobilização) × 100',
    },
  };

  const zeroDenominatorRates: string[] = [];
  if (occupancyRate === null) zeroDenominatorRates.push('Taxa de Ocupação');
  if (mvUtilizationRate === null) zeroDenominatorRates.push('Utilização de VM');
  if (sbtSuccessRate === null) zeroDenominatorRates.push('Sucesso/Falha do TRE');
  if (reintubationRate === null) zeroDenominatorRates.push('Taxa de Reintubação (< 48h)');
  if (tqtReturnMvRate === null) zeroDenominatorRates.push('Retorno à VM em TQT (< 72h)');
  if (mobilizationCoverageRate === null) zeroDenominatorRates.push('Cobertura de Mobilização');

  return {
    totalShiftsRecorded: calculationShifts.length,
    expectedShifts,
    awaitingValidationCount,
    returnedForCorrectionCount,
    approvedCount,
    draftCount,
    censusDaysCount,
    patientDays,
    mvPatientDays,
    availableBedDays,
    avgDailyHospitalized,
    avgDailyMv,
    avgDailyIntubatedTot,
    avgDailyTracheostomized,
    avgDailyTqtOffVm,
    avgDailyOxygenTherapy,
    totalRespiratoryConducts: totals.respiratory_conducts,
    totalNivPatientsByShift: totals.patients_niv,
    totalShiftAttendances: calculationShifts.length,
    sbtSuccessfulCount,
    totalExtubations,
    totalMobilizedOutOfBed: mobOut,
    mobilizationIndicatedNotMobilized,
    totalTherapeuticExercises,
    totals,
    occupancyRate,
    mvUtilizationRate,
    sbtSuccessRate,
    sbtFailureRate,
    reintubationRate,
    tqtReturnMvRate,
    mobilizationCoverageRate,
    armchairRate,
    ambulationRate,
    therapeuticWalkRate,
    denominators,
    dailyConsolidation,
    dailySeries,
    shiftComparison,
    monthlySeries,
    postoComparison,
    qualityControl: {
      officialOnlyEnforced: filters.status === 'APROVADO',
      excludedPendingOrReturnedCount: awaitingValidationCount + returnedForCorrectionCount,
      excludedDraftCount: draftCount,
      duplicateRecordsIgnoredCount: duplicatesIgnored,
      incompleteRecordsCount,
      missingShiftSlotsCount,
      missingShiftExamples,
      zeroDenominatorRates,
      inconsistentRecordsCount,
      extubationsPendingFollowupTotal: totals.extubations_48h_pending_followup,
      tqtPendingFollowupTotal: totals.tqt_weanings_72h_pending_followup,
    },
  };
};

export const formatRate = (value: number | null, suffix = '%'): string => {
  if (value === null || Number.isNaN(value)) return 'Não aplicável';
  return `${value.toFixed(1).replace('.', ',')}${suffix}`;
};

export const formatDecimal = (value: number | null): string => {
  if (value === null || Number.isNaN(value)) return 'Não aplicável';
  return value.toFixed(1).replace('.', ',');
};

export const formatBrDate = (isoDate: string): string => {
  if (!isoDate) return '—';
  const parts = isoDate.split('T')[0].split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

export const formatBrDateTime = (isoDateTime?: string | null): string => {
  if (!isoDateTime) return '—';
  try {
    return new Date(isoDateTime).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoDateTime;
  }
};
