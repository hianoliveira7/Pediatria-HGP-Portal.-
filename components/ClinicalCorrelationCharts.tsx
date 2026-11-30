import React, { useState, useMemo } from 'react';
import { HistoricalAnalyticsResult, MonthlyTrendItem, PostoComparisonItem, YearComparisonItem } from '../services/historicalAnalytics';

interface Props {
  historicalData: HistoricalAnalyticsResult | null;
  dailyStats: Record<number, any> | undefined;
  periodLabel: string;
  selectedMonth: number;
  selectedYear: number;
  selectedPosto: string;
  isLoading?: boolean;
  patientDetails?: any[];
  avgImsChange?: string | number;
  avgMrcChange?: string | number;
}

type CorrelationView = 'inter_meses' | 'dia_a_dia' | 'postos' | 'funcionalidade' | 'anual';

export const ClinicalCorrelationCharts: React.FC<Props> = ({
  historicalData,
  dailyStats,
  periodLabel,
  selectedMonth,
  selectedYear,
  selectedPosto,
  isLoading = false,
  patientDetails = [],
  avgImsChange = '0',
  avgMrcChange = '0'
}) => {
  const [viewMode, setViewMode] = useState<CorrelationView>('inter_meses');
  const [activeMetricGroup, setActiveMetricGroup] = useState<'suporte' | 'desmame' | 'desfechos'>('suporte');
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [funcFilter, setFuncFilter] = useState<'todos' | 'altas' | 'ganho' | 'manteve' | 'declinio'>('todos');
  const [funcSearch, setFuncSearch] = useState<string>('');
  const [hoveredPatient, setHoveredPatient] = useState<any | null>(null);

  // Dados diários do mês corrente ordenados
  const dailyDataList = useMemo(() => {
    if (!dailyStats) return [];
    return Object.entries(dailyStats)
      .filter(([d]) => Number(d) > 0)
      .map(([d, stat]: [string, any]) => {
        const dayNum = Number(d);
        const tot = stat.totDetails?.length || stat.intubatedDetails?.length || 0;
        const tqtVm = stat.tqtVmDetails?.length || 0;
        const vmTotal = tot + tqtVm;
        const o2 = stat.o2Details?.length || 0;
        const arAmbiente = stat.arAmbienteDetails?.length || stat.tqtArAmbienteDetails?.length || 0;
        const totalCensus = stat.patients || (vmTotal + o2 + arAmbiente);
        const extubations = stat.extubationsCount || 0;
        const reintubations = stat.extubationsFailureCount || 0;
        const outcomes = stat.outcomes || {};
        const deaths = Object.entries(outcomes).reduce((acc, [k, v]) => k.toUpperCase().includes('OBITO') ? acc + (Number(v) || 0) : acc, 0);
        const discharges = Object.entries(outcomes).reduce((acc, [k, v]) => k.toUpperCase().includes('ALTA') ? acc + (Number(v) || 0) : acc, 0);

        return {
          day: dayNum,
          label: `Dia ${dayNum}`,
          totalCensus,
          vmTotal,
          tot,
          tqtVm,
          o2,
          arAmbiente,
          extubations,
          reintubations,
          deaths,
          discharges
        };
      })
      .sort((a, b) => a.day - b.day);
  }, [dailyStats]);

  // Escala de Mobilidade em UTI (IMS - ICU Mobility Scale)
  const IMS_LEVELS: Record<number, { label: string; category: 'Leito' | 'Sedestação' | 'Deambulação'; color: string }> = {
    0: { label: 'Passivo no Leito', category: 'Leito', color: 'bg-slate-400' },
    1: { label: 'Exercício no Leito', category: 'Leito', color: 'bg-slate-500' },
    2: { label: 'Sedestação Passiva', category: 'Leito', color: 'bg-slate-600' },
    3: { label: 'Senta Beira-Leito Ativo', category: 'Sedestação', color: 'bg-amber-500' },
    4: { label: 'Transfere p/ Poltrona', category: 'Sedestação', color: 'bg-amber-600' },
    5: { label: 'Ortostase / Bipedestação', category: 'Sedestação', color: 'bg-blue-500' },
    6: { label: 'Marcha Estacionária', category: 'Deambulação', color: 'bg-emerald-500' },
    7: { label: 'Deambulação c/ Apoio (≥5m)', category: 'Deambulação', color: 'bg-emerald-600' },
    8: { label: 'Deambulação s/ Apoio (≥5m)', category: 'Deambulação', color: 'bg-teal-500' },
    9: { label: 'Deambulação Independente (≥5m)', category: 'Deambulação', color: 'bg-teal-600' },
    10: { label: 'Deambulação Livre Plena', category: 'Deambulação', color: 'bg-indigo-600' }
  };

  // Processamento e Normalização dos Pacientes para Correlação Funcional (IMS & MRC)
  const functionalData = useMemo(() => {
    const list = (patientDetails || []).map((p: any) => {
      const admIms = p.admissionIms !== undefined && p.admissionIms !== null ? Number(p.admissionIms) : 0;
      const disIms = p.dischargeIms !== undefined && p.dischargeIms !== null ? Number(p.dischargeIms) : admIms;
      const deltaIms = p.imsVar !== undefined ? Number(p.imsVar) : (disIms - admIms);

      const admMrc = p.admissionMrc !== undefined && p.admissionMrc !== null ? Number(p.admissionMrc) : 0;
      const disMrc = p.dischargeMrc !== undefined && p.dischargeMrc !== null ? Number(p.dischargeMrc) : admMrc;
      const deltaMrc = p.mrcVar !== undefined ? Number(p.mrcVar) : (disMrc - admMrc);

      const admCat: 'Leito' | 'Sedestação' | 'Deambulação' = admIms <= 2 ? 'Leito' : (admIms <= 5 ? 'Sedestação' : 'Deambulação');
      const disCat: 'Leito' | 'Sedestação' | 'Deambulação' = disIms <= 2 ? 'Leito' : (disIms <= 5 ? 'Sedestação' : 'Deambulação');

      return {
        ...p,
        admIms: Math.max(0, Math.min(10, admIms)),
        disIms: Math.max(0, Math.min(10, disIms)),
        deltaIms,
        admMrc: Math.max(0, Math.min(60, admMrc)),
        disMrc: Math.max(0, Math.min(60, disMrc)),
        deltaMrc,
        admCategory: admCat,
        disCategory: disCat,
        hasGain: deltaIms > 0,
        hasLoss: deltaIms < 0,
        isMaintained: deltaIms === 0,
        hasFautiAdm: admMrc > 0 && admMrc < 48,
        hasFautiDis: disMrc > 0 && disMrc < 48
      };
    });

    const total = list.length;
    const withGain = list.filter(p => p.hasGain);
    const withLoss = list.filter(p => p.hasLoss);
    const maintained = list.filter(p => p.isMaintained);

    const gainPct = total > 0 ? Math.round((withGain.length / total) * 100) : 0;
    const lossPct = total > 0 ? Math.round((withLoss.length / total) * 100) : 0;
    const maintainedPct = total > 0 ? Math.round((maintained.length / total) * 100) : 0;

    const avgDeltaImsVal = total > 0 ? (list.reduce((acc, p) => acc + p.deltaIms, 0) / total).toFixed(1) : (avgImsChange || '0');
    const avgDeltaMrcVal = total > 0 ? (list.reduce((acc, p) => acc + p.deltaMrc, 0) / total).toFixed(1) : (avgMrcChange || '0');

    // Distribuição por Faixas de Mobilidade (Admissão vs Alta)
    const admLeitoCount = list.filter(p => p.admCategory === 'Leito').length;
    const admSedeCount = list.filter(p => p.admCategory === 'Sedestação').length;
    const admDeamCount = list.filter(p => p.admCategory === 'Deambulação').length;

    const disLeitoCount = list.filter(p => p.disCategory === 'Leito').length;
    const disSedeCount = list.filter(p => p.disCategory === 'Sedestação').length;
    const disDeamCount = list.filter(p => p.disCategory === 'Deambulação').length;

    const admLeitoPct = total > 0 ? Math.round((admLeitoCount / total) * 100) : 0;
    const admSedePct = total > 0 ? Math.round((admSedeCount / total) * 100) : 0;
    const admDeamPct = total > 0 ? Math.round((admDeamCount / total) * 100) : 0;

    const disLeitoPct = total > 0 ? Math.round((disLeitoCount / total) * 100) : 0;
    const disSedePct = total > 0 ? Math.round((disSedeCount / total) * 100) : 0;
    const disDeamPct = total > 0 ? Math.round((disDeamCount / total) * 100) : 0;

    // Fraqueza Adquirida na UTI (FAUTI: MRC < 48)
    const evaluatedMrc = list.filter(p => p.admMrc > 0 || p.disMrc > 0);
    const fautiAdmCount = evaluatedMrc.filter(p => p.admMrc > 0 && p.admMrc < 48).length;
    const fautiDisCount = evaluatedMrc.filter(p => p.disMrc > 0 && p.disMrc < 48).length;
    const fautiAdmPct = evaluatedMrc.length > 0 ? Math.round((fautiAdmCount / evaluatedMrc.length) * 100) : 0;
    const fautiDisPct = evaluatedMrc.length > 0 ? Math.round((fautiDisCount / evaluatedMrc.length) * 100) : 0;

    return {
      list,
      total,
      withGain,
      withLoss,
      maintained,
      gainPct,
      lossPct,
      maintainedPct,
      avgDeltaImsVal,
      avgDeltaMrcVal,
      distribution: {
        adm: { leito: admLeitoPct, sedestacao: admSedePct, deambulacao: admDeamPct },
        dis: { leito: disLeitoPct, sedestacao: disSedePct, deambulacao: disDeamPct },
        counts: {
          admLeito: admLeitoCount,
          admSede: admSedeCount,
          admDeam: admDeamCount,
          disLeito: disLeitoCount,
          disSede: disSedeCount,
          disDeam: disDeamCount
        }
      },
      fauti: {
        evaluatedCount: evaluatedMrc.length,
        admPct: fautiAdmPct,
        disPct: fautiDisPct
      }
    };
  }, [patientDetails, avgImsChange, avgMrcChange]);

  // Lista filtrada para a tabela e o gráfico de dispersão
  const filteredFunctionalPatients = useMemo(() => {
    return functionalData.list.filter((p: any) => {
      if (funcFilter === 'altas' && p.status !== 'Alta' && p.outcomeType !== 'Alta') return false;
      if (funcFilter === 'ganho' && !p.hasGain) return false;
      if (funcFilter === 'manteve' && !p.isMaintained) return false;
      if (funcFilter === 'declinio' && !p.hasLoss) return false;
      if (funcSearch) {
        const query = funcSearch.toLowerCase();
        const matchesName = (p.name || '').toLowerCase().includes(query);
        const matchesBed = (p.leito || '').toLowerCase().includes(query);
        const matchesPosto = String(p.posto || '').toLowerCase().includes(query);
        if (!matchesName && !matchesBed && !matchesPosto) return false;
      }
      return true;
    });
  }, [functionalData, funcFilter, funcSearch]);

  const monthlyList: MonthlyTrendItem[] = historicalData?.monthlyTrends || [];
  const postosList: PostoComparisonItem[] = historicalData?.postosComparison || [];
  const yearlyList: YearComparisonItem[] = historicalData?.yearlyComparison || [];

  if (isLoading || !historicalData) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-12 border border-slate-200 dark:border-slate-800 shadow-sm text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 mx-auto flex items-center justify-center animate-spin">
          <i className="fas fa-circle-notch text-xl"></i>
        </div>
        <div>
          <h4 className="text-sm font-black uppercase tracking-widest text-slate-700 dark:text-slate-200">
            Carregando Correlações Clínicas...
          </h4>
          <p className="text-xs text-slate-400 font-bold mt-1">
            Consolidando dados multi-temporais entre meses, anos e dias da UTI.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      
      {/* HEADER DA SEÇÃO DE CORRELAÇÕES */}
      <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-6 md:p-8 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
        
        {/* Título e Sub-Abas de Navegação */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-600/30">
                <i className="fas fa-chart-line text-lg"></i>
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-wider">
                  Gráficos & Correlações Temporais
                </h3>
                <p className="text-xs font-bold text-slate-400">
                  {selectedPosto === 'todos' ? 'Visão Global Hospitalar' : `Posto ${selectedPosto}`} • Ano {selectedYear}
                </p>
              </div>
            </div>
          </div>

          {/* Seletor de Modo de Correlação */}
          <div className="flex items-center gap-1.5 p-1.5 bg-slate-100 dark:bg-slate-800 rounded-2xl overflow-x-auto scrollbar-none">
            <button
              onClick={() => setViewMode('inter_meses')}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                viewMode === 'inter_meses'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              <i className="fas fa-calendar-alt text-[11px]"></i>
              <span>Inter-Meses ({selectedYear})</span>
            </button>

            <button
              onClick={() => setViewMode('dia_a_dia')}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                viewMode === 'dia_a_dia'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              <i className="fas fa-chart-area text-[11px]"></i>
              <span>Dia a Dia (1 a 31)</span>
            </button>

            <button
              onClick={() => setViewMode('postos')}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                viewMode === 'postos'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              <i className="fas fa-hospital text-[11px]"></i>
              <span>Entre Postos</span>
            </button>

            <button
              onClick={() => setViewMode('funcionalidade')}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                viewMode === 'funcionalidade'
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-600/20'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              <i className="fas fa-running text-[11px]"></i>
              <span>Funcionalidade (Admissão vs Alta)</span>
            </button>

            <button
              onClick={() => setViewMode('anual')}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                viewMode === 'anual'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              <i className="fas fa-layer-group text-[11px]"></i>
              <span>Série Anual</span>
            </button>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* MODO 1: CORRELAÇÃO INTER-MESES (JANEIRO A DEZEMBRO)                      */}
        {/* ========================================================================= */}
        {viewMode === 'inter_meses' && (
          <div className="space-y-8 animate-fadeIn">
            
            {/* Seletor de Foco do Gráfico */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">
                  Métrica em Destaque:
                </span>
                <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl">
                  <button
                    onClick={() => setActiveMetricGroup('suporte')}
                    className={`px-3 py-1 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                      activeMetricGroup === 'suporte' 
                        ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm' 
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Suporte (VM vs O2 vs Ar)
                  </button>
                  <button
                    onClick={() => setActiveMetricGroup('desmame')}
                    className={`px-3 py-1 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                      activeMetricGroup === 'desmame' 
                        ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm' 
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Desmame (Sucesso vs Reintubação)
                  </button>
                  <button
                    onClick={() => setActiveMetricGroup('desfechos')}
                    className={`px-3 py-1 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                      activeMetricGroup === 'desfechos' 
                        ? 'bg-white dark:bg-slate-700 text-rose-600 dark:text-rose-400 shadow-sm' 
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Desfechos (Altas vs Óbitos)
                  </button>
                </div>
              </div>

              {/* Legenda Dinâmica */}
              <div className="flex items-center gap-4 text-xs font-bold">
                {activeMetricGroup === 'suporte' && (
                  <>
                    <span className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                      <span className="w-3 h-3 rounded-full bg-rose-500"></span> Dias de VM
                    </span>
                    <span className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400">
                      <span className="w-3 h-3 rounded-full bg-blue-500"></span> Dias de O2
                    </span>
                    <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                      <span className="w-3 h-3 rounded-full bg-emerald-500"></span> Ar Ambiente
                    </span>
                  </>
                )}
                {activeMetricGroup === 'desmame' && (
                  <>
                    <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                      <span className="w-3 h-3 rounded-full bg-emerald-500"></span> Sucesso na Extubação (%)
                    </span>
                    <span className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                      <span className="w-3 h-3 rounded-full bg-rose-500"></span> Taxa de Reintubação (%)
                    </span>
                  </>
                )}
                {activeMetricGroup === 'desfechos' && (
                  <>
                    <span className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400">
                      <span className="w-3 h-3 rounded-full bg-blue-500"></span> Altas
                    </span>
                    <span className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                      <span className="w-3 h-3 rounded-full bg-rose-500"></span> Óbitos
                    </span>
                    <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                      <span className="w-3 h-3 rounded-full bg-amber-500"></span> Mortalidade (%)
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* GRÁFICO SVG INTERATIVO DE 12 MESES */}
            <div className="relative bg-slate-50 dark:bg-slate-800/40 rounded-3xl p-6 border border-slate-100 dark:border-slate-800">
              <div className="h-72 w-full">
                <svg viewBox="0 0 960 260" className="w-full h-full overflow-visible">
                  {/* Grid Lines Horizontais */}
                  {[0, 25, 50, 75, 100].map((pct, idx) => {
                    const y = 220 - (pct / 100) * 180;
                    return (
                      <g key={idx}>
                        <line x1="40" y1={y} x2="940" y2={y} stroke="currentColor" strokeDasharray="3 3" className="text-slate-200 dark:text-slate-700/60" strokeWidth="1" />
                        <text x="30" y={y + 4} textAnchor="end" className="text-[10px] font-bold fill-slate-400">{pct}</text>
                      </g>
                    );
                  })}

                  {/* Renderização das Séries de Acordo com o Grupo Ativo */}
                  {activeMetricGroup === 'desmame' && (
                    <>
                      {/* Meta Linha de Sucesso 90% */}
                      <line x1="40" y1={220 - (90 / 100) * 180} x2="940" y2={220 - (90 / 100) * 180} stroke="#10b981" strokeDasharray="5 5" strokeWidth="1.5" opacity="0.6" />
                      <text x="945" y={220 - (90 / 100) * 180 + 3} className="text-[9px] font-black fill-emerald-500">Meta 90%</text>

                      {/* Meta Linha de Reintubação 10% */}
                      <line x1="40" y1={220 - (10 / 100) * 180} x2="940" y2={220 - (10 / 100) * 180} stroke="#f43f5e" strokeDasharray="5 5" strokeWidth="1.5" opacity="0.6" />
                      <text x="945" y={220 - (10 / 100) * 180 + 3} className="text-[9px] font-black fill-rose-500">Teto 10%</text>

                      {/* Linha Sucesso Extubação */}
                      <polyline
                        fill="none"
                        stroke="#10b981"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={monthlyList.map((m, i) => {
                          const x = 70 + i * 76;
                          const y = 220 - (Math.min(100, Math.max(0, m.extubationSuccessRate)) / 100) * 180;
                          return `${x},${y}`;
                        }).join(' ')}
                      />

                      {/* Linha Taxa Reintubação */}
                      <polyline
                        fill="none"
                        stroke="#f43f5e"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={monthlyList.map((m, i) => {
                          const x = 70 + i * 76;
                          const y = 220 - (Math.min(100, Math.max(0, m.reintubationRate)) / 100) * 180;
                          return `${x},${y}`;
                        }).join(' ')}
                      />
                    </>
                  )}

                  {activeMetricGroup === 'suporte' && (
                    <>
                      {/* Barras Empilhadas de Suporte Respiratório por Mês */}
                      {monthlyList.map((m, i) => {
                        const x = 70 + i * 76 - 16;
                        const totalDays = Math.max(1, m.vmDays + m.o2Days + m.arAmbienteDays);
                        const vmHeight = (m.vmDays / totalDays) * 170;
                        const o2Height = (m.o2Days / totalDays) * 170;
                        const arHeight = (m.arAmbienteDays / totalDays) * 170;

                        return (
                          <g key={i} className="transition-all hover:opacity-90 cursor-pointer" onMouseEnter={() => setHoveredIndex(i)} onMouseLeave={() => setHoveredIndex(null)}>
                            {/* Ar Ambiente */}
                            <rect x={x} y={220 - arHeight} width="32" height={arHeight} fill="#10b981" rx="4" />
                            {/* O2 */}
                            <rect x={x} y={220 - arHeight - o2Height} width="32" height={o2Height} fill="#3b82f6" rx="4" />
                            {/* VM */}
                            <rect x={x} y={220 - arHeight - o2Height - vmHeight} width="32" height={vmHeight} fill="#f43f5e" rx="4" />
                          </g>
                        );
                      })}
                    </>
                  )}

                  {activeMetricGroup === 'desfechos' && (
                    <>
                      {/* Barras Agrupadas: Altas vs Óbitos */}
                      {monthlyList.map((m, i) => {
                        const x = 70 + i * 76 - 18;
                        const maxVal = Math.max(1, ...monthlyList.map(item => Math.max(item.discharges, item.deaths)));
                        const dHeight = (m.discharges / maxVal) * 160;
                        const oHeight = (m.deaths / maxVal) * 160;

                        return (
                          <g key={i} className="cursor-pointer" onMouseEnter={() => setHoveredIndex(i)} onMouseLeave={() => setHoveredIndex(null)}>
                            {/* Altas */}
                            <rect x={x} y={220 - dHeight} width="16" height={dHeight} fill="#3b82f6" rx="4" />
                            {/* Óbitos */}
                            <rect x={x + 18} y={220 - oHeight} width="16" height={oHeight} fill="#f43f5e" rx="4" />
                          </g>
                        );
                      })}
                    </>
                  )}

                  {/* Pontos Interativos e Rótulos dos Meses */}
                  {monthlyList.map((m, i) => {
                    const x = 70 + i * 76;
                    const isSelected = i === selectedMonth;
                    const isHovered = hoveredIndex === i;

                    return (
                      <g key={i}>
                        {/* Linha vertical indicadora do mês corrente */}
                        {isSelected && (
                          <line x1={x} y1="30" x2={x} y2="220" stroke="#6366f1" strokeWidth="2" strokeDasharray="4 4" />
                        )}

                        {/* Rótulo do Mês */}
                        <text
                          x={x}
                          y="245"
                          textAnchor="middle"
                          className={`text-[11px] font-black cursor-pointer transition-colors ${
                            isSelected 
                              ? 'fill-indigo-600 font-extrabold text-xs' 
                              : isHovered 
                                ? 'fill-slate-800 dark:fill-white' 
                                : 'fill-slate-400'
                          }`}
                        >
                          {m.shortName}
                        </text>

                        {/* Ponto Interativo */}
                        {activeMetricGroup === 'desmame' && (
                          <circle
                            cx={x}
                            cy={220 - (Math.min(100, Math.max(0, m.extubationSuccessRate)) / 100) * 180}
                            r={isHovered ? 6 : 4}
                            fill="#10b981"
                            stroke="#ffffff"
                            strokeWidth="2"
                            className="cursor-pointer transition-all"
                            onMouseEnter={() => setHoveredIndex(i)}
                            onMouseLeave={() => setHoveredIndex(null)}
                          />
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Tooltip Detalhado do Mês Selecionado */}
              {hoveredIndex !== null && monthlyList[hoveredIndex] && (
                <div className="absolute top-4 right-4 bg-slate-900/95 text-white p-4 rounded-2xl shadow-xl backdrop-blur-md border border-white/10 text-xs space-y-1.5 animate-fadeIn min-w-[200px]">
                  <p className="font-black text-indigo-400 uppercase tracking-wider text-[11px] pb-1 border-b border-white/10">
                    {monthlyList[hoveredIndex].monthName} {selectedYear}
                  </p>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Admissões:</span>
                    <span className="font-black">{monthlyList[hoveredIndex].admissions}</span>
                  </div>
                  <div className="flex justify-between text-emerald-400">
                    <span>Sucesso Extubação:</span>
                    <span className="font-black">{monthlyList[hoveredIndex].extubationSuccessRate}%</span>
                  </div>
                  <div className="flex justify-between text-rose-400">
                    <span>Reintubação 48h:</span>
                    <span className="font-black">{monthlyList[hoveredIndex].reintubationRate}%</span>
                  </div>
                  <div className="flex justify-between text-blue-400">
                    <span>Altas / Óbitos:</span>
                    <span className="font-black">{monthlyList[hoveredIndex].discharges} / {monthlyList[hoveredIndex].deaths}</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Densidade VM:</span>
                    <span className="font-black">{monthlyList[hoveredIndex].vmDensity}%</span>
                  </div>
                </div>
              )}
            </div>

            {/* TABELA DE SÉRIE HISTÓRICA DOS 12 MESES */}
            <div className="overflow-x-auto rounded-2xl border border-slate-100 dark:border-slate-800">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-100/80 dark:bg-slate-800/80 text-[10px] font-black uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Mês</th>
                    <th className="py-3 px-4 text-center">Admissões</th>
                    <th className="py-3 px-4 text-center">Censo Médio</th>
                    <th className="py-3 px-4 text-center">Extubações</th>
                    <th className="py-3 px-4 text-center text-emerald-600">Sucesso (%)</th>
                    <th className="py-3 px-4 text-center text-rose-600">Reintubação (%)</th>
                    <th className="py-3 px-4 text-center">Altas</th>
                    <th className="py-3 px-4 text-center">Óbitos</th>
                    <th className="py-3 px-4 text-center">Mortalidade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-bold">
                  {monthlyList.map((m, idx) => (
                    <tr 
                      key={idx}
                      className={`hover:bg-indigo-50/40 dark:hover:bg-indigo-950/20 transition-colors ${
                        idx === selectedMonth ? 'bg-indigo-50/70 dark:bg-indigo-950/40' : ''
                      }`}
                    >
                      <td className="py-2.5 px-4 font-black flex items-center gap-2">
                        {idx === selectedMonth && <span className="w-2 h-2 rounded-full bg-indigo-600"></span>}
                        <span>{m.monthName}</span>
                      </td>
                      <td className="py-2.5 px-4 text-center">{m.admissions}</td>
                      <td className="py-2.5 px-4 text-center text-slate-600 dark:text-slate-300">{m.activeCensusAvg}</td>
                      <td className="py-2.5 px-4 text-center">{m.extubations}</td>
                      <td className="py-2.5 px-4 text-center">
                        <span className={`px-2 py-0.5 rounded-md ${
                          m.extubationSuccessRate >= 90 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' : 'bg-amber-100 text-amber-700'
                        }`}>
                          {m.extubationSuccessRate}%
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <span className={`px-2 py-0.5 rounded-md ${
                          m.reintubationRate <= 10 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                        }`}>
                          {m.reintubationRate}%
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-center text-blue-600">{m.discharges}</td>
                      <td className="py-2.5 px-4 text-center text-rose-600">{m.deaths}</td>
                      <td className="py-2.5 px-4 text-center">{m.mortalityRate}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

          </div>
        )}

        {/* ========================================================================= */}
        {/* MODO 2: CORRELAÇÃO DIA A DIA (1 A 31)                                    */}
        {/* ========================================================================= */}
        {viewMode === 'dia_a_dia' && (
          <div className="space-y-6 animate-fadeIn">
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                <i className="fas fa-calendar-day text-indigo-600"></i>
                Evolução Diária do Mês ({periodLabel})
              </h4>
              <p className="text-xs font-bold text-slate-400 mt-0.5">
                Acompanhe a curva diária do censo e a distribuição de suporte respiratório ao longo dos 30/31 dias.
              </p>
            </div>

            {/* Linha do Tempo Diária */}
            <div className="relative bg-slate-50 dark:bg-slate-800/40 rounded-3xl p-6 border border-slate-100 dark:border-slate-800">
              <div className="h-72 w-full">
                <svg viewBox="0 0 960 260" className="w-full h-full overflow-visible">
                  {/* Grid Lines Horizontais */}
                  {[0, 5, 10, 15, 20].map((val, idx) => {
                    const y = 220 - (val / 20) * 180;
                    return (
                      <g key={idx}>
                        <line x1="40" y1={y} x2="940" y2={y} stroke="currentColor" strokeDasharray="3 3" className="text-slate-200 dark:text-slate-700/60" strokeWidth="1" />
                        <text x="30" y={y + 4} textAnchor="end" className="text-[10px] font-bold fill-slate-400">{val}</text>
                      </g>
                    );
                  })}

                  {/* Curva de Censo Total */}
                  <polyline
                    fill="none"
                    stroke="#6366f1"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={dailyDataList.map((d, i) => {
                      const x = 50 + (i / Math.max(1, dailyDataList.length - 1)) * 880;
                      const y = 220 - (Math.min(20, d.totalCensus) / 20) * 180;
                      return `${x},${y}`;
                    }).join(' ')}
                  />

                  {/* Curva de Pacientes em VM */}
                  <polyline
                    fill="none"
                    stroke="#f43f5e"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={dailyDataList.map((d, i) => {
                      const x = 50 + (i / Math.max(1, dailyDataList.length - 1)) * 880;
                      const y = 220 - (Math.min(20, d.vmTotal) / 20) * 180;
                      return `${x},${y}`;
                    }).join(' ')}
                  />

                  {/* Curva de Oxigênio */}
                  <polyline
                    fill="none"
                    stroke="#3b82f6"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={dailyDataList.map((d, i) => {
                      const x = 50 + (i / Math.max(1, dailyDataList.length - 1)) * 880;
                      const y = 220 - (Math.min(20, d.o2) / 20) * 180;
                      return `${x},${y}`;
                    }).join(' ')}
                  />

                  {/* Pontos Diários */}
                  {dailyDataList.map((d, i) => {
                    const x = 50 + (i / Math.max(1, dailyDataList.length - 1)) * 880;
                    return (
                      <g key={i}>
                        {/* Marcação no Eixo X */}
                        <text x={x} y="245" textAnchor="middle" className="text-[9px] font-bold fill-slate-400">
                          {d.day}
                        </text>

                        {/* Evento de Extubação no Dia */}
                        {d.extubations > 0 && (
                          <g>
                            <circle cx={x} cy="25" r="5" fill="#10b981" />
                            <text x={x} y="15" textAnchor="middle" className="text-[8px] font-black fill-emerald-600">
                              +{d.extubations} Ext.
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Legenda das Curvas Diárias */}
              <div className="flex flex-wrap items-center justify-center gap-6 mt-4 text-xs font-bold pt-4 border-t border-slate-200 dark:border-slate-800">
                <span className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
                  <span className="w-3 h-3 rounded-full bg-indigo-600"></span> Censo Total de Pacientes
                </span>
                <span className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
                  <span className="w-3 h-3 rounded-full bg-rose-500"></span> Pacientes em VM (TOT / TQT)
                </span>
                <span className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
                  <span className="w-3 h-3 rounded-full bg-blue-500"></span> Pacientes em Oxigenoterapia
                </span>
                <span className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                  <span className="w-3 h-3 rounded-full bg-emerald-500"></span> Extubações Realizadas
                </span>
              </div>
            </div>

          </div>
        )}

        {/* ========================================================================= */}
        {/* MODO 3: COMPARATIVO ENTRE OS 5 POSTOS DA UTI                             */}
        {/* ========================================================================= */}
        {viewMode === 'postos' && (
          <div className="space-y-6 animate-fadeIn">
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                <i className="fas fa-hospital text-indigo-600"></i>
                Comparativo e Correlação Entre os Postos (Postos A e B)
              </h4>
              <p className="text-xs font-bold text-slate-400 mt-0.5">
                Avalie o perfil de complexidade, demanda ventilatória e taxa de sucesso em cada posto.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {postosList.map((p) => (
                <div 
                  key={p.posto}
                  className="bg-slate-50 dark:bg-slate-800/40 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 space-y-4 hover:shadow-md transition-all"
                >
                  <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700/60">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-black text-sm">
                        {p.posto}
                      </div>
                      <span className="font-black text-xs uppercase text-slate-800 dark:text-white">
                        Posto {p.posto}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400">
                      {p.admissions} adm.
                    </span>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 font-bold text-[10px] uppercase">Pacientes Ativos:</span>
                      <span className="font-black text-slate-800 dark:text-slate-100">{p.activePatients}</span>
                    </div>

                    <div className="flex justify-between items-center text-rose-600">
                      <span className="font-bold text-[10px] uppercase">Carga em VM:</span>
                      <span className="font-black">{p.vmPatients} pac.</span>
                    </div>

                    <div className="flex justify-between items-center text-blue-600">
                      <span className="font-bold text-[10px] uppercase">Oxigenoterapia:</span>
                      <span className="font-black">{p.o2Patients} pac.</span>
                    </div>

                    <div className="flex justify-between items-center text-emerald-600">
                      <span className="font-bold text-[10px] uppercase">Sucesso Desmame:</span>
                      <span className="font-black">{p.extubationSuccessRate}%</span>
                    </div>

                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 font-bold text-[10px] uppercase">Mortalidade:</span>
                      <span className="font-black text-slate-700 dark:text-slate-300">{p.mortalityRate}%</span>
                    </div>

                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 font-bold text-[10px] uppercase">Permanência:</span>
                      <span className="font-black text-slate-700 dark:text-slate-300">{p.avgStayDays}d</span>
                    </div>
                  </div>

                  {/* Barra de Proporção de VM */}
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700/60">
                    <div className="flex justify-between text-[9px] font-black text-slate-400 uppercase mb-1">
                      <span>Proporção VM</span>
                      <span>{p.activePatients > 0 ? Math.round((p.vmPatients / p.activePatients) * 100) : 0}%</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div 
                        className="h-full bg-rose-500 rounded-full" 
                        style={{ width: `${Math.min(100, p.activePatients > 0 ? (p.vmPatients / p.activePatients) * 100 : 0)}%` }}
                      ></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* MODO: CORRELAÇÃO DE FUNCIONALIDADE (ADMISSÃO VS ALTA)                    */}
        {/* ========================================================================= */}
        {viewMode === 'funcionalidade' && (
          <div className="space-y-8 animate-fadeIn">
            
            {/* Cabeçalho e Filtros da Análise Funcional */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h4 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                  <i className="fas fa-walking text-purple-600"></i>
                  Correlação Funcional: Admissão vs Alta / Desfecho
                </h4>
                <p className="text-xs font-bold text-slate-400 mt-1">
                  Avaliação comparativa do ganho de mobilidade (IMS) e força periférica (MRC) ao longo da permanência na UTI.
                </p>
              </div>

              {/* Filtro de Pacientes e Busca */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                  <input
                    type="text"
                    value={funcSearch}
                    onChange={(e) => setFuncSearch(e.target.value)}
                    placeholder="Buscar paciente ou leito..."
                    className="pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-purple-500"
                  />
                  {funcSearch && (
                    <button 
                      onClick={() => setFuncSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      <i className="fas fa-times text-xs"></i>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-[10px] font-black uppercase">
                  {(['todos', 'altas', 'ganho', 'manteve', 'declinio'] as const).map(tab => (
                    <button
                      key={tab}
                      onClick={() => setFuncFilter(tab)}
                      className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                        funcFilter === tab 
                          ? 'bg-purple-600 text-white shadow-sm' 
                          : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                      }`}
                    >
                      {tab === 'todos' && 'Todos'}
                      {tab === 'altas' && 'Altas'}
                      {tab === 'ganho' && 'Ganho (+)'}
                      {tab === 'manteve' && 'Manteve (=)'}
                      {tab === 'declinio' && 'Declínio (-)'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* FAIXA DE KPIS FUNCIONAIS */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              
              {/* Delta IMS Médio */}
              <div className="bg-gradient-to-br from-purple-500/10 to-indigo-500/10 p-5 rounded-3xl border border-purple-200 dark:border-purple-800/40">
                <span className="text-[10px] font-black uppercase text-purple-600 dark:text-purple-400">Delta IMS Médio</span>
                <div className="text-3xl font-black text-purple-600 dark:text-purple-300 mt-1">
                  {Number(functionalData.avgDeltaImsVal) > 0 ? `+${functionalData.avgDeltaImsVal}` : functionalData.avgDeltaImsVal} pts
                </div>
                <p className="text-[10px] font-bold text-slate-400 mt-1">
                  Variação média de mobilidade
                </p>
              </div>

              {/* Taxa de Ganho de Mobilidade */}
              <div className="bg-emerald-50/50 dark:bg-emerald-950/20 p-5 rounded-3xl border border-emerald-200 dark:border-emerald-800/40">
                <span className="text-[10px] font-black uppercase text-emerald-600 dark:text-emerald-400">Melhora Funcional</span>
                <div className="text-3xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                  {functionalData.gainPct}%
                </div>
                <p className="text-[10px] font-bold text-slate-400 mt-1">
                  {functionalData.withGain.length} de {functionalData.total} pacientes
                </p>
              </div>

              {/* Mobilidade Mantida */}
              <div className="bg-slate-50 dark:bg-slate-800/50 p-5 rounded-3xl border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-black uppercase text-slate-500 dark:text-slate-400">Estabilidade</span>
                <div className="text-3xl font-black text-slate-700 dark:text-slate-200 mt-1">
                  {functionalData.maintainedPct}%
                </div>
                <p className="text-[10px] font-bold text-slate-400 mt-1">
                  {functionalData.maintained.length} pacientes s/ perda
                </p>
              </div>

              {/* Delta MRC Médio */}
              <div className="bg-indigo-50/50 dark:bg-indigo-950/20 p-5 rounded-3xl border border-indigo-200 dark:border-indigo-800/40">
                <span className="text-[10px] font-black uppercase text-indigo-600 dark:text-indigo-400">Delta MRC Médio</span>
                <div className="text-3xl font-black text-indigo-600 dark:text-indigo-400 mt-1">
                  {Number(functionalData.avgDeltaMrcVal) > 0 ? `+${functionalData.avgDeltaMrcVal}` : functionalData.avgDeltaMrcVal} pts
                </div>
                <p className="text-[10px] font-bold text-slate-400 mt-1">
                  Força muscular periférica
                </p>
              </div>

              {/* Redução de FAUTI */}
              <div className="bg-amber-50/50 dark:bg-amber-950/20 p-5 rounded-3xl border border-amber-200 dark:border-amber-800/40 col-span-2 sm:col-span-1">
                <span className="text-[10px] font-black uppercase text-amber-600 dark:text-amber-400">FAUTI na Alta</span>
                <div className="text-3xl font-black text-amber-600 dark:text-amber-400 mt-1">
                  {functionalData.fauti.disPct}%
                </div>
                <p className="text-[10px] font-bold text-slate-400 mt-1">
                  Admissão: {functionalData.fauti.admPct}% c/ MRC &lt; 48
                </p>
              </div>
            </div>

            {/* GRÁFICO 1: MIGRAÇÃO DOS NÍVEIS DE MOBILIDADE (ADMISSÃO VS ALTA) */}
            <div className="bg-slate-50 dark:bg-slate-800/40 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h5 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-white flex items-center gap-2">
                    <i className="fas fa-layer-group text-purple-600"></i>
                    Migração dos Níveis de Mobilidade: Admissão vs Alta
                  </h5>
                  <p className="text-[11px] font-bold text-slate-400 mt-0.5">
                    Proporção de pacientes que evoluíram do leito para a deambulação antes da desospitalização.
                  </p>
                </div>

                <div className="flex items-center gap-4 text-xs font-bold">
                  <span className="flex items-center gap-1.5 text-purple-600 dark:text-purple-400">
                    <span className="w-3 h-3 rounded-md bg-purple-500"></span> Na Admissão
                  </span>
                  <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                    <span className="w-3 h-3 rounded-md bg-emerald-500"></span> Na Alta / Atual
                  </span>
                </div>
              </div>

              {/* Comparativo em 3 Grandes Domínios Clínicos */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* 1. Restrito ao Leito (IMS 0-2) */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center text-sm">
                        <i className="fas fa-bed"></i>
                      </div>
                      <div>
                        <h6 className="text-xs font-black uppercase text-slate-800 dark:text-white">Leito (IMS 0 a 2)</h6>
                        <p className="text-[10px] text-slate-400 font-bold">Passivo ou exercício no leito</p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-[11px] font-bold mb-1">
                        <span className="text-purple-600">Admissão: {functionalData.distribution.adm.leito}%</span>
                        <span className="text-slate-400">({functionalData.distribution.counts.admLeito} pac.)</span>
                      </div>
                      <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-purple-500 rounded-full transition-all duration-500" 
                          style={{ width: `${functionalData.distribution.adm.leito}%` }}
                        ></div>
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] font-bold mb-1">
                        <span className="text-emerald-600">Alta: {functionalData.distribution.dis.leito}%</span>
                        <span className="text-slate-400">({functionalData.distribution.counts.disLeito} pac.)</span>
                      </div>
                      <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-emerald-500 rounded-full transition-all duration-500" 
                          style={{ width: `${functionalData.distribution.dis.leito}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-[10px] font-bold text-slate-500">
                    {functionalData.distribution.dis.leito < functionalData.distribution.adm.leito ? (
                      <span className="text-emerald-600 flex items-center gap-1">
                        <i className="fas fa-arrow-down"></i> Redução de {functionalData.distribution.adm.leito - functionalData.distribution.dis.leito}% no tempo de leito
                      </span>
                    ) : (
                      <span className="text-slate-400">Estabilidade clínica em leito</span>
                    )}
                  </div>
                </div>

                {/* 2. Sedestação & Transferência (IMS 3-5) */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 flex items-center justify-center text-sm">
                        <i className="fas fa-chair"></i>
                      </div>
                      <div>
                        <h6 className="text-xs font-black uppercase text-slate-800 dark:text-white">Sedestação (IMS 3 a 5)</h6>
                        <p className="text-[10px] text-slate-400 font-bold">Beira-leito, poltrona e em pé</p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-[11px] font-bold mb-1">
                        <span className="text-purple-600">Admissão: {functionalData.distribution.adm.sedestacao}%</span>
                        <span className="text-slate-400">({functionalData.distribution.counts.admSede} pac.)</span>
                      </div>
                      <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-purple-500 rounded-full transition-all duration-500" 
                          style={{ width: `${functionalData.distribution.adm.sedestacao}%` }}
                        ></div>
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] font-bold mb-1">
                        <span className="text-emerald-600">Alta: {functionalData.distribution.dis.sedestacao}%</span>
                        <span className="text-slate-400">({functionalData.distribution.counts.disSede} pac.)</span>
                      </div>
                      <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-emerald-500 rounded-full transition-all duration-500" 
                          style={{ width: `${functionalData.distribution.dis.sedestacao}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-[10px] font-bold text-slate-500">
                    <span className="text-amber-600 flex items-center gap-1">
                      <i className="fas fa-check-circle"></i> Fator chave de prevenção de PICS
                    </span>
                  </div>
                </div>

                {/* 3. Ortostase & Deambulação (IMS 6-10) */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 flex items-center justify-center text-sm">
                        <i className="fas fa-walking"></i>
                      </div>
                      <div>
                        <h6 className="text-xs font-black uppercase text-slate-800 dark:text-white">Deambulação (IMS 6 a 10)</h6>
                        <p className="text-[10px] text-slate-400 font-bold">Marcha e deambulação livre</p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-[11px] font-bold mb-1">
                        <span className="text-purple-600">Admissão: {functionalData.distribution.adm.deambulacao}%</span>
                        <span className="text-slate-400">({functionalData.distribution.counts.admDeam} pac.)</span>
                      </div>
                      <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-purple-500 rounded-full transition-all duration-500" 
                          style={{ width: `${functionalData.distribution.adm.deambulacao}%` }}
                        ></div>
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] font-bold mb-1">
                        <span className="text-emerald-600">Alta: {functionalData.distribution.dis.deambulacao}%</span>
                        <span className="text-slate-400">({functionalData.distribution.counts.disDeam} pac.)</span>
                      </div>
                      <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-emerald-500 rounded-full transition-all duration-500" 
                          style={{ width: `${functionalData.distribution.dis.deambulacao}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-[10px] font-bold text-slate-500">
                    <span className="text-emerald-600 font-black flex items-center gap-1">
                      <i className="fas fa-arrow-up"></i> Ganho de {Math.max(0, functionalData.distribution.dis.deambulacao - functionalData.distribution.adm.deambulacao)}% na deambulação
                    </span>
                  </div>
                </div>

              </div>
            </div>

            {/* GRÁFICO 2: CURVA DE GANHO FUNCIONAL INDIVIDUAL (DELTA IMS POR PACIENTE) */}
            <div className="bg-slate-50 dark:bg-slate-800/40 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h5 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-white flex items-center gap-2">
                    <i className="fas fa-chart-bar text-indigo-600"></i>
                    Variação Funcional Individual (Delta IMS: Alta - Admissão)
                  </h5>
                  <p className="text-[11px] font-bold text-slate-400 mt-0.5">
                    Cada barra representa um paciente. Passe o mouse sobre a barra para inspecionar a trajetória individual.
                  </p>
                </div>

                <div className="flex items-center gap-3 text-xs font-bold">
                  <span className="flex items-center gap-1 text-emerald-600">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> Ganho (+)
                  </span>
                  <span className="flex items-center gap-1 text-slate-500">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-400"></span> Neutro (0)
                  </span>
                  <span className="flex items-center gap-1 text-rose-600">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span> Declínio (-)
                  </span>
                </div>
              </div>

              {/* Visualizador Gráfico SVG de Barras de Ganho */}
              <div className="relative bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 overflow-x-auto">
                {filteredFunctionalPatients.length > 0 ? (
                  <div className="min-w-[600px] h-56 flex flex-col justify-between">
                    
                    {/* SVG da Curva */}
                    <svg viewBox="0 0 900 200" className="w-full h-full">
                      {/* Linha de Base Zero */}
                      <line x1="20" y1="100" x2="880" y2="100" stroke="#cbd5e1" strokeWidth="2" strokeDasharray="4,4" />
                      <text x="15" y="104" textAnchor="end" className="text-[9px] font-black fill-slate-400">0</text>
                      <text x="15" y="25" textAnchor="end" className="text-[9px] font-black fill-emerald-600">+10</text>
                      <text x="15" y="185" textAnchor="end" className="text-[9px] font-black fill-rose-600">-10</text>

                      {/* Barras de Cada Paciente */}
                      {filteredFunctionalPatients.slice(0, 45).map((p: any, i: number, arr: any[]) => {
                        const totalBars = arr.length;
                        const availableWidth = 840;
                        const barWidth = Math.max(6, Math.min(22, availableWidth / totalBars - 4));
                        const x = 35 + i * (availableWidth / Math.max(1, totalBars));
                        const delta = p.deltaIms;
                        const barHeight = Math.abs(delta) * 8;
                        const y = delta >= 0 ? 100 - barHeight : 100;
                        const color = delta > 0 ? '#10b981' : (delta < 0 ? '#f43f5e' : '#94a3b8');

                        return (
                          <g 
                            key={p.id || i}
                            onMouseEnter={() => setHoveredPatient(p)}
                            onMouseLeave={() => setHoveredPatient(null)}
                            className="cursor-pointer group"
                          >
                            <rect
                              x={x}
                              y={y}
                              width={barWidth}
                              height={Math.max(4, barHeight)}
                              rx="3"
                              fill={color}
                              className="transition-all hover:opacity-80 hover:brightness-110"
                            />
                            {/* Rótulo de Valor */}
                            <text 
                              x={x + barWidth / 2} 
                              y={delta >= 0 ? y - 4 : y + barHeight + 10} 
                              textAnchor="middle" 
                              className="text-[8px] font-black fill-slate-500 opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              {delta > 0 ? `+${delta}` : delta}
                            </text>
                          </g>
                        );
                      })}
                    </svg>

                    {/* Detalhe Flutuante do Paciente Hovered */}
                    {hoveredPatient && (
                      <div className="absolute top-4 right-4 bg-slate-900/95 text-white p-4 rounded-2xl shadow-2xl border border-white/10 text-xs space-y-1.5 animate-fadeIn z-20 max-w-xs">
                        <div className="flex justify-between items-center gap-3">
                          <span className="font-black text-sm text-purple-300">{hoveredPatient.name}</span>
                          <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                            hoveredPatient.hasGain ? 'bg-emerald-500/20 text-emerald-400' : (hoveredPatient.hasLoss ? 'bg-rose-500/20 text-rose-400' : 'bg-slate-500/20 text-slate-300')
                          }`}>
                            {hoveredPatient.deltaIms > 0 ? `+${hoveredPatient.deltaIms} pts` : `${hoveredPatient.deltaIms} pts`}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Posto {hoveredPatient.posto || '--'} • Leito {hoveredPatient.leito || '--'} • {hoveredPatient.stayDays || 0} dias UTI
                        </div>
                        <div className="pt-2 border-t border-white/10 grid grid-cols-2 gap-2 text-[10px]">
                          <div>
                            <span className="text-slate-400 block">IMS Admissão:</span>
                            <strong className="text-purple-400">
                              Nível {hoveredPatient.admIms} ({IMS_LEVELS[hoveredPatient.admIms]?.label})
                            </strong>
                          </div>
                          <div>
                            <span className="text-slate-400 block">IMS Alta / Atual:</span>
                            <strong className="text-emerald-400">
                              Nível {hoveredPatient.disIms} ({IMS_LEVELS[hoveredPatient.disIms]?.label})
                            </strong>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-10 text-slate-400 text-xs font-bold">
                    Nenhum paciente encontrado para os filtros selecionados.
                  </div>
                )}
              </div>
            </div>

            {/* TABELA ANALÍTICA DE AUDITORIA FUNCIONAL INDIVIDUAL */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
                <div>
                  <h5 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
                    Registro Individual de Funcionalidade ({filteredFunctionalPatients.length} Pacientes)
                  </h5>
                  <p className="text-[10px] text-slate-400 font-bold mt-0.5">
                    Histórico detalhado de escores na admissão e desfecho da internação
                  </p>
                </div>
                <span className="text-[10px] font-black uppercase text-purple-600 bg-purple-50 dark:bg-purple-900/30 px-3 py-1 rounded-full">
                  Fisioterapia Intensiva
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-[9px] font-black uppercase text-slate-400 tracking-wider">
                    <tr>
                      <th className="py-3 px-5">Paciente</th>
                      <th className="py-3 px-3">Posto/Leito</th>
                      <th className="py-3 px-3 text-center">Dias UTI</th>
                      <th className="py-3 px-4">IMS Admissão</th>
                      <th className="py-3 px-4">IMS Alta / Atual</th>
                      <th className="py-3 px-3 text-center">Delta IMS</th>
                      <th className="py-3 px-4 text-center">MRC (Adm ➡️ Alta)</th>
                      <th className="py-3 px-4 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-bold">
                    {filteredFunctionalPatients.length > 0 ? (
                      filteredFunctionalPatients.map((p: any) => {
                        const admLevel = IMS_LEVELS[p.admIms] || { label: 'Leito', color: 'bg-slate-500' };
                        const disLevel = IMS_LEVELS[p.disIms] || { label: 'Leito', color: 'bg-slate-500' };

                        return (
                          <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                            
                            {/* Paciente */}
                            <td className="py-3.5 px-5">
                              <span className="text-slate-800 dark:text-slate-200 block truncate max-w-[180px]">
                                {p.name}
                              </span>
                              <span className="text-[9px] text-slate-400 uppercase font-semibold">
                                {p.respiratoryStatus}
                              </span>
                            </td>

                            {/* Posto / Leito */}
                            <td className="py-3.5 px-3">
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-black uppercase">
                                P{p.posto} • L{p.leito || '--'}
                              </span>
                            </td>

                            {/* Dias UTI */}
                            <td className="py-3.5 px-3 text-center text-slate-600 dark:text-slate-300">
                              {p.stayDays || 1}d
                            </td>

                            {/* IMS Admissão */}
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2">
                                <span className="w-5 h-5 rounded-full bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 text-[10px] font-black flex items-center justify-center">
                                  {p.admIms}
                                </span>
                                <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[140px]" title={admLevel.label}>
                                  {admLevel.label}
                                </span>
                              </div>
                            </td>

                            {/* IMS Alta / Atual */}
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2">
                                <span className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-black flex items-center justify-center">
                                  {p.disIms}
                                </span>
                                <span className="text-[10px] text-slate-800 dark:text-slate-200 truncate max-w-[140px]" title={disLevel.label}>
                                  {disLevel.label}
                                </span>
                              </div>
                            </td>

                            {/* Delta IMS */}
                            <td className="py-3.5 px-3 text-center">
                              <span className={`px-2 py-1 rounded-lg text-[10px] font-black ${
                                p.hasGain 
                                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' 
                                  : (p.hasLoss 
                                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400' 
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500')
                              }`}>
                                {p.deltaIms > 0 ? `+${p.deltaIms}` : p.deltaIms} pts
                              </span>
                            </td>

                            {/* MRC */}
                            <td className="py-3.5 px-4 text-center">
                              {p.admMrc > 0 || p.disMrc > 0 ? (
                                <span className="text-[10px] text-slate-600 dark:text-slate-300">
                                  {p.admMrc} ➡️ {p.disMrc} <strong className={`ml-1 ${p.deltaMrc >= 0 ? 'text-indigo-600' : 'text-rose-600'}`}>({p.deltaMrc >= 0 ? `+${p.deltaMrc}` : p.deltaMrc})</strong>
                                </span>
                              ) : (
                                <span className="text-[10px] text-slate-400">Não avaliado</span>
                              )}
                            </td>

                            {/* Status */}
                            <td className="py-3.5 px-4 text-right">
                              <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                p.status === 'Alta' 
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' 
                                  : (p.status === 'Óbito' 
                                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300' 
                                      : 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300')
                              }`}>
                                {p.status}
                              </span>
                            </td>

                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-slate-400 text-xs">
                          Nenhum paciente registrado no período.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

        {/* ========================================================================= */}
        {/* MODO 4: SÉRIE HISTÓRICA ANUAL (ANO A ANO)                                */}
        {/* ========================================================================= */}
        {viewMode === 'anual' && (
          <div className="space-y-6 animate-fadeIn">
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                <i className="fas fa-layer-group text-indigo-600"></i>
                Comparativo de Série Anual (Ano a Ano)
              </h4>
              <p className="text-xs font-bold text-slate-400 mt-0.5">
                Evolução plurianual dos indicadores assistenciais e taxas de qualidade.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {yearlyList.map((y) => (
                <div 
                  key={y.year} 
                  className={`p-6 rounded-3xl border transition-all ${
                    y.year === selectedYear 
                      ? 'bg-indigo-50/50 dark:bg-indigo-950/20 border-indigo-300 dark:border-indigo-800 shadow-md ring-2 ring-indigo-500/20' 
                      : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-700">
                    <h5 className="font-black text-xl text-slate-900 dark:text-white">{y.year}</h5>
                    {y.year === selectedYear && (
                      <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase bg-indigo-600 text-white">
                        Ano Selecionado
                      </span>
                    )}
                  </div>

                  <div className="space-y-3 mt-4 text-xs font-bold">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 uppercase text-[10px]">Total de Admissões:</span>
                      <span className="text-slate-900 dark:text-white font-black text-sm">{y.totalAdmissions}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 uppercase text-[10px]">Extubações no Ano:</span>
                      <span className="text-slate-900 dark:text-white font-black">{y.totalExtubations}</span>
                    </div>
                    <div className="flex justify-between items-center text-emerald-600">
                      <span className="uppercase text-[10px]">Sucesso de Extubação:</span>
                      <span className="font-black text-sm">{y.extubationSuccessRate}%</span>
                    </div>
                    <div className="flex justify-between items-center text-rose-600">
                      <span className="uppercase text-[10px]">Reintubações:</span>
                      <span className="font-black">{y.totalReintubations} ({y.reintubationRate}%)</span>
                    </div>
                    <div className="flex justify-between items-center text-blue-600">
                      <span className="uppercase text-[10px]">Altas Hospitalares:</span>
                      <span className="font-black">{y.totalDischarges}</span>
                    </div>
                    <div className="flex justify-between items-center text-slate-500">
                      <span className="uppercase text-[10px]">Taxa de Mortalidade:</span>
                      <span className="font-black">{y.mortalityRate}%</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* CARD DE INSIGHTS E CORRELAÇÕES CLÍNICAS IDENTIFICADAS */}
        {historicalData.insights && (
          <div className="mt-6 p-5 bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-transparent border border-indigo-200/60 dark:border-indigo-800/50 rounded-2xl space-y-2.5">
            <div className="flex items-center gap-2">
              <i className="fas fa-lightbulb text-indigo-600 dark:text-indigo-400"></i>
              <h5 className="text-xs font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                Insights Clínicos & Correlações Identificadas
              </h5>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-medium text-slate-700 dark:text-slate-300">
              <p className="leading-relaxed">
                <strong className="text-slate-900 dark:text-white font-bold">Segurança Ventilatória: </strong>
                {historicalData.insights.correlationVmExtubationText}
              </p>
              <p className="leading-relaxed">
                <strong className="text-slate-900 dark:text-white font-bold">Fluxo de Desfechos: </strong>
                {historicalData.insights.correlationMortalityText}
              </p>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
