import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  RotateCcw,
  Eye,
  ShieldCheck,
  Search,
  Calendar,
  Building2,
  User,
  Clock,
  MessageSquareWarning,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  CheckSquare,
  Square,
  History,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { UserProfile } from '../../types';
import {
  CareIndicatorAuditLog,
  CareIndicatorShift,
  CareUnitConfig,
  INDICATOR_FIELDS,
  IndicatorRole,
} from '../../types/careIndicators';
import {
  fetchIndicatorAuditLogs,
  formatBrDate,
  formatBrDateTime,
  getMissingMetricFields,
  saveIndicatorShift,
  validateShiftIndicators,
} from '../../services/careIndicatorsApi';
import ShiftDetailModal, { ShiftStatusBadge } from './ShiftDetailModal';
import ShiftCoverageCalendar from './ShiftCoverageCalendar';

interface Props {
  currentUser: UserProfile;
  indicatorRole: IndicatorRole;
  shifts: CareIndicatorShift[];
  units: CareUnitConfig[];
  onRefresh: () => Promise<void> | void;
  externalUnitId?: string | 'ALL';
  externalShiftType?: 'ALL' | 'Manhã' | 'Noite';
  calendarMonth?: number;
  calendarYear?: number;
}

const ValidationQueueView: React.FC<Props> = ({
  currentUser,
  indicatorRole,
  shifts,
  units,
  onRefresh,
  externalUnitId,
  externalShiftType,
  calendarMonth,
  calendarYear,
}) => {
  const now = new Date();
  const [statusFilter, setStatusFilter] = useState<'PENDENTES' | 'ALL' | CareIndicatorShift['status']>('PENDENTES');
  const [localUnitFilter, setLocalUnitFilter] = useState<string>('ALL');
  const [localShiftTypeFilter, setLocalShiftTypeFilter] = useState<'ALL' | 'Manhã' | 'Noite'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [showCalendar, setShowCalendar] = useState(true);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedShift, setSelectedShift] = useState<CareIndicatorShift | null>(null);
  const [mobileModalShift, setMobileModalShift] = useState<CareIndicatorShift | null>(null);
  const [selectedLogs, setSelectedLogs] = useState<CareIndicatorAuditLog[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);

  const [returnTarget, setReturnTarget] = useState<CareIndicatorShift | null>(null);
  const [returnJustification, setReturnJustification] = useState('');

  const unitFilter = externalUnitId !== undefined ? externalUnitId : localUnitFilter;
  const shiftTypeFilter = externalShiftType !== undefined ? externalShiftType : localShiftTypeFilter;
  const activeMonth = calendarMonth !== undefined ? calendarMonth : now.getMonth();
  const activeYear = calendarYear !== undefined ? calendarYear : now.getFullYear();

  const sortedPostos = useMemo(
    () => units.slice().sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true })),
    [units]
  );

  const submittedTeamShifts = useMemo(() => {
    return shifts
      .filter((s) => s.status !== 'RASCUNHO')
      .filter((s) => {
        if (statusFilter === 'PENDENTES') {
          return s.status === 'AGUARDANDO_VALIDACAO' || Boolean(s.correction_requested_reason);
        }
        if (statusFilter !== 'ALL') return s.status === statusFilter;
        return true;
      })
      .filter((s) => (unitFilter === 'ALL' ? true : s.unit_id === unitFilter))
      .filter((s) => (shiftTypeFilter === 'ALL' ? true : s.shift_type === shiftTypeFilter))
      .filter((s) => {
        if (!searchTerm.trim()) return true;
        const q = searchTerm.toLowerCase();
        return (
          s.professional_name.toLowerCase().includes(q) ||
          s.unit_name.toLowerCase().includes(q) ||
          formatBrDate(s.shift_date).includes(q)
        );
      })
      .sort((a, b) => {
        const prioA = a.status === 'AGUARDANDO_VALIDACAO' ? 0 : a.correction_requested_reason ? 1 : 2;
        const prioB = b.status === 'AGUARDANDO_VALIDACAO' ? 0 : b.correction_requested_reason ? 1 : 2;
        if (prioA !== prioB) return prioA - prioB;
        return b.shift_date.localeCompare(a.shift_date);
      });
  }, [shifts, statusFilter, unitFilter, shiftTypeFilter, searchTerm]);

  const pendingCount = useMemo(
    () =>
      shifts.filter(
        (s) => s.status === 'AGUARDANDO_VALIDACAO' || Boolean(s.correction_requested_reason)
      ).length,
    [shifts]
  );

  const getQualityBadge = (shift: CareIndicatorShift) => {
    const missing = getMissingMetricFields(shift);
    const issues = validateShiftIndicators(shift);
    const errors = issues.filter((i) => i.severity === 'error');
    const warnings = issues.filter((i) => i.severity === 'warning');
    const clean = missing.length === 0 && errors.length === 0 && warnings.length === 0;
    return { missing, errors, warnings, clean };
  };

  const approvableInQueue = useMemo(
    () => submittedTeamShifts.filter((s) => s.status !== 'APROVADO'),
    [submittedTeamShifts]
  );

  const cleanApprovableIds = useMemo(
    () => approvableInQueue.filter((s) => getQualityBadge(s).clean).map((s) => s.id),
    [approvableInQueue]
  );

  const openShiftReview = async (shift: CareIndicatorShift, openMobileModal = false) => {
    setSelectedShift(shift);
    if (openMobileModal) {
      setMobileModalShift(shift);
    }
    try {
      const logs = await fetchIndicatorAuditLogs(shift.id);
      setSelectedLogs(logs);
    } catch {
      setSelectedLogs([]);
    }
  };

  const selectedIndex = useMemo(
    () => (selectedShift ? submittedTeamShifts.findIndex((s) => s.id === selectedShift.id) : -1),
    [selectedShift, submittedTeamShifts]
  );

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSelectAllClean = () => {
    if (cleanApprovableIds.length === 0) {
      toast.info('Nenhum registro pendente 100% consistente na fila atual.');
      return;
    }
    setSelectedIds(cleanApprovableIds);
  };

  const approveSingleShift = async (shift: CareIndicatorShift) => {
    const nowIso = new Date().toISOString();
    await saveIndicatorShift({
      shift: {
        ...shift,
        status: 'APROVADO',
        validated_at: nowIso,
        validated_by_id: currentUser.id,
        validated_by_name: currentUser.full_name,
        return_justification: null,
        correction_requested_reason: null,
        correction_requested_at: null,
      },
      audit: {
        action: 'APROVADO',
        actor_id: currentUser.id,
        actor_name: currentUser.full_name,
        actor_role: indicatorRole,
        details: `Registro aprovado pela coordenação (${shift.unit_name} • ${formatBrDate(shift.shift_date)} • ${shift.shift_type} — ${shift.professional_name}).`,
      },
    });
  };

  const handleApprove = async (shift: CareIndicatorShift) => {
    setIsProcessing(true);
    try {
      await approveSingleShift(shift);
      toast.success('Registro aprovado com sucesso!');
      setSelectedIds((prev) => prev.filter((id) => id !== shift.id));
      if (mobileModalShift?.id === shift.id) setMobileModalShift(null);
      // Avança automaticamente para o próximo da fila se houver
      const nextCandidate = submittedTeamShifts.find((s) => s.id !== shift.id && s.status !== 'APROVADO');
      setSelectedShift(nextCandidate || null);
      await onRefresh();
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao aprovar registro.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleBatchApprove = async () => {
    const targets = submittedTeamShifts.filter(
      (s) => selectedIds.includes(s.id) && s.status !== 'APROVADO'
    );
    if (targets.length === 0) return;

    setIsProcessing(true);
    let okCount = 0;
    try {
      for (const s of targets) {
        await approveSingleShift(s);
        okCount += 1;
      }
      toast.success(`${okCount} plantão(ões) aprovado(s) em lote!`);
      setSelectedIds([]);
      setSelectedShift(null);
      await onRefresh();
    } catch (err: any) {
      toast.error(err?.message || `Erro durante aprovação em lote (${okCount} concluídos).`);
      await onRefresh();
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmReturn = async () => {
    if (!returnTarget) return;
    if (returnJustification.trim().length < 5) {
      toast.error('A justificativa é obrigatória ao devolver um registro para correção.');
      return;
    }
    setIsProcessing(true);
    try {
      const nowIso = new Date().toISOString();
      await saveIndicatorShift({
        shift: {
          ...returnTarget,
          status: 'DEVOLVIDO_CORRECAO',
          validated_at: nowIso,
          validated_by_id: currentUser.id,
          validated_by_name: currentUser.full_name,
          return_justification: returnJustification.trim(),
          correction_requested_reason: null,
          correction_requested_at: null,
        },
        audit: {
          action: 'DEVOLVIDO_PARA_CORRECAO',
          actor_id: currentUser.id,
          actor_name: currentUser.full_name,
          actor_role: indicatorRole,
          details: `Registro devolvido para correção (${returnTarget.unit_name} • ${formatBrDate(returnTarget.shift_date)} • ${returnTarget.shift_type} — ${returnTarget.professional_name}).`,
          justification: returnJustification.trim(),
        },
      });
      toast.success('Registro devolvido para correção com justificativa.');
      setReturnTarget(null);
      setReturnJustification('');
      setMobileModalShift(null);
      setSelectedShift(null);
      await onRefresh();
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao devolver registro.');
    } finally {
      setIsProcessing(false);
    }
  };

  const categories = [
    { id: 'censo', title: 'Censo Assistencial', groups: ['CENSO'] },
    { id: 'desmame', title: 'Desmame', groups: ['DESMAME'] },
    { id: 'eventos', title: 'Eventos VM (48h/72h)', groups: ['EVENTOS_VM'] },
    { id: 'mob', title: 'Mobilização', groups: ['MOBILIZACAO'] },
  ];

  const isControlledFilters = externalUnitId !== undefined;

  return (
    <div className="space-y-5">
      {/* Cabeçalho, Controles em Lote e Filtros */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center border border-blue-200 dark:border-blue-800">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Validação e Auditoria da Equipe
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Selecione um plantão para conferir lado a lado ou aprove múltiplos registros consistentes em lote.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCalendar((v) => !v)}
              className={`h-9 px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                showCalendar
                  ? 'border-blue-300 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:border-blue-800 dark:text-blue-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              {showCalendar ? 'Ocultar Mapa' : 'Mapa Semáforo'}
            </button>

            <span className="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-bold text-amber-800 dark:text-amber-300 tabular-nums">
              {pendingCount} pendente(s)
            </span>
          </div>
        </div>

        <div className={`grid grid-cols-1 sm:grid-cols-2 ${isControlledFilters ? 'lg:grid-cols-2' : 'lg:grid-cols-4'} gap-3 pt-2 border-t border-slate-100 dark:border-slate-800`}>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar profissional, posto ou data..."
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-100 outline-none focus:border-blue-600"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none focus:border-blue-600"
          >
            <option value="PENDENTES">Pendentes & Solicitações de Correção</option>
            <option value="ALL">Todos os enviados</option>
            <option value="AGUARDANDO_VALIDACAO">Aguardando Validação</option>
            <option value="APROVADO">Aprovados</option>
            <option value="DEVOLVIDO_CORRECAO">Devolvidos para Correção</option>
          </select>

          {!isControlledFilters && (
            <>
              <select
                value={unitFilter}
                onChange={(e) => setLocalUnitFilter(e.target.value)}
                className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none focus:border-blue-600"
              >
                <option value="ALL">Todos os Postos</option>
                {sortedPostos.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>

              <select
                value={shiftTypeFilter}
                onChange={(e) => setLocalShiftTypeFilter(e.target.value as any)}
                className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none focus:border-blue-600"
              >
                <option value="ALL">Todos os Turnos</option>
                <option value="Manhã">Manhã</option>
                <option value="Noite">Noite</option>
              </select>
            </>
          )}
        </div>

        {/* Barra de Aprovação em Lote */}
        {approvableInQueue.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSelectAllClean}
                className="h-9 px-3 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold hover:bg-emerald-100 inline-flex items-center gap-1.5"
              >
                <CheckSquare className="w-3.5 h-3.5" />
                Selecionar consistentes ({cleanApprovableIds.length})
              </button>
              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="h-9 px-3 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Limpar seleção ({selectedIds.length})
                </button>
              )}
            </div>

            {selectedIds.length > 0 && (
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleBatchApprove}
                className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                {isProcessing ? 'Aprovando...' : `Aprovar selecionados (${selectedIds.length})`}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Mapa Semáforo de Cobertura */}
      {showCalendar && (
        <ShiftCoverageCalendar
          shifts={shifts}
          units={units}
          month={activeMonth}
          year={activeYear}
          selectedUnitId={unitFilter}
          onSelectShift={(s) => openShiftReview(s, false)}
        />
      )}

      {/* Split View: Lista à Esquerda + Conferência Lado a Lado à Direita */}
      {submittedTeamShifts.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            Nenhum plantão encontrado nesta fila.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Altere os filtros acima para visualizar registros já validados ou devolvidos.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Coluna Esquerda: Fila de Plantões */}
          <div className={`${selectedShift ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-3`}>
            {submittedTeamShifts.map((shift) => {
              const q = getQualityBadge(shift);
              const isSelected = selectedIds.includes(shift.id);
              const isActiveDetail = selectedShift?.id === shift.id;
              return (
                <div
                  key={shift.id}
                  onClick={() => openShiftReview(shift, false)}
                  className={`cursor-pointer rounded-2xl border p-4 transition-all shadow-xs ${
                    isActiveDetail
                      ? 'border-blue-600 bg-blue-50/30 dark:bg-blue-950/20 ring-2 ring-blue-500/20'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-300'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      {shift.status !== 'APROVADO' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSelectId(shift.id);
                          }}
                          className="mt-0.5 text-slate-400 hover:text-blue-600 shrink-0"
                          title="Selecionar para aprovação em lote"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-5 h-5 text-blue-600" />
                          ) : (
                            <Square className="w-5 h-5" />
                          )}
                        </button>
                      )}

                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                            <User className="w-4 h-4 text-blue-600" />
                            {shift.professional_name}
                          </span>
                          <ShiftStatusBadge status={shift.status} />
                          {q.clean ? (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                              Sem inconsistências
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
                              <AlertTriangle className="w-3 h-3" />
                              {q.errors.length > 0
                                ? `${q.errors.length} erro(s)`
                                : `${q.warnings.length + q.missing.length} alerta(s)`}
                            </span>
                          )}
                          {shift.correction_requested_reason && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-300 text-[11px] font-semibold">
                              <MessageSquareWarning className="w-3 h-3" />
                              Solicitou Correção
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1 font-semibold text-blue-700 dark:text-blue-400">
                            <Building2 className="w-3.5 h-3.5" />
                            {shift.unit_name}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" />
                            {formatBrDate(shift.shift_date)} • <strong>{shift.shift_type}</strong>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {formatBrDateTime(shift.submitted_at)}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-x-3.5 gap-y-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                          <span>Internados: <strong>{shift.patients_hospitalized ?? '—'}</strong></span>
                          <span>VM: <strong>{shift.patients_on_mv ?? '—'}</strong></span>
                          <span>Condutas: <strong>{shift.respiratory_conducts ?? '—'}</strong></span>
                          <span>TRE: <strong>{shift.patients_sbt_performed ?? '—'}</strong></span>
                          <span>Mobilizados: <strong>{shift.mobilized_out_of_bed ?? '—'}</strong></span>
                        </div>
                      </div>
                    </div>

                    <div
                      className="flex flex-wrap items-center gap-2 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => openShiftReview(shift, true)}
                        className="lg:hidden h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 text-xs font-semibold flex items-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Conferir
                      </button>

                      {shift.status !== 'APROVADO' && (
                        <button
                          type="button"
                          disabled={isProcessing}
                          onClick={() => handleApprove(shift)}
                          className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Aprovar
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={() => {
                          setReturnTarget(shift);
                          setReturnJustification('');
                        }}
                        className="h-9 px-3 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Devolver
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Coluna Direita: Painel Lateral de Conferência Lado a Lado (Desktop) */}
          {selectedShift && (
            <div className="hidden lg:block lg:col-span-5 sticky top-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
              <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase text-blue-600 block">
                    Conferência Lado a Lado
                  </span>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {selectedShift.unit_name} • {formatBrDate(selectedShift.shift_date)} ({selectedShift.shift_type})
                  </h4>
                  <p className="text-xs text-slate-500">{selectedShift.professional_name}</p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={selectedIndex <= 0}
                    onClick={() => selectedIndex > 0 && openShiftReview(submittedTeamShifts[selectedIndex - 1], false)}
                    className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 disabled:opacity-35 hover:bg-slate-100"
                    title="Plantão anterior"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={selectedIndex < 0 || selectedIndex >= submittedTeamShifts.length - 1}
                    onClick={() =>
                      selectedIndex < submittedTeamShifts.length - 1 &&
                      openShiftReview(submittedTeamShifts[selectedIndex + 1], false)
                    }
                    className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 disabled:opacity-35 hover:bg-slate-100"
                    title="Próximo plantão"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedShift(null)}
                    className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:bg-slate-100"
                    title="Fechar painel"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="p-4 space-y-4 max-h-[68vh] overflow-y-auto">
                {selectedShift.correction_requested_reason && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    <strong>Solicitação de correção:</strong> {selectedShift.correction_requested_reason}
                  </div>
                )}

                {(() => {
                  const q = getQualityBadge(selectedShift);
                  if (q.errors.length === 0 && q.warnings.length === 0) return null;
                  return (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-1 text-xs text-amber-900">
                      <p className="font-bold">Alertas de validação clínica:</p>
                      {[...q.errors, ...q.warnings].map((iss) => (
                        <p key={iss.id}>• {iss.message}</p>
                      ))}
                    </div>
                  );
                })()}

                {categories.map((cat) => {
                  const fields = INDICATOR_FIELDS.filter((f) => cat.groups.includes(f.category));
                  return (
                    <div
                      key={cat.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden"
                    >
                      <div className="px-3 py-2 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">
                        <span className="text-[11px] font-bold uppercase text-blue-700 dark:text-blue-400">
                          {cat.title}
                        </span>
                      </div>
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {fields.map((f) => {
                          const v = selectedShift[f.key];
                          return (
                            <div key={f.key} className="px-3 py-1.5 flex items-center justify-between text-xs">
                              <span className="text-slate-600 dark:text-slate-300">{f.shortLabel}</span>
                              <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                                {v === null || v === undefined ? '—' : v}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                {selectedLogs.length > 0 && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                    <div className="px-3 py-2 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5">
                      <History className="w-3.5 h-3.5 text-blue-600" />
                      <span className="text-[11px] font-bold uppercase text-slate-600 dark:text-slate-300">
                        Auditoria ({selectedLogs.length})
                      </span>
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-40 overflow-y-auto">
                      {selectedLogs.map((log) => (
                        <div key={log.id} className="px-3 py-2 text-[11px] space-y-0.5">
                          <div className="flex justify-between font-bold text-slate-800 dark:text-slate-200">
                            <span>{log.action.replace(/_/g, ' ')}</span>
                            <span className="text-slate-400 tabular-nums">{formatBrDateTime(log.created_at)}</span>
                          </div>
                          <p className="text-slate-500">{log.details}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => {
                    setReturnTarget(selectedShift);
                    setReturnJustification('');
                  }}
                  className="h-10 px-3.5 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Devolver
                </button>
                {selectedShift.status !== 'APROVADO' && (
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => handleApprove(selectedShift)}
                    className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Aprovar Registro
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal de Conferência Completa no Mobile */}
      <ShiftDetailModal
        shift={mobileModalShift}
        auditLogs={selectedLogs}
        onClose={() => setMobileModalShift(null)}
        footerActions={
          mobileModalShift ? (
            <>
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => {
                  setReturnTarget(mobileModalShift);
                  setReturnJustification('');
                }}
                className="h-11 px-4 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 text-sm font-bold flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                Devolver
              </button>
              {mobileModalShift.status !== 'APROVADO' && (
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => handleApprove(mobileModalShift)}
                  className="h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Aprovar Registro
                </button>
              )}
            </>
          ) : undefined
        }
      />

      {/* Modal Obrigatório de Justificativa para Devolução */}
      {returnTarget && (
        <div className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-md w-full p-6 space-y-4">
            <h4 className="text-lg font-bold text-slate-900 dark:text-white">
              Devolver Registro para Correção
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {returnTarget.unit_name} • Plantão de <strong>{returnTarget.professional_name}</strong> em{' '}
              <strong>{formatBrDate(returnTarget.shift_date)}</strong> ({returnTarget.shift_type}).
              Informe obrigatoriamente a justificativa.
            </p>
            <textarea
              rows={4}
              value={returnJustification}
              onChange={(e) => setReturnJustification(e.target.value)}
              placeholder="Justificativa obrigatória da coordenação..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-sm text-slate-900 dark:text-white outline-none focus:border-rose-500"
            />
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => setReturnTarget(null)}
                className="h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isProcessing || returnJustification.trim().length < 5}
                onClick={handleConfirmReturn}
                className="h-11 px-5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold disabled:opacity-50"
              >
                {isProcessing ? 'Devolvendo...' : 'Confirmar Devolução'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ValidationQueueView;
