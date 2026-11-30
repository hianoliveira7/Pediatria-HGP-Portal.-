import React, { useMemo } from 'react';
import { CalendarDays, CheckCircle2, AlertTriangle, CircleDashed } from 'lucide-react';
import { CareIndicatorShift, CareUnitConfig, IndicatorShiftType } from '../../types/careIndicators';
import { formatBrDate } from '../../services/careIndicatorsApi';

interface Props {
  shifts: CareIndicatorShift[];
  units: CareUnitConfig[];
  month: number; // 0-11
  year: number;
  selectedUnitId: string | 'ALL';
  onSelectShift?: (shift: CareIndicatorShift) => void;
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

const ShiftCoverageCalendar: React.FC<Props> = ({
  shifts,
  units,
  month,
  year,
  selectedUnitId,
  onSelectShift,
}) => {
  const daysInMonth = useMemo(() => new Date(year, month + 1, 0).getDate(), [year, month]);
  const days = useMemo(() => Array.from({ length: daysInMonth }, (_, i) => i + 1), [daysInMonth]);

  const todayIso = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const visiblePostos = useMemo(() => {
    const active = units.filter((u) => u.is_active);
    const list = active.length > 0 ? active : units;
    const filtered = selectedUnitId === 'ALL' ? list : list.filter((u) => u.id === selectedUnitId);
    return filtered.slice().sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true }));
  }, [units, selectedUnitId]);

  // Indexa registros por unit_id::date::shift_type
  const slotMap = useMemo(() => {
    const map = new Map<string, CareIndicatorShift>();
    shifts.forEach((s) => {
      const k = `${s.unit_id}::${s.shift_date}::${s.shift_type}`;
      if (!map.has(k)) {
        map.set(k, s);
      }
    });
    return map;
  }, [shifts]);

  const summaryCounts = useMemo(() => {
    let done = 0;
    let missingPast = 0;

    visiblePostos.forEach((posto) => {
      days.forEach((day) => {
        const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        (['Manhã', 'Noite'] as IndicatorShiftType[]).forEach((st) => {
          const match = slotMap.get(`${posto.id}::${iso}::${st}`);
          if (match) {
            done += 1;
          } else if (iso <= todayIso) {
            missingPast += 1;
          }
        });
      });
    });

    return { done, missingPast };
  }, [visiblePostos, days, year, month, slotMap, todayIso]);

  const renderSlotCell = (posto: CareUnitConfig, iso: string, st: IndicatorShiftType) => {
    const match = slotMap.get(`${posto.id}::${iso}::${st}`);
    const isFuture = iso > todayIso;
    const shortTurn = st === 'Manhã' ? 'M' : 'N';

    if (!match) {
      return (
        <span
          key={st}
          title={`${posto.name} • ${formatBrDate(iso)} (${st}): NÃO FEITO (Ausente)`}
          className={`w-5 h-3.5 rounded-[3px] text-[8px] font-bold flex items-center justify-center ${
            isFuture
              ? 'bg-slate-100/70 dark:bg-slate-800/40 text-slate-300 dark:text-slate-600'
              : 'border border-dashed border-rose-400 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300'
          }`}
        >
          {shortTurn}
        </span>
      );
    }

    return (
      <button
        key={st}
        type="button"
        onClick={() => onSelectShift && onSelectShift(match)}
        title={`${posto.name} • ${formatBrDate(iso)} (${st}) — FEITO por ${match.professional_name}. Clique para visualizar.`}
        className="w-5 h-3.5 rounded-[3px] text-[8px] font-extrabold flex items-center justify-center bg-emerald-500 text-white hover:bg-emerald-600 transition-colors"
      >
        {shortTurn}
      </button>
    );
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center border border-blue-200 dark:border-blue-800">
            <CalendarDays className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Mapa de Cobertura (Feito vs Não Feito) — {MONTH_NAMES[month]} / {year}
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Cada célula avalia se o turno (<strong>M</strong>anhã / <strong>N</strong>oite) foi realizado por Posto.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            Feito: {summaryCounts.done}
          </span>
          <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-300">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
            Não Feito (Lacunas até hoje): {summaryCounts.missingPast}
          </span>
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className="text-left text-[11px] font-bold uppercase text-slate-500 pr-3 py-1.5 sticky left-0 bg-white dark:bg-slate-900 min-w-[110px]">
                Posto
              </th>
              {days.map((d) => {
                const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                const isToday = iso === todayIso;
                return (
                  <th
                    key={d}
                    className={`text-center text-[10px] font-bold px-0.5 py-1.5 tabular-nums ${
                      isToday ? 'text-blue-600 underline' : 'text-slate-400'
                    }`}
                  >
                    {String(d).padStart(2, '0')}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {visiblePostos.map((posto) => (
              <tr key={posto.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                <td className="pr-3 py-2 sticky left-0 bg-white dark:bg-slate-900">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100 block whitespace-nowrap">
                    {posto.name}
                  </span>
                  {posto.bed_range && (
                    <span className="text-[10px] text-slate-400 block whitespace-nowrap">
                      {posto.bed_range}
                    </span>
                  )}
                </td>
                {days.map((d) => {
                  const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                  return (
                    <td key={d} className="px-0.5 py-1.5 text-center">
                      <div className="flex flex-col items-center gap-0.5">
                        {renderSlotCell(posto, iso, 'Manhã')}
                        {renderSlotCell(posto, iso, 'Noite')}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ShiftCoverageCalendar;
