import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Sun,
  Moon,
  ArrowLeft,
  ArrowRight,
  Save,
  Send,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Building2,
  Calendar,
  UserCheck,
  Activity,
  Wind,
  PersonStanding,
  FileCheck2,
  CopyCheck,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { toast } from 'sonner';
import { UserProfile } from '../../types';
import { fetchLatestPostoEvolutions } from '../../services/api';
import {
  CareIndicatorShift,
  CareUnitConfig,
  EMPTY_METRICS,
  INDICATOR_FIELDS,
  IndicatorNumericMetrics,
  IndicatorRole,
  IndicatorShiftType,
} from '../../types/careIndicators';
import {
  checkDuplicateShift,
  deleteIndicatorShift,
  formatBrDate,
  getMissingMetricFields,
  saveIndicatorShift,
  validateShiftIndicators,
} from '../../services/careIndicatorsApi';
import IndicatorStepperCard from './IndicatorStepperCard';

interface Props {
  currentUser: UserProfile;
  indicatorRole: IndicatorRole;
  units: CareUnitConfig[];
  existingShifts?: CareIndicatorShift[];
  initialShift?: CareIndicatorShift | null;
  initialPreset?: { unit_id: string; shift_date: string; shift_type: IndicatorShiftType } | null;
  onSaved: () => Promise<void> | void;
  onCancel: () => void;
  onOpenMyRecords: () => void;
}

const STEPS = [
  { id: 1, title: 'Identificação do Plantão', short: 'Plantão' },
  { id: 2, title: 'Censo Assistencial', short: 'Censo' },
  { id: 3, title: 'Ventilação Mecânica e Desmame', short: 'VM / Desmame' },
  { id: 4, title: 'Mobilização e Funcionalidade', short: 'Mobilização' },
  { id: 5, title: 'Revisão e Envio', short: 'Revisão' },
] as const;

const CENSUS_BASE_KEYS: (keyof IndicatorNumericMetrics)[] = [
  'patients_hospitalized',
  'patients_on_mv',
  'patients_intubated_tot',
  'patients_tracheostomized',
  'patients_tqt_off_mv',
  'patients_oxygen_therapy',
];

const getTodayIso = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const detectDefaultShiftByClock = (): IndicatorShiftType => {
  const hour = new Date().getHours();
  return hour >= 7 && hour < 19 ? 'Manhã' : 'Noite';
};

const ShiftCollectionForm: React.FC<Props> = ({
  currentUser,
  indicatorRole,
  units,
  existingShifts = [],
  initialShift,
  initialPreset,
  onSaved,
  onCancel,
  onOpenMyRecords,
}) => {
  const activeUnits = useMemo(() => {
    const active = units.filter((u) => u.is_active);
    const base = active.length > 0 ? active : units;
    return base.slice().sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true }));
  }, [units]);

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [editingShiftId, setEditingShiftId] = useState<string | undefined>(initialShift?.id);
  const [editingStatus, setEditingStatus] = useState<CareIndicatorShift['status']>(
    initialShift?.status || 'RASCUNHO'
  );
  const [shiftDate, setShiftDate] = useState<string>(
    initialShift?.shift_date || initialPreset?.shift_date || getTodayIso()
  );
  const [shiftType, setShiftType] = useState<IndicatorShiftType>(
    initialShift?.shift_type || initialPreset?.shift_type || detectDefaultShiftByClock()
  );
  const [unitId, setUnitId] = useState<string>(() => {
    if (initialShift?.unit_id) return initialShift.unit_id;
    if (initialPreset?.unit_id) return initialPreset.unit_id;
    const defaultDate = initialShift?.shift_date || initialPreset?.shift_date || getTodayIso();
    const defaultShift = initialShift?.shift_type || initialPreset?.shift_type || detectDefaultShiftByClock();
    const registeredUnitsForTurn = new Set(
      existingShifts
        .filter(
          (s) =>
            s.professional_id === currentUser?.id &&
            s.shift_date === defaultDate &&
            s.shift_type === defaultShift
        )
        .map((s) => s.unit_id)
    );
    const nextUnregistered = activeUnits.find((u) => !registeredUnitsForTurn.has(u.id));
    return nextUnregistered?.id || activeUnits[0]?.id || units[0]?.id || 'posto-a';
  });

  const [metrics, setMetrics] = useState<IndicatorNumericMetrics>(() => {
    if (!initialShift) return { ...EMPTY_METRICS };
    const loaded = { ...EMPTY_METRICS };
    INDICATOR_FIELDS.forEach((f) => {
      loaded[f.key] = initialShift[f.key] ?? null;
    });
    return loaded;
  });

  const [duplicateShift, setDuplicateShift] = useState<CareIndicatorShift | null>(null);
  const [isCheckingDup, setIsCheckingDup] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [submissionSuccess, setSubmissionSuccess] = useState(false);

  const selectedUnit = useMemo(
    () => units.find((u) => u.id === unitId) || activeUnits[0] || units[0],
    [units, activeUnits, unitId]
  );

  // Último plantão enviado/aprovado para o Posto selecionado (referência rápida para Censo)
  const lastShiftForPosto = useMemo(() => {
    return (
      existingShifts
        .filter(
          (s) =>
            s.unit_id === unitId &&
            s.id !== editingShiftId &&
            (s.status === 'APROVADO' || s.status === 'AGUARDANDO_VALIDACAO')
        )
        .sort((a, b) => b.shift_date.localeCompare(a.shift_date) || b.updated_at.localeCompare(a.updated_at))[0] ||
      null
    );
  }, [existingShifts, unitId, editingShiftId]);

  useEffect(() => {
    if (submissionSuccess) return;
    let active = true;
    const run = async () => {
      if (!currentUser?.id || !unitId || !shiftDate || !shiftType) return;
      setIsCheckingDup(true);
      try {
        const dup = await checkDuplicateShift({
          professionalId: currentUser.id,
          unitId,
          shiftDate,
          shiftType,
          excludeShiftId: editingShiftId,
        });
        if (active) setDuplicateShift(dup);
      } catch {
        if (active) setDuplicateShift(null);
      } finally {
        if (active) setIsCheckingDup(false);
      }
    };
    run();
    return () => {
      active = false;
    };
  }, [currentUser?.id, unitId, shiftDate, shiftType, editingShiftId, submissionSuccess]);

  const issues = useMemo(() => [] as ReturnType<typeof validateShiftIndicators>, []);
  const blockingErrors = useMemo(() => [] as ReturnType<typeof validateShiftIndicators>, []);
  const warnings = useMemo(() => [] as ReturnType<typeof validateShiftIndicators>, []);
  const missingFields = useMemo(() => getMissingMetricFields(metrics), [metrics]);

  const updateMetric = (key: keyof IndicatorNumericMetrics, val: number | null) => {
    setMetrics((prev) => ({ ...prev, [key]: val }));
  };

  const loadExistingForEdit = (existing: CareIndicatorShift) => {
    setEditingShiftId(existing.id);
    setEditingStatus(existing.status);
    setShiftDate(existing.shift_date);
    setUnitId(existing.unit_id);
    setShiftType(existing.shift_type);
    const loaded = { ...EMPTY_METRICS };
    INDICATOR_FIELDS.forEach((f) => {
      loaded[f.key] = existing[f.key] ?? null;
    });
    setMetrics(loaded);
    setDuplicateShift(null);
    toast.info('Registro carregado para continuidade.');
  };

  const handleCopyPreviousCensus = () => {
    if (!lastShiftForPosto) return;
    setMetrics((prev) => {
      const next = { ...prev };
      CENSUS_BASE_KEYS.forEach((k) => {
        const v = lastShiftForPosto[k];
        if (v !== null && v !== undefined) {
          next[k] = v;
        }
      });
      return next;
    });
    toast.success(
      `Censo base copiado de ${formatBrDate(lastShiftForPosto.shift_date)} (${lastShiftForPosto.shift_type}). Ajuste apenas o que mudou neste plantão.`
    );
  };

  const [isAutoFetchingCensus, setIsAutoFetchingCensus] = useState(false);
  const [censusSyncedPosto, setCensusSyncedPosto] = useState<string | null>(null);
  const lastFetchedPostoRef = useRef<string | null>(null);

  // Consulta e preenchimento 100% automático do censo a partir das admissões e evoluções ativas do Posto
  const autoFetchCensusForUnit = async (targetUnitId: string) => {
    const unitObj =
      units.find((u) => u.id === targetUnitId) ||
      activeUnits.find((u) => u.id === targetUnitId) ||
      selectedUnit;
    const extractPostoCode = (name?: string, id?: string): string => {
      const n = (name || '').trim();
      const i = (id || '').trim().toLowerCase();
      if (/posto\s*b/i.test(n) || i === 'posto-b' || /^b$/i.test(n)) return 'B';
      if (/posto\s*a/i.test(n) || i === 'posto-a' || /^a$/i.test(n)) return 'A';
      const numMatch = n.match(/\d+/)?.[0] || i.match(/\d+/)?.[0];
      return numMatch || 'A';
    };
    const postoNum = extractPostoCode(unitObj?.name, targetUnitId);

    setIsAutoFetchingCensus(true);
    try {
      const list = await fetchLatestPostoEvolutions(postoNum);
      const active = (list || []).filter(
        (item) => item.admission && item.admission.is_active !== false
      );

      let hospitalizedCount = active.length;
      let mvCount = 0;
      let totCount = 0;
      let tqtCount = 0;
      let tqtOffMvCount = 0;
      let o2Count = 0;
      let nivCount = 0;

      active.forEach(({ admission: adm, evolution: evo }) => {
        // Prioriza a evolução mais recente e faz fallback para a admissão
        const isVm = evo ? Boolean(evo.is_vm) : Boolean(adm.is_vm);
        const airway = (
          evo?.tipo_via_aerea ||
          (adm.rima_labial ? 'TOT' : adm.respiratory_status?.includes('tqt') ? 'TQT' : '') ||
          ''
        ).toUpperCase();
        const isTqt = Boolean(
          evo?.tqt_ar_ambiente ||
            airway.includes('TQT') ||
            adm.respiratory_status?.toLowerCase().includes('tqt') ||
            adm.outro_disp?.toLowerCase().includes('tqt')
        );
        const isTot = Boolean(!isTqt && (airway.includes('TOT') || (isVm && !isTqt)));

        const outroDisp = (evo?.outro_disp || adm.outro_disp || '').toLowerCase();
        const isNiv = Boolean(outroDisp.includes('vni') || evo?.modo_vm?.toLowerCase().includes('vni'));
        const isO2 = Boolean(
          !isVm &&
            !isNiv &&
            (outroDisp.includes('cateter') ||
              outroDisp.includes('máscara') ||
              outroDisp.includes('mascara') ||
              outroDisp.includes('o2') ||
              outroDisp.includes('cânula') ||
              outroDisp.includes('canula') ||
              outroDisp.includes('fluxo'))
        );

        if (isVm) {
          mvCount++;
          if (isTot) totCount++;
          if (isTqt) tqtCount++;
        } else {
          if (isTqt) {
            tqtCount++;
            tqtOffMvCount++;
          }
        }

        if (isNiv) nivCount++;
        if (isO2) o2Count++;
      });

      setMetrics((prev) => ({
        ...prev,
        patients_hospitalized: hospitalizedCount,
        patients_on_mv: mvCount,
        patients_intubated_tot: totCount,
        patients_tracheostomized: tqtCount,
        patients_tqt_off_mv: tqtOffMvCount,
        patients_oxygen_therapy: o2Count,
        patients_niv: nivCount,
      }));

      setCensusSyncedPosto(unitObj?.name || `Posto ${postoNum}`);
    } catch (err: any) {
      console.error('Erro ao consultar censo do sistema:', err);
    } finally {
      setIsAutoFetchingCensus(false);
    }
  };

  useEffect(() => {
    // Se estiver editando um plantão já existente e o posto não mudou, preserva o que já foi salvo
    if (initialShift && unitId === initialShift.unit_id && !lastFetchedPostoRef.current) {
      lastFetchedPostoRef.current = unitId;
      setCensusSyncedPosto(selectedUnit?.name || null);
      return;
    }

    if (lastFetchedPostoRef.current === unitId) return;
    lastFetchedPostoRef.current = unitId;

    autoFetchCensusForUnit(unitId);
  }, [unitId, initialShift]);

  const handleFillUnfilledWithZero = (categoryGroups?: string[]) => {
    setMetrics((prev) => {
      const next = { ...prev };
      INDICATOR_FIELDS.forEach((f) => {
        if (categoryGroups && !categoryGroups.includes(f.category)) return;
        if (next[f.key] === null || next[f.key] === undefined) {
          next[f.key] = 0;
        }
      });
      return next;
    });
    toast.success('Campos pendentes definidos como 0.');
  };

  const handleSaveDraft = async () => {
    if (duplicateShift) {
      toast.error('Já existe um registro para este profissional, posto, data e turno.');
      return;
    }
    setIsSaving(true);
    try {
      const saved = await saveIndicatorShift({
        shift: {
          id: editingShiftId,
          professional_id: currentUser.id,
          professional_name: currentUser.full_name,
          unit_id: selectedUnit?.id || unitId,
          unit_name: selectedUnit?.name || 'Posto A',
          shift_date: shiftDate,
          shift_type: shiftType,
          status: editingStatus === 'DEVOLVIDO_CORRECAO' ? 'DEVOLVIDO_CORRECAO' : 'RASCUNHO',
          ...metrics,
        },
        audit: {
          action: editingShiftId ? 'RASCUNHO_ATUALIZADO' : 'RASCUNHO_CRIADO',
          actor_id: currentUser.id,
          actor_name: currentUser.full_name,
          actor_role: indicatorRole,
          details: `Rascunho salvo — ${selectedUnit?.name || unitId} (${formatBrDate(shiftDate)} • ${shiftType}).`,
        },
      });
      setEditingShiftId(saved.id);
      setEditingStatus(saved.status);
      setDuplicateShift(null);
      toast.success('Rascunho salvo com sucesso!');
      await onSaved();
    } catch (err: any) {
      toast.error(err?.message || 'Não foi possível salvar o rascunho.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleFinalSubmit = async () => {
    if (duplicateShift && duplicateShift.id !== editingShiftId) {
      toast.error('Já existe um registro para este profissional, posto, data e turno.');
      setShowConfirmModal(false);
      return;
    }

    // Preenche automaticamente com 0 quaisquer campos que tenham ficado em branco
    const normalizedMetrics = { ...metrics };
    INDICATOR_FIELDS.forEach((f) => {
      if (!f.optional && (normalizedMetrics[f.key] === null || normalizedMetrics[f.key] === undefined)) {
        normalizedMetrics[f.key] = 0;
      }
    });

    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const saved = await saveIndicatorShift({
        shift: {
          id: editingShiftId,
          professional_id: currentUser.id,
          professional_name: currentUser.full_name,
          unit_id: selectedUnit?.id || unitId,
          unit_name: selectedUnit?.name || 'Posto A',
          shift_date: shiftDate,
          shift_type: shiftType,
          status: 'APROVADO',
          submitted_at: now,
          validated_at: now,
          validated_by_id: currentUser.id,
          validated_by_name: currentUser.full_name,
          return_justification: null,
          ...normalizedMetrics,
        },
        audit: {
          action: 'APROVADO',
          actor_id: currentUser.id,
          actor_name: currentUser.full_name,
          actor_role: indicatorRole,
          details: `Plantão registrado (${selectedUnit?.name || unitId} • ${formatBrDate(shiftDate)} • ${shiftType}).`,
        },
      });
      setMetrics(normalizedMetrics);
      setEditingShiftId(saved.id);
      setEditingStatus(saved.status);
      setDuplicateShift(null);
      setShowConfirmModal(false);
      setSubmissionSuccess(true);
      await onSaved();
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao salvar registro.');
      setShowConfirmModal(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleRegisterAnotherPosto = () => {
    const registeredUnitsForTurn = new Set(
      existingShifts
        .filter(
          (s) =>
            s.professional_id === currentUser?.id &&
            s.shift_date === shiftDate &&
            s.shift_type === shiftType
        )
        .map((s) => s.unit_id)
    );
    registeredUnitsForTurn.add(unitId);
    const nextUnregistered = activeUnits.find((u) => !registeredUnitsForTurn.has(u.id));
    const nextUnitId = nextUnregistered?.id || activeUnits.find((u) => u.id !== unitId)?.id || activeUnits[0]?.id || 'posto-a';

    setSubmissionSuccess(false);
    setEditingShiftId(undefined);
    setEditingStatus('RASCUNHO');
    setDuplicateShift(null);
    setMetrics({ ...EMPTY_METRICS });
    setStep(1);
    lastFetchedPostoRef.current = null;
    setUnitId(nextUnitId);
  };

  if (submissionSuccess) {
    return (
      <div className="max-w-2xl mx-auto py-8">
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 p-8 sm:p-10 text-center shadow-sm">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center mx-auto mb-5 border border-emerald-200 dark:border-emerald-800">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <span className="inline-flex items-center px-3 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800 mb-4">
            Status: PLANTÃO REGISTRADO
          </span>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mb-3">
            Registro do plantão salvo com sucesso!
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-8">
            Posto: <strong>{selectedUnit?.name}</strong> • Data: <strong>{formatBrDate(shiftDate)}</strong> • Turno:{' '}
            <strong>{shiftType}</strong>
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleRegisterAnotherPosto}
              className="w-full sm:w-auto h-12 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm transition-colors"
            >
              Registrar Outro Posto
            </button>
            <button
              type="button"
              onClick={onOpenMyRecords}
              className="w-full sm:w-auto h-12 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition-colors"
            >
              Ver Meus Registros
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="w-full sm:w-auto h-12 px-6 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-sm hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              Voltar ao Início
            </button>
          </div>
        </div>
      </div>
    );
  }

  const progressPct = (step / STEPS.length) * 100;
  const censoFields = INDICATOR_FIELDS.filter((f) => f.category === 'CENSO');
  const desmameFields = INDICATOR_FIELDS.filter((f) => f.category === 'DESMAME');
  const eventosVmFields = INDICATOR_FIELDS.filter((f) => f.category === 'EVENTOS_VM');
  const mobFields = INDICATOR_FIELDS.filter((f) => f.category === 'MOBILIZACAO');

  const getIssuesForField = (key: keyof IndicatorNumericMetrics) =>
    issues.filter((i) => i.fields.includes(key));

  const getStepBadgeInfo = (stepId: number) => {
    const stepErrors = blockingErrors.filter((e) => e.step === stepId).length;
    if (stepId === 1) {
      return { countText: duplicateShift ? 'Duplicado' : 'OK', complete: !duplicateShift, hasError: Boolean(duplicateShift) };
    }
    if (stepId === 2) {
      const filled = censoFields.filter((f) => metrics[f.key] !== null && metrics[f.key] !== undefined).length;
      return { countText: `${filled}/${censoFields.length}`, complete: filled === censoFields.length && stepErrors === 0, hasError: stepErrors > 0 };
    }
    if (stepId === 3) {
      const req = [...desmameFields, ...eventosVmFields].filter((f) => !f.optional);
      const filled = req.filter((f) => metrics[f.key] !== null && metrics[f.key] !== undefined).length;
      return { countText: `${filled}/${req.length}`, complete: filled === req.length && stepErrors === 0, hasError: stepErrors > 0 };
    }
    if (stepId === 4) {
      const filled = mobFields.filter((f) => metrics[f.key] !== null && metrics[f.key] !== undefined).length;
      return { countText: `${filled}/${mobFields.length}`, complete: filled === mobFields.length && stepErrors === 0, hasError: stepErrors > 0 };
    }
    return {
      countText: missingFields.length === 0 && blockingErrors.length === 0 ? 'Pronto' : 'Revisar',
      complete: missingFields.length === 0 && blockingErrors.length === 0,
      hasError: blockingErrors.length > 0,
    };
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-20">
      {/* Barra de Progresso Superior com contadores reais por etapa */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Etapa {step} de {STEPS.length} • {selectedUnit?.name || 'Posto'} ({shiftType})
            </span>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              {STEPS[step - 1].title}
            </h2>
          </div>
          {editingStatus === 'DEVOLVIDO_CORRECAO' && (
            <span className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800">
              Modo Correção Solicitada
            </span>
          )}
        </div>

        <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mb-3.5">
          <div
            className="h-full bg-blue-600 transition-all duration-300 rounded-full"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {STEPS.map((s) => {
            const isCurrent = s.id === step;
            const badge = getStepBadgeInfo(s.id);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id as any)}
                className={`text-left px-2 sm:px-3 py-2 rounded-xl border text-xs transition-all ${
                  badge.hasError
                    ? 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 font-bold'
                    : isCurrent
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-bold'
                    : badge.complete
                    ? 'border-emerald-200 bg-emerald-50/60 dark:bg-emerald-950/30 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-semibold'
                    : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] opacity-75">E{s.id}</span>
                  <span className="text-[10px] tabular-nums font-bold">{badge.countText}</span>
                </div>
                <span className="truncate block mt-0.5">{s.short}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Justificativa de devolução se estiver em modo correção */}
      {initialShift?.return_justification && editingStatus === 'DEVOLVIDO_CORRECAO' && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-800 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
              Motivo da Devolução pela Coordenação
            </p>
            <p className="text-sm text-rose-900 dark:text-rose-100 mt-0.5">
              {initialShift.return_justification}
            </p>
          </div>
        </div>
      )}

      {/* ETAPA 1 — IDENTIFICAÇÃO DO PLANTÃO E POSTO */}
      {step === 1 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7 space-y-6 shadow-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mb-1.5">
                <UserCheck className="w-4 h-4 text-blue-600" />
                Profissional Responsável
              </label>
              <p className="text-base font-bold text-slate-900 dark:text-white">
                {currentUser.full_name}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {currentUser.professional_register
                  ? `CREFITO: ${currentUser.professional_register}`
                  : 'Vinculado automaticamente ao usuário autenticado'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/40 p-4">
              <label
                htmlFor="shift-date"
                className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mb-2"
              >
                <Calendar className="w-4 h-4 text-blue-600" />
                Data do Plantão
              </label>
              <input
                id="shift-date"
                type="date"
                value={shiftDate}
                onChange={(e) => setShiftDate(e.target.value)}
                disabled={Boolean(editingShiftId)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60"
              />
            </div>
          </div>

          {/* Seleção Visual Rápida do Posto (Posto A e B) */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mb-3">
              <Building2 className="w-4 h-4 text-blue-600" />
              Selecione o Posto da UTI
            </label>

            {activeUnits.length <= 8 ? (
              <div className={`grid gap-2.5 ${activeUnits.length <= 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'}`}>
                {activeUnits.map((u) => {
                  const isSelected = unitId === u.id;
                  return (
                    <button
                      key={u.id}
                      type="button"
                      disabled={Boolean(editingShiftId)}
                      onClick={() => setUnitId(u.id)}
                      className={`text-left rounded-xl border-2 p-3 transition-all ${
                        isSelected
                          ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-100 hover:border-blue-400'
                      } disabled:opacity-70`}
                    >
                      <span className="text-sm font-extrabold block">{u.name}</span>
                      <span
                        className={`text-[11px] block mt-0.5 ${
                          isSelected ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {u.bed_range || `${u.bed_count} leitos`}
                      </span>
                      <span
                        className={`text-[10px] font-semibold block mt-1 ${
                          isSelected ? 'text-blue-100' : 'text-blue-600 dark:text-blue-400'
                        }`}
                      >
                        {u.bed_count} leitos oper.
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <select
                value={unitId}
                onChange={(e) => setUnitId(e.target.value)}
                disabled={Boolean(editingShiftId)}
                className="w-full h-12 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold text-base outline-none"
              >
                {activeUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.bed_count} leitos)
                  </option>
                ))}
              </select>
            )}
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>
                Ao selecionar o posto, o censo com os pacientes ativos (internados, VM, TOT, TQT, O2) é consultado e preenchido automaticamente.
              </span>
            </p>
          </div>

          {/* Turno — Dois Botões Grandes (pré-selecionado pelo horário) */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Selecione o Turno
              </label>
              {!editingShiftId && (
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Sugerido automaticamente pelo horário atual
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <button
                type="button"
                disabled={Boolean(editingShiftId)}
                onClick={() => setShiftType('Manhã')}
                className={`h-20 rounded-2xl border-2 flex items-center justify-center gap-4 px-6 transition-all ${
                  shiftType === 'Manhã'
                    ? 'border-blue-600 bg-blue-600 text-white shadow-md'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-200 hover:border-blue-300'
                } disabled:opacity-70`}
              >
                <Sun className="w-6 h-6" />
                <div className="text-left">
                  <span className="block text-base font-bold">Manhã</span>
                  <span className={`text-xs ${shiftType === 'Manhã' ? 'text-blue-100' : 'text-slate-500'}`}>
                    Plantão Diurno
                  </span>
                </div>
              </button>

              <button
                type="button"
                disabled={Boolean(editingShiftId)}
                onClick={() => setShiftType('Noite')}
                className={`h-20 rounded-2xl border-2 flex items-center justify-center gap-4 px-6 transition-all ${
                  shiftType === 'Noite'
                    ? 'border-blue-600 bg-blue-600 text-white shadow-md'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-200 hover:border-blue-300'
                } disabled:opacity-70`}
              >
                <Moon className="w-6 h-6" />
                <div className="text-left">
                  <span className="block text-base font-bold">Noite</span>
                  <span className={`text-xs ${shiftType === 'Noite' ? 'text-blue-100' : 'text-slate-500'}`}>
                    Plantão Noturno
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* Alerta de Duplicidade */}
          {!isCheckingDup && duplicateShift && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-rose-900 dark:text-rose-200">
                    Registro duplicado detectado para este plantão
                  </p>
                  <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5">
                    Você já possui um registro para <strong>{duplicateShift.unit_name}</strong> em{' '}
                    {formatBrDate(duplicateShift.shift_date)} ({duplicateShift.shift_type}) com situação{' '}
                    <strong>{duplicateShift.status.replace(/_/g, ' ')}</strong>.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => loadExistingForEdit(duplicateShift)}
                  className="h-11 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                >
                  Editar Registro Existente
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={async () => {
                    try {
                      setIsSaving(true);
                      await deleteIndicatorShift({
                        shiftId: duplicateShift.id,
                        audit: {
                          actor_id: currentUser.id,
                          actor_name: currentUser.full_name,
                          actor_role: indicatorRole,
                          justification: 'Excluído pelo profissional na tela de registro para refazimento.',
                        },
                      });
                      setDuplicateShift(null);
                      await onSaved();
                      toast.success('Registro anterior excluído! Você já pode refazer o plantão.');
                    } catch (err: any) {
                      toast.error(err?.message || 'Erro ao excluir registro anterior.');
                    } finally {
                      setIsSaving(false);
                    }
                  }}
                  className="h-11 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
                >
                  <RotateCcw className="w-4 h-4" />
                  Excluir e Refazer Agora
                </button>
                <button
                  type="button"
                  onClick={onOpenMyRecords}
                  className="h-11 px-4 rounded-xl border border-rose-300 bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 text-xs font-bold hover:bg-rose-100"
                >
                  Meus Registros
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ETAPA 2 — CENSO ASSISTENCIAL (Grade Compacta 2 Colunas + Cópia do último plantão do Posto) */}
      {step === 2 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center border border-blue-200 dark:border-blue-800">
                <Activity className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Censo Assistencial — {selectedUnit?.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Valores preenchidos automaticamente a partir das admissões ativas do {selectedUnit?.name}.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="h-10 px-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-2 shadow-xs">
                {isAutoFetchingCensus ? (
                  <>
                    <Sparkles className="w-4 h-4 text-emerald-600 animate-spin" />
                    <span>Sincronizando {selectedUnit?.name}...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>
                      Censo automático carregado ({metrics.patients_hospitalized ?? 0} internados)
                    </span>
                  </>
                )}
              </div>
              {lastShiftForPosto && (
                <button
                  type="button"
                  onClick={handleCopyPreviousCensus}
                  className="h-10 px-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-xs font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-100 inline-flex items-center gap-1.5 transition-colors"
                >
                  <CopyCheck className="w-4 h-4" />
                  Copiar censo anterior ({formatBrDate(lastShiftForPosto.shift_date)} · {lastShiftForPosto.shift_type})
                </button>
              )}
              <button
                type="button"
                onClick={() => handleFillUnfilledWithZero(['CENSO'])}
                className="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-400 hover:text-blue-700 transition-colors"
              >
                Preencher vazios com 0
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {censoFields.map((field) => {
              const prevVal = lastShiftForPosto ? lastShiftForPosto[field.key] : null;
              const hint =
                lastShiftForPosto && prevVal !== null && prevVal !== undefined
                  ? `Último plantão (${lastShiftForPosto.shift_type}): ${prevVal}`
                  : null;
              return (
                <IndicatorStepperCard
                  key={field.key}
                  field={field}
                  value={metrics[field.key]}
                  onChange={(v) => updateMetric(field.key, v)}
                  issues={getIssuesForField(field.key)}
                  compact
                  referenceHint={hint}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* ETAPA 3 — VENTILAÇÃO MECÂNICA E DESMAME */}
      {step === 3 && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center border border-blue-200 dark:border-blue-800">
                <Wind className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Ventilação Mecânica e Desmame — {selectedUnit?.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Desmame separado dos eventos ventilatórios e denominadores 48h/72h.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleFillUnfilledWithZero(['DESMAME', 'EVENTOS_VM'])}
              className="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-400 hover:text-blue-700 transition-colors"
            >
              Tudo zerado nesta etapa (0)
            </button>
          </div>

          {/* Subseção A: Acompanhamento do Desmame */}
          <div className="rounded-2xl border border-blue-200 dark:border-blue-900/70 bg-blue-50/40 dark:bg-blue-950/15 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-200/70 dark:border-blue-900/50 pb-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                1. Acompanhamento do Desmame
              </span>
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-500">
                  VM no censo:{' '}
                  <strong className="text-slate-800 dark:text-slate-200 tabular-nums">
                    {metrics.patients_on_mv ?? '—'}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => handleFillUnfilledWithZero(['DESMAME'])}
                  className="text-[11px] font-bold text-blue-700 hover:underline"
                >
                  Zerar pendentes (0)
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {desmameFields.map((field) => (
                <IndicatorStepperCard
                  key={field.key}
                  field={field}
                  value={metrics[field.key]}
                  onChange={(v) => updateMetric(field.key, v)}
                  issues={getIssuesForField(field.key)}
                  compact
                />
              ))}
            </div>
          </div>

          {/* Subseção B: Eventos Ventilatórios */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                  2. Eventos Ventilatórios e Acompanhamento (48h / 72h)
                </span>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Informe nos denominadores apenas eventos cuja janela (48h / 72h) já foi concluída.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleFillUnfilledWithZero(['EVENTOS_VM'])}
                className="h-9 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-blue-400 inline-flex items-center gap-1.5 shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                Sem eventos neste plantão (0)
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {eventosVmFields.map((field) => (
                <IndicatorStepperCard
                  key={field.key}
                  field={field}
                  value={metrics[field.key]}
                  onChange={(v) => updateMetric(field.key, v)}
                  issues={getIssuesForField(field.key)}
                  compact
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ETAPA 4 — MOBILIZAÇÃO E FUNCIONALIDADE */}
      {step === 4 && (
        <div className="rounded-2xl border-2 border-blue-200 dark:border-blue-900 bg-linear-to-b from-blue-50/60 to-white dark:from-blue-950/25 dark:to-slate-900 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
                <PersonStanding className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                  Destaque Assistencial • {selectedUnit?.name}
                </span>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  Mobilização e Funcionalidade
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleFillUnfilledWithZero(['MOBILIZACAO'])}
              className="h-10 px-3.5 rounded-xl border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-800 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-50 transition-colors"
            >
              Preencher vazios com 0
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {mobFields.map((field) => (
              <IndicatorStepperCard
                key={field.key}
                field={field}
                value={metrics[field.key]}
                onChange={(v) => updateMetric(field.key, v)}
                issues={getIssuesForField(field.key)}
                accentVariant="teal"
                compact
              />
            ))}
          </div>
        </div>
      )}

      {/* ETAPA 5 — REVISÃO E ENVIO DO PLANTÃO */}
      {step === 5 && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center border border-blue-200 dark:border-blue-800">
                <FileCheck2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Revisão Geral antes do Envio
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {currentUser.full_name} • <strong>{selectedUnit?.name}</strong> • {formatBrDate(shiftDate)} • Turno{' '}
                  {shiftType}
                </p>
              </div>
            </div>
            {missingFields.length > 0 && (
              <button
                type="button"
                onClick={() => handleFillUnfilledWithZero()}
                className="h-10 px-4 rounded-xl bg-amber-50 text-amber-800 border border-amber-300 text-xs font-bold hover:bg-amber-100 transition-colors"
              >
                Completar {missingFields.length} campo(s) vazio(s) com 0
              </button>
            )}
          </div>

          {missingFields.length > 0 && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 p-4 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
                  Existem {missingFields.length} indicador(es) obrigatório(s) não preenchido(s)
                </p>
                <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                  Confirme todos os campos (informando 0 quando não houver ocorrências) antes do envio definitivo.
                </p>
              </div>
            </div>
          )}

          {blockingErrors.length > 0 && (
            <div className="rounded-2xl border border-rose-300 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 p-4 space-y-2">
              <div className="flex items-center gap-2 text-rose-800 dark:text-rose-200 font-bold text-sm">
                <AlertCircle className="w-5 h-5 text-rose-600" />
                Inconsistências Detectadas — Envio Bloqueado até Correção
              </div>
              <ul className="space-y-1 pl-7 list-disc text-xs text-rose-700 dark:text-rose-300">
                {blockingErrors.map((err) => (
                  <li key={err.id}>{err.message}</li>
                ))}
              </ul>
            </div>
          )}

          {warnings.length > 0 && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-amber-800 dark:text-amber-200 font-bold text-sm">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
                Alertas Informativos (Verificação Recomendada)
              </div>
              <ul className="space-y-1 pl-7 list-disc text-xs text-amber-800 dark:text-amber-300">
                {warnings.map((w) => (
                  <li key={w.id}>{w.message}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              { title: 'Censo Assistencial', stepNum: 2 as const, fields: censoFields },
              { title: 'Acompanhamento do Desmame', stepNum: 3 as const, fields: desmameFields },
              { title: 'Eventos Ventilatórios', stepNum: 3 as const, fields: eventosVmFields },
              { title: 'Mobilização e Funcionalidade', stepNum: 4 as const, fields: mobFields },
            ].map((group) => (
              <div
                key={group.title}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs"
              >
                <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                    {group.title}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setStep(group.stepNum)}
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    Editar Etapa {group.stepNum}
                  </button>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {group.fields.map((f) => {
                    const val = metrics[f.key];
                    const isEmpty = val === null || val === undefined;
                    return (
                      <div key={f.key} className="px-4 py-2 flex items-center justify-between gap-3">
                        <span className="text-xs text-slate-700 dark:text-slate-300">{f.shortLabel}</span>
                        <span
                          className={`text-sm font-bold tabular-nums ${
                            isEmpty
                              ? f.optional
                                ? 'text-slate-400'
                                : 'text-amber-600 dark:text-amber-400'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {isEmpty ? (f.optional ? 'Opcional (vazio)' : 'Não preenchido') : val}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Rodapé Fixo de Navegação e Ações (Sticky Footer) */}
      <div className="sticky bottom-3 z-20 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-3.5 sm:p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 shadow-lg">
        <div className="flex items-center gap-2">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(1, s - 1) as any)}
              className="h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              {step === 5 ? 'Voltar e Editar' : 'Anterior'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onCancel}
              className="h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs sm:text-sm hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              Cancelar
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <button
            type="button"
            disabled={isSaving || Boolean(duplicateShift)}
            onClick={handleSaveDraft}
            className="h-11 px-4 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-blue-100 disabled:opacity-50 transition-colors"
          >
            <Save className="w-4 h-4" />
            Salvar Rascunho
          </button>

          {step < 5 ? (
            <button
              type="button"
              disabled={step === 1 && Boolean(duplicateShift)}
              onClick={() => setStep((s) => Math.min(5, s + 1) as any)}
              className="h-11 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 disabled:opacity-50 transition-colors shadow-xs"
            >
              Próxima Etapa
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={isSaving || Boolean(duplicateShift && duplicateShift.id !== editingShiftId)}
              onClick={handleFinalSubmit}
              className="h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 disabled:opacity-50 transition-colors shadow-xs"
            >
              <Send className="w-4 h-4" />
              {isSaving ? 'Salvando...' : 'Finalizar e Salvar Plantão'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default ShiftCollectionForm;
