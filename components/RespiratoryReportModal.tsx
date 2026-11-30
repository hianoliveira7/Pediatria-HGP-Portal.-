import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { fetchRealAnalytics } from '../services/api';

interface RespiratoryReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: any;
  initialPosto?: string;
}

export const RespiratoryReportModal: React.FC<RespiratoryReportModalProps> = ({ 
  isOpen, 
  onClose, 
  data,
  initialPosto 
}) => {
  const today = new Date();
  const currentMonth = data?.month !== undefined ? data.month : today.getMonth();
  const currentYear = data?.year || today.getFullYear();
  const isCurrentMonth = today.getMonth() === currentMonth && today.getFullYear() === currentYear;
  const currentDay = isCurrentMonth ? today.getDate() : 1;

  // Estados locais
  const [reportData, setReportData] = useState<any>(data);
  const [isLoadingAll, setIsLoadingAll] = useState<boolean>(false);
  const [selectedDay, setSelectedDay] = useState<number>(currentDay);
  const [selectedPosto, setSelectedPosto] = useState<string>(initialPosto && initialPosto !== 'todos' ? initialPosto : 'all');
  
  // Modo de visualização: 'day' (Por Dia) ou 'month' (Todos os Pacientes no Mês)
  const [periodMode, setPeriodMode] = useState<'day' | 'month'>('day');
  // Filtro de status para a visão mensal: 'all' | 'no_setor' | 'alta' | 'obito' | 'transferencia'
  const [monthStatusFilter, setMonthStatusFilter] = useState<'all' | 'no_setor' | 'alta' | 'obito'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Sincroniza dados e busca dados globais caso os dados recebidos estejam restritos a um único posto
  useEffect(() => {
    if (!isOpen) return;

    if (data && data.isGlobal === false) {
      setIsLoadingAll(true);
      fetchRealAnalytics(currentMonth, currentYear, 'todos')
        .then(res => {
          if (res) {
            setReportData(res);
          }
        })
        .catch(err => {
          console.error("Erro ao sincronizar todos os postos para o relatório:", err);
        })
        .finally(() => {
          setIsLoadingAll(false);
        });
    } else if (data) {
      setReportData(data);
    }
  }, [isOpen, data, currentMonth, currentYear]);

  // Sincroniza initialPosto quando a prop mudar ou o modal abrir
  useEffect(() => {
    if (isOpen) {
      if (initialPosto && initialPosto !== 'todos') {
        setSelectedPosto(initialPosto);
      } else {
        setSelectedPosto('all');
      }
      setSelectedDay(currentDay);
      setPeriodMode('day');
      setMonthStatusFilter('all');
      setSearchQuery('');
    }
  }, [isOpen, initialPosto, currentDay]);

  // Lista padrão de postos hospitalares + postos dinâmicos detectados nos dados
  const availablePostos = useMemo(() => {
    const postosSet = new Set<string>(['A', 'B']);
    
    if (reportData?.breakdownByPosto) {
      Object.keys(reportData.breakdownByPosto).forEach(p => {
        if (p && p.trim()) postosSet.add(p.trim());
      });
    }

    if (reportData?.dailyStats) {
      Object.values(reportData.dailyStats).forEach((dayStat: any) => {
        if (!dayStat) return;
        (dayStat.totDetails || []).forEach((p: any) => { if (p.posto) postosSet.add(String(p.posto).trim()); });
        (dayStat.intubatedDetails || []).forEach((p: any) => { if (p.posto) postosSet.add(String(p.posto).trim()); });
        (dayStat.tqtVmDetails || []).forEach((p: any) => { if (p.posto) postosSet.add(String(p.posto).trim()); });
        (dayStat.tqtArAmbienteDetails || []).forEach((p: any) => { if (p.posto) postosSet.add(String(p.posto).trim()); });
        (dayStat.o2Details || []).forEach((p: any) => { if (p.posto) postosSet.add(String(p.posto).trim()); });
        (dayStat.arAmbienteDetails || []).forEach((p: any) => { if (p.posto) postosSet.add(String(p.posto).trim()); });
      });
    }

    if (reportData?.monthPatients) {
      reportData.monthPatients.forEach((p: any) => {
        if (p.posto) postosSet.add(String(p.posto).trim());
      });
    }

    return Array.from(postosSet).sort((a, b) => {
      const numA = parseInt(a), numB = parseInt(b);
      if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
      return a.localeCompare(b);
    });
  }, [reportData]);

  // Dados do dia selecionado
  const dayStats = reportData?.dailyStats?.[selectedDay] || {
    tqtVmDetails: [],
    tqtArAmbienteDetails: [],
    totDetails: [],
    intubatedDetails: [],
    o2Details: [],
    arAmbienteDetails: []
  };

  // Listas brutas de pacientes do dia
  const rawTot = (dayStats.totDetails && dayStats.totDetails.length > 0)
    ? dayStats.totDetails 
    : (dayStats.intubatedDetails || []);
  const rawTqtVm = dayStats.tqtVmDetails || [];
  const rawTqtAr = dayStats.tqtArAmbienteDetails || [];
  const rawO2 = dayStats.o2Details || [];
  const rawArAmbiente = dayStats.arAmbienteDetails || [];

  // Mapeamento de pacientes diários agrupados por Posto
  const postosMap = useMemo(() => {
    const map: Record<string, { tot: any[]; tqtVm: any[]; tqtAr: any[]; o2: any[]; arAmbiente: any[] }> = {};

    availablePostos.forEach(p => {
      map[p] = { tot: [], tqtVm: [], tqtAr: [], o2: [], arAmbiente: [] };
    });

    const addPatient = (category: 'tot' | 'tqtVm' | 'tqtAr' | 'o2' | 'arAmbiente', item: any) => {
      const pKey = item.posto ? String(item.posto).trim() : 'Geral';
      if (!map[pKey]) {
        map[pKey] = { tot: [], tqtVm: [], tqtAr: [], o2: [], arAmbiente: [] };
      }
      map[pKey][category].push(item);
    };

    rawTot.forEach((p: any) => addPatient('tot', p));
    rawTqtVm.forEach((p: any) => addPatient('tqtVm', p));
    rawTqtAr.forEach((p: any) => addPatient('tqtAr', p));
    rawO2.forEach((p: any) => addPatient('o2', p));
    rawArAmbiente.forEach((p: any) => addPatient('arAmbiente', p));

    return map;
  }, [availablePostos, rawTot, rawTqtVm, rawTqtAr, rawO2, rawArAmbiente]);

  // Filtros aplicados de acordo com a seleção de posto para o dia
  const filteredTot = useMemo(() => {
    if (selectedPosto === 'all') return rawTot;
    return rawTot.filter((p: any) => String(p.posto).trim() === selectedPosto);
  }, [rawTot, selectedPosto]);

  const filteredTqtVm = useMemo(() => {
    if (selectedPosto === 'all') return rawTqtVm;
    return rawTqtVm.filter((p: any) => String(p.posto).trim() === selectedPosto);
  }, [rawTqtVm, selectedPosto]);

  const filteredTqtAr = useMemo(() => {
    if (selectedPosto === 'all') return rawTqtAr;
    return rawTqtAr.filter((p: any) => String(p.posto).trim() === selectedPosto);
  }, [rawTqtAr, selectedPosto]);

  const filteredO2 = useMemo(() => {
    if (selectedPosto === 'all') return rawO2;
    return rawO2.filter((p: any) => String(p.posto).trim() === selectedPosto);
  }, [rawO2, selectedPosto]);

  const filteredArAmbiente = useMemo(() => {
    if (selectedPosto === 'all') return rawArAmbiente;
    return rawArAmbiente.filter((p: any) => String(p.posto).trim() === selectedPosto);
  }, [rawArAmbiente, selectedPosto]);

  // Total de pacientes do dia filtrados
  const totalDayPatientsFiltered = filteredTot.length + filteredTqtVm.length + filteredTqtAr.length + filteredO2.length + filteredArAmbiente.length;

  // Lista de pacientes do mês com fallback seguro
  const rawMonthPatients = useMemo(() => {
    if (reportData?.monthPatients && Array.isArray(reportData.monthPatients) && reportData.monthPatients.length > 0) {
      return reportData.monthPatients;
    }

    // Fallback caso ainda não tenha a lista direta: deriva dos dados disponíveis
    const list: any[] = [];
    const pDetails = reportData?.performance?.patientDetails || [];
    pDetails.forEach((p: any) => {
      let status: 'No setor' | 'Alta' | 'Óbito' | 'Transferência' = p.isActive ? 'No setor' : 'Alta';
      if (!p.isActive && p.outcomeDate) {
        if (p.respiratoryStatus === 'Óbito') status = 'Óbito';
        else status = 'Alta';
      }
      list.push({
        id: p.id,
        patient: p.name,
        posto: (p.posto || '').toString().trim() || 'N/I',
        leito: p.leito || '--',
        status,
        admitDate: p.admissionDate,
        outcomeDate: p.outcomeDate,
        respiratoryCategory: p.vmDays > 0 ? 'TOT / IOT' : (p.respiratoryStatus && p.respiratoryStatus !== 'Ar Ambiente' ? 'Oxigênio' : 'Ar Ambiente'),
        stayDays: p.stayDays || 1
      });
    });
    return list;
  }, [reportData]);

  // Filtragem dos pacientes do mês por Posto, Status e Busca
  const filteredMonthPatients = useMemo(() => {
    return rawMonthPatients.filter((p: any) => {
      // Filtro por posto
      if (selectedPosto !== 'all' && String(p.posto).trim() !== selectedPosto) {
        return false;
      }
      // Filtro por status
      if (monthStatusFilter === 'no_setor' && p.status !== 'No setor') {
        return false;
      }
      if (monthStatusFilter === 'alta' && p.status !== 'Alta') {
        return false;
      }
      if (monthStatusFilter === 'obito' && p.status !== 'Óbito') {
        return false;
      }
      // Filtro de busca por nome ou leito
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const nameMatch = (p.patient || '').toLowerCase().includes(query);
        const bedMatch = (p.leito || '').toString().toLowerCase().includes(query);
        if (!nameMatch && !bedMatch) return false;
      }
      return true;
    });
  }, [rawMonthPatients, selectedPosto, monthStatusFilter, searchQuery]);

  // Contadores para o resumo do mês (com base no posto selecionado)
  const monthStatsSummary = useMemo(() => {
    const list = rawMonthPatients.filter((p: any) => selectedPosto === 'all' || String(p.posto).trim() === selectedPosto);
    const noSetor = list.filter((p: any) => p.status === 'No setor').length;
    const alta = list.filter((p: any) => p.status === 'Alta').length;
    const obito = list.filter((p: any) => p.status === 'Óbito').length;
    const arAmb = list.filter((p: any) => p.respiratoryCategory === 'Ar Ambiente' || p.isArAmbiente).length;
    const tot = list.filter((p: any) => p.respiratoryCategory === 'TOT / IOT').length;
    const tqtVm = list.filter((p: any) => p.respiratoryCategory === 'TQT / VM').length;
    const tqtAr = list.filter((p: any) => p.respiratoryCategory === 'TQT / Ar Amb.').length;
    const o2 = list.filter((p: any) => p.respiratoryCategory === 'Oxigênio').length;
    
    return {
      total: list.length,
      noSetor,
      alta,
      obito,
      arAmb,
      tot,
      tqtVm,
      tqtAr,
      o2
    };
  }, [rawMonthPatients, selectedPosto]);

  // Postos a exibir
  const postosToDisplay = useMemo(() => {
    if (selectedPosto !== 'all') {
      return [selectedPosto];
    }
    return availablePostos;
  }, [selectedPosto, availablePostos]);

  const handlePrint = () => {
    window.print();
  };

  const availableDays = Object.keys(reportData?.dailyStats || {})
    .filter(d => Number(d) > 0)
    .sort((a, b) => Number(a) - Number(b));

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[200] flex flex-col bg-slate-50 dark:bg-slate-950 animate-fadeIn overflow-hidden">
      
      {/* HEADER PRINCIPAL */}
      <header className="flex-none bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between shadow-sm z-10 print:hidden">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-lg shadow-inner">
            <i className="fas fa-file-medical-alt"></i>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-wider">
                Relatório de Suporte Respiratório & Censo
              </h3>
              {isLoadingAll && (
                <span className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 text-[9px] font-bold flex items-center gap-1 animate-pulse">
                  <i className="fas fa-sync fa-spin text-[8px]"></i> Sincronizando
                </span>
              )}
            </div>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
              {reportData?.periodLabel || 'Mês Atual'} • {periodMode === 'day' ? `Visualização Diária (Dia ${selectedDay})` : 'Todos os Pacientes do Mês (Censo Completo)'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button 
            onClick={handlePrint}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs uppercase tracking-wider shadow-sm flex items-center gap-2 transition-all active:scale-95 cursor-pointer"
            title="Imprimir relatório"
          >
            <i className="fas fa-print"></i> Imprimir
          </button>
          <button 
            onClick={onClose} 
            className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 flex items-center justify-center transition-all text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
            title="Fechar"
          >
            <i className="fas fa-times text-sm"></i>
          </button>
        </div>
      </header>

      {/* ÁREA DE CONTEÚDO COM ROLAGEM */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6 max-w-7xl mx-auto w-full space-y-5">
        
        {/* BARRA UNIFICADA DE CONTROLE: SELETOR DE POSTO + SELETOR DE PERÍODO (POR DIA vs TODO O MÊS) */}
        <div className="bg-white dark:bg-slate-900 p-3 md:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm print:hidden flex flex-wrap items-center justify-between gap-3">
          
          {/* SELETOR ÚNICO DE POSTO */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 hidden sm:inline">
              Posto:
            </span>
            <div className="flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setSelectedPosto('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer ${
                  selectedPosto === 'all'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <i className="fas fa-globe-americas text-[11px]"></i>
                <span>Todos os Postos</span>
              </button>

              {availablePostos.map(posto => {
                const isSelected = selectedPosto === posto;
                const countInPosto = periodMode === 'day'
                  ? (postosMap[posto] 
                      ? (postosMap[posto].tot.length + postosMap[posto].tqtVm.length + postosMap[posto].tqtAr.length + postosMap[posto].o2.length + postosMap[posto].arAmbiente.length)
                      : 0)
                  : rawMonthPatients.filter((p: any) => String(p.posto).trim() === posto).length;

                return (
                  <button
                    key={posto}
                    type="button"
                    onClick={() => setSelectedPosto(posto)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span>Posto {posto}</span>
                    <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded-md ${
                      isSelected 
                        ? 'bg-white/25 text-white' 
                        : countInPosto > 0
                          ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300'
                          : 'bg-slate-200 text-slate-400 dark:bg-slate-700 dark:text-slate-400'
                    }`}>
                      {countInPosto}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* SELETOR DE MODO (POR DIA vs TODOS NO MÊS) E NAVEGAÇÃO DE DIA */}
          <div className="flex items-center gap-2 ml-auto flex-wrap">
            
            {/* TOGGLE: POR DIA / TODOS NO MÊS */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setPeriodMode('day')}
                className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer ${
                  periodMode === 'day'
                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Visualizar por dia específico"
              >
                <i className="fas fa-calendar-day text-[11px]"></i>
                <span>Por Dia</span>
              </button>

              <button
                type="button"
                onClick={() => setPeriodMode('month')}
                className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer ${
                  periodMode === 'month'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Visualizar todos os pacientes atendidos no mês"
              >
                <i className="fas fa-calendar-alt text-[11px]"></i>
                <span>Todos no Mês</span>
                <span className="text-[9px] px-1.5 py-0.2 rounded-md bg-white/20 text-white font-bold">
                  {monthStatsSummary.total}
                </span>
              </button>
            </div>

            {/* SELETOR DE DIA (EXIBIDO QUANDO NO MODO "POR DIA") */}
            {periodMode === 'day' && (
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl">
                <button
                  type="button"
                  disabled={selectedDay <= 1}
                  onClick={() => setSelectedDay(prev => Math.max(1, prev - 1))}
                  className="w-7 h-7 rounded-lg bg-white dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 disabled:opacity-30 flex items-center justify-center font-bold text-xs cursor-pointer"
                  title="Dia anterior"
                >
                  <i className="fas fa-chevron-left text-[9px]"></i>
                </button>
                <select 
                  value={selectedDay} 
                  onChange={e => setSelectedDay(parseInt(e.target.value))}
                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-700 font-black text-xs text-slate-800 dark:text-white outline-none cursor-pointer border-0"
                >
                  {availableDays.length > 0 ? (
                    availableDays.map(d => (
                      <option key={d} value={d}>Dia {d}</option>
                    ))
                  ) : (
                    <option value={selectedDay}>Dia {selectedDay}</option>
                  )}
                </select>
                <button
                  type="button"
                  disabled={availableDays.length > 0 && selectedDay >= Number(availableDays[availableDays.length - 1])}
                  onClick={() => setSelectedDay(prev => prev + 1)}
                  className="w-7 h-7 rounded-lg bg-white dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 disabled:opacity-30 flex items-center justify-center font-bold text-xs cursor-pointer"
                  title="Próximo dia"
                >
                  <i className="fas fa-chevron-right text-[9px]"></i>
                </button>
              </div>
            )}

          </div>

        </div>

        {/* CABEÇALHO PARA IMPRESSÃO */}
        <div className="hidden print:block mb-6 border-b-2 border-slate-900 pb-3">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-xl font-black uppercase text-slate-900">Relatório de Suporte Respiratório & Censo</h2>
              <p className="text-xs font-bold text-slate-600">
                Visualização: {selectedPosto === 'all' ? 'Todos os Postos (Global)' : `Posto ${selectedPosto}`} • {periodMode === 'day' ? `Dia ${selectedDay}` : 'Mês Completo (Todos os Pacientes)'} • {reportData?.periodLabel}
              </p>
            </div>
            <div className="text-right text-xs font-bold text-slate-500">
              Emitido em: {new Date().toLocaleDateString('pt-BR')} às {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* MODO 1: VISUALIZAÇÃO POR DIA (COM AS 5 COLUNAS INCLUINDO AR AMBIENTE)     */}
        {/* ========================================================================= */}
        {periodMode === 'day' && (
          <>
            {/* CARDS DE RESUMO DO DIA ATIVO: TOT, TQT VM, TQT AR, OXIGÊNIO, AR AMBIENTE, TOTAL */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 print:hidden">
              <div className="p-3 bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200/40 dark:border-rose-900/40 rounded-2xl flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-black uppercase text-rose-600 dark:text-rose-400">TOT / IOT</p>
                  <p className="text-xl font-black text-rose-700 dark:text-rose-300">{filteredTot.length}</p>
                </div>
                <i className="fas fa-procedures text-rose-400 text-lg opacity-80"></i>
              </div>

              <div className="p-3 bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/40 dark:border-amber-900/40 rounded-2xl flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-black uppercase text-amber-600 dark:text-amber-400">TQT / VM</p>
                  <p className="text-xl font-black text-amber-700 dark:text-amber-300">{filteredTqtVm.length}</p>
                </div>
                <i className="fas fa-lungs text-amber-400 text-lg opacity-80"></i>
              </div>

              <div className="p-3 bg-teal-50/70 dark:bg-teal-950/20 border border-teal-200/40 dark:border-teal-900/40 rounded-2xl flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-black uppercase text-teal-600 dark:text-teal-400">TQT / Ar Amb.</p>
                  <p className="text-xl font-black text-teal-700 dark:text-teal-300">{filteredTqtAr.length}</p>
                </div>
                <i className="fas fa-leaf text-teal-400 text-lg opacity-80"></i>
              </div>

              <div className="p-3 bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200/40 dark:border-blue-900/40 rounded-2xl flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-black uppercase text-blue-600 dark:text-blue-400">Oxigênio</p>
                  <p className="text-xl font-black text-blue-700 dark:text-blue-300">{filteredO2.length}</p>
                </div>
                <i className="fas fa-wind text-blue-400 text-lg opacity-80"></i>
              </div>

              {/* CARD: AR AMBIENTE (PACIENTES EM AR AMBIENTE) */}
              <div className="p-3 bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/40 dark:border-emerald-900/40 rounded-2xl flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-black uppercase text-emerald-600 dark:text-emerald-400">Ar Ambiente</p>
                  <p className="text-xl font-black text-emerald-700 dark:text-emerald-300">{filteredArAmbiente.length}</p>
                </div>
                <i className="fas fa-sun text-emerald-400 text-lg opacity-80"></i>
              </div>

              <div className="p-3 bg-slate-900 text-white rounded-2xl flex items-center justify-between shadow-sm col-span-2 sm:col-span-1">
                <div>
                  <p className="text-[10px] font-black uppercase text-slate-400">Total Pacientes</p>
                  <p className="text-xl font-black text-white">{totalDayPatientsFiltered}</p>
                </div>
                <i className="fas fa-users text-slate-400 text-lg opacity-80"></i>
              </div>
            </div>

            {/* DISTRIBUIÇÃO DOS POSTOS SELECIONADOS NO DIA COM 5 COLUNAS */}
            <div className="space-y-5">
              {postosToDisplay.map((postoName) => {
                const group = postosMap[postoName] || { tot: [], tqtVm: [], tqtAr: [], o2: [], arAmbiente: [] };
                const totalInPosto = group.tot.length + group.tqtVm.length + group.tqtAr.length + group.o2.length + group.arAmbiente.length;

                return (
                  <div 
                    key={postoName} 
                    className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4"
                  >
                    {/* Cabeçalho do Card do Posto */}
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-black text-base shadow-inner">
                          {postoName}
                        </div>
                        <div>
                          <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wide">
                            Posto {postoName}
                          </h4>
                          <p className="text-xs font-bold text-slate-400">
                            {totalInPosto} paciente{totalInPosto !== 1 ? 's' : ''} no dia {selectedDay}
                          </p>
                        </div>
                      </div>

                      <span className="text-xs font-black px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        Dia {selectedDay}
                      </span>
                    </div>

                    {/* 5 Colunas por Posto: IOT/TOT | TQT/VM | TQT/Ar | Oxigênio | Ar Ambiente */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                      
                      {/* 1. IOT / TOT */}
                      <div className="bg-slate-50 dark:bg-slate-800/40 rounded-2xl p-3 border border-slate-100 dark:border-slate-700/50 flex flex-col">
                        <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-slate-200/50 dark:border-slate-700/50">
                          <span className="text-[10px] font-black uppercase tracking-wider text-rose-600 flex items-center gap-1.5">
                            <i className="fas fa-procedures text-xs"></i> IOT / TOT
                          </span>
                          <span className="w-5 h-5 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300 font-black text-[10px] flex items-center justify-center">
                            {group.tot.length}
                          </span>
                        </div>
                        <div className="space-y-1.5 max-h-[220px] overflow-y-auto flex-1">
                          {group.tot.length > 0 ? (
                            group.tot.map((p, idx) => (
                              <div key={idx} className="p-2 bg-white dark:bg-slate-800 rounded-xl border border-slate-200/60 dark:border-slate-700 flex justify-between items-center text-xs">
                                <span className="font-bold uppercase text-slate-800 dark:text-slate-100 truncate mr-2" title={p.patient}>
                                  {p.patient}
                                </span>
                                <span className="font-black text-rose-600 dark:text-rose-400 text-[10px] shrink-0 bg-rose-50 dark:bg-rose-900/30 px-1.5 py-0.5 rounded-md">
                                  L. {p.leito || 'S/L'}
                                </span>
                              </div>
                            ))
                          ) : (
                            <p className="text-[10px] text-slate-400 italic text-center py-3">Sem pacientes</p>
                          )}
                        </div>
                      </div>

                      {/* 2. TQT / VM */}
                      <div className="bg-slate-50 dark:bg-slate-800/40 rounded-2xl p-3 border border-slate-100 dark:border-slate-700/50 flex flex-col">
                        <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-slate-200/50 dark:border-slate-700/50">
                          <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 flex items-center gap-1.5">
                            <i className="fas fa-lungs text-xs"></i> TQT / VM
                          </span>
                          <span className="w-5 h-5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300 font-black text-[10px] flex items-center justify-center">
                            {group.tqtVm.length}
                          </span>
                        </div>
                        <div className="space-y-1.5 max-h-[220px] overflow-y-auto flex-1">
                          {group.tqtVm.length > 0 ? (
                            group.tqtVm.map((p, idx) => (
                              <div key={idx} className="p-2 bg-white dark:bg-slate-800 rounded-xl border border-slate-200/60 dark:border-slate-700 flex justify-between items-center text-xs">
                                <span className="font-bold uppercase text-slate-800 dark:text-slate-100 truncate mr-2" title={p.patient}>
                                  {p.patient}
                                </span>
                                <span className="font-black text-amber-600 dark:text-amber-400 text-[10px] shrink-0 bg-amber-50 dark:bg-amber-900/30 px-1.5 py-0.5 rounded-md">
                                  L. {p.leito || 'S/L'}
                                </span>
                              </div>
                            ))
                          ) : (
                            <p className="text-[10px] text-slate-400 italic text-center py-3">Sem pacientes</p>
                          )}
                        </div>
                      </div>

                      {/* 3. TQT / AR AMBIENTE */}
                      <div className="bg-slate-50 dark:bg-slate-800/40 rounded-2xl p-3 border border-slate-100 dark:border-slate-700/50 flex flex-col">
                        <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-slate-200/50 dark:border-slate-700/50">
                          <span className="text-[10px] font-black uppercase tracking-wider text-teal-600 flex items-center gap-1.5">
                            <i className="fas fa-leaf text-xs"></i> TQT / Ar Amb.
                          </span>
                          <span className="w-5 h-5 rounded-full bg-teal-100 text-teal-700 dark:bg-teal-900/50 dark:text-teal-300 font-black text-[10px] flex items-center justify-center">
                            {group.tqtAr.length}
                          </span>
                        </div>
                        <div className="space-y-1.5 max-h-[220px] overflow-y-auto flex-1">
                          {group.tqtAr.length > 0 ? (
                            group.tqtAr.map((p, idx) => (
                              <div key={idx} className="p-2 bg-white dark:bg-slate-800 rounded-xl border border-slate-200/60 dark:border-slate-700 flex justify-between items-center text-xs">
                                <span className="font-bold uppercase text-slate-800 dark:text-slate-100 truncate mr-2" title={p.patient}>
                                  {p.patient}
                                </span>
                                <span className="font-black text-teal-600 dark:text-teal-400 text-[10px] shrink-0 bg-teal-50 dark:bg-teal-900/30 px-1.5 py-0.5 rounded-md">
                                  L. {p.leito || 'S/L'}
                                </span>
                              </div>
                            ))
                          ) : (
                            <p className="text-[10px] text-slate-400 italic text-center py-3">Sem pacientes</p>
                          )}
                        </div>
                      </div>

                      {/* 4. OXIGÊNIO */}
                      <div className="bg-slate-50 dark:bg-slate-800/40 rounded-2xl p-3 border border-slate-100 dark:border-slate-700/50 flex flex-col">
                        <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-slate-200/50 dark:border-slate-700/50">
                          <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 flex items-center gap-1.5">
                            <i className="fas fa-wind text-xs"></i> Oxigênio
                          </span>
                          <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300 font-black text-[10px] flex items-center justify-center">
                            {group.o2.length}
                          </span>
                        </div>
                        <div className="space-y-1.5 max-h-[220px] overflow-y-auto flex-1">
                          {group.o2.length > 0 ? (
                            group.o2.map((p, idx) => (
                              <div key={idx} className="p-2 bg-white dark:bg-slate-800 rounded-xl border border-slate-200/60 dark:border-slate-700 flex justify-between items-center text-xs">
                                <span className="font-bold uppercase text-slate-800 dark:text-slate-100 truncate mr-2" title={p.patient}>
                                  {p.patient}
                                </span>
                                <span className="font-black text-blue-600 dark:text-blue-400 text-[10px] shrink-0 bg-blue-50 dark:bg-blue-900/30 px-1.5 py-0.5 rounded-md">
                                  L. {p.leito || 'S/L'}
                                </span>
                              </div>
                            ))
                          ) : (
                            <p className="text-[10px] text-slate-400 italic text-center py-3">Sem pacientes</p>
                          )}
                        </div>
                      </div>

                      {/* 5. AR AMBIENTE (NOVA COLUNA SOLICITADA) */}
                      <div className="bg-slate-50 dark:bg-slate-800/40 rounded-2xl p-3 border border-slate-100 dark:border-slate-700/50 flex flex-col">
                        <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-slate-200/50 dark:border-slate-700/50">
                          <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 flex items-center gap-1.5">
                            <i className="fas fa-sun text-xs"></i> Ar Ambiente
                          </span>
                          <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300 font-black text-[10px] flex items-center justify-center">
                            {group.arAmbiente.length}
                          </span>
                        </div>
                        <div className="space-y-1.5 max-h-[220px] overflow-y-auto flex-1">
                          {group.arAmbiente.length > 0 ? (
                            group.arAmbiente.map((p, idx) => (
                              <div key={idx} className="p-2 bg-white dark:bg-slate-800 rounded-xl border border-slate-200/60 dark:border-slate-700 flex justify-between items-center text-xs">
                                <span className="font-bold uppercase text-slate-800 dark:text-slate-100 truncate mr-2" title={p.patient}>
                                  {p.patient}
                                </span>
                                <span className="font-black text-emerald-600 dark:text-emerald-400 text-[10px] shrink-0 bg-emerald-50 dark:bg-emerald-900/30 px-1.5 py-0.5 rounded-md">
                                  L. {p.leito || 'S/L'}
                                </span>
                              </div>
                            ))
                          ) : (
                            <p className="text-[10px] text-slate-400 italic text-center py-3">Sem pacientes</p>
                          )}
                        </div>
                      </div>

                    </div>
                  </div>
                );
              })}
            </div>

            {/* RESUMO GERAL CONSOLIDADO (EXIBIDO NA VISÃO GLOBAL DE TODOS OS POSTOS) */}
            {selectedPosto === 'all' && (
              <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                    <i className="fas fa-th-large text-indigo-600"></i>
                    Resumo Geral Consolidado (Todos os Postos) • Dia {selectedDay}
                  </h3>
                  <p className="text-xs font-bold text-slate-400 mt-0.5">
                    Totalização geral de pacientes por suporte respiratório e ar ambiente no hospital.
                  </p>
                </div>

                {/* Grid das 5 Categorias Consolidadas */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                  
                  {/* 1. TOT (Invasiva) */}
                  <div className="bg-white dark:bg-slate-900 rounded-3xl border-2 border-rose-500/20 p-4 shadow-sm flex flex-col">
                    <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center font-bold text-xs">
                          <i className="fas fa-procedures"></i>
                        </div>
                        <div>
                          <h4 className="text-xs font-black text-rose-600 uppercase">TOT (Invasiva)</h4>
                          <p className="text-[9px] text-slate-400 font-bold">Intubados em VM</p>
                        </div>
                      </div>
                      <span className="px-2.5 py-0.5 bg-rose-50 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 rounded-full text-xs font-black">
                        {filteredTot.length}
                      </span>
                    </div>

                    <div className="space-y-2 flex-1 overflow-y-auto max-h-[300px]">
                      {filteredTot.length > 0 ? (
                        filteredTot.map((p: any, idx: number) => (
                          <div key={idx} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/50 flex items-center justify-between">
                            <div>
                              <p className="text-xs font-black text-slate-800 dark:text-slate-100 uppercase">{p.patient}</p>
                              <p className="text-[10px] font-bold text-rose-600 dark:text-rose-400 mt-0.5">Posto {p.posto || 'N/I'} • Leito {p.leito || 'N/I'}</p>
                            </div>
                            <span className="w-5 h-5 rounded-full bg-rose-100 text-rose-700 font-black text-[9px] flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                          </div>
                        ))
                      ) : (
                        <div className="text-center py-6 text-slate-400 text-xs italic">Nenhum paciente.</div>
                      )}
                    </div>
                  </div>

                  {/* 2. TQT / VM */}
                  <div className="bg-white dark:bg-slate-900 rounded-3xl border-2 border-amber-500/20 p-4 shadow-sm flex flex-col">
                    <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center font-bold text-xs">
                          <i className="fas fa-lungs"></i>
                        </div>
                        <div>
                          <h4 className="text-xs font-black text-amber-600 uppercase">TQT / VM</h4>
                          <p className="text-[9px] text-slate-400 font-bold">Traqueostomia em VM</p>
                        </div>
                      </div>
                      <span className="px-2.5 py-0.5 bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 rounded-full text-xs font-black">
                        {filteredTqtVm.length}
                      </span>
                    </div>

                    <div className="space-y-2 flex-1 overflow-y-auto max-h-[300px]">
                      {filteredTqtVm.length > 0 ? (
                        filteredTqtVm.map((p: any, idx: number) => (
                          <div key={idx} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/50 flex items-center justify-between">
                            <div>
                              <p className="text-xs font-black text-slate-800 dark:text-slate-100 uppercase">{p.patient}</p>
                              <p className="text-[10px] font-bold text-amber-600 dark:text-amber-400 mt-0.5">Posto {p.posto || 'N/I'} • Leito {p.leito || 'N/I'}</p>
                            </div>
                            <span className="w-5 h-5 rounded-full bg-amber-100 text-amber-700 font-black text-[9px] flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                          </div>
                        ))
                      ) : (
                        <div className="text-center py-6 text-slate-400 text-xs italic">Nenhum paciente.</div>
                      )}
                    </div>
                  </div>

                  {/* 3. TQT / AR AMBIENTE */}
                  <div className="bg-white dark:bg-slate-900 rounded-3xl border-2 border-teal-500/20 p-4 shadow-sm flex flex-col">
                    <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-teal-100 text-teal-600 flex items-center justify-center font-bold text-xs">
                          <i className="fas fa-leaf"></i>
                        </div>
                        <div>
                          <h4 className="text-xs font-black text-teal-600 uppercase">TQT / Ar Amb.</h4>
                          <p className="text-[9px] text-slate-400 font-bold">Traqueostomia em Ar</p>
                        </div>
                      </div>
                      <span className="px-2.5 py-0.5 bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300 rounded-full text-xs font-black">
                        {filteredTqtAr.length}
                      </span>
                    </div>

                    <div className="space-y-2 flex-1 overflow-y-auto max-h-[300px]">
                      {filteredTqtAr.length > 0 ? (
                        filteredTqtAr.map((p: any, idx: number) => (
                          <div key={idx} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/50 flex items-center justify-between">
                            <div>
                              <p className="text-xs font-black text-slate-800 dark:text-slate-100 uppercase">{p.patient}</p>
                              <p className="text-[10px] font-bold text-teal-600 dark:text-teal-400 mt-0.5">Posto {p.posto || 'N/I'} • Leito {p.leito || 'N/I'}</p>
                            </div>
                            <span className="w-5 h-5 rounded-full bg-teal-100 text-teal-700 font-black text-[9px] flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                          </div>
                        ))
                      ) : (
                        <div className="text-center py-6 text-slate-400 text-xs italic">Nenhum paciente.</div>
                      )}
                    </div>
                  </div>

                  {/* 4. OXIGÊNIO SUPLEMENTAR */}
                  <div className="bg-white dark:bg-slate-900 rounded-3xl border-2 border-blue-500/20 p-4 shadow-sm flex flex-col">
                    <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-xs">
                          <i className="fas fa-wind"></i>
                        </div>
                        <div>
                          <h4 className="text-xs font-black text-blue-600 uppercase">Oxigênio</h4>
                          <p className="text-[9px] text-slate-400 font-bold">Oxigenoterapia</p>
                        </div>
                      </div>
                      <span className="px-2.5 py-0.5 bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded-full text-xs font-black">
                        {filteredO2.length}
                      </span>
                    </div>

                    <div className="space-y-2 flex-1 overflow-y-auto max-h-[300px]">
                      {filteredO2.length > 0 ? (
                        filteredO2.map((p: any, idx: number) => (
                          <div key={idx} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/50 flex items-center justify-between">
                            <div>
                              <p className="text-xs font-black text-slate-800 dark:text-slate-100 uppercase">{p.patient}</p>
                              <p className="text-[10px] font-bold text-blue-600 dark:text-blue-400 mt-0.5">Posto {p.posto || 'N/I'} • Leito {p.leito || 'N/I'}</p>
                            </div>
                            <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 font-black text-[9px] flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                          </div>
                        ))
                      ) : (
                        <div className="text-center py-6 text-slate-400 text-xs italic">Nenhum paciente.</div>
                      )}
                    </div>
                  </div>

                  {/* 5. AR AMBIENTE CONSOLIDADO */}
                  <div className="bg-white dark:bg-slate-900 rounded-3xl border-2 border-emerald-500/20 p-4 shadow-sm flex flex-col">
                    <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold text-xs">
                          <i className="fas fa-sun"></i>
                        </div>
                        <div>
                          <h4 className="text-xs font-black text-emerald-600 uppercase">Ar Ambiente</h4>
                          <p className="text-[9px] text-slate-400 font-bold">Sem suporte invasivo/O2</p>
                        </div>
                      </div>
                      <span className="px-2.5 py-0.5 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 rounded-full text-xs font-black">
                        {filteredArAmbiente.length}
                      </span>
                    </div>

                    <div className="space-y-2 flex-1 overflow-y-auto max-h-[300px]">
                      {filteredArAmbiente.length > 0 ? (
                        filteredArAmbiente.map((p: any, idx: number) => (
                          <div key={idx} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/50 flex items-center justify-between">
                            <div>
                              <p className="text-xs font-black text-slate-800 dark:text-slate-100 uppercase">{p.patient}</p>
                              <p className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">Posto {p.posto || 'N/I'} • Leito {p.leito || 'N/I'}</p>
                            </div>
                            <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 font-black text-[9px] flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                          </div>
                        ))
                      ) : (
                        <div className="text-center py-6 text-slate-400 text-xs italic">Nenhum paciente.</div>
                      )}
                    </div>
                  </div>

                </div>
              </div>
            )}
          </>
        )}

        {/* ========================================================================= */}
        {/* MODO 2: VISUALIZAÇÃO DE TODOS OS PACIENTES NO MÊS (COM NO SETOR / ALTA / ÓBITO) */}
        {/* ========================================================================= */}
        {periodMode === 'month' && (
          <div className="space-y-5 animate-fadeIn">
            
            {/* CARDS DE RESUMO DO MÊS: TOTAL, NO SETOR, ALTAS, ÓBITOS, AR AMBIENTE */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3 print:hidden">
              
              {/* TOTAL NO MÊS */}
              <div className="p-3.5 bg-slate-900 text-white rounded-2xl shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-black uppercase text-slate-400">Total no Mês</p>
                  <p className="text-2xl font-black text-white">{monthStatsSummary.total}</p>
                  <p className="text-[9px] text-slate-400 font-bold mt-0.5">{selectedPosto === 'all' ? 'Hospital Inteiro' : `Posto ${selectedPosto}`}</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-slate-300">
                  <i className="fas fa-users text-lg"></i>
                </div>
              </div>

              {/* AINDA NO SETOR */}
              <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/25 border border-emerald-200/60 dark:border-emerald-800/40 rounded-2xl flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-black uppercase text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span> No Setor
                  </p>
                  <p className="text-2xl font-black text-emerald-800 dark:text-emerald-200">{monthStatsSummary.noSetor}</p>
                  <p className="text-[9px] text-emerald-600 dark:text-emerald-400 font-bold mt-0.5">Ativos / Internados</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center text-emerald-600 dark:text-emerald-300">
                  <i className="fas fa-bed text-lg"></i>
                </div>
              </div>

              {/* ALTAS */}
              <div className="p-3.5 bg-blue-50 dark:bg-blue-950/25 border border-blue-200/60 dark:border-blue-800/40 rounded-2xl flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-black uppercase text-blue-700 dark:text-blue-400">Altas no Mês</p>
                  <p className="text-2xl font-black text-blue-800 dark:text-blue-200">{monthStatsSummary.alta}</p>
                  <p className="text-[9px] text-blue-600 dark:text-blue-400 font-bold mt-0.5">Desfecho de Alta</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center text-blue-600 dark:text-blue-300">
                  <i className="fas fa-sign-out-alt text-lg"></i>
                </div>
              </div>

              {/* ÓBITOS */}
              <div className="p-3.5 bg-rose-50 dark:bg-rose-950/25 border border-rose-200/60 dark:border-rose-800/40 rounded-2xl flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-black uppercase text-rose-700 dark:text-rose-400">Óbitos no Mês</p>
                  <p className="text-2xl font-black text-rose-800 dark:text-rose-200">{monthStatsSummary.obito}</p>
                  <p className="text-[9px] text-rose-600 dark:text-rose-400 font-bold mt-0.5">Desfecho de Óbito</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-900/40 flex items-center justify-center text-rose-600 dark:text-rose-300">
                  <i className="fas fa-cross text-lg"></i>
                </div>
              </div>

              {/* EM AR AMBIENTE */}
              <div className="p-3.5 bg-teal-50 dark:bg-teal-950/25 border border-teal-200/60 dark:border-teal-800/40 rounded-2xl flex items-center justify-between col-span-2 sm:col-span-1">
                <div>
                  <p className="text-[10px] font-black uppercase text-teal-700 dark:text-teal-400">Ar Ambiente</p>
                  <p className="text-2xl font-black text-teal-800 dark:text-teal-200">{monthStatsSummary.arAmb}</p>
                  <p className="text-[9px] text-teal-600 dark:text-teal-400 font-bold mt-0.5">Respiração Livre</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-teal-100 dark:bg-teal-900/40 flex items-center justify-center text-teal-600 dark:text-teal-300">
                  <i className="fas fa-sun text-lg"></i>
                </div>
              </div>

            </div>

            {/* SUB-BARRA: FILTRO DE STATUS (TODOS, NO SETOR, ALTA, ÓBITO) + BUSCA RÁPIDA */}
            <div className="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shadow-sm print:hidden">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mr-1 hidden sm:inline">
                  Status:
                </span>
                
                <button
                  type="button"
                  onClick={() => setMonthStatusFilter('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer ${
                    monthStatusFilter === 'all'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  <span>Todos</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-md bg-black/15">
                    {monthStatsSummary.total}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setMonthStatusFilter('no_setor')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer ${
                    monthStatusFilter === 'no_setor'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50'
                  }`}
                >
                  <i className="fas fa-bed text-[10px]"></i>
                  <span>No Setor</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-md bg-black/15">
                    {monthStatsSummary.noSetor}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setMonthStatusFilter('alta')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer ${
                    monthStatusFilter === 'alta'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-blue-700 dark:text-blue-400 hover:bg-blue-50'
                  }`}
                >
                  <i className="fas fa-sign-out-alt text-[10px]"></i>
                  <span>Altas</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-md bg-black/15">
                    {monthStatsSummary.alta}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setMonthStatusFilter('obito')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer ${
                    monthStatusFilter === 'obito'
                      ? 'bg-rose-600 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-rose-700 dark:text-rose-400 hover:bg-rose-50'
                  }`}
                >
                  <i className="fas fa-cross text-[10px]"></i>
                  <span>Óbitos</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-md bg-black/15">
                    {monthStatsSummary.obito}
                  </span>
                </button>
              </div>

              {/* BUSCADOR DE PACIENTES */}
              <div className="relative flex-1 max-w-xs min-w-[200px]">
                <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                <input 
                  type="text" 
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Buscar paciente ou leito..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-slate-100 dark:bg-slate-800 border-0 text-slate-800 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-indigo-500"
                />
                {searchQuery && (
                  <button 
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs cursor-pointer"
                  >
                    <i className="fas fa-times-circle"></i>
                  </button>
                )}
              </div>
            </div>

            {/* LISTA DE PACIENTES DO MÊS */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                    <i className="fas fa-list-alt text-indigo-600"></i>
                    Pacientes no Mês ({reportData?.periodLabel})
                  </h4>
                  <p className="text-xs font-bold text-slate-400 mt-0.5">
                    {selectedPosto === 'all' ? 'Todos os postos hospitalares' : `Posto ${selectedPosto}`} • Exibindo {filteredMonthPatients.length} de {monthStatsSummary.total} paciente(s)
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    Mês Completo
                  </span>
                </div>
              </div>

              {filteredMonthPatients.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {filteredMonthPatients.map((p: any) => {
                    const isNoSetor = p.status === 'No setor';
                    const isAlta = p.status === 'Alta';
                    const isObito = p.status === 'Óbito';
                    const isTransf = p.status === 'Transferência';

                    // Cores do suporte respiratório
                    let supportBadgeClass = 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
                    let supportIcon = 'fa-sun';
                    if (p.respiratoryCategory === 'TOT / IOT') {
                      supportBadgeClass = 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border-rose-200 dark:border-rose-800';
                      supportIcon = 'fa-procedures';
                    } else if (p.respiratoryCategory === 'TQT / VM') {
                      supportBadgeClass = 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border-amber-200 dark:border-amber-800';
                      supportIcon = 'fa-lungs';
                    } else if (p.respiratoryCategory === 'TQT / Ar Amb.') {
                      supportBadgeClass = 'bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300 border-teal-200 dark:border-teal-800';
                      supportIcon = 'fa-leaf';
                    } else if (p.respiratoryCategory === 'Oxigênio') {
                      supportBadgeClass = 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border-blue-200 dark:border-blue-800';
                      supportIcon = 'fa-wind';
                    }

                    return (
                      <div 
                        key={p.id}
                        className={`p-3.5 rounded-2xl border transition-all ${
                          isNoSetor 
                            ? 'bg-slate-50/70 dark:bg-slate-800/40 border-emerald-200 dark:border-emerald-800/60 shadow-xs'
                            : isObito
                              ? 'bg-rose-50/30 dark:bg-rose-950/15 border-rose-200 dark:border-rose-900/40'
                              : 'bg-white dark:bg-slate-800/70 border-slate-200 dark:border-slate-700/60'
                        }`}
                      >
                        {/* Linha superior: Nome e Status */}
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="min-w-0 flex-1">
                            <h5 className="font-black text-xs uppercase text-slate-900 dark:text-white truncate" title={p.patient}>
                              {p.patient}
                            </h5>
                            <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                              Posto {p.posto || 'N/I'} • Leito {p.leito || 'S/L'}
                            </p>
                          </div>

                          {/* BADGE DE STATUS: NO SETOR / ALTA / ÓBITO */}
                          {isNoSetor && (
                            <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700 flex items-center gap-1 shadow-xs">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                              No Setor
                            </span>
                          )}

                          {isAlta && (
                            <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-black bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-200 border border-blue-300 dark:border-blue-700 flex items-center gap-1">
                              <i className="fas fa-sign-out-alt text-[8px]"></i>
                              Alta
                            </span>
                          )}

                          {isObito && (
                            <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-200 border border-rose-300 dark:border-rose-700 flex items-center gap-1">
                              <i className="fas fa-cross text-[8px]"></i>
                              Óbito
                            </span>
                          )}

                          {isTransf && (
                            <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200 border border-amber-300 dark:border-amber-700 flex items-center gap-1">
                              <i className="fas fa-exchange-alt text-[8px]"></i>
                              Transferência
                            </span>
                          )}
                        </div>

                        {/* Linha inferior: Perfil Respiratório e Datas */}
                        <div className="flex items-center justify-between pt-2 border-t border-slate-200/50 dark:border-slate-700/50 text-[10px]">
                          {/* Suporte respiratório utilizado */}
                          <span className={`px-2 py-0.5 rounded-lg font-black border flex items-center gap-1 ${supportBadgeClass}`}>
                            <i className={`fas ${supportIcon} text-[9px]`}></i>
                            {p.respiratoryCategory || 'Ar Ambiente'}
                          </span>

                          {/* Data de desfecho ou internação */}
                          <span className="text-slate-500 dark:text-slate-400 font-bold">
                            {isNoSetor ? (
                              <span>{p.stayDays ? `${p.stayDays}d de internação` : 'Internado'}</span>
                            ) : p.outcomeDate ? (
                              <span>{isObito ? 'Óbito em: ' : 'Alta em: '}{new Date(p.outcomeDate).toLocaleDateString('pt-BR')}</span>
                            ) : (
                              <span>Desfecho registrado</span>
                            )}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-12 text-slate-400">
                  <i className="fas fa-user-slash text-2xl mb-2 opacity-50"></i>
                  <p className="text-xs font-bold">Nenhum paciente encontrado para os filtros selecionados.</p>
                </div>
              )}
            </div>

          </div>
        )}

        {/* RODAPÉ DO RELATÓRIO */}
        <div className="pt-6 border-t border-slate-200 dark:border-slate-800 text-center text-[10px] text-slate-400 font-bold uppercase tracking-widest print:mt-6">
          Sistema de Indicadores Clínicos UTI Pediátrica • Suporte Respiratório & Censo
        </div>

      </div>
    </div>,
    document.body
  );
};
