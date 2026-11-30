import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Activity,
  Wind,
  PersonStanding,
  Filter,
  Info,
  ShieldCheck,
  Building2,
  ChevronDown,
  ChevronUp,
  TrendingUp,
  TrendingDown,
} from 'lucide-react';
import { UserProfile } from '../../types';
import {
  CareIndicatorShift,
  CareUnitConfig,
  DashboardFilters,
} from '../../types/careIndicators';
import {
  computeIndicatorSummary,
  filterIndicatorShifts,
  formatBrDate,
  formatDecimal,
  formatRate,
} from '../../services/careIndicatorsApi';
import IndicatorsSumPanel from './IndicatorsSumPanel';

interface Props {
  shifts: CareIndicatorShift[];
  units: CareUnitConfig[];
  profiles: UserProfile[];
  externalFilters?: DashboardFilters;
  onFiltersChange?: (next: DashboardFilters) => void;
  hideTopFilters?: boolean;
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

const getMonthBounds = (year: number, monthIndex: number) => {
  const start = `${year}-${String(monthIndex + 1).padStart(2, '0')}-01`;
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  const end = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  return { start, end };
};

interface LineSeriesPoint {
  label: string;
  value: number;
}

const InteractiveSvgLineChart: React.FC<{
  title: string;
  subtitle: string;
  data: LineSeriesPoint[];
  colorHex: string;
  unitSuffix?: string;
}> = ({ title, subtitle, data, colorHex, unitSuffix = '' }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const width = 560;
  const height = 210;
  const padL = 40;
  const padR = 18;
  const padT = 18;
  const padB = 34;

  const maxVal = Math.max(1, ...data.map((d) => d.value));
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const points = data.map((d, i) => {
    const x = data.length === 1 ? padL + innerW / 2 : padL + (i / (data.length - 1)) * innerW;
    const y = padT + innerH - (d.value / maxVal) * innerH;
    return { ...d, x, y };
  });

  const polylinePts = points.map((p) => `${p.x},${p.y}`).join(' ');
  const areaPts =
    points.length > 0
      ? `${points[0].x},${padT + innerH} ${polylinePts} ${points[points.length - 1].x},${padT + innerH}`
      : '';

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
      <div className="flex items-start justify-between gap-2 mb-3">
        <div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h4>
          <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>
        {hoveredIdx !== null && points[hoveredIdx] && (
          <div className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-xs font-bold tabular-nums">
            {points[hoveredIdx].label}: {points[hoveredIdx].value.toFixed(1).replace('.', ',')}
            {unitSuffix}
          </div>
        )}
      </div>

      {data.length === 0 ? (
        <div className="h-44 flex items-center justify-center text-xs text-slate-400">
          Sem série diária para exibir.
        </div>
      ) : (
        <div className="w-full overflow-x-auto">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-52 min-w-[340px]">
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = padT + innerH - t * innerH;
              const val = Math.round(maxVal * t);
              return (
                <g key={t}>
                  <line
                    x1={padL}
                    x2={width - padR}
                    y1={y}
                    y2={y}
                    stroke="currentColor"
                    className="text-slate-200 dark:text-slate-800"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={padL - 8}
                    y={y + 3}
                    textAnchor="end"
                    className="fill-slate-400 text-[10px] font-medium tabular-nums"
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            {areaPts && <polygon points={areaPts} fill={colorHex} fillOpacity={0.12} />}
            {points.length > 1 && (
              <polyline
                fill="none"
                stroke={colorHex}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={polylinePts}
              />
            )}

            {points.map((p, idx) => {
              const showLabel =
                points.length <= 12 ||
                idx === 0 ||
                idx === points.length - 1 ||
                idx % Math.ceil(points.length / 8) === 0;
              return (
                <g
                  key={p.label}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={hoveredIdx === idx ? 5.5 : 3.5}
                    fill={colorHex}
                    stroke="#ffffff"
                    strokeWidth="1.5"
                  />
                  {showLabel && (
                    <text
                      x={p.x}
                      y={height - 10}
                      textAnchor="middle"
                      className="fill-slate-500 text-[9.5px] font-medium"
                    >
                      {p.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
};

const renderDeltaBadge = (
  current: number | null,
  previous: number | null,
  unit: 'pp' | 'pts',
  higherIsBetter = true
) => {
  if (current === null || previous === null || Number.isNaN(current) || Number.isNaN(previous)) {
    return <span className="text-[11px] text-slate-400">Sem base mês anterior</span>;
  }
  const diff = current - previous;
  if (Math.abs(diff) < 0.05) {
    return <span className="text-[11px] text-slate-500">Estável vs mês ant.</span>;
  }
  const isPositive = diff > 0;
  const isGood = higherIsBetter ? isPositive : !isPositive;
  const sign = isPositive ? '+' : '';
  const suffix = unit === 'pp' ? ' pp' : '';
  return (
    <span
      className={`inline-flex items-center gap-1 text-[11px] font-bold tabular-nums ${
        isGood ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
      }`}
    >
      {isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
      {sign}
      {diff.toFixed(1).replace('.', ',')}
      {suffix} vs mês ant.
    </span>
  );
};

const IndicatorsDashboardView: React.FC<Props> = ({
  shifts,
  units,
  profiles,
  externalFilters,
  onFiltersChange,
  hideTopFilters = false,
}) => {
  const now = new Date();
  const initialYear = now.getFullYear();
  const initialMonth = now.getMonth();
  const initialBounds = getMonthBounds(initialYear, initialMonth);

  const [consolidationTab, setConsolidationTab] = useState<'postos' | 'mensal' | 'diario' | 'anual'>('postos');
  const [showQualityDetails, setShowQualityDetails] = useState(false);

  const [internalFilters, setInternalFilters] = useState<DashboardFilters>({
    startDate: initialBounds.start,
    endDate: initialBounds.end,
    month: initialMonth,
    year: initialYear,
    unitId: 'ALL',
    shiftType: 'ALL',
    professionalId: 'ALL',
    status: 'APROVADO',
  });

  const filters = externalFilters || internalFilters;
  const setFilters = (updater: DashboardFilters | ((prev: DashboardFilters) => DashboardFilters)) => {
    const next = typeof updater === 'function' ? updater(filters) : updater;
    if (onFiltersChange) onFiltersChange(next);
    else setInternalFilters(next);
  };

  const handleMonthYearChange = (nextMonth: number | 'ALL', nextYear: number) => {
    if (nextMonth === 'ALL') {
      setFilters((prev) => ({
        ...prev,
        month: 'ALL',
        year: nextYear,
        startDate: `${nextYear}-01-01`,
        endDate: `${nextYear}-12-31`,
      }));
    } else {
      const bounds = getMonthBounds(nextYear, nextMonth);
      setFilters((prev) => ({
        ...prev,
        month: nextMonth,
        year: nextYear,
        startDate: bounds.start,
        endDate: bounds.end,
      }));
    }
  };

  const summary = useMemo(
    () => computeIndicatorSummary(shifts, units, filters),
    [shifts, units, filters]
  );

  // Comparativo automático com mês anterior (quando um mês específico está selecionado)
  const previousMonthSummary = useMemo(() => {
    if (filters.month === 'ALL') return null;
    const prevMonth = filters.month === 0 ? 11 : filters.month - 1;
    const prevYear = filters.month === 0 ? filters.year - 1 : filters.year;
    const bounds = getMonthBounds(prevYear, prevMonth);
    return computeIndicatorSummary(shifts, units, {
      ...filters,
      month: prevMonth,
      year: prevYear,
      startDate: bounds.start,
      endDate: bounds.end,
    });
  }, [shifts, units, filters]);

  const filteredRawCount = useMemo(
    () => filterIndicatorShifts(shifts, filters).length,
    [shifts, filters]
  );

  const sortedPostos = useMemo(
    () => units.slice().sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true })),
    [units]
  );

  const professionalOptions = useMemo(() => {
    const map = new Map<string, string>();
    profiles.forEach((p) => map.set(p.id, p.full_name));
    shifts.forEach((s) => map.set(s.professional_id, s.professional_name));
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [profiles, shifts]);

  const vmDistributionItems = useMemo(() => {
    const t = summary.totals;
    return [
      { label: 'Pacientes em VM (censo)', value: t.patients_on_mv, color: 'bg-blue-600' },
      { label: 'Intubados (TOT)', value: t.patients_intubated_tot, color: 'bg-sky-500' },
      { label: 'Traqueostomizados (TQT)', value: t.patients_tracheostomized, color: 'bg-indigo-500' },
      { label: 'TQT fora da VM', value: t.patients_tqt_off_mv, color: 'bg-teal-500' },
      { label: 'Oxigenoterapia', value: t.patients_oxygen_therapy, color: 'bg-cyan-500' },
      { label: 'Realizaram VNI (por plantão)', value: t.patients_niv, color: 'bg-violet-500' },
      { label: 'Critérios p/ Desmame', value: t.patients_weaning_eligible, color: 'bg-emerald-500' },
      { label: 'Realizaram TRE', value: t.patients_sbt_performed, color: 'bg-emerald-600' },
      { label: 'TRE Bem-sucedidos', value: summary.sbtSuccessfulCount, color: 'bg-emerald-700' },
      { label: 'Falharam no TRE', value: t.patients_sbt_failed, color: 'bg-amber-500' },
      { label: 'Total de Extubações', value: summary.totalExtubations, color: 'bg-blue-500' },
      { label: 'Reintubados < 48h', value: t.reintubations_under_48h, color: 'bg-rose-500' },
      { label: 'TQT Retorno VM < 72h', value: t.tqt_returned_mv_under_72h, color: 'bg-orange-500' },
    ];
  }, [summary.totals, summary.sbtSuccessfulCount, summary.totalExtubations]);

  const mobilizationItems = useMemo(() => {
    const t = summary.totals;
    return [
      { label: 'Indicação Mobilização Fora do Leito (Denominador)', value: t.mobilization_indicated, color: 'bg-slate-700' },
      { label: 'Mobilizaram Fora do Leito (Pacientes únicos)', value: t.mobilized_out_of_bed, color: 'bg-blue-600' },
      { label: 'Indicados NÃO mobilizados', value: summary.mobilizationIndicatedNotMobilized, color: 'bg-amber-500' },
      { label: 'Sedestaram no Leito (> 45°)', value: t.sat_in_bed_above_45, color: 'bg-sky-500' },
      { label: 'Sedestaram na Poltrona', value: t.sat_in_armchair, color: 'bg-teal-500' },
      { label: 'Deambularam (c/ ou s/ auxílio)', value: t.ambulated, color: 'bg-emerald-600' },
      { label: 'Passeio Terapêutico', value: t.therapeutic_walk, color: 'bg-emerald-500' },
      { label: 'Exercícios (Halteres/Caneleiras/Ciclo)', value: t.resistance_or_cycle_exercises, color: 'bg-indigo-500' },
    ];
  }, [summary.totals, summary.mobilizationIndicatedNotMobilized]);

  const availableYears = useMemo(() => {
    const yrs = new Set<number>([now.getFullYear(), now.getFullYear() - 1]);
    shifts.forEach((s) => {
      const y = Number(s.shift_date.split('-')[0]);
      if (!Number.isNaN(y)) yrs.add(y);
    });
    return Array.from(yrs).sort((a, b) => b - a);
  }, [shifts, now]);

  const selectedPostoLabel =
    filters.unitId === 'ALL'
      ? 'Todos os Postos (UTI Geral)'
      : units.find((u) => u.id === filters.unitId)?.name || filters.unitId;

  return (
    <div className="space-y-5 pb-10">
      {/* Filtros Superiores (Ocultos quando a Central Gerencial já fornece a barra compartilhada) */}
      {!hideTopFilters && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center border border-blue-200 dark:border-blue-800">
                <Filter className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Dashboard de Indicadores — Comparativo por Posto
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Resultados oficiais calculados exclusivamente com registros aprovados, sem duplicidades e sem divisão por zero.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {filters.status !== 'APROVADO' && (
                <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold">
                  Prévia não oficial
                </span>
              )}
              <button
                type="button"
                onClick={() => handleMonthYearChange(now.getMonth(), now.getFullYear())}
                className="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50"
              >
                Mês Atual
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">Data Inicial</label>
              <input
                type="date"
                value={filters.startDate}
                onChange={(e) => setFilters((p) => ({ ...p, startDate: e.target.value, month: 'ALL' }))}
                className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">Data Final</label>
              <input
                type="date"
                value={filters.endDate}
                onChange={(e) => setFilters((p) => ({ ...p, endDate: e.target.value, month: 'ALL' }))}
                className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">Mês</label>
              <select
                value={filters.month}
                onChange={(e) =>
                  handleMonthYearChange(
                    e.target.value === 'ALL' ? 'ALL' : Number(e.target.value),
                    filters.year
                  )
                }
                className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
              >
                <option value="ALL">Todos os meses</option>
                {MONTH_NAMES.map((m, idx) => (
                  <option key={m} value={idx}>{m}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">Ano</label>
              <select
                value={filters.year}
                onChange={(e) => handleMonthYearChange(filters.month, Number(e.target.value))}
                className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">Posto</label>
              <select
                value={filters.unitId}
                onChange={(e) => setFilters((p) => ({ ...p, unitId: e.target.value }))}
                className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
              >
                <option value="ALL">Todos os Postos</option>
                {sortedPostos.map((u) => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">Turno</label>
              <select
                value={filters.shiftType}
                onChange={(e) => setFilters((p) => ({ ...p, shiftType: e.target.value as any }))}
                className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
              >
                <option value="ALL">Manhã e Noite</option>
                <option value="Manhã">Manhã</option>
                <option value="Noite">Noite</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">Profissional</label>
              <select
                value={filters.professionalId}
                onChange={(e) => setFilters((p) => ({ ...p, professionalId: e.target.value }))}
                className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
              >
                <option value="ALL">Toda a equipe</option>
                {professionalOptions.map((prof) => (
                  <option key={prof.id} value={prof.id}>{prof.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">Situação</label>
              <select
                value={filters.status}
                onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value as any }))}
                className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
              >
                <option value="APROVADO">Somente Finalizados</option>
                <option value="ALL">Todos (incl. Rascunhos)</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* CAMADA 1: RESUMO EXECUTIVO (ACIMA DA DOBRA — 6 KPIs com comparativo vs mês anterior) */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Resumo Executivo • {selectedPostoLabel}
            </span>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {summary.totalShiftsRecorded} de {summary.expectedShifts} plantão(ões) consolidados no período
            </p>
          </div>
          {filters.unitId !== 'ALL' && (
            <button
              type="button"
              onClick={() => setFilters((p) => ({ ...p, unitId: 'ALL' }))}
              className="h-8 px-3 rounded-lg bg-blue-50 text-blue-700 text-xs font-bold hover:bg-blue-100"
            >
              Ver Todos os Postos
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-slate-500">Taxa de Ocupação</span>
              <Building2 className="w-4 h-4 text-blue-600" />
            </div>
            <p className="text-2xl font-extrabold text-blue-700 dark:text-blue-400 tabular-nums mt-1">
              {formatRate(summary.occupancyRate)}
            </p>
            <div className="mt-1.5 space-y-0.5">
              <p className="text-[11px] text-slate-500 tabular-nums">
                {summary.denominators.occupancy.num} / {summary.denominators.occupancy.den} leitos-dia
              </p>
              {renderDeltaBadge(summary.occupancyRate, previousMonthSummary?.occupancyRate ?? null, 'pp', true)}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-slate-500">Média Internados/dia</span>
              <Activity className="w-4 h-4 text-blue-600" />
            </div>
            <p className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-1">
              {formatDecimal(summary.avgDailyHospitalized)}
            </p>
            <div className="mt-1.5 space-y-0.5">
              <p className="text-[11px] text-slate-500 tabular-nums">{summary.censusDaysCount} dia(s) válidos</p>
              {renderDeltaBadge(
                summary.avgDailyHospitalized,
                previousMonthSummary?.avgDailyHospitalized ?? null,
                'pts',
                true
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-slate-500">Média em VM/dia</span>
              <Wind className="w-4 h-4 text-sky-600" />
            </div>
            <p className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-1">
              {formatDecimal(summary.avgDailyMv)}
            </p>
            <div className="mt-1.5 space-y-0.5">
              <p className="text-[11px] text-slate-500 tabular-nums">
                Utilização VM: <strong>{formatRate(summary.mvUtilizationRate)}</strong>
              </p>
              {renderDeltaBadge(summary.avgDailyMv, previousMonthSummary?.avgDailyMv ?? null, 'pts', false)}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-slate-500">Sucesso no TRE</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">
              {formatRate(summary.sbtSuccessRate)}
            </p>
            <div className="mt-1.5 space-y-0.5">
              <p className="text-[11px] text-slate-500 tabular-nums">
                {summary.denominators.sbtSuccess.num} / {summary.denominators.sbtSuccess.den} TRE • Meta ≥ 75%
              </p>
              {renderDeltaBadge(summary.sbtSuccessRate, previousMonthSummary?.sbtSuccessRate ?? null, 'pp', true)}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-slate-500">Cob. Mobilização</span>
              <PersonStanding className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">
              {formatRate(summary.mobilizationCoverageRate)}
            </p>
            <div className="mt-1.5 space-y-0.5">
              <p className="text-[11px] text-slate-500 tabular-nums">
                {summary.denominators.mobilizationCoverage.num} / {summary.denominators.mobilizationCoverage.den} indicados
              </p>
              {renderDeltaBadge(
                summary.mobilizationCoverageRate,
                previousMonthSummary?.mobilizationCoverageRate ?? null,
                'pp',
                true
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-slate-500">Reintubação &lt; 48h</span>
              <AlertTriangle className="w-4 h-4 text-rose-600" />
            </div>
            <p className="text-2xl font-extrabold text-rose-700 dark:text-rose-400 tabular-nums mt-1">
              {formatRate(summary.reintubationRate)}
            </p>
            <div className="mt-1.5 space-y-0.5">
              <p className="text-[11px] text-slate-500 tabular-nums">
                {summary.denominators.reintubation.num} / {summary.denominators.reintubation.den} concluídas • Meta &lt; 10%
              </p>
              {renderDeltaBadge(summary.reintubationRate, previousMonthSummary?.reintubationRate ?? null, 'pp', false)}
            </div>
          </div>
        </div>
      </div>

      {/* Painel Completo de Soma dos Indicadores: Por Posto (1 a 6), Por Dia e Por Mês */}
      <IndicatorsSumPanel
        shifts={shifts}
        units={units}
        selectedYear={filters.year}
        selectedMonth={filters.month}
        selectedUnitId={filters.unitId}
        selectedShiftType={filters.shiftType}
        startDate={filters.startDate}
        endDate={filters.endDate}
      />

      {/* Seletor das 4 Visões Analíticas (com Comparativo entre Postos em destaque) */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 shadow-xs">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500 px-2">
          Análise Detalhada:
        </span>
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'postos', label: 'Comparativo entre Postos' },
            { id: 'mensal', label: 'Consolidação Mensal & Gráficos' },
            { id: 'diario', label: 'Consolidação Diária (Manhã / Noite)' },
            { id: 'anual', label: `Consolidado Anual (${filters.year})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setConsolidationTab(t.id as any)}
              className={`h-9 px-4 rounded-xl text-xs font-bold transition-colors ${
                consolidationTab === t.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* ABA 1: COMPARATIVO ENTRE POSTOS (Sempre compara Posto A e B lado a lado no recorte de período) */}
      {consolidationTab === 'postos' && (
        <div className="space-y-5">
          {summary.postoComparison.every((p) => p.shiftsRecorded === 0) ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center space-y-2 shadow-xs">
              <Building2 className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                Não existem dados aprovados entre os Postos para este período.
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Os cards e gráficos de comparação entre Posto A e Posto B aparecerão automaticamente assim que houver plantões registrados/aprovados no período filtrado.
              </p>
            </div>
          ) : (
            <>
              {/* Cards por Posto (clique para focar ou alternar) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {summary.postoComparison.map((p) => {
                  const isFocused = filters.unitId === p.unitId;
                  return (
                    <button
                      key={p.unitId}
                      type="button"
                      onClick={() =>
                        setFilters((prev) => ({
                          ...prev,
                          unitId: isFocused ? 'ALL' : p.unitId,
                        }))
                      }
                      className={`text-left rounded-2xl border p-4 sm:p-5 transition-all shadow-xs ${
                        isFocused
                          ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/25 ring-2 ring-blue-500/20'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-400'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-base font-extrabold text-slate-900 dark:text-white">
                              {p.unitName}
                            </span>
                            {isFocused && (
                              <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-bold">
                                Filtrado
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-slate-500">
                            {p.bedRange ? `${p.bedRange} • ` : ''}
                            {p.bedCount} leitos • {p.shiftsRecorded}/{p.expectedShifts} plantões
                          </span>
                        </div>
                        <span className="text-lg font-extrabold text-blue-700 dark:text-blue-400 tabular-nums">
                          {formatRate(p.occupancyRate)}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                        <div>
                          <span className="text-[10px] text-slate-400 uppercase block">Média Int / VM</span>
                          <strong className="text-slate-900 dark:text-white tabular-nums">
                            {formatDecimal(p.avgDailyHospitalized)} / {formatDecimal(p.avgDailyMv)}
                          </strong>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 uppercase block">Sucesso TRE</span>
                          <strong className="text-emerald-700 dark:text-emerald-400 tabular-nums">
                            {formatRate(p.sbtSuccessRate)}
                          </strong>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 uppercase block">Cob. Mobiliz.</span>
                          <strong className="text-blue-700 dark:text-blue-400 tabular-nums">
                            {formatRate(p.mobilizationCoverageRate)}
                          </strong>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Gráficos Horizontais Comparativos entre Postos */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 shadow-xs">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      Taxa de Ocupação e Utilização de VM por Posto
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Comparativo percentual calculado sobre leitos-dia operacionais e pacientes-dia válidos.
                    </p>
                  </div>
                  <div className="space-y-3">
                    {summary.postoComparison.map((p) => (
                      <div key={p.unitId} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-bold text-slate-800 dark:text-slate-200">{p.unitName}</span>
                          <span className="tabular-nums text-slate-600 dark:text-slate-300">
                            Ocupação: <strong className="text-blue-600">{formatRate(p.occupancyRate)}</strong> • VM:{' '}
                            <strong className="text-sky-600">{formatRate(p.mvUtilizationRate)}</strong>
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div className="h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-blue-600 rounded-full"
                              style={{ width: `${Math.min(100, p.occupancyRate ?? 0)}%` }}
                            />
                          </div>
                          <div className="h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-sky-500 rounded-full"
                              style={{ width: `${Math.min(100, p.mvUtilizationRate ?? 0)}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 shadow-xs">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      Sucesso no TRE e Cobertura de Mobilização por Posto
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Taxas de qualidade assistencial comparadas entre todos os Postos (denominador 0 = Não aplicável).
                    </p>
                  </div>
                  <div className="space-y-3">
                    {summary.postoComparison.map((p) => (
                      <div key={p.unitId} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-bold text-slate-800 dark:text-slate-200">{p.unitName}</span>
                          <span className="tabular-nums text-slate-600 dark:text-slate-300">
                            TRE: <strong className="text-emerald-600">{formatRate(p.sbtSuccessRate)}</strong> • Mobiliz.:{' '}
                            <strong className="text-teal-600">{formatRate(p.mobilizationCoverageRate)}</strong>
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div className="h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-600 rounded-full"
                              style={{ width: `${Math.min(100, p.sbtSuccessRate ?? 0)}%` }}
                            />
                          </div>
                          <div className="h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-teal-500 rounded-full"
                              style={{ width: `${Math.min(100, p.mobilizationCoverageRate ?? 0)}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Tabela Completa Comparativa entre Postos */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Matriz Comparativa Completa — Posto A e B
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Clique em qualquer linha para filtrar o restante do painel para aquele Posto específico.
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase bg-slate-50/40 dark:bg-slate-900">
                        <th className="px-4 py-3">Posto</th>
                        <th className="px-3 py-3 text-right">Leitos</th>
                        <th className="px-3 py-3 text-right">Plantões</th>
                        <th className="px-3 py-3 text-right">Média Int/dia</th>
                        <th className="px-3 py-3 text-right">Média VM/dia</th>
                        <th className="px-3 py-3 text-right">Ocupação</th>
                        <th className="px-3 py-3 text-right">Condutas</th>
                        <th className="px-3 py-3 text-right">Sucesso TRE</th>
                        <th className="px-3 py-3 text-right">Reintub. &lt;48h</th>
                        <th className="px-3 py-3 text-right">TQT &lt;72h</th>
                        <th className="px-4 py-3 text-right">Cob. Mobiliz.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {summary.postoComparison.map((p) => {
                        const isFocused = filters.unitId === p.unitId;
                        return (
                          <tr
                            key={p.unitId}
                            onClick={() =>
                              setFilters((prev) => ({
                                ...prev,
                                unitId: isFocused ? 'ALL' : p.unitId,
                              }))
                            }
                            className={`cursor-pointer transition-colors ${
                              isFocused
                                ? 'bg-blue-50/70 dark:bg-blue-950/30 font-semibold'
                                : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                              {p.unitName}
                              {p.bedRange && (
                                <span className="block text-[10px] font-normal text-slate-400">
                                  {p.bedRange}
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-3 text-right tabular-nums">{p.bedCount}</td>
                            <td className="px-3 py-3 text-right tabular-nums">
                              {p.shiftsRecorded} / {p.expectedShifts}
                            </td>
                            <td className="px-3 py-3 text-right tabular-nums">
                              {formatDecimal(p.avgDailyHospitalized)}
                            </td>
                            <td className="px-3 py-3 text-right tabular-nums">{formatDecimal(p.avgDailyMv)}</td>
                            <td className="px-3 py-3 text-right tabular-nums font-bold text-blue-700 dark:text-blue-400">
                              {formatRate(p.occupancyRate)}
                            </td>
                            <td className="px-3 py-3 text-right tabular-nums">{p.totalRespiratoryConducts}</td>
                            <td className="px-3 py-3 text-right tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                              {formatRate(p.sbtSuccessRate)}
                            </td>
                            <td className="px-3 py-3 text-right tabular-nums font-semibold text-rose-700 dark:text-rose-400">
                              {formatRate(p.reintubationRate)}
                            </td>
                            <td className="px-3 py-3 text-right tabular-nums font-semibold text-orange-700 dark:text-orange-400">
                              {formatRate(p.tqtReturnMvRate)}
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                              {formatRate(p.mobilizationCoverageRate)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Estado Vazio Estrito para abas Mensal/Diário/Anual */}
      {consolidationTab !== 'postos' && filteredRawCount === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center space-y-2 shadow-xs">
          <BarChart3 className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
            Não existem dados para o período selecionado.
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Nenhum plantão com a situação selecionada foi encontrado neste recorte ({selectedPostoLabel}).
          </p>
        </div>
      ) : (
        <>
          {/* ABA 2: CONSOLIDAÇÃO MENSAL & GRÁFICOS */}
          {consolidationTab === 'mensal' && (
            <div className="space-y-5">
              {/* Censo Assistencial Completo (6 Médias Diárias + Natureza Explícita) */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                    Censo Assistencial (Médias Diárias Únicas) & Procedimentos
                  </h3>
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <Info className="w-3.5 h-3.5 text-blue-600" />
                    Manhã e Noite consolidados como observações do mesmo dia (sem soma duplicada)
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
                  {[
                    { label: 'Média Internados', val: formatDecimal(summary.avgDailyHospitalized), tag: 'Pacientes-dia' },
                    { label: 'Média em VM', val: formatDecimal(summary.avgDailyMv), tag: 'Pacientes-dia' },
                    { label: 'Média Intubados (TOT)', val: formatDecimal(summary.avgDailyIntubatedTot), tag: 'Pacientes-dia' },
                    { label: 'Média TQT', val: formatDecimal(summary.avgDailyTracheostomized), tag: 'Pacientes-dia' },
                    { label: 'Média TQT fora VM', val: formatDecimal(summary.avgDailyTqtOffVm), tag: 'Pacientes-dia' },
                    { label: 'Média Oxigenoterapia', val: formatDecimal(summary.avgDailyOxygenTherapy), tag: 'Pacientes-dia' },
                    { label: 'VNI (Total Plantões)', val: String(summary.totalNivPatientsByShift), tag: 'Pacientes/plantão' },
                    { label: 'Condutas Resp.', val: String(summary.totalRespiratoryConducts), tag: 'Procedimentos' },
                  ].map((c) => (
                    <div
                      key={c.label}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3"
                    >
                      <span className="text-[10px] font-bold uppercase text-blue-600 dark:text-blue-400 block">
                        {c.tag}
                      </span>
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mt-0.5">
                        {c.label}
                      </span>
                      <span className="text-xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-1 block">
                        {c.val}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Taxas Assistenciais Percentuais (Sempre com Numerador e Denominador) */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                    Taxas de Qualidade Assistencial (%) — Numerador / Denominador
                  </h3>
                  {(summary.qualityControl.extubationsPendingFollowupTotal > 0 ||
                    summary.qualityControl.tqtPendingFollowupTotal > 0) && (
                    <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
                      Em acompanhamento (excluídos): {summary.qualityControl.extubationsPendingFollowupTotal} extub. (&lt;48h) •{' '}
                      {summary.qualityControl.tqtPendingFollowupTotal} TQT (&lt;72h)
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
                  {[
                    {
                      label: 'Taxa de Ocupação',
                      value: formatRate(summary.occupancyRate),
                      denInfo: `${summary.denominators.occupancy.num} pac-dia / ${summary.denominators.occupancy.den} leitos-dia`,
                      formula: summary.denominators.occupancy.formula,
                      color: 'text-blue-700 dark:text-blue-400',
                    },
                    {
                      label: 'Taxa de Utilização da VM',
                      value: formatRate(summary.mvUtilizationRate),
                      denInfo: `${summary.denominators.mvUtilization.num} pac-dia VM / ${summary.denominators.mvUtilization.den} pac-dia`,
                      formula: summary.denominators.mvUtilization.formula,
                      color: 'text-sky-700 dark:text-sky-400',
                    },
                    {
                      label: 'Taxa de Sucesso do TRE',
                      value: formatRate(summary.sbtSuccessRate),
                      denInfo: `${summary.denominators.sbtSuccess.num} sucessos / ${summary.denominators.sbtSuccess.den} TRE realizados`,
                      formula: summary.denominators.sbtSuccess.formula,
                      color: 'text-emerald-700 dark:text-emerald-400',
                    },
                    {
                      label: 'Taxa de Falha do TRE',
                      value: formatRate(summary.sbtFailureRate),
                      denInfo: `${summary.denominators.sbtFailure.num} falhas / ${summary.denominators.sbtFailure.den} TRE realizados`,
                      formula: summary.denominators.sbtFailure.formula,
                      color: 'text-amber-700 dark:text-amber-400',
                    },
                    {
                      label: 'Taxa de Reintubação (< 48h)',
                      value: formatRate(summary.reintubationRate),
                      denInfo: `${summary.denominators.reintubation.num} reintub. / ${summary.denominators.reintubation.den} extub. 48h concluídas`,
                      formula: summary.denominators.reintubation.formula,
                      color: 'text-rose-700 dark:text-rose-400',
                    },
                    {
                      label: 'Retorno à VM em TQT (< 72h)',
                      value: formatRate(summary.tqtReturnMvRate),
                      denInfo: `${summary.denominators.tqtReturnMv.num} retornos / ${summary.denominators.tqtReturnMv.den} retiradas 72h concluídas`,
                      formula: summary.denominators.tqtReturnMv.formula,
                      color: 'text-orange-700 dark:text-orange-400',
                    },
                    {
                      label: 'Cobertura de Mobilização',
                      value: formatRate(summary.mobilizationCoverageRate),
                      denInfo: `${summary.denominators.mobilizationCoverage.num} mobilizados / ${summary.denominators.mobilizationCoverage.den} indicações`,
                      formula: summary.denominators.mobilizationCoverage.formula,
                      color: 'text-emerald-700 dark:text-emerald-400',
                    },
                    {
                      label: 'Sedestação na Poltrona',
                      value: formatRate(summary.armchairRate),
                      denInfo: `${summary.denominators.armchair.num} poltrona / ${summary.denominators.armchair.den} indicações`,
                      formula: 'Denominador: indicações de mobilização',
                      color: 'text-teal-700 dark:text-teal-400',
                    },
                    {
                      label: 'Deambulação',
                      value: formatRate(summary.ambulationRate),
                      denInfo: `${summary.denominators.ambulation.num} deamb. / ${summary.denominators.ambulation.den} indicações`,
                      formula: 'Denominador: indicações de mobilização',
                      color: 'text-emerald-700 dark:text-emerald-400',
                    },
                    {
                      label: 'Passeio Terapêutico',
                      value: formatRate(summary.therapeuticWalkRate),
                      denInfo: `${summary.denominators.therapeuticWalk.num} passeios / ${summary.denominators.therapeuticWalk.den} indicações`,
                      formula: 'Denominador: indicações de mobilização',
                      color: 'text-indigo-700 dark:text-indigo-400',
                    },
                  ].map((kpi) => (
                    <div
                      key={kpi.label}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-4 flex flex-col justify-between"
                      title={kpi.formula}
                    >
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 block">
                        {kpi.label}
                      </span>
                      <p className={`text-2xl font-extrabold tabular-nums mt-1 ${kpi.color}`}>
                        {kpi.value}
                      </p>
                      <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400 mt-1 tabular-nums">
                        {kpi.denInfo}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <InteractiveSvgLineChart
                  title="Evolução Diária — Pacientes Internados"
                  subtitle="Censo diário consolidado (Manhã/Noite no mesmo dia)"
                  data={summary.dailySeries.map((d) => ({ label: d.label, value: d.hospitalized }))}
                  colorHex="#2563eb"
                />
                <InteractiveSvgLineChart
                  title="Evolução Diária — Pacientes em VM"
                  subtitle="Pacientes em ventilação mecânica invasiva por data"
                  data={summary.dailySeries.map((d) => ({ label: d.label, value: d.mv }))}
                  colorHex="#0284c7"
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Distribuição dos Indicadores de Ventilação Mecânica
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                    Desmame (TRE = {summary.totals.patients_sbt_performed}, bem-sucedidos = {summary.sbtSuccessfulCount}) e eventos ventilatórios.
                  </p>
                  <div className="space-y-2.5">
                    {(() => {
                      const maxVm = Math.max(1, ...vmDistributionItems.map((i) => i.value));
                      return vmDistributionItems.map((item) => (
                        <div key={item.label} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-700 dark:text-slate-300">{item.label}</span>
                            <span className="font-bold tabular-nums text-slate-900 dark:text-white">{item.value}</span>
                          </div>
                          <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${item.color}`}
                              style={{ width: `${(item.value / maxVm) * 100}%` }}
                            />
                          </div>
                        </div>
                      ));
                    })()}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs flex flex-col justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      Comparação entre Manhã e Noite
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                      Manhã: {summary.shiftComparison.morningCount} plantão(ões) • Noite:{' '}
                      {summary.shiftComparison.nightCount} plantão(ões)
                    </p>

                    <div className="space-y-4">
                      {[
                        {
                          label: 'Média Internados / Turno',
                          m: summary.shiftComparison.morningAvgHospitalized,
                          n: summary.shiftComparison.nightAvgHospitalized,
                          fmt: (v: number | null) => formatDecimal(v),
                        },
                        {
                          label: 'Média em VM / Turno',
                          m: summary.shiftComparison.morningAvgMv,
                          n: summary.shiftComparison.nightAvgMv,
                          fmt: (v: number | null) => formatDecimal(v),
                        },
                        {
                          label: 'Condutas Respiratórias (Procedimentos)',
                          m: summary.shiftComparison.morningConducts,
                          n: summary.shiftComparison.nightConducts,
                          fmt: (v: number | null) => String(v ?? 0),
                        },
                        {
                          label: 'Mobilizações Fora do Leito (Pacientes)',
                          m: summary.shiftComparison.morningMobilized,
                          n: summary.shiftComparison.nightMobilized,
                          fmt: (v: number | null) => String(v ?? 0),
                        },
                        {
                          label: 'TREs Realizados (Eventos)',
                          m: summary.shiftComparison.morningSbt,
                          n: summary.shiftComparison.nightSbt,
                          fmt: (v: number | null) => String(v ?? 0),
                        },
                      ].map((row) => {
                        const mNum = row.m ?? 0;
                        const nNum = row.n ?? 0;
                        const maxPair = Math.max(1, mNum, nNum);
                        return (
                          <div key={row.label} className="space-y-1.5">
                            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                              <span>{row.label}</span>
                              <span className="tabular-nums">
                                Manhã: <strong className="text-blue-600">{row.fmt(row.m)}</strong> | Noite:{' '}
                                <strong className="text-slate-700 dark:text-slate-200">{row.fmt(row.n)}</strong>
                              </span>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div className="h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                <div className="h-full bg-blue-600 rounded-full" style={{ width: `${(mNum / maxPair) * 100}%` }} />
                              </div>
                              <div className="h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                <div className="h-full bg-slate-500 rounded-full" style={{ width: `${(nNum / maxPair) * 100}%` }} />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-5 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300">
                      <span className="w-3 h-3 rounded-xs bg-blue-600 inline-block" /> Turno Manhã
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300">
                      <span className="w-3 h-3 rounded-xs bg-slate-500 inline-block" /> Turno Noite
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs space-y-4">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      Indicadores de Mobilização e Funcionalidade
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Denominador comum: pacientes com indicação ({summary.totals.mobilization_indicated}). Modalidades não são somadas entre si.
                    </p>
                  </div>
                  <div className="space-y-3">
                    {(() => {
                      const maxMob = Math.max(1, ...mobilizationItems.map((i) => i.value));
                      return mobilizationItems.map((item) => (
                        <div key={item.label} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-700 dark:text-slate-300">{item.label}</span>
                            <span className="font-bold tabular-nums text-slate-900 dark:text-white">{item.value}</span>
                          </div>
                          <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${item.color}`}
                              style={{ width: `${(item.value / maxMob) * 100}%` }}
                            />
                          </div>
                        </div>
                      ));
                    })()}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Evolução Mensal dos Indicadores ({filters.year})
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                    Condutas respiratórias e mobilizações fora do leito por mês (somente dados reais).
                  </p>

                  {(() => {
                    const maxMonthly = Math.max(
                      1,
                      ...summary.monthlySeries.map((m) =>
                        Math.max(m.respiratoryConducts, m.mobilizedOutOfBed)
                      )
                    );
                    return (
                      <div className="grid grid-cols-12 gap-1.5 items-end h-52 pt-4">
                        {summary.monthlySeries.map((m) => {
                          const hCond = (m.respiratoryConducts / maxMonthly) * 140;
                          const hMob = (m.mobilizedOutOfBed / maxMonthly) * 140;
                          return (
                            <div
                              key={m.monthLabel}
                              className="flex flex-col items-center justify-end h-full group"
                              title={`${m.monthLabel}: ${m.shiftsCount} plantões | Condutas: ${m.respiratoryConducts} | Mobilizações: ${m.mobilizedOutOfBed}`}
                            >
                              <div className="flex items-end gap-0.5 h-36">
                                <div
                                  className="w-2.5 sm:w-3 bg-blue-600 rounded-t-xs transition-all"
                                  style={{ height: `${Math.max(m.respiratoryConducts > 0 ? 4 : 0, hCond)}px` }}
                                />
                                <div
                                  className="w-2.5 sm:w-3 bg-emerald-500 rounded-t-xs transition-all"
                                  style={{ height: `${Math.max(m.mobilizedOutOfBed > 0 ? 4 : 0, hMob)}px` }}
                                />
                              </div>
                              <span className="text-[10px] font-semibold text-slate-500 mt-2">{m.monthLabel}</span>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}

                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-5 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300">
                      <span className="w-3 h-3 rounded-xs bg-blue-600 inline-block" /> Condutas Respiratórias
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300">
                      <span className="w-3 h-3 rounded-xs bg-emerald-500 inline-block" /> Mobilizações Fora do Leito
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ABA 3: CONSOLIDAÇÃO DIÁRIA */}
          {consolidationTab === 'diario' && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Consolidação Diária: Manhã, Noite e Censo Consolidado do Dia
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Manhã e Noite consolidados no mesmo dia sem somar turnos como pacientes diferentes.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase bg-slate-50/40 dark:bg-slate-900">
                      <th className="px-4 py-3">Data</th>
                      <th className="px-4 py-3">Posto</th>
                      <th className="px-4 py-3">Manhã (Int / VM / Cond)</th>
                      <th className="px-4 py-3">Noite (Int / VM / Cond)</th>
                      <th className="px-4 py-3 text-right">Censo Dia (Int / VM)</th>
                      <th className="px-4 py-3 text-right">Condutas Dia</th>
                      <th className="px-4 py-3 text-right">Extub. Dia</th>
                      <th className="px-4 py-3 text-right">Mobiliz. Dia</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {summary.dailyConsolidation.map((row) => (
                      <tr key={`${row.date}-${row.unitName}`} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3 font-bold tabular-nums">{formatBrDate(row.date)}</td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300 font-semibold">{row.unitName}</td>
                        <td className="px-4 py-3 tabular-nums">
                          {row.morning ? (
                            <span>
                              {row.morning.patients_hospitalized ?? '—'} / {row.morning.patients_on_mv ?? '—'} /{' '}
                              {row.morning.respiratory_conducts ?? '—'}
                            </span>
                          ) : (
                            <span className="text-slate-400">Ausente</span>
                          )}
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {row.night ? (
                            <span>
                              {row.night.patients_hospitalized ?? '—'} / {row.night.patients_on_mv ?? '—'} /{' '}
                              {row.night.respiratory_conducts ?? '—'}
                            </span>
                          ) : (
                            <span className="text-slate-400">Ausente</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-bold tabular-nums text-blue-700 dark:text-blue-400">
                          {formatDecimal(row.consolidatedHospitalized)} / {formatDecimal(row.consolidatedMv)}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums">{row.dayRespiratoryConducts}</td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums">{row.dayExtubationsTotal}</td>
                        <td className="px-4 py-3 text-right font-bold tabular-nums text-emerald-600">
                          {row.dayMobilizedOutOfBed}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ABA 4: CONSOLIDADO ANUAL COMPARATIVO */}
          {consolidationTab === 'anual' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Comparativo Anual ({filters.year}) — Evolução Mês a Mês ({selectedPostoLabel})
                  </h4>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase bg-slate-50/40 dark:bg-slate-900">
                        <th className="px-4 py-3">Mês</th>
                        <th className="px-4 py-3 text-right">Plantões</th>
                        <th className="px-4 py-3 text-right">Média Internados</th>
                        <th className="px-4 py-3 text-right">Média VM</th>
                        <th className="px-4 py-3 text-right">Condutas Resp.</th>
                        <th className="px-4 py-3 text-right">Mobilizações</th>
                        <th className="px-4 py-3 text-right">Sucesso TRE</th>
                        <th className="px-4 py-3 text-right">Cob. Mobilização</th>
                        <th className="px-4 py-3 text-right">Ocupação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {summary.monthlySeries.map((m) => (
                        <tr key={m.monthLabel} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                          <td className="px-4 py-2.5 font-bold">{m.monthLabel}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{m.shiftsCount}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{formatDecimal(m.avgHospitalized)}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{formatDecimal(m.avgMv)}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{m.respiratoryConducts}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{m.mobilizedOutOfBed}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums font-semibold">{formatRate(m.sbtSuccessRate)}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums font-semibold">{formatRate(m.mobilizationCoverageRate)}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums font-semibold">{formatRate(m.occupancyRate)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <InteractiveSvgLineChart
                  title={`Tendência Anual — Média de Internados (${filters.year})`}
                  subtitle="Evolução das médias diárias válidas por mês"
                  data={summary.monthlySeries.map((m) => ({
                    label: m.monthLabel,
                    value: m.avgHospitalized ?? 0,
                  }))}
                  colorHex="#2563eb"
                />
                <InteractiveSvgLineChart
                  title={`Tendência Anual — Média em VM (${filters.year})`}
                  subtitle="Evolução mensal da média diária em ventilação mecânica"
                  data={summary.monthlySeries.map((m) => ({
                    label: m.monthLabel,
                    value: m.avgMv ?? 0,
                  }))}
                  colorHex="#0284c7"
                />
              </div>
            </div>
          )}
        </>
      )}

      {/* Painel Recolhível de Controle de Qualidade e Rastreabilidade dos Cálculos */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
        <button
          type="button"
          onClick={() => setShowQualityDetails((v) => !v)}
          className="w-full px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
        >
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
            <span className="text-xs font-bold text-slate-900 dark:text-white">
              Controle de Qualidade e Rastreabilidade dos Cálculos
            </span>
            <span className="text-[11px] text-slate-500 hidden sm:inline">
              • {summary.qualityControl.officialOnlyEnforced ? 'Somente Aprovados (Oficial)' : 'Modo Prévia'} •{' '}
              Duplicados ignorados: {summary.qualityControl.duplicateRecordsIgnoredCount} • Lacunas até hoje:{' '}
              {summary.qualityControl.missingShiftSlotsCount}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-600">
            {showQualityDetails ? 'Ocultar detalhes' : 'Ver auditoria'}
            {showQualityDetails ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </button>

        {showQualityDetails && (
          <div className="px-5 pb-5 pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3 space-y-1">
              <span className="font-bold text-slate-700 dark:text-slate-200 block">
                Filtro Oficial & Status
              </span>
              <p className="text-slate-600 dark:text-slate-400">
                {summary.qualityControl.officialOnlyEnforced
                  ? 'Ativo: apenas registros APROVADOS considerados.'
                  : 'Modo prévia: inclui registros não aprovados.'}{' '}
                Pendentes/devolvidos fora do oficial:{' '}
                <strong>{summary.qualityControl.excludedPendingOrReturnedCount}</strong>.
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3 space-y-1">
              <span className="font-bold text-slate-700 dark:text-slate-200 block">
                Duplicidades e Incompletude
              </span>
              <p className="text-slate-600 dark:text-slate-400">
                Duplicados ignorados: <strong>{summary.qualityControl.duplicateRecordsIgnoredCount}</strong> •
                Incompletos: <strong>{summary.qualityControl.incompleteRecordsCount}</strong> •
                Inconsistências: <strong>{summary.qualityControl.inconsistentRecordsCount}</strong>.
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3 space-y-1">
              <span className="font-bold text-slate-700 dark:text-slate-200 block">
                Ausência de Plantões (até hoje)
              </span>
              <p className="text-slate-600 dark:text-slate-400">
                Turnos sem registro: <strong>{summary.qualityControl.missingShiftSlotsCount}</strong>
                {summary.qualityControl.missingShiftExamples.length > 0 &&
                  ` (${summary.qualityControl.missingShiftExamples.join(', ')})`}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3 space-y-1">
              <span className="font-bold text-slate-700 dark:text-slate-200 block">
                Proteção Divisão por Zero
              </span>
              <p className="text-slate-600 dark:text-slate-400">
                {summary.qualityControl.zeroDenominatorRates.length === 0
                  ? 'Todos os denominadores do recorte estão > 0.'
                  : `Exibidos como "Não aplicável": ${summary.qualityControl.zeroDenominatorRates.join(', ')}.`}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default IndicatorsDashboardView;
