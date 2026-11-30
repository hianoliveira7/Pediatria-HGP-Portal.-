import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  AlertTriangle,
  Search,
  Building2,
  Calendar,
  Clock,
  Eye,
  CheckCircle2,
  User,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { UserProfile } from '../../types';
import {
  CareIndicatorAuditLog,
  CareIndicatorShift,
  CareUnitConfig,
  IndicatorRole,
  IndicatorShiftType,
} from '../../types/careIndicators';
import {
  deleteIndicatorShift,
  fetchIndicatorAuditLogs,
  formatBrDate,
  formatBrDateTime,
} from '../../services/careIndicatorsApi';
import ShiftDetailModal, { ShiftStatusBadge } from './ShiftDetailModal';
import ShiftCoverageCalendar from './ShiftCoverageCalendar';

interface Props {
  currentUser: UserProfile;
  indicatorRole?: IndicatorRole;
  shifts: CareIndicatorShift[];
  units: CareUnitConfig[];
  externalUnitId?: string | 'ALL';
  externalShiftType?: 'ALL' | 'Manhã' | 'Noite';
  calendarMonth?: number;
  calendarYear?: number;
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

const MissingShiftsAuditView: React.FC<Props> = ({
  currentUser,
  indicatorRole,
  shifts,
  units,
  externalUnitId,
  externalShiftType,
  calendarMonth,
  calendarYear,
  onRefresh,
}) => {
  const isAdmin = indicatorRole === 'ADMINISTRADOR' || currentUser.role === 'admin';
  const now = new Date();
  const activeMonth = calendarMonth !== undefined ? calendarMonth : now.getMonth();
  const activeYear = calendarYear !== undefined ? calendarYear : now.getFullYear();

  const [unitFilter, setUnitFilter] = useState<string>(externalUnitId || 'ALL');
  const [shiftTypeFilter, setShiftTypeFilter] = useState<'ALL' | 'Manhã' | 'Noite'>(
    externalShiftType || 'ALL'
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [tabMode, setTabMode] = useState<'faltantes' | 'registrados'>('faltantes');
  const [selectedShift, setSelectedShift] = useState<CareIndicatorShift | null>(null);
  const [selectedLogs, setSelectedLogs] = useState<CareIndicatorAuditLog[]>([]);
  const [deleteModalShift, setDeleteModalShift] = useState<CareIndicatorShift | null>(null);
  const [isDeletingShift, setIsDeletingShift] = useState(false);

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
          justification: 'Exclusão realizada pelo Administrador na Auditoria de Plantões.',
        },
      });
      setDeleteModalShift(null);
      setSelectedShift(null);
      toast.success(
        `Registro de ${formatBrDate(target.shift_date)} (${target.shift_type} - ${target.unit_name}) do profissional ${target.professional_name} excluído.`
      );
      if (onRefresh) await onRefresh();
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao excluir registro.');
      throw err;
    } finally {
      setIsDeletingShift(false);
    }
  };

  const todayIso = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const activePostos = useMemo(() => {
    const list = units.filter((u) => u.is_active);
    const base = list.length > 0 ? list : units;
    const filtered = unitFilter === 'ALL' ? base : base.filter((u) => u.id === unitFilter);
    return filtered.slice().sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true }));
  }, [units, unitFilter]);

  // Indexa registros existentes
  const shiftMap = useMemo(() => {
    const map = new Map<string, CareIndicatorShift>();
    shifts.forEach((s) => {
      const k = `${s.unit_id}::${s.shift_date}::${s.shift_type}`;
      if (!map.has(k)) {
        map.set(k, s);
      }
    });
    return map;
  }, [shifts]);

  // Gera lista de dias do mês selecionado até hoje
  const daysInMonth = useMemo(
    () => new Date(activeYear, activeMonth + 1, 0).getDate(),
    [activeYear, activeMonth]
  );
  const days = useMemo(() => Array.from({ length: daysInMonth }, (_, i) => i + 1), [daysInMonth]);

  interface MissingShiftItem {
    id: string;
    postoId: string;
    postoName: string;
    bedRange?: string;
    dateIso: string;
    shiftType: IndicatorShiftType;
  }

  const missingShiftsList = useMemo(() => {
    const list: MissingShiftItem[] = [];
    activePostos.forEach((posto) => {
      days.forEach((day) => {
        const dateIso = `${activeYear}-${String(activeMonth + 1).padStart(2, '0')}-${String(
          day
        ).padStart(2, '0')}`;
        if (dateIso > todayIso) return; // não cobra dias futuros

        (['Manhã', 'Noite'] as IndicatorShiftType[]).forEach((st) => {
          if (shiftTypeFilter !== 'ALL' && shiftTypeFilter !== st) return;

          const key = `${posto.id}::${dateIso}::${st}`;
          if (!shiftMap.has(key)) {
            list.push({
              id: `${posto.id}-${dateIso}-${st}`,
              postoId: posto.id,
              postoName: posto.name,
              bedRange: posto.bed_range,
              dateIso,
              shiftType: st,
            });
          }
        });
      });
    });

    return list.sort((a, b) => b.dateIso.localeCompare(a.dateIso));
  }, [activePostos, days, activeYear, activeMonth, todayIso, shiftTypeFilter, shiftMap]);

  const registeredShiftsList = useMemo(() => {
    return shifts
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
      .sort((a, b) => b.shift_date.localeCompare(a.shift_date));
  }, [shifts, unitFilter, shiftTypeFilter, searchTerm]);

  const handleOpenDetails = async (shift: CareIndicatorShift) => {
    setSelectedShift(shift);
    try {
      const logs = await fetchIndicatorAuditLogs(shift.id);
      setSelectedLogs(logs);
    } catch {
      setSelectedLogs([]);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Cabeçalho & Controles */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center border border-blue-200 dark:border-blue-800">
              <CalendarDays className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Auditoria de Plantões — Feito vs Não Feito ({MONTH_NAMES[activeMonth]} / {activeYear})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                O sistema exige 2 registros por dia (Manhã e Noite) em cada Posto. Confira abaixo quais turnos não foram registrados.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTabMode('faltantes')}
              className={`h-10 px-4 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors ${
                tabMode === 'faltantes'
                  ? 'bg-rose-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              <AlertTriangle className="w-4 h-4" />
              Não Feitos / Faltantes ({missingShiftsList.length})
            </button>
            <button
              type="button"
              onClick={() => setTabMode('registrados')}
              className={`h-10 px-4 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors ${
                tabMode === 'registrados'
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              Registrados ({shifts.length})
            </button>
          </div>
        </div>

        {/* Filtros */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div>
            <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">Posto</label>
            <select
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
            >
              <option value="ALL">Todos os Postos (1 a 6)</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} {u.bed_range ? `(${u.bed_range})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">Turno</label>
            <select
              value={shiftTypeFilter}
              onChange={(e) => setShiftTypeFilter(e.target.value as any)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
            >
              <option value="ALL">Manhã e Noite</option>
              <option value="Manhã">Manhã</option>
              <option value="Noite">Noite</option>
            </select>
          </div>

          {tabMode === 'registrados' && (
            <div>
              <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">Busca</label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Profissional ou data..."
                  className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Mapa Semáforo de Cobertura */}
      <ShiftCoverageCalendar
        shifts={shifts}
        units={units}
        month={activeMonth}
        year={activeYear}
        selectedUnitId={unitFilter}
      />

      {/* Listagem da Aba Selecionada */}
      {tabMode === 'faltantes' ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-rose-50/50 dark:bg-rose-950/20 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-rose-800 dark:text-rose-200">
                Alerta de Turnos Não Registrados ({missingShiftsList.length})
              </h3>
              <p className="text-xs text-rose-600 dark:text-rose-400">
                Turnos exigidos (Manhã e Noite) sem nenhum lançamento no sistema até a presente data.
              </p>
            </div>
          </div>

          {missingShiftsList.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <h4 className="text-base font-bold text-slate-800 dark:text-slate-100">
                Parabéns! Nenhum turno em falta no período selecionado.
              </h4>
              <p className="text-xs text-slate-500">
                Todos os postos possuem cobertura completa de plantões diurnos e noturnos.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase bg-slate-50/50 dark:bg-slate-900">
                    <th className="px-5 py-3">Posto</th>
                    <th className="px-5 py-3">Data Faltante</th>
                    <th className="px-5 py-3">Turno</th>
                    <th className="px-5 py-3">Situação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {missingShiftsList.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3 font-bold text-slate-900 dark:text-white">
                        {item.postoName}
                        {item.bedRange && (
                          <span className="block text-[11px] font-normal text-slate-500">
                            {item.bedRange}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3 font-semibold tabular-nums">
                        {formatBrDate(item.dateIso)}
                      </td>
                      <td className="px-5 py-3">
                        <span className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 font-bold text-slate-800 dark:text-slate-200">
                          {item.shiftType}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 font-semibold">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Não Registrado
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Plantões Registrados ({registeredShiftsList.length})
            </h3>
          </div>

          {registeredShiftsList.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-500">
              Nenhum registro encontrado para os filtros atuais.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase bg-slate-50/50 dark:bg-slate-900">
                    <th className="px-5 py-3">Data</th>
                    <th className="px-5 py-3">Posto</th>
                    <th className="px-5 py-3">Turno</th>
                    <th className="px-5 py-3">Profissional</th>
                    <th className="px-5 py-3 text-right">Internados</th>
                    <th className="px-5 py-3 text-right">VM</th>
                    <th className="px-5 py-3 text-right">Condutas</th>
                    <th className="px-5 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {registeredShiftsList.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3 font-semibold tabular-nums">
                        {formatBrDate(s.shift_date)}
                      </td>
                      <td className="px-5 py-3 font-bold text-slate-800 dark:text-slate-200">
                        {s.unit_name}
                      </td>
                      <td className="px-5 py-3 font-semibold">{s.shift_type}</td>
                      <td className="px-5 py-3 font-medium">{s.professional_name}</td>
                      <td className="px-5 py-3 text-right tabular-nums font-bold">
                        {s.patients_hospitalized ?? '—'}
                      </td>
                      <td className="px-5 py-3 text-right tabular-nums font-bold">
                        {s.patients_on_mv ?? '—'}
                      </td>
                      <td className="px-5 py-3 text-right tabular-nums">
                        {s.respiratory_conducts ?? '—'}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          <button
                            type="button"
                            onClick={() => handleOpenDetails(s)}
                            className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-100"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Visualizar
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => setDeleteModalShift(s)}
                              className="h-8 px-3 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-xs font-bold text-rose-700 dark:text-rose-300 inline-flex items-center gap-1.5 hover:bg-rose-100 transition-colors"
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
          )}
        </div>
      )}

      {/* Modal de Detalhes do Plantão */}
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

export default MissingShiftsAuditView;
