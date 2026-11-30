import React, { useEffect, useMemo, useState } from 'react';
import {
  FileBarChart,
  FileSpreadsheet,
  FileText,
  Calendar,
  Building2,
  User,
  BarChart3,
  ShieldCheck,
  Eye,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { UserProfile } from '../../types';
import {
  CareIndicatorAuditLog,
  CareIndicatorShift,
  CareUnitConfig,
  DashboardFilters,
  INDICATOR_FIELDS,
  IndicatorRole,
  NATURE_BADGE_LABELS,
} from '../../types/careIndicators';
import {
  computeIndicatorSummary,
  deleteIndicatorShift,
  fetchIndicatorAuditLogs,
  filterIndicatorShifts,
  formatBrDate,
  formatDecimal,
  formatRate,
} from '../../services/careIndicatorsApi';
import {
  exportIndicatorsToExcel,
  exportIndicatorsToPdf,
  ReportMetadata,
} from '../../services/careIndicatorsExport';
import ShiftDetailModal, { ShiftStatusBadge } from './ShiftDetailModal';
import IndicatorsSumPanel from './IndicatorsSumPanel';

interface Props {
  currentUser: UserProfile;
  indicatorRole?: IndicatorRole;
  shifts: CareIndicatorShift[];
  units: CareUnitConfig[];
  externalUnitId?: string;
  externalShiftType?: 'ALL' | 'Manhã' | 'Noite';
  externalMonth?: number | 'ALL';
  externalYear?: number;
  externalStatus?: DashboardFilters['status'];
  onRefresh?: () => Promise<void> | void;
}

const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const getTodayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const getWeekAgoIso = () => {
  const d = new Date();
  d.setDate(d.getDate() - 6);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const IndicatorsReportsView: React.FC<Props> = ({
  currentUser,
  indicatorRole,
  shifts,
  units,
  externalUnitId,
  externalShiftType,
  externalMonth,
  externalYear,
  externalStatus,
  onRefresh,
}) => {
  const isAdmin = indicatorRole === 'ADMINISTRADOR' || currentUser.role === 'admin';
  const [selectedShift, setSelectedShift] = useState<CareIndicatorShift | null>(null);
  const [selectedLogs, setSelectedLogs] = useState<CareIndicatorAuditLog[]>([]);
  const [deleteModalShift, setDeleteModalShift] = useState<CareIndicatorShift | null>(null);
  const [isDeletingShift, setIsDeletingShift] = useState(false);

  const handleOpenDetails = async (s: CareIndicatorShift) => {
    setSelectedShift(s);
    try {
      const logs = await fetchIndicatorAuditLogs(s.id);
      setSelectedLogs(logs);
    } catch {
      setSelectedLogs([]);
    }
  };

  const handleDeleteShift = async (s?: CareIndicatorShift) => {
    const target = s || deleteModalShift;
    if (!target) return;
    setIsDeletingShift(true);
    try {
      await deleteIndicatorShift({
        shiftId: target.id,
        audit: {
          actor_id: currentUser.id,
          actor_name: currentUser.full_name,
          actor_role: indicatorRole || 'ADMINISTRADOR',
          justification: 'Exclusão realizada pelo Administrador.',
        },
      });
      setDeleteModalShift(null);
      setSelectedShift(null);
      toast.success(
        `Registro de ${formatBrDate(target.shift_date)} (${target.shift_type} - ${target.unit_name}) do profissional ${target.professional_name} excluído com sucesso.`
      );
      if (onRefresh) await onRefresh();
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao excluir registro.');
      throw err;
    } finally {
      setIsDeletingShift(false);
    }
  };
  const now = new Date();
  const [reportKind, setReportKind] = useState<'diario' | 'semanal' | 'mensal'>('mensal');
  const [dailyDate, setDailyDate] = useState(getTodayIso());
  const [weekStart, setWeekStart] = useState(getWeekAgoIso());
  const [weekEnd, setWeekEnd] = useState(getTodayIso());
  const [month, setMonth] = useState(
    typeof externalMonth === 'number' ? externalMonth : now.getMonth()
  );
  const [year, setYear] = useState(externalYear ?? now.getFullYear());
  const [unitId, setUnitId] = useState<string>(externalUnitId ?? 'ALL');
  const [shiftType, setShiftType] = useState<'ALL' | 'Manhã' | 'Noite'>(externalShiftType ?? 'ALL');
  // Relatórios oficiais utilizam exclusivamente registros aprovados pela coordenação
  const [statusScope, setStatusScope] = useState<'APROVADO' | 'ENVIADOS'>(
    externalStatus === 'ENVIADOS' ? 'ENVIADOS' : 'APROVADO'
  );

  useEffect(() => {
    if (externalUnitId !== undefined) setUnitId(externalUnitId);
  }, [externalUnitId]);

  useEffect(() => {
    if (externalShiftType !== undefined) setShiftType(externalShiftType);
  }, [externalShiftType]);

  useEffect(() => {
    if (typeof externalMonth === 'number') setMonth(externalMonth);
  }, [externalMonth]);

  useEffect(() => {
    if (externalYear !== undefined) setYear(externalYear);
  }, [externalYear]);

  useEffect(() => {
    if (externalStatus !== undefined) {
      setStatusScope(externalStatus === 'ENVIADOS' ? 'ENVIADOS' : 'APROVADO');
    }
  }, [externalStatus]);

  const filters: DashboardFilters = useMemo(() => {
    if (reportKind === 'diario') {
      return {
        startDate: dailyDate,
        endDate: dailyDate,
        month: 'ALL',
        year: Number(dailyDate.split('-')[0]) || now.getFullYear(),
        unitId,
        shiftType,
        professionalId: 'ALL',
        status: statusScope,
      };
    }
    if (reportKind === 'semanal') {
      return {
        startDate: weekStart,
        endDate: weekEnd,
        month: 'ALL',
        year: Number(weekEnd.split('-')[0]) || now.getFullYear(),
        unitId,
        shiftType,
        professionalId: 'ALL',
        status: statusScope,
      };
    }
    const start = `${year}-${String(month + 1).padStart(2, '0')}-01`;
    const lastDay = new Date(year, month + 1, 0).getDate();
    const end = `${year}-${String(month + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    return {
      startDate: start,
      endDate: end,
      month,
      year,
      unitId,
      shiftType,
      professionalId: 'ALL',
      status: statusScope,
    };
  }, [reportKind, dailyDate, weekStart, weekEnd, month, year, unitId, shiftType, statusScope, now]);

  const filteredShifts = useMemo(() => filterIndicatorShifts(shifts, filters), [shifts, filters]);
  const summary = useMemo(() => computeIndicatorSummary(shifts, units, filters), [shifts, units, filters]);

  const metadata: ReportMetadata = useMemo(() => {
    const unitLabel =
      unitId === 'ALL'
        ? 'Todos os Postos'
        : units.find((u) => u.id === unitId)?.name || unitId;

    const periodLabel =
      reportKind === 'diario'
        ? formatBrDate(dailyDate)
        : reportKind === 'semanal'
        ? `${formatBrDate(weekStart)} a ${formatBrDate(weekEnd)}`
        : `${MONTH_NAMES[month]} / ${year}`;

    const reportTypeLabel =
      reportKind === 'diario'
        ? 'Relatório Diário'
        : reportKind === 'semanal'
        ? 'Relatório Semanal / Período'
        : 'Relatório Mensal Consolidado';

    return {
      reportTitle: 'Consolidado Oficial — Fisioterapia UTI',
      reportTypeLabel,
      unitLabel,
      periodLabel,
      totalRecords: filteredShifts.length,
      generatedAt: new Date().toLocaleString('pt-BR'),
      generatedBy: currentUser.full_name,
    };
  }, [reportKind, dailyDate, weekStart, weekEnd, month, year, unitId, units, filteredShifts.length, currentUser.full_name]);

  const handleExportExcel = () => {
    if (filteredShifts.length === 0) {
      toast.error('Não existem dados para exportar no período selecionado.');
      return;
    }
    exportIndicatorsToExcel(filteredShifts, summary, metadata);
    toast.success('Planilha Excel (.xlsx) exportada com sucesso!');
  };

  const handleExportPdf = () => {
    if (filteredShifts.length === 0) {
      toast.error('Não existem dados para exportar no período selecionado.');
      return;
    }
    exportIndicatorsToPdf(filteredShifts, summary, metadata);
    toast.success('Relatório PDF exportado com sucesso!');
  };

  const categories = [
    { id: 'CENSO', title: '1. Censo Assistencial' },
    { id: 'DESMAME', title: '2. Ventilação Mecânica — Acompanhamento do Desmame' },
    { id: 'EVENTOS_VM', title: '3. Ventilação Mecânica — Eventos Ventilatórios e Acompanhamento (48h / 72h)' },
    { id: 'MOBILIZACAO', title: '4. Mobilização e Funcionalidade' },
  ] as const;

  return (
    <div className="space-y-6 pb-12">
      {/* Cabeçalho e Controles de Relatório */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center border border-blue-200 dark:border-blue-800">
              <FileBarChart className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Relatórios Gerenciais — Fisioterapia Pediátrica (Postos A e B)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Consolidado de indicadores assistenciais por posto, turno e período, com rastreabilidade de numerador e denominador.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={filteredShifts.length === 0}
              className="h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 disabled:opacity-50 transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Exportar Excel (.xlsx)
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={filteredShifts.length === 0}
              className="h-11 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-2 disabled:opacity-50 transition-colors"
            >
              <FileText className="w-4 h-4" />
              Exportar PDF
            </button>
          </div>
        </div>

        {/* Tipo de Relatório + Filtros */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div>
            <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
              Periodicidade
            </label>
            <select
              value={reportKind}
              onChange={(e) => setReportKind(e.target.value as any)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold"
            >
              <option value="diario">Diário</option>
              <option value="semanal">Semanal / Período</option>
              <option value="mensal">Mensal</option>
            </select>
          </div>

          {reportKind === 'diario' && (
            <div className="lg:col-span-2">
              <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                Data Selecionada
              </label>
              <input
                type="date"
                value={dailyDate}
                onChange={(e) => setDailyDate(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
              />
            </div>
          )}

          {reportKind === 'semanal' && (
            <>
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                  Início
                </label>
                <input
                  type="date"
                  value={weekStart}
                  onChange={(e) => setWeekStart(e.target.value)}
                  className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                  Fim
                </label>
                <input
                  type="date"
                  value={weekEnd}
                  onChange={(e) => setWeekEnd(e.target.value)}
                  className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                />
              </div>
            </>
          )}

          {reportKind === 'mensal' && (
            <>
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                  Mês
                </label>
                <select
                  value={month}
                  onChange={(e) => setMonth(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                >
                  {MONTH_NAMES.map((m, i) => (
                    <option key={m} value={i}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                  Ano
                </label>
                <input
                  type="number"
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value) || now.getFullYear())}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold tabular-nums"
                />
              </div>
            </>
          )}

          <div>
            <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
              Posto
            </label>
            <select
              value={unitId}
              onChange={(e) => setUnitId(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
            >
              <option value="ALL">Todos os Postos</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                  {u.bed_range ? ` (${u.bed_range})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
              Turno
            </label>
            <select
              value={shiftType}
              onChange={(e) => setShiftType(e.target.value as any)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
            >
              <option value="ALL">Manhã e Noite</option>
              <option value="Manhã">Manhã</option>
              <option value="Noite">Noite</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
              Base de Registros
            </label>
            <select
              value={statusScope}
              onChange={(e) => setStatusScope(e.target.value as any)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
            >
              <option value="APROVADO">Plantões Registrados</option>
            </select>
          </div>
        </div>
      </div>

      {/* Metadados do Relatório */}
      <div className="rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/20 p-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-700 dark:text-slate-300">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <span className="inline-flex items-center gap-1.5 font-bold text-blue-700 dark:text-blue-300">
            <ShieldCheck className="w-4 h-4" />
            Relatório Consolidado
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-blue-600" />
            Posto: <strong>{metadata.unitLabel}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-blue-600" />
            Período: <strong>{metadata.periodLabel}</strong>
          </span>
          <span>
            Registros consolidados: <strong className="tabular-nums">{metadata.totalRecords}</strong>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <span>Geração: {metadata.generatedAt}</span>
          <span className="inline-flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-blue-600" />
            Responsável: <strong>{metadata.generatedBy}</strong>
          </span>
        </div>
      </div>

      {/* Painel Completo de Soma dos Indicadores: Por Posto (1 a 6), Por Dia e Por Mês */}
      <IndicatorsSumPanel
        shifts={shifts}
        units={units}
        selectedYear={filters.year}
        selectedMonth={filters.month}
        selectedUnitId={unitId}
        selectedShiftType={shiftType}
        startDate={filters.startDate}
        endDate={filters.endDate}
      />

      {filteredShifts.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center space-y-2">
          <BarChart3 className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
            Não existem dados para o período selecionado.
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Ajuste os filtros de período, posto ou turno acima para visualizar os plantões registrados.
          </p>
        </div>
      ) : (
        <>
          {/* Resumo de Médias Diárias e Taxas com Numerador/Denominador */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              { label: 'Média Internados', val: formatDecimal(summary.avgDailyHospitalized), sub: `${summary.censusDaysCount} dias válidos` },
              { label: 'Média em VM', val: formatDecimal(summary.avgDailyMv), sub: 'Pacientes-dia' },
              { label: 'Taxa de Ocupação', val: formatRate(summary.occupancyRate), sub: `${summary.denominators.occupancy.num}/${summary.denominators.occupancy.den}` },
              { label: 'Sucesso do TRE', val: formatRate(summary.sbtSuccessRate), sub: `${summary.denominators.sbtSuccess.num}/${summary.denominators.sbtSuccess.den}` },
              { label: 'Falha do TRE', val: formatRate(summary.sbtFailureRate), sub: `${summary.denominators.sbtFailure.num}/${summary.denominators.sbtFailure.den}` },
              { label: 'Reintubação (<48h)', val: formatRate(summary.reintubationRate), sub: `${summary.denominators.reintubation.num}/${summary.denominators.reintubation.den}` },
              { label: 'Retorno VM TQT (<72h)', val: formatRate(summary.tqtReturnMvRate), sub: `${summary.denominators.tqtReturnMv.num}/${summary.denominators.tqtReturnMv.den}` },
              { label: 'Cobertura Mobilização', val: formatRate(summary.mobilizationCoverageRate), sub: `${summary.denominators.mobilizationCoverage.num}/${summary.denominators.mobilizationCoverage.den}` },
              { label: 'Sedestação Poltrona', val: formatRate(summary.armchairRate), sub: `${summary.denominators.armchair.num}/${summary.denominators.armchair.den}` },
              { label: 'Deambulação / Passeio', val: `${formatRate(summary.ambulationRate)} / ${formatRate(summary.therapeuticWalkRate)}`, sub: `Indicações: ${summary.totals.mobilization_indicated}` },
            ].map((c) => (
              <div
                key={c.label}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5"
              >
                <span className="text-[11px] font-semibold text-slate-500 block">{c.label}</span>
                <span className="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5 block">
                  {c.val}
                </span>
                <span className="text-[11px] text-slate-400 tabular-nums">{c.sub}</span>
              </div>
            ))}
          </div>

          {/* Prévia Comparativa entre Postos (quando múltiplos postos avaliados) */}
          {unitId === 'ALL' && summary.postoComparison.length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Comparativo Consolidado entre Postos
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Incluído automaticamente como aba dedicada no Excel (.xlsx) e quadro comparativo no PDF.
                  </p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase bg-slate-50/50 dark:bg-slate-900">
                      <th className="px-4 py-3">Posto</th>
                      <th className="px-3 py-3 text-right">Leitos</th>
                      <th className="px-3 py-3 text-right">Plantões</th>
                      <th className="px-3 py-3 text-right">Média Intern.</th>
                      <th className="px-3 py-3 text-right">Ocupação</th>
                      <th className="px-3 py-3 text-right">Média VM</th>
                      <th className="px-3 py-3 text-right">Sucesso TRE</th>
                      <th className="px-3 py-3 text-right">Mobilização</th>
                      <th className="px-4 py-3 text-right">Condutas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {summary.postoComparison.map((p) => (
                      <tr key={p.unitId} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-2.5 font-bold text-slate-900 dark:text-white">
                          {p.unitName}
                          {p.bedRange && (
                            <span className="block text-[11px] font-normal text-slate-500">
                              {p.bedRange}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{p.bedCount}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{p.shiftsRecorded}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums font-semibold">
                          {formatDecimal(p.avgDailyHospitalized)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums font-bold text-blue-600 dark:text-blue-400">
                          {formatRate(p.occupancyRate)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {formatDecimal(p.avgDailyMv)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {formatRate(p.sbtSuccessRate)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums font-semibold text-emerald-600">
                          {formatRate(p.mobilizationCoverageRate)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-semibold">
                          {p.totalRespiratoryConducts}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Consolidado por Categoria (Espelho da Planilha Excel com Natureza Explícita) */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Planilha Consolidada por Categoria Assistencial
              </h3>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {categories.map((cat) => {
                const fields = INDICATOR_FIELDS.filter((f) => f.category === cat.id);
                return (
                  <div key={cat.id} className="p-4 sm:p-5 space-y-2.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                      {cat.title}
                    </h4>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase">
                            <th className="py-2 pr-4">Indicador</th>
                            <th className="py-2 px-3">Natureza</th>
                            <th className="py-2 px-3 text-right">Total nos Plantões</th>
                            <th className="py-2 pl-3 text-right">Média por Plantão</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {fields.map((f) => {
                            const total = summary.totals[f.key] || 0;
                            const avg =
                              summary.totalShiftsRecorded > 0
                                ? (total / summary.totalShiftsRecorded).toFixed(1).replace('.', ',')
                                : 'Não aplicável';
                            return (
                              <tr key={f.key}>
                                <td className="py-2 pr-4 font-medium text-slate-800 dark:text-slate-200">
                                  {f.label}
                                </td>
                                <td className="py-2 px-3 text-slate-500">
                                  {NATURE_BADGE_LABELS[f.nature]}
                                </td>
                                <td className="py-2 px-3 text-right font-bold tabular-nums text-slate-900 dark:text-white">
                                  {total}
                                </td>
                                <td className="py-2 pl-3 text-right font-semibold tabular-nums text-slate-600 dark:text-slate-400">
                                  {avg}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Tabela Cronológica dos Plantões Incluídos (sem transformar null em 0) */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Registros Incluídos no Relatório ({filteredShifts.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase bg-slate-50/50 dark:bg-slate-900">
                    <th className="px-4 py-3">Data</th>
                    <th className="px-4 py-3">Posto</th>
                    <th className="px-4 py-3">Turno</th>
                    <th className="px-4 py-3">Profissional</th>
                    <th className="px-4 py-3">Situação</th>
                    <th className="px-4 py-3 text-right">Internados</th>
                    <th className="px-4 py-3 text-right">VM</th>
                    <th className="px-4 py-3 text-right">Condutas</th>
                    <th className="px-4 py-3 text-right">TRE</th>
                    <th className="px-4 py-3 text-right">Mobilizados</th>
                    <th className="px-4 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredShifts
                    .slice()
                    .sort((a, b) => a.shift_date.localeCompare(b.shift_date))
                    .map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-2.5 font-semibold tabular-nums">
                          {formatBrDate(s.shift_date)}
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-slate-700 dark:text-slate-200">
                          {s.unit_name}
                        </td>
                        <td className="px-4 py-2.5">{s.shift_type}</td>
                        <td className="px-4 py-2.5 font-medium">{s.professional_name}</td>
                        <td className="px-4 py-2.5">
                          <ShiftStatusBadge status={s.status} />
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-bold">
                          {s.patients_hospitalized ?? '—'}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-bold">
                          {s.patients_on_mv ?? '—'}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {s.respiratory_conducts ?? '—'}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {s.patients_sbt_performed ?? '—'}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-bold text-emerald-600">
                          {s.mobilized_out_of_bed ?? '—'}
                        </td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5 justify-end">
                            <button
                              type="button"
                              onClick={() => handleOpenDetails(s)}
                              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 transition-colors"
                              title="Visualizar Detalhes"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Ver
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => setDeleteModalShift(s)}
                                className="h-8 px-2.5 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-[11px] font-bold text-rose-700 dark:text-rose-300 inline-flex items-center gap-1 transition-colors"
                                title="Excluir Registro de Qualquer Usuário (ADM)"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                                Excluir
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Modal de Detalhamento do Plantão */}
      <ShiftDetailModal
        shift={selectedShift}
        auditLogs={selectedLogs}
        currentUser={currentUser}
        indicatorRole={indicatorRole || 'ADMINISTRADOR'}
        onDeleteShift={handleDeleteShift}
        onClose={() => setSelectedShift(null)}
      />

      {/* Modal de Confirmação de Exclusão pelo Administrador */}
      {deleteModalShift && (
        <div className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center shrink-0">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-base font-bold text-slate-900 dark:text-white">
                  Excluir Registro de Plantão (ADM)
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Profissional: <strong>{deleteModalShift.professional_name}</strong>
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {formatBrDate(deleteModalShift.shift_date)} • Turno {deleteModalShift.shift_type} • {deleteModalShift.unit_name}
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
              Como administrador, você pode excluir o registro de qualquer usuário. A vaga deste turno no posto selecionado será liberada para novo preenchimento e a ação será registrada no histórico de auditoria.
            </p>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isDeletingShift}
                onClick={() => setDeleteModalShift(null)}
                className="h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeletingShift}
                onClick={() => handleDeleteShift()}
                className="h-11 px-5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 transition-colors shadow-sm"
              >
                <Trash2 className="w-4 h-4" />
                {isDeletingShift ? 'Excluindo...' : 'Confirmar Exclusão (ADM)'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default IndicatorsReportsView;
