import React, { useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  CalendarDays,
  Info,
  Layers,
  Sigma,
} from 'lucide-react';
import {
  CareIndicatorShift,
  CareUnitConfig,
  INDICATOR_FIELDS,
  IndicatorNumericMetrics,
} from '../../types/careIndicators';
import {
  deduplicateIndicatorShifts,
  formatBrDate,
} from '../../services/careIndicatorsApi';

interface Props {
  shifts: CareIndicatorShift[];
  units: CareUnitConfig[];
  selectedYear: number;
  selectedMonth: number | 'ALL';
  selectedUnitId: string | 'ALL';
  selectedShiftType: 'ALL' | 'Manhã' | 'Noite';
  startDate?: string;
  endDate?: string;
}

const MONTH_SHORT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

const CATEGORIES = [
  { id: 'CENSO', title: '1. Censo Assistencial' },
  { id: 'DESMAME', title: '2. Ventilação Mecânica — Acompanhamento do Desmame' },
  { id: 'EVENTOS_VM', title: '3. Ventilação Mecânica — Eventos Ventilatórios (48h / 72h)' },
  { id: 'MOBILIZACAO', title: '4. Mobilização e Funcionalidade' },
] as const;

/**
 * Indicadores de Censo em que o turno da Noite é continuação do turno da Manhã no mesmo Posto e mesmo Dia:
 * Ex.: Manhã = 10 e Noite = 10 -> 10 no dia; Manhã = 8 e Noite = 10 -> 10 no dia (Math.max).
 */
const CENSUS_CONTINUATION_KEYS = new Set<keyof IndicatorNumericMetrics>([
  'patients_hospitalized',
  'patients_on_mv',
  'patients_intubated_tot',
  'patients_tracheostomized',
  'patients_tqt_off_mv',
  'patients_oxygen_therapy',
]);

const isFiniteNum = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && !Number.isNaN(v);

const createZeroMetrics = (): Record<keyof IndicatorNumericMetrics, number> => {
  const acc = {} as Record<keyof IndicatorNumericMetrics, number>;
  INDICATOR_FIELDS.forEach((f) => {
    acc[f.key] = 0;
  });
  return acc;
};

/**
 * Consolida os turnos (Manhã e Noite) de um mesmo Posto em um mesmo Dia:
 * - Para os indicadores de Censo (internados, VM, TOT, TQT, TQT fora da VM, O2):
 *   usa Math.max(Manhã, Noite), pois a Noite é continuação da Manhã.
 * - Para os demais indicadores (condutas, eventos, mobilizações):
 *   soma Manhã + Noite.
 */
const consolidateUnitDayShifts = (
  dayShifts: CareIndicatorShift[]
): {
  shiftsCount: number;
  morningShift?: CareIndicatorShift;
  nightShift?: CareIndicatorShift;
  metrics: Record<keyof IndicatorNumericMetrics, number>;
} => {
  const metrics = createZeroMetrics();
  const morningShift = dayShifts.find((s) => s.shift_type === 'Manhã');
  const nightShift = dayShifts.find((s) => s.shift_type === 'Noite');

  INDICATOR_FIELDS.forEach((f) => {
    const vals = dayShifts
      .map((s) => s[f.key])
      .filter((v): v is number => isFiniteNum(v));

    if (vals.length === 0) {
      metrics[f.key] = 0;
    } else if (CENSUS_CONTINUATION_KEYS.has(f.key)) {
      metrics[f.key] = Math.max(...vals);
    } else {
      metrics[f.key] = vals.reduce((a, b) => a + b, 0);
    }
  });

  return {
    shiftsCount: dayShifts.length,
    morningShift,
    nightShift,
    metrics,
  };
};

const IndicatorsSumPanel: React.FC<Props> = ({
  shifts,
  units,
  selectedYear,
  selectedMonth,
  selectedUnitId,
  selectedShiftType,
  startDate,
  endDate,
}) => {
  const [activeView, setActiveView] = useState<'dia' | 'posto' | 'mes'>('posto');

  const sortedPostos = useMemo(() => {
    const active = units.filter((u) => u.is_active);
    const base = active.length > 0 ? active : units;
    return base.slice().sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true }));
  }, [units]);

  // Filtra plantões válidos (excluindo rascunhos e deduplicando)
  const validShifts = useMemo(() => {
    const { unique } = deduplicateIndicatorShifts(shifts);
    return unique.filter((s) => s.status !== 'RASCUNHO');
  }, [shifts]);

  // Plantões filtrados pelo período (Data Inicial/Final ou Mês/Ano) e Turno
  const periodShiftsAllPostos = useMemo(() => {
    return validShifts.filter((s) => {
      if (startDate && s.shift_date < startDate) return false;
      if (endDate && s.shift_date > endDate) return false;
      if (!startDate && !endDate) {
        const [y, m] = s.shift_date.split('-').map(Number);
        if (y !== selectedYear) return false;
        if (selectedMonth !== 'ALL' && m - 1 !== selectedMonth) return false;
      }
      if (selectedShiftType !== 'ALL' && s.shift_type !== selectedShiftType) return false;
      return true;
    });
  }, [validShifts, startDate, endDate, selectedYear, selectedMonth, selectedShiftType]);

  // Plantões filtrados também pelo Posto selecionado (usado nas visões Por Dia e Por Mês)
  const periodShiftsSelectedPosto = useMemo(() => {
    if (selectedUnitId === 'ALL') return periodShiftsAllPostos;
    return periodShiftsAllPostos.filter((s) => s.unit_id === selectedUnitId);
  }, [periodShiftsAllPostos, selectedUnitId]);

  // ==========================================================================
  // 1. SOMA POR POSTO (Posto A e Posto B + Total Geral no período selecionado)
  //    Consolida primeiro cada (Posto, Dia) com Math.max para Censo, depois soma os dias!
  // ==========================================================================
  const sumByPosto = useMemo(() => {
    const map = new Map<
      string,
      { shiftsCount: number; daysCount: number; metrics: Record<keyof IndicatorNumericMetrics, number> }
    >();
    sortedPostos.forEach((u) => {
      map.set(u.id, { shiftsCount: 0, daysCount: 0, metrics: createZeroMetrics() });
    });

    // Agrupa por (unit_id, shift_date)
    const byPostoDay = new Map<string, CareIndicatorShift[]>();
    periodShiftsAllPostos.forEach((s) => {
      const k = `${s.unit_id}::${s.shift_date}`;
      if (!byPostoDay.has(k)) byPostoDay.set(k, []);
      byPostoDay.get(k)!.push(s);
    });

    const grandTotal = createZeroMetrics();
    let totalShifts = 0;

    byPostoDay.forEach((dayShifts, key) => {
      const [uId] = key.split('::');
      if (!map.has(uId)) {
        map.set(uId, { shiftsCount: 0, daysCount: 0, metrics: createZeroMetrics() });
      }
      const entry = map.get(uId)!;
      const consolidated = consolidateUnitDayShifts(dayShifts);

      entry.shiftsCount += consolidated.shiftsCount;
      entry.daysCount += 1;
      totalShifts += consolidated.shiftsCount;

      INDICATOR_FIELDS.forEach((f) => {
        const val = consolidated.metrics[f.key];
        entry.metrics[f.key] += val;
        grandTotal[f.key] += val;
      });
    });

    return { map, grandTotal, totalShifts };
  }, [periodShiftsAllPostos, sortedPostos]);

  // ==========================================================================
  // 2. SOMA POR DIA (Consolida Manhã e Noite no mesmo Posto/Dia com Math.max no Censo)
  // ==========================================================================
  const sumByDay = useMemo(() => {
    // Agrupa primeiro por (shift_date, unit_id)
    const byDateAndPosto = new Map<string, Map<string, CareIndicatorShift[]>>();
    periodShiftsSelectedPosto.forEach((s) => {
      if (!byDateAndPosto.has(s.shift_date)) {
        byDateAndPosto.set(s.shift_date, new Map());
      }
      const postoMap = byDateAndPosto.get(s.shift_date)!;
      if (!postoMap.has(s.unit_id)) {
        postoMap.set(s.unit_id, []);
      }
      postoMap.get(s.unit_id)!.push(s);
    });

    const periodTotal = createZeroMetrics();

    const daysSorted = Array.from(byDateAndPosto.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, postoMap]) => {
        const dayMetrics = createZeroMetrics();
        let dayShiftsCount = 0;

        const byPosto = Array.from(postoMap.entries())
          .sort((a, b) => a[0].localeCompare(b[0], 'pt-BR', { numeric: true }))
          .map(([unitId, unitDayShifts]) => {
            const consolidated = consolidateUnitDayShifts(unitDayShifts);
            const unitObj = sortedPostos.find((u) => u.id === unitId);
            const postoName = unitObj?.name || unitDayShifts[0]?.unit_name || unitId;

            dayShiftsCount += consolidated.shiftsCount;
            INDICATOR_FIELDS.forEach((f) => {
              dayMetrics[f.key] += consolidated.metrics[f.key];
              periodTotal[f.key] += consolidated.metrics[f.key];
            });

            return {
              unitId,
              postoName,
              shiftsCount: consolidated.shiftsCount,
              morningShift: consolidated.morningShift,
              nightShift: consolidated.nightShift,
              metrics: consolidated.metrics,
            };
          });

        return {
          date,
          count: dayShiftsCount,
          metrics: dayMetrics,
          byPosto,
        };
      });

    return { daysSorted, periodTotal, totalShifts: periodShiftsSelectedPosto.length };
  }, [periodShiftsSelectedPosto, sortedPostos]);

  // ==========================================================================
  // 3. SOMA POR MÊS (Janeiro a Dezembro do Ano Selecionado + Total Anual)
  //    Consolida primeiro cada (Posto, Dia) com Math.max para Censo, depois soma no Mês!
  // ==========================================================================
  const sumByMonth = useMemo(() => {
    const months = Array.from({ length: 12 }, (_, idx) => ({
      monthIndex: idx,
      label: MONTH_SHORT[idx],
      count: 0,
      daysCount: 0,
      metrics: createZeroMetrics(),
    }));
    const annualTotal = createZeroMetrics();
    let totalYearShifts = 0;

    // Filtra plantões do ano selecionado (e posto/turno)
    const yearShifts = validShifts.filter((s) => {
      const [y] = s.shift_date.split('-').map(Number);
      if (y !== selectedYear) return false;
      if (selectedUnitId !== 'ALL' && s.unit_id !== selectedUnitId) return false;
      if (selectedShiftType !== 'ALL' && s.shift_type !== selectedShiftType) return false;
      return true;
    });

    // Agrupa por (unit_id, shift_date) para aplicar a regra de continuação Manhã/Noite no mesmo dia
    const byPostoDay = new Map<string, CareIndicatorShift[]>();
    yearShifts.forEach((s) => {
      const k = `${s.unit_id}::${s.shift_date}`;
      if (!byPostoDay.has(k)) byPostoDay.set(k, []);
      byPostoDay.get(k)!.push(s);
    });

    byPostoDay.forEach((dayShifts, key) => {
      const [, date] = key.split('::');
      const mIdx = (Number(date.split('-')[1]) || 1) - 1;
      if (mIdx < 0 || mIdx > 11) return;

      const consolidated = consolidateUnitDayShifts(dayShifts);
      months[mIdx].count += consolidated.shiftsCount;
      months[mIdx].daysCount += 1;
      totalYearShifts += consolidated.shiftsCount;

      INDICATOR_FIELDS.forEach((f) => {
        const val = consolidated.metrics[f.key];
        months[mIdx].metrics[f.key] += val;
        annualTotal[f.key] += val;
      });
    });

    return { months, annualTotal, totalYearShifts };
  }, [validShifts, selectedYear, selectedUnitId, selectedShiftType]);

  const selectedPostoLabel =
    selectedUnitId === 'ALL'
      ? 'Todos os Postos (Posto A e B)'
      : sortedPostos.find((u) => u.id === selectedUnitId)?.name || selectedUnitId;

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
      {/* Barra de Topo e Seletor de Visão (Por Posto | Por Dia | Por Mês) */}
      <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Sigma className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              Soma Consolidada dos Indicadores — Por Dia, Por Posto e Por Mês
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Recorte atual: <strong>{selectedPostoLabel}</strong> • Turno:{' '}
              <strong>{selectedShiftType === 'ALL' ? 'Manhã + Noite' : selectedShiftType}</strong> • Ano:{' '}
              <strong>{selectedYear}</strong>
            </p>
          </div>
        </div>

        <div className="inline-flex flex-wrap rounded-xl p-1 bg-slate-200/70 dark:bg-slate-900 border border-slate-300/80 dark:border-slate-700 gap-1">
          <button
            type="button"
            onClick={() => setActiveView('posto')}
            className={`h-9 px-3.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
              activeView === 'posto'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            Soma por Posto (A e B)
          </button>

          <button
            type="button"
            onClick={() => setActiveView('dia')}
            className={`h-9 px-3.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
              activeView === 'dia'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            Soma por Dia
          </button>

          <button
            type="button"
            onClick={() => setActiveView('mes')}
            className={`h-9 px-3.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
              activeView === 'mes'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" />
            Soma por Mês ({selectedYear})
          </button>
        </div>
      </div>

      {/* Nota Metodológica da Regra de Continuação Manhã -> Noite */}
      <div className="px-4 sm:px-5 py-2.5 bg-blue-50/60 dark:bg-blue-950/30 border-b border-blue-100 dark:border-blue-900/50 flex items-center gap-2 text-xs text-blue-800 dark:text-blue-200">
        <Info className="w-4 h-4 text-blue-600 shrink-0" />
        <span>
          <strong>Regra do Censo Diário (Internados, VM, Intubados TOT, TQT, TQT fora da VM e O2):</strong> o turno da{' '}
          <strong>Noite</strong> é continuação da <strong>Manhã</strong> (se Manhã = 10 e Noite = 10, o total do dia é{' '}
          <strong>10</strong>; se Manhã = 8 e Noite = 10, o total do dia é <strong>10</strong>).
        </span>
      </div>

      {/* ==================================================================== */}
      {/* VISÃO 1: SOMA DOS INDICADORES POR POSTO (POSTO 1 A POSTO 6 + TOTAL)   */}
      {/* ==================================================================== */}
      {activeView === 'posto' && (
        <div className="p-4 sm:p-5 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
            <span>
              Total consolidado por Posto no período filtrado ({' '}
              <strong className="text-slate-900 dark:text-white">{sumByPosto.totalShifts}</strong> plantão(ões) registrados).
            </span>
          </div>

          {CATEGORIES.map((cat) => {
            const fields = INDICATOR_FIELDS.filter((f) => f.category === cat.id);
            return (
              <div
                key={cat.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden"
              >
                <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                    {cat.title}
                  </h4>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900 text-slate-500 uppercase">
                        <th className="py-2.5 px-4 min-w-[220px]">Indicador</th>
                        {sortedPostos.map((u) => {
                          const info = sumByPosto.map.get(u.id);
                          return (
                            <th key={u.id} className="py-2.5 px-3 text-right whitespace-nowrap">
                              <span className="block font-bold text-slate-700 dark:text-slate-200">
                                {u.name}
                              </span>
                              <span className="block text-[10px] font-normal text-slate-400">
                                {info?.daysCount || 0} dia(s) • {info?.shiftsCount || 0} pl.
                              </span>
                            </th>
                          );
                        })}
                        <th className="py-2.5 px-4 text-right bg-blue-50/60 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 font-extrabold whitespace-nowrap">
                          Soma Geral
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {fields.map((f) => {
                        const rowTotal = sumByPosto.grandTotal[f.key] || 0;
                        const isCensus = CENSUS_CONTINUATION_KEYS.has(f.key);
                        return (
                          <tr key={f.key} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                            <td className="py-2.5 px-4 font-medium text-slate-800 dark:text-slate-200">
                              {f.label}
                              {isCensus && (
                                <span className="ml-1.5 px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                                  Censo diário
                                </span>
                              )}
                            </td>
                            {sortedPostos.map((u) => {
                              const val = sumByPosto.map.get(u.id)?.metrics[f.key] || 0;
                              return (
                                <td
                                  key={u.id}
                                  className="py-2.5 px-3 text-right tabular-nums font-semibold text-slate-700 dark:text-slate-300"
                                >
                                  {val}
                                </td>
                              );
                            })}
                            <td className="py-2.5 px-4 text-right tabular-nums font-extrabold bg-blue-50/40 dark:bg-blue-950/20 text-blue-700 dark:text-blue-300">
                              {rowTotal}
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
      )}

      {/* ==================================================================== */}
      {/* VISÃO 2: SOMA DOS INDICADORES POR DIA                                 */}
      {/* ==================================================================== */}
      {activeView === 'dia' && (
        <div className="p-4 sm:p-5 space-y-6">
          {sumByDay.daysSorted.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              Nenhum plantão registrado para os filtros atuais ({selectedPostoLabel}).
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                <span>
                  Consolidação diária de cada indicador ({selectedPostoLabel}) •{' '}
                  <strong className="text-slate-900 dark:text-white">
                    {sumByDay.daysSorted.length}
                  </strong>{' '}
                  dia(s) com registro ({sumByDay.totalShifts} plantão(ões)).
                </span>
              </div>

              {/* Tabela Diária por Data e Posto (mostrando Manhã, Noite e Total do Dia com Regra de Continuação) */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-blue-600" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                    Resumo Diário por Data e Posto (Noite como Continuação da Manhã no Censo)
                  </h4>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900 text-slate-500 uppercase">
                        <th className="py-2.5 px-3">Data</th>
                        <th className="py-2.5 px-3">Posto</th>
                        <th className="py-2.5 px-2 text-right">Internados (M / N → Dia)</th>
                        <th className="py-2.5 px-2 text-right">VM (M / N → Dia)</th>
                        <th className="py-2.5 px-2 text-right">TOT (Dia)</th>
                        <th className="py-2.5 px-2 text-right">TQT (Dia)</th>
                        <th className="py-2.5 px-2 text-right">TQT s/ VM (Dia)</th>
                        <th className="py-2.5 px-2 text-right">O2 (Dia)</th>
                        <th className="py-2.5 px-2 text-right">Condutas</th>
                        <th className="py-2.5 px-2 text-right">TRE</th>
                        <th className="py-2.5 px-2 text-right">Extub.</th>
                        <th className="py-2.5 px-3 text-right">Mobilizados</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {sumByDay.daysSorted.flatMap((d) =>
                        d.byPosto.map((p) => {
                          const mHosp = p.morningShift?.patients_hospitalized ?? '—';
                          const nHosp = p.nightShift?.patients_hospitalized ?? '—';
                          const mVm = p.morningShift?.patients_on_mv ?? '—';
                          const nVm = p.nightShift?.patients_on_mv ?? '—';
                          return (
                            <tr
                              key={`${d.date}-${p.unitId}`}
                              className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                            >
                              <td className="py-2 px-3 font-bold tabular-nums text-slate-900 dark:text-white">
                                {formatBrDate(d.date)}
                              </td>
                              <td className="py-2 px-3 font-semibold text-blue-700 dark:text-blue-300">
                                {p.postoName}
                              </td>
                              <td className="py-2 px-2 text-right tabular-nums">
                                <span className="text-slate-400 text-[11px] mr-1">
                                  ({mHosp}/{nHosp})
                                </span>
                                <strong className="text-slate-900 dark:text-white">
                                  {p.metrics.patients_hospitalized}
                                </strong>
                              </td>
                              <td className="py-2 px-2 text-right tabular-nums">
                                <span className="text-slate-400 text-[11px] mr-1">
                                  ({mVm}/{nVm})
                                </span>
                                <strong className="text-blue-700 dark:text-blue-300">
                                  {p.metrics.patients_on_mv}
                                </strong>
                              </td>
                              <td className="py-2 px-2 text-right tabular-nums font-semibold">
                                {p.metrics.patients_intubated_tot}
                              </td>
                              <td className="py-2 px-2 text-right tabular-nums font-semibold">
                                {p.metrics.patients_tracheostomized}
                              </td>
                              <td className="py-2 px-2 text-right tabular-nums font-semibold">
                                {p.metrics.patients_tqt_off_mv}
                              </td>
                              <td className="py-2 px-2 text-right tabular-nums">
                                {p.metrics.patients_oxygen_therapy}
                              </td>
                              <td className="py-2 px-2 text-right tabular-nums font-semibold">
                                {p.metrics.respiratory_conducts}
                              </td>
                              <td className="py-2 px-2 text-right tabular-nums">
                                {p.metrics.patients_sbt_performed}
                              </td>
                              <td className="py-2 px-2 text-right tabular-nums">
                                {p.metrics.extubations_planned +
                                  p.metrics.extubations_medical_decision +
                                  p.metrics.extubations_unplanned}
                              </td>
                              <td className="py-2 px-3 text-right tabular-nums font-bold text-emerald-600">
                                {p.metrics.mobilized_out_of_bed}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Matriz Completa de Todos os 26 Indicadores Dia a Dia */}
              {CATEGORIES.map((cat) => {
                const fields = INDICATOR_FIELDS.filter((f) => f.category === cat.id);
                return (
                  <div
                    key={cat.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden"
                  >
                    <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                        {cat.title} — Total Dia a Dia ({selectedPostoLabel})
                      </h4>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900 text-slate-500 uppercase">
                            <th className="py-2.5 px-4 min-w-[220px]">Indicador</th>
                            {sumByDay.daysSorted.map((d) => (
                              <th key={d.date} className="py-2.5 px-2.5 text-right whitespace-nowrap">
                                <span className="block font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                                  {formatBrDate(d.date).slice(0, 5)}
                                </span>
                                <span className="block text-[10px] font-normal text-slate-400">
                                  {d.count} pl.
                                </span>
                              </th>
                            ))}
                            <th className="py-2.5 px-4 text-right bg-blue-50/60 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 font-extrabold whitespace-nowrap">
                              Soma do Período
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {fields.map((f) => {
                            const isCensus = CENSUS_CONTINUATION_KEYS.has(f.key);
                            return (
                              <tr key={f.key} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                                <td className="py-2 px-4 font-medium text-slate-800 dark:text-slate-200">
                                  {f.label}
                                  {isCensus && (
                                    <span className="ml-1.5 px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                                      Censo diário
                                    </span>
                                  )}
                                </td>
                                {sumByDay.daysSorted.map((d) => (
                                  <td
                                    key={d.date}
                                    className="py-2 px-2.5 text-right tabular-nums font-semibold text-slate-700 dark:text-slate-300"
                                  >
                                    {d.metrics[f.key] || 0}
                                  </td>
                                ))}
                                <td className="py-2 px-4 text-right tabular-nums font-extrabold bg-blue-50/40 dark:bg-blue-950/20 text-blue-700 dark:text-blue-300">
                                  {sumByDay.periodTotal[f.key] || 0}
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
            </>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* VISÃO 3: SOMA DOS INDICADORES POR MÊS (JANEIRO A DEZEMBRO + ANUAL)    */}
      {/* ==================================================================== */}
      {activeView === 'mes' && (
        <div className="p-4 sm:p-5 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
            <span>
              Soma mensal consolidada no ano <strong>{selectedYear}</strong> ({selectedPostoLabel}) • Total no ano:{' '}
              <strong className="text-slate-900 dark:text-white">{sumByMonth.totalYearShifts}</strong> plantão(ões).
            </span>
          </div>

          {CATEGORIES.map((cat) => {
            const fields = INDICATOR_FIELDS.filter((f) => f.category === cat.id);
            return (
              <div
                key={cat.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden"
              >
                <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                    {cat.title} — Soma Mês a Mês ({selectedYear})
                  </h4>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900 text-slate-500 uppercase">
                        <th className="py-2.5 px-4 min-w-[210px]">Indicador</th>
                        {sumByMonth.months.map((m) => (
                          <th key={m.monthIndex} className="py-2.5 px-2 text-right whitespace-nowrap">
                            <span className="block font-bold text-slate-700 dark:text-slate-200">
                              {m.label}
                            </span>
                            <span className="block text-[9px] font-normal text-slate-400">
                              {m.daysCount}d • {m.count}pl
                            </span>
                          </th>
                        ))}
                        <th className="py-2.5 px-4 text-right bg-blue-50/60 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 font-extrabold whitespace-nowrap">
                          Soma Anual
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {fields.map((f) => {
                        const isCensus = CENSUS_CONTINUATION_KEYS.has(f.key);
                        return (
                          <tr key={f.key} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                            <td className="py-2 px-4 font-medium text-slate-800 dark:text-slate-200">
                              {f.label}
                              {isCensus && (
                                <span className="ml-1.5 px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                                  Censo diário
                                </span>
                              )}
                            </td>
                            {sumByMonth.months.map((m) => (
                              <td
                                key={m.monthIndex}
                                className={`py-2 px-2 text-right tabular-nums ${
                                  m.metrics[f.key] > 0
                                    ? 'font-bold text-slate-900 dark:text-white'
                                    : 'text-slate-400 dark:text-slate-600'
                                }`}
                              >
                                {m.metrics[f.key]}
                              </td>
                            ))}
                            <td className="py-2 px-4 text-right tabular-nums font-extrabold bg-blue-50/40 dark:bg-blue-950/20 text-blue-700 dark:text-blue-300">
                              {sumByMonth.annualTotal[f.key]}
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
      )}
    </div>
  );
};

export default IndicatorsSumPanel;
