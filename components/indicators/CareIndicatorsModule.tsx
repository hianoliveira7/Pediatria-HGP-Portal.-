import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ClipboardPlus,
  History,
  ChartNoAxesCombined,
  FileBarChart,
  AlertTriangle,
  Settings2,
  LayoutGrid,
  Filter,
  Building2,
  SlidersHorizontal,
} from 'lucide-react';
import { toast } from 'sonner';
import { UserProfile } from '../../types';
import {
  CareIndicatorShift,
  CareUnitConfig,
  DashboardFilters,
  IndicatorRole,
  IndicatorShiftType,
} from '../../types/careIndicators';
import {
  fetchCareUnits,
  fetchIndicatorShifts,
  resolveUserIndicatorRole,
} from '../../services/careIndicatorsApi';
import { fetchProfiles } from '../../services/api';
import ShiftCollectionForm from './ShiftCollectionForm';
import MyRecordsView from './MyRecordsView';
import MissingShiftsAuditView from './MissingShiftsAuditView';
import IndicatorsDashboardView from './IndicatorsDashboardView';
import IndicatorsReportsView from './IndicatorsReportsView';
import IndicatorsAdminView from './IndicatorsAdminView';

type OperationalPage = 'menu' | 'form' | 'my_records' | 'soma_indicadores';
type CentralTab = 'faltantes' | 'dashboard' | 'reports' | 'admin';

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

interface Props {
  currentUser: UserProfile;
  onBack: () => void;
}

const CareIndicatorsModule: React.FC<Props> = ({ currentUser, onBack }) => {
  const now = new Date();
  const initialBounds = getMonthBounds(now.getFullYear(), now.getMonth());

  const [indicatorRole, setIndicatorRole] = useState<IndicatorRole>(
    currentUser.role === 'admin' ? 'ADMINISTRADOR' : 'FISIOTERAPEUTA'
  );
  const [workspace, setWorkspace] = useState<'operacional' | 'gerencial'>(
    currentUser.role === 'admin' ? 'gerencial' : 'operacional'
  );
  const [operationalPage, setOperationalPage] = useState<OperationalPage>('menu');
  const [centralTab, setCentralTab] = useState<CentralTab>('faltantes');

  const [units, setUnits] = useState<CareUnitConfig[]>([]);
  const [shifts, setShifts] = useState<CareIndicatorShift[]>([]);
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [editingShift, setEditingShift] = useState<CareIndicatorShift | null>(null);
  const [redoPreset, setRedoPreset] = useState<{
    unit_id: string;
    shift_date: string;
    shift_type: IndicatorShiftType;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasInitializedWorkspace, setHasInitializedWorkspace] = useState(false);

  // Filtros globais compartilhados na Central Gerencial (Faltantes + Dashboard + Relatórios)
  const [centralFilters, setCentralFilters] = useState<DashboardFilters>({
    startDate: initialBounds.start,
    endDate: initialBounds.end,
    month: now.getMonth(),
    year: now.getFullYear(),
    unitId: 'ALL',
    shiftType: 'ALL',
    professionalId: 'ALL',
    status: 'APROVADO',
  });

  const hasInitializedRef = React.useRef(false);

  const loadModuleData = useCallback(async () => {
    if (!hasInitializedRef.current) {
      setIsLoading(true);
    }
    try {
      const resolvedRole = await resolveUserIndicatorRole(currentUser);
      setIndicatorRole(resolvedRole);

      const isCoordOrAdmin = resolvedRole === 'COORDENADOR' || resolvedRole === 'ADMINISTRADOR';
      if (!hasInitializedRef.current) {
        setWorkspace(isCoordOrAdmin ? 'gerencial' : 'operacional');
        hasInitializedRef.current = true;
        setHasInitializedWorkspace(true);
      }

      const [unitsRes, shiftsRes, profilesRes] = await Promise.all([
        fetchCareUnits(),
        fetchIndicatorShifts(),
        isCoordOrAdmin ? fetchProfiles().catch(() => []) : Promise.resolve([]),
      ]);
      setUnits(unitsRes);
      setShifts(shiftsRes);
      setProfiles(profilesRes);
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao carregar módulo de indicadores.');
    } finally {
      setIsLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadModuleData();
  }, [loadModuleData]);

  const canCoordinate = indicatorRole === 'COORDENADOR' || indicatorRole === 'ADMINISTRADOR';
  const canAdmin = indicatorRole === 'ADMINISTRADOR';

  const totalBedsCount = useMemo(
    () => units.filter((u) => u.is_active).reduce((acc, u) => acc + (u.bed_count || 0), 0),
    [units]
  );

  const handleSelectMonth = (monthVal: string) => {
    if (monthVal === 'ALL') {
      setCentralFilters((prev) => ({
        ...prev,
        month: 'ALL',
        startDate: `${prev.year}-01-01`,
        endDate: `${prev.year}-12-31`,
      }));
    } else {
      const m = Number(monthVal);
      const b = getMonthBounds(centralFilters.year, m);
      setCentralFilters((prev) => ({ ...prev, month: m, startDate: b.start, endDate: b.end }));
    }
  };

  const handleSelectYear = (yearNum: number) => {
    const safeYear = yearNum || new Date().getFullYear();
    if (centralFilters.month === 'ALL') {
      setCentralFilters((prev) => ({
        ...prev,
        year: safeYear,
        startDate: `${safeYear}-01-01`,
        endDate: `${safeYear}-12-31`,
      }));
    } else {
      const b = getMonthBounds(safeYear, centralFilters.month);
      setCentralFilters((prev) => ({ ...prev, year: safeYear, startDate: b.start, endDate: b.end }));
    }
  };

  const openOperationalPage = (target: OperationalPage) => {
    if (target === 'form') {
      setEditingShift(null);
      setRedoPreset(null);
    }
    setWorkspace('operacional');
    setOperationalPage(target);
  };

  const openCentralTab = (target: CentralTab) => {
    if (!canCoordinate) {
      toast.error('Acesso restrito a Coordenadores e Administradores.');
      return;
    }
    if (target === 'admin' && !canAdmin) {
      toast.error('Acesso restrito a Administradores.');
      return;
    }
    setWorkspace('gerencial');
    setCentralTab(target);
  };

  const ROLE_BADGE_LABEL: Record<IndicatorRole, string> = {
    FISIOTERAPEUTA: 'Fisioterapeuta',
    COORDENADOR: 'Coordenador',
    ADMINISTRADOR: 'Administrador',
  };

  return (
    <div className="space-y-5 animate-fadeIn pb-16">
      {/* Cabeçalho Institucional do Módulo + Alternador de Área */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <button
              type="button"
              onClick={
                workspace === 'operacional' && operationalPage !== 'menu'
                  ? () => setOperationalPage('menu')
                  : onBack
              }
              className="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              {workspace === 'operacional' && operationalPage !== 'menu' ? 'Início' : 'Portal'}
            </button>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Fisioterapia Pediátrica • Postos A e B ({totalBedsCount} leitos)
                </span>
                <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold border border-indigo-200 dark:border-indigo-800">
                  {ROLE_BADGE_LABEL[indicatorRole]}
                </span>
              </div>
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-0.5">
                INDICADORES ASSISTENCIAIS — FISIOTERAPIA PEDIÁTRICA (POSTOS A E B)
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {canCoordinate && (
              <div className="inline-flex rounded-xl p-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setWorkspace('operacional')}
                  className={`h-9 px-3.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
                    workspace === 'operacional'
                      ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                  }`}
                >
                  <ClipboardPlus className="w-3.5 h-3.5" />
                  Área de Registro
                </button>
                <button
                  type="button"
                  onClick={() => setWorkspace('gerencial')}
                  className={`h-9 px-3.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
                    workspace === 'gerencial'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Central Gerencial (ADM)
                </button>
              </div>
            )}

            {workspace === 'operacional' && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOperationalPage('menu')}
                  className={`h-10 px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                    operationalPage === 'menu'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                  Início
                </button>
                <button
                  type="button"
                  onClick={() => openOperationalPage('form')}
                  className={`h-10 px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                    operationalPage === 'form'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  <ClipboardPlus className="w-4 h-4" />
                  Registrar Plantão
                </button>
                <button
                  type="button"
                  onClick={() => openOperationalPage('my_records')}
                  className={`h-10 px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                    operationalPage === 'my_records'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  <History className="w-4 h-4" />
                  Meus Registros
                </button>
                <button
                  type="button"
                  onClick={() => openOperationalPage('soma_indicadores')}
                  className={`h-10 px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                    operationalPage === 'soma_indicadores'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  <FileBarChart className="w-4 h-4" />
                  Soma (Dia / Posto / Mês)
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Sub-navegação da Central Gerencial (Faltantes • Dashboard & Postos • Relatórios • Gestão) */}
        {workspace === 'gerencial' && canCoordinate && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openCentralTab('faltantes')}
                className={`h-10 px-4 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors ${
                  centralTab === 'faltantes'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                <AlertTriangle className="w-4 h-4" />
                Auditoria de Faltantes (Feito vs Não Feito)
              </button>

              <button
                type="button"
                onClick={() => openCentralTab('dashboard')}
                className={`h-10 px-4 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors ${
                  centralTab === 'dashboard'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                <ChartNoAxesCombined className="w-4 h-4" />
                Dashboard & Comparativo de Postos
              </button>

              <button
                type="button"
                onClick={() => openCentralTab('reports')}
                className={`h-10 px-4 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors ${
                  centralTab === 'reports'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                <FileBarChart className="w-4 h-4" />
                Relatórios
              </button>

              {canAdmin && (
                <button
                  type="button"
                  onClick={() => openCentralTab('admin')}
                  className={`h-10 px-4 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors ${
                    centralTab === 'admin'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  <Settings2 className="w-4 h-4" />
                  Gestão & Auditoria
                </button>
              )}
            </div>

            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-blue-600" />
              Posto selecionado:{' '}
              <strong className="text-slate-800 dark:text-slate-200">
                {centralFilters.unitId === 'ALL'
                  ? 'Todos os Postos (1 a 6)'
                  : units.find((u) => u.id === centralFilters.unitId)?.name || centralFilters.unitId}
              </strong>
            </span>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-16 text-center text-sm text-slate-500">
          Carregando módulo de Indicadores Assistenciais...
        </div>
      ) : workspace === 'operacional' ? (
        <>
          {operationalPage === 'menu' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <button
                  type="button"
                  onClick={() => openOperationalPage('form')}
                  className="text-left group rounded-2xl border-2 border-blue-200 dark:border-blue-900 bg-white dark:bg-slate-900 p-6 sm:p-7 hover:border-blue-600 hover:shadow-md transition-all flex items-start gap-4"
                >
                  <div className="w-14 h-14 rounded-2xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                    <ClipboardPlus className="w-7 h-7" />
                  </div>
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                      Coleta Beira-Leito • 5 Etapas
                    </span>
                    <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                      REGISTRAR PLANTÃO
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Selecione qual Posto (1 a 6) e qual Turno (Manhã / Noite) você está registrando.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => openOperationalPage('my_records')}
                  className="text-left group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-7 hover:border-blue-500 hover:shadow-md transition-all flex items-start gap-4"
                >
                  <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center shrink-0 border border-blue-200 dark:border-blue-800 group-hover:scale-105 transition-transform">
                    <History className="w-7 h-7" />
                  </div>
                  <div className="space-y-1.5 flex-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Histórico Individual
                    </span>
                    <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                      MEUS REGISTROS
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Consulte, edite ou refaça seus plantões registrados por data e posto.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => openOperationalPage('soma_indicadores')}
                  className="text-left group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-7 hover:border-blue-500 hover:shadow-md transition-all flex items-start gap-4"
                >
                  <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-200 dark:border-emerald-800 group-hover:scale-105 transition-transform">
                    <FileBarChart className="w-7 h-7" />
                  </div>
                  <div className="space-y-1.5 flex-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
                      Consolidação Geral
                    </span>
                    <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                      SOMA (DIA / POSTO / MÊS)
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Veja a soma completa dos indicadores por Dia, por Posto (1 a 6) e por Mês.
                    </p>
                  </div>
                </button>
              </div>
            </div>
          )}

          {operationalPage === 'form' && (
            <ShiftCollectionForm
              currentUser={currentUser}
              indicatorRole={indicatorRole}
              units={units}
              existingShifts={shifts}
              initialShift={editingShift}
              initialPreset={redoPreset}
              onSaved={loadModuleData}
              onCancel={() => setOperationalPage('menu')}
              onOpenMyRecords={() => setOperationalPage('my_records')}
            />
          )}

          {operationalPage === 'my_records' && (
            <MyRecordsView
              currentUser={currentUser}
              indicatorRole={indicatorRole}
              shifts={shifts}
              onEditShift={(shift) => {
                setRedoPreset(null);
                setEditingShift(shift);
                setOperationalPage('form');
              }}
              onRedoShift={(preset) => {
                setEditingShift(null);
                setRedoPreset(preset);
                setOperationalPage('form');
              }}
              onNewShift={() => openOperationalPage('form')}
              onRefresh={loadModuleData}
            />
          )}

          {operationalPage === 'soma_indicadores' && (
            <IndicatorsReportsView
              currentUser={currentUser}
              indicatorRole={indicatorRole}
              shifts={shifts}
              units={units}
              onRefresh={loadModuleData}
            />
          )}
        </>
      ) : (
        /* CENTRAL GERENCIAL (ADM / COORDENAÇÃO) */
        <div className="space-y-5">
          {centralTab !== 'admin' && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                  <Filter className="w-3.5 h-3.5" />
                  Filtros Unificados da Central Gerencial
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5">
                <div>
                  <label className="text-[11px] font-semibold text-slate-500 block mb-1">
                    Data Inicial
                  </label>
                  <input
                    type="date"
                    value={centralFilters.startDate}
                    onChange={(e) =>
                      setCentralFilters((f) => ({ ...f, startDate: e.target.value }))
                    }
                    className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-500 block mb-1">
                    Data Final
                  </label>
                  <input
                    type="date"
                    value={centralFilters.endDate}
                    onChange={(e) =>
                      setCentralFilters((f) => ({ ...f, endDate: e.target.value }))
                    }
                    className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-500 block mb-1">Mês</label>
                  <select
                    value={centralFilters.month}
                    onChange={(e) => handleSelectMonth(e.target.value)}
                    className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                  >
                    <option value="ALL">Ano Completo</option>
                    {MONTH_NAMES.map((m, idx) => (
                      <option key={m} value={idx}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-500 block mb-1">Ano</label>
                  <input
                    type="number"
                    value={centralFilters.year}
                    onChange={(e) => handleSelectYear(Number(e.target.value))}
                    className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-500 block mb-1">
                    Posto
                  </label>
                  <select
                    value={centralFilters.unitId}
                    onChange={(e) =>
                      setCentralFilters((f) => ({ ...f, unitId: e.target.value }))
                    }
                    className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-blue-700 dark:text-blue-300"
                  >
                    <option value="ALL">Todos os Postos</option>
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-500 block mb-1">
                    Turno
                  </label>
                  <select
                    value={centralFilters.shiftType}
                    onChange={(e) =>
                      setCentralFilters((f) => ({ ...f, shiftType: e.target.value as any }))
                    }
                    className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                  >
                    <option value="ALL">Manhã + Noite</option>
                    <option value="Manhã">Manhã</option>
                    <option value="Noite">Noite</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-500 block mb-1">
                    Profissional
                  </label>
                  <select
                    value={centralFilters.professionalId}
                    onChange={(e) =>
                      setCentralFilters((f) => ({ ...f, professionalId: e.target.value }))
                    }
                    className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                  >
                    <option value="ALL">Todos</option>
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.full_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {centralTab === 'faltantes' && canCoordinate && (
            <MissingShiftsAuditView
              currentUser={currentUser}
              indicatorRole={indicatorRole}
              shifts={shifts}
              units={units}
              externalUnitId={centralFilters.unitId}
              externalShiftType={centralFilters.shiftType}
              calendarMonth={
                typeof centralFilters.month === 'number' ? centralFilters.month : now.getMonth()
              }
              calendarYear={centralFilters.year}
              onRefresh={loadModuleData}
            />
          )}

          {centralTab === 'dashboard' && canCoordinate && (
            <IndicatorsDashboardView
              shifts={shifts}
              units={units}
              profiles={profiles}
              externalFilters={centralFilters}
              onFiltersChange={setCentralFilters}
              hideTopFilters
            />
          )}

          {centralTab === 'reports' && canCoordinate && (
            <IndicatorsReportsView
              currentUser={currentUser}
              indicatorRole={indicatorRole}
              shifts={shifts}
              units={units}
              externalUnitId={centralFilters.unitId}
              externalShiftType={centralFilters.shiftType}
              externalMonth={centralFilters.month}
              externalYear={centralFilters.year}
              externalStatus={centralFilters.status}
              onRefresh={loadModuleData}
            />
          )}

          {centralTab === 'admin' && canAdmin && (
            <IndicatorsAdminView
              currentUser={currentUser}
              indicatorRole={indicatorRole}
              units={units}
              onUnitsChanged={loadModuleData}
            />
          )}
        </div>
      )}
    </div>
  );
};

export default CareIndicatorsModule;
