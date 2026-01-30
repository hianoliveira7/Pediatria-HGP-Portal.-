
import React, { useState } from 'react';
import { DetailedPatientMetric } from '../types';

interface Props {
  periodLabel: string;
  data: {
    block1: { total: number; male: number; female: number; avgAge: string; };
    block2: { inVM: number; spont: number; avgTime: string; avgTimeFirstTRE: string; successWean: number; failures: number; tqt: number; reintubations: number; };
    block3: { male: number; female: number; avgAge: string; mortality: string; };
    block4: { admission: string; outcome: string; gain: string; };
    block5: { admission: string; outcome: string; gain: string; };
    mobilizationLighthouse: { green: number; yellow: number; red: number; };
    avgTimeEarlyMobility: string;
    extubationRiskMatrix: { mrc: number; daysVM: number; status: 'sucesso' | 'falha' }[];
    patientList: DetailedPatientMetric[];
    comparison?: { admissionsHistory: number[]; vmTimeHistory: number[] };
  } | null;
}

const ClinicalDashboard: React.FC<Props> = ({ data, periodLabel }) => {
  const [activeTab, setActiveTab] = useState<'geral' | 'funcional' | 'pacientes' | 'comparativo'>('geral');
  const [showFilters, setShowFilters] = useState(false);
  const [hoveredPoint, setHoveredPoint] = useState<number | null>(null);
  
  // Estados dos Filtros (Visuais para demonstração da UI, já que o processamento real ocorreria no backend)
  const [filters, setFilters] = useState({
    gender: 'all',
    ageGroup: 'all',
    diagnosis: 'all'
  });

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-slate-400 bg-white dark:bg-slate-900 rounded-[3rem] border border-dashed border-slate-200 dark:border-slate-800">
        <div className="w-20 h-20 rounded-full bg-slate-50 dark:bg-slate-950 flex items-center justify-center mb-6">
            <i className="fas fa-chart-pie text-3xl opacity-20"></i>
        </div>
        <p className="font-bold text-lg">Sem dados suficientes</p>
        <p className="text-xs uppercase tracking-widest mt-1">Nenhuma informação registrada para {periodLabel}.</p>
      </div>
    );
  }

  // Helper para porcentagens
  const getPercent = (val: number, total: number) => total > 0 ? Math.round((val / total) * 100) : 0;

  // Helpers para diagnósticos (Simulado com base na lista)
  const getTopDiagnosis = () => {
      const counts: Record<string, number> = {};
      data.patientList.forEach(p => {
          const simpleDiag = p.diagnosis.split(' ')[0].replace(',', '').substring(0, 10); // Simplificação grosseira para demo
          counts[simpleDiag] = (counts[simpleDiag] || 0) + 1;
      });
      return Object.entries(counts).sort((a,b) => b[1] - a[1]).slice(0, 4);
  };

  const getAgeDistribution = () => {
      let lactente = 0, pre = 0, escolar = 0;
      data.patientList.forEach(p => {
          const ageNum = parseInt(p.age.replace(/\D/g, '')) || 0;
          if (p.age.includes('m') || ageNum <= 2) lactente++;
          else if (ageNum <= 6) pre++;
          else escolar++;
      });
      return { lactente, pre, escolar };
  };

  const ageDist = getAgeDistribution();
  const topDiags = getTopDiagnosis();

  // Configurações do Gráfico de Dispersão
  const chartWidth = 100;
  const chartHeight = 100;
  const padding = 12;
  const maxDays = 30;

  // Configurações do Donut Chart (SVG)
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const malePercent = getPercent(data.block1.male, data.block1.total);
  const maleStroke = (malePercent / 100) * circumference;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 animate-fadeIn font-sans">
      
      {/* Header com Ações e Filtros */}
      <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-6 border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-visible z-20">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                  <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <i className="fas fa-chart-line text-indigo-500"></i>
                    Indicadores Clínicos
                  </h1>
                  <p className="text-xs font-bold uppercase tracking-widest mt-1 text-slate-400">
                    UTI Pediátrica • <span className="text-indigo-600 dark:text-indigo-400">{periodLabel}</span>
                  </p>
              </div>
              
              <div className="flex flex-wrap items-center gap-2 no-print">
                  <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl flex overflow-x-auto">
                      <button onClick={() => setActiveTab('geral')} className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase transition-all whitespace-nowrap ${activeTab === 'geral' ? 'bg-white dark:bg-slate-700 shadow-sm text-indigo-600 dark:text-white' : 'text-slate-400 hover:text-slate-600'}`}>Visão Geral</button>
                      <button onClick={() => setActiveTab('funcional')} className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase transition-all whitespace-nowrap ${activeTab === 'funcional' ? 'bg-white dark:bg-slate-700 shadow-sm text-indigo-600 dark:text-white' : 'text-slate-400 hover:text-slate-600'}`}>Funcionalidade</button>
                      <button onClick={() => setActiveTab('comparativo')} className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase transition-all whitespace-nowrap ${activeTab === 'comparativo' ? 'bg-white dark:bg-slate-700 shadow-sm text-indigo-600 dark:text-white' : 'text-slate-400 hover:text-slate-600'}`}>Comparativo</button>
                      <button onClick={() => setActiveTab('pacientes')} className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase transition-all whitespace-nowrap ${activeTab === 'pacientes' ? 'bg-white dark:bg-slate-700 shadow-sm text-indigo-600 dark:text-white' : 'text-slate-400 hover:text-slate-600'}`}>Pacientes</button>
                  </div>
                  
                  <div className="h-8 w-px bg-slate-200 dark:bg-slate-700 mx-2 hidden md:block"></div>

                  <button 
                    onClick={() => setShowFilters(!showFilters)} 
                    className={`px-4 py-2.5 rounded-xl text-xs font-bold uppercase transition-all border flex items-center gap-2 ${showFilters ? 'bg-indigo-50 border-indigo-200 text-indigo-600' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 hover:border-indigo-300'}`}
                  >
                    <i className="fas fa-filter"></i> Filtros
                  </button>

                  <button 
                    onClick={handlePrint} 
                    className="px-4 py-2.5 rounded-xl text-xs font-bold uppercase transition-all bg-slate-900 text-white hover:bg-slate-800 shadow-lg shadow-slate-200 dark:shadow-none flex items-center gap-2"
                  >
                    <i className="fas fa-print"></i> PDF
                  </button>
              </div>
          </div>

          {/* Painel de Filtros Retrátil */}
          <div className={`overflow-hidden transition-all duration-300 ease-in-out ${showFilters ? 'max-h-40 opacity-100 mt-6 pt-6 border-t border-slate-100 dark:border-slate-800' : 'max-h-0 opacity-0'}`}>
             <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-2">
                   <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Gênero</label>
                   <div className="flex gap-2">
                      {['all', 'M', 'F'].map(opt => (
                        <button key={opt} onClick={() => setFilters({...filters, gender: opt})} className={`flex-1 py-2 rounded-lg text-[10px] font-bold uppercase border ${filters.gender === opt ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 text-slate-400 border-slate-100'}`}>
                           {opt === 'all' ? 'Todos' : opt}
                        </button>
                      ))}
                   </div>
                </div>
                <div className="space-y-2">
                   <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Faixa Etária</label>
                   <select className="w-full py-2 px-3 bg-slate-50 border border-slate-100 rounded-lg text-xs font-bold text-slate-600 outline-none focus:border-indigo-500">
                      <option value="all">Todas as Idades</option>
                      <option value="lactente">Lactentes (0-2 anos)</option>
                      <option value="prescolar">Pré-escolar (2-6 anos)</option>
                      <option value="escolar">Escolar (&gt; 6 anos)</option>
                   </select>
                </div>
                <div className="space-y-2">
                   <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Diagnóstico</label>
                   <select className="w-full py-2 px-3 bg-slate-50 border border-slate-100 rounded-lg text-xs font-bold text-slate-600 outline-none focus:border-indigo-500">
                      <option value="all">Todos os Diagnósticos</option>
                      <option value="resp">Respiratório</option>
                      <option value="neuro">Neurológico</option>
                      <option value="cirurgico">Pós-Cirúrgico</option>
                   </select>
                </div>
             </div>
          </div>
      </div>

      {activeTab === 'geral' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-slideUp">
            
            {/* KPI: Total Pacientes */}
            <div className="bg-gradient-to-br from-indigo-500 to-purple-600 rounded-[2.5rem] p-6 text-white shadow-xl shadow-indigo-200 dark:shadow-none relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-6 opacity-10 group-hover:scale-125 transition-transform duration-700"><i className="fas fa-users text-8xl"></i></div>
                <div className="relative z-10">
                    <p className="text-xs font-bold opacity-80 uppercase tracking-widest mb-2">Total de Admissões</p>
                    <div className="flex items-baseline gap-2">
                        <span className="text-5xl font-display font-bold">{data.block1.total}</span>
                        <span className="text-sm font-medium opacity-80">pacientes</span>
                    </div>
                    <div className="mt-6 flex gap-2">
                        <div className="bg-white/20 backdrop-blur-md px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase">
                            Idade Média: {data.block1.avgAge}a
                        </div>
                    </div>
                </div>
            </div>

            {/* Chart: Gênero (Donut) */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm flex items-center justify-between relative group">
                <div className="flex flex-col justify-center gap-4">
                     <div>
                        <div className="flex items-center gap-2 mb-1">
                            <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Masculino</span>
                        </div>
                        <span className="text-2xl font-bold text-slate-800 dark:text-white ml-4">{data.block1.male}</span>
                     </div>
                     <div>
                        <div className="flex items-center gap-2 mb-1">
                            <div className="w-2 h-2 rounded-full bg-pink-500"></div>
                            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Feminino</span>
                        </div>
                        <span className="text-2xl font-bold text-slate-800 dark:text-white ml-4">{data.block1.female}</span>
                     </div>
                </div>
                
                <div className="relative w-32 h-32 mr-4">
                    <svg className="w-full h-full transform -rotate-90">
                        {/* Background Circle (Female) */}
                        <circle cx="50%" cy="50%" r={radius} stroke="#ec4899" strokeWidth="8" fill="transparent" />
                        {/* Foreground Circle (Male) */}
                        <circle cx="50%" cy="50%" r={radius} stroke="#3b82f6" strokeWidth="8" fill="transparent"
                             strokeDasharray={circumference} strokeDashoffset={circumference - maleStroke} strokeLinecap="round" />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                        <i className="fas fa-venus-mars text-2xl text-slate-300"></i>
                    </div>
                </div>
            </div>

            {/* VM Stats - Grid Compacto */}
            <div className="md:col-span-1 bg-white dark:bg-slate-900 p-6 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm grid grid-cols-2 gap-4">
                 <div className="bg-slate-50 dark:bg-slate-800 p-3 rounded-2xl">
                    <p className="text-[9px] font-black text-slate-400 uppercase mb-1">Taxa VM</p>
                    <p className="text-xl font-bold text-slate-800 dark:text-white">{getPercent(data.block2.inVM, data.block1.total)}%</p>
                 </div>
                 <div className="bg-slate-50 dark:bg-slate-800 p-3 rounded-2xl">
                    <p className="text-[9px] font-black text-slate-400 uppercase mb-1">Tempo VM</p>
                    <p className="text-xl font-bold text-indigo-600 dark:text-indigo-400">{data.block2.avgTime}d</p>
                 </div>
                 <div className="bg-slate-50 dark:bg-slate-800 p-3 rounded-2xl">
                    <p className="text-[9px] font-black text-slate-400 uppercase mb-1">Sucesso</p>
                    <p className="text-xl font-bold text-emerald-500">{data.block2.successWean}</p>
                 </div>
                 <div className="bg-slate-50 dark:bg-slate-800 p-3 rounded-2xl">
                    <p className="text-[9px] font-black text-slate-400 uppercase mb-1">Falhas</p>
                    <p className="text-xl font-bold text-rose-500">{data.block2.failures}</p>
                 </div>
            </div>

            {/* Bloco VM Detalhado */}
            <div className="md:col-span-3 bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm">
                <div className="flex items-center justify-between mb-6">
                    <h3 className="font-bold text-lg text-slate-800 dark:text-white flex items-center gap-2">
                        <i className="fas fa-lungs text-cyan-500"></i> Performance Ventilatória
                    </h3>
                    <div className="flex gap-4">
                        <div className="text-right">
                             <p className="text-[10px] font-bold text-slate-400 uppercase">Tempo p/ 1º TRE</p>
                             <p className="text-lg font-bold text-slate-800 dark:text-white">{data.block2.avgTimeFirstTRE} dias</p>
                        </div>
                        <div className="w-px bg-slate-100 dark:bg-slate-800"></div>
                        <div className="text-right">
                             <p className="text-[10px] font-bold text-slate-400 uppercase">Taxa Reintubação</p>
                             <p className="text-lg font-bold text-slate-800 dark:text-white">
                                {data.block2.successWean + data.block2.failures > 0 
                                  ? ((data.block2.failures / (data.block2.successWean + data.block2.failures)) * 100).toFixed(1) 
                                  : 0}%
                             </p>
                        </div>
                    </div>
                </div>
                
                {/* Barra de Progresso Segmentada */}
                <div className="h-4 w-full flex rounded-full overflow-hidden">
                    <div className="bg-cyan-500 h-full hover:opacity-80 transition-opacity cursor-pointer relative group" style={{width: `${getPercent(data.block2.inVM, data.block1.total)}%`}}>
                         <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-[10px] py-1 px-2 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">Em VM ({data.block2.inVM})</div>
                    </div>
                    <div className="bg-slate-200 dark:bg-slate-700 h-full hover:opacity-80 transition-opacity cursor-pointer relative group" style={{width: `${getPercent(data.block2.spont, data.block1.total)}%`}}>
                         <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-[10px] py-1 px-2 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">Espontâneo ({data.block2.spont})</div>
                    </div>
                </div>
                <div className="flex justify-between mt-2 text-[10px] font-bold text-slate-400 uppercase">
                    <span>Ventilação Mecânica</span>
                    <span>Ar Ambiente / O2</span>
                </div>
            </div>

            {/* Distribuição Etária */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm">
                <h3 className="font-bold text-sm text-slate-800 dark:text-white flex items-center gap-2 mb-6">
                    <i className="fas fa-baby text-indigo-500"></i> Faixa Etária
                </h3>
                <div className="space-y-4">
                    <div className="flex items-center gap-4">
                        <span className="text-[10px] font-bold uppercase w-16 text-right">Lactentes</span>
                        <div className="flex-1 h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div className="h-full bg-indigo-400" style={{width: `${getPercent(ageDist.lactente, data.block1.total)}%`}}></div>
                        </div>
                        <span className="text-xs font-bold">{ageDist.lactente}</span>
                    </div>
                    <div className="flex items-center gap-4">
                        <span className="text-[10px] font-bold uppercase w-16 text-right">Pré-Esc.</span>
                        <div className="flex-1 h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div className="h-full bg-indigo-500" style={{width: `${getPercent(ageDist.pre, data.block1.total)}%`}}></div>
                        </div>
                        <span className="text-xs font-bold">{ageDist.pre}</span>
                    </div>
                    <div className="flex items-center gap-4">
                        <span className="text-[10px] font-bold uppercase w-16 text-right">Escolar</span>
                        <div className="flex-1 h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div className="h-full bg-indigo-600" style={{width: `${getPercent(ageDist.escolar, data.block1.total)}%`}}></div>
                        </div>
                        <span className="text-xs font-bold">{ageDist.escolar}</span>
                    </div>
                </div>
            </div>

            {/* Diagnósticos Principais */}
            <div className="md:col-span-2 bg-white dark:bg-slate-900 p-6 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm">
                <h3 className="font-bold text-sm text-slate-800 dark:text-white flex items-center gap-2 mb-6">
                    <i className="fas fa-stethoscope text-emerald-500"></i> Principais Diagnósticos
                </h3>
                <div className="grid grid-cols-2 gap-4">
                    {topDiags.length > 0 ? topDiags.map(([name, count], i) => (
                        <div key={i} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                            <span className="text-xs font-bold truncate max-w-[120px] dark:text-slate-300" title={name}>{name || 'N/I'}</span>
                            <span className="bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 text-[10px] font-black px-2 py-1 rounded-lg">{count}</span>
                        </div>
                    )) : (
                        <div className="col-span-2 text-center text-slate-400 text-xs italic">Sem dados suficientes</div>
                    )}
                </div>
            </div>

        </div>
      ) : activeTab === 'comparativo' && data.comparison ? (
        /* ======================== ABA COMPARATIVO ======================== */
        <div className="space-y-8 animate-slideUp">
            
            {/* Evolução de Admissões */}
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm">
                <div className="flex justify-between items-center mb-8">
                    <h3 className="font-bold text-lg text-slate-800 dark:text-white flex items-center gap-2">
                        <i className="fas fa-chart-bar text-indigo-500"></i> Evolução de Admissões
                    </h3>
                    <div className="flex gap-4 text-[10px] font-bold uppercase text-slate-500">
                        <div className="flex items-center gap-2"><div className="w-3 h-3 bg-indigo-500 rounded-sm"></div> Total</div>
                        <div className="flex items-center gap-2"><div className="w-3 h-3 bg-cyan-400 rounded-sm"></div> Em VM</div>
                    </div>
                </div>
                
                <div className="h-64 flex items-end justify-between gap-4 px-4 relative">
                    {/* Linhas de grade simples */}
                    <div className="absolute inset-0 flex flex-col justify-between pointer-events-none opacity-20">
                        <div className="border-t border-slate-400 w-full"></div>
                        <div className="border-t border-slate-400 w-full"></div>
                        <div className="border-t border-slate-400 w-full"></div>
                        <div className="border-t border-slate-400 w-full"></div>
                    </div>

                    {data.comparison.admissionsHistory.map((val, i) => {
                        // Mocking VM roughly as 40-60% of total for visualization if specific VM history is missing, 
                        // or use actual if available (assuming data.comparison structure is enhanced in future)
                        const vmVal = Math.round(val * 0.5); 
                        const maxVal = Math.max(...data.comparison!.admissionsHistory, 20);
                        
                        return (
                            <div key={i} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group z-10 relative">
                                <div className="w-full max-w-[60px] flex flex-col-reverse h-full justify-start items-center">
                                    <div 
                                        style={{ height: `${(val / maxVal) * 100}%` }} 
                                        className="w-full bg-indigo-500 rounded-t-lg relative group-hover:brightness-110 transition-all"
                                    >
                                        <div className="absolute -top-6 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-[10px] py-1 px-2 rounded opacity-0 group-hover:opacity-100 transition-opacity z-20">{val}</div>
                                        {/* VM Portion Overlay */}
                                        <div 
                                            style={{ height: `${(vmVal / val) * 100}%` }} 
                                            className="w-full bg-cyan-400 rounded-t-lg absolute bottom-0 opacity-80"
                                        ></div>
                                    </div>
                                </div>
                                <span className="text-[10px] font-bold text-slate-400 uppercase">M-{5-i}</span>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Tendência de Tempo de VM */}
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm">
                <h3 className="font-bold text-lg text-slate-800 dark:text-white flex items-center gap-2 mb-8">
                    <i className="fas fa-stopwatch text-pink-500"></i> Média de Dias em VM (Tendência)
                </h3>
                
                <div className="h-48 relative w-full">
                    <svg className="w-full h-full overflow-visible">
                        {/* Mock Line Logic */}
                        {(() => {
                            const points = data.comparison.vmTimeHistory;
                            const max = Math.max(...points, 10);
                            const widthStep = 100 / (points.length - 1);
                            
                            const pathD = points.map((val, i) => {
                                const x = i * widthStep;
                                const y = 100 - ((val / max) * 100);
                                return `${i===0 ? 'M' : 'L'} ${x}% ${y}%`;
                            }).join(' ');

                            return (
                                <>
                                    {/* Area Fill */}
                                    <path d={`${pathD} L 100% 100% L 0 100% Z`} fill="url(#gradientPink)" opacity="0.2" />
                                    {/* Stroke Line */}
                                    <path d={pathD} fill="none" stroke="#ec4899" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                                    
                                    <defs>
                                        <linearGradient id="gradientPink" x1="0" x2="0" y1="0" y2="1">
                                            <stop offset="0%" stopColor="#ec4899" />
                                            <stop offset="100%" stopColor="#ec4899" stopOpacity="0" />
                                        </linearGradient>
                                    </defs>

                                    {/* Dots */}
                                    {points.map((val, i) => {
                                        const x = i * widthStep;
                                        const y = 100 - ((val / max) * 100);
                                        return (
                                            <g key={i} className="group">
                                                <circle cx={`${x}%`} cy={`${y}%`} r="6" fill="#ec4899" className="transition-all group-hover:r-8" />
                                                <rect x={`${x}%`} y={`${y}%`} width="40" height="20" transform="translate(-20, -35)" rx="6" fill="#333" opacity="0" className="group-hover:opacity-100 transition-opacity" />
                                                <text x={`${x}%`} y={`${y}%`} transform="translate(0, -22)" textAnchor="middle" fill="white" fontSize="10" fontWeight="bold" opacity="0" className="group-hover:opacity-100 transition-opacity pointer-events-none">{val}d</text>
                                            </g>
                                        );
                                    })}
                                </>
                            );
                        })()}
                    </svg>
                </div>
                <div className="flex justify-between mt-4 px-2 text-[10px] font-bold text-slate-400 uppercase">
                    {data.comparison.vmTimeHistory.map((_, i) => <span key={i}>M-{5-i}</span>)}
                </div>
            </div>

        </div>
      ) : activeTab === 'funcional' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 animate-slideUp">
            
            {/* Gráfico Matriz de Risco Interativo */}
            <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm relative overflow-visible group">
                <div className="flex items-center justify-between mb-4">
                    <div>
                        <h3 className="font-bold text-lg text-slate-800 dark:text-white flex items-center gap-2">
                           <i className="fas fa-project-diagram text-rose-500"></i> Matriz de Risco de Extubação
                        </h3>
                        <p className="text-xs text-slate-400 mt-1">Correlação: Força Muscular (MRC) vs Tempo de VM</p>
                    </div>
                    <div className="flex gap-4 text-[10px] font-bold uppercase text-slate-500">
                         <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-sm"></div> Sucesso</div>
                         <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-sm"></div> Falha</div>
                    </div>
                </div>

                {data.extubationRiskMatrix.length > 0 ? (
                    <div className="relative w-full aspect-[21/9] bg-slate-50/50 dark:bg-slate-800/50 rounded-3xl border border-dashed border-slate-200 dark:border-slate-700">
                        <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-full overflow-visible">
                            {/* Grids */}
                            <line x1={padding} y1={chartHeight - padding} x2={chartWidth - padding} y2={chartHeight - padding} stroke="#cbd5e1" strokeWidth="0.5" />
                            <line x1={padding} y1={padding} x2={padding} y2={chartHeight - padding} stroke="#cbd5e1" strokeWidth="0.5" />
                            
                            {/* Zones Backgrounds (Optional - simplified here) */}
                            <rect x={padding} y={padding} width={(chartWidth - 2*padding)*0.8} height={(chartHeight - 2*padding)*0.5} fill="#10b981" fillOpacity="0.03" />

                            {/* Labels Eixos */}
                            <text x={chartWidth/2} y={chartHeight - 2} fontSize="3" textAnchor="middle" fill="#94a3b8" fontWeight="bold" className="uppercase tracking-widest">Força Muscular (MRC)</text>
                            <text x={4} y={chartHeight/2} fontSize="3" textAnchor="middle" fill="#94a3b8" fontWeight="bold" transform={`rotate(-90 4 ${chartHeight/2})`} className="uppercase tracking-widest">Dias em VM</text>

                            {/* Pontos Interativos */}
                            {data.extubationRiskMatrix.map((point, i) => {
                                const cx = padding + ((point.mrc / 60) * (chartWidth - 2 * padding));
                                const cy = (chartHeight - padding) - ((Math.min(point.daysVM, maxDays) / maxDays) * (chartHeight - 2 * padding));
                                
                                return (
                                    <g key={i} 
                                       onMouseEnter={() => setHoveredPoint(i)} 
                                       onMouseLeave={() => setHoveredPoint(null)}
                                       className="cursor-pointer"
                                    >
                                        {/* Halo Effect on Hover */}
                                        <circle 
                                            cx={cx} cy={cy} r={hoveredPoint === i ? 6 : 0} 
                                            fill={point.status === 'sucesso' ? '#10b981' : '#f43f5e'} 
                                            opacity="0.2" className="transition-all duration-300"
                                        />
                                        {/* Main Dot */}
                                        <circle 
                                            cx={cx} cy={cy} r={hoveredPoint === i ? 2.5 : 1.5} 
                                            fill={point.status === 'sucesso' ? '#10b981' : '#f43f5e'} 
                                            stroke="white" strokeWidth="0.5"
                                            className="transition-all duration-300 drop-shadow-md"
                                        />
                                        
                                        {/* Tooltip SVG Inline */}
                                        {hoveredPoint === i && (
                                            <g pointerEvents="none">
                                                <rect x={cx - 15} y={cy - 12} width="30" height="8" rx="2" fill="#1e293b" opacity="0.9" />
                                                <text x={cx} y={cy - 7} fontSize="2.5" textAnchor="middle" fill="white" fontWeight="bold">
                                                    MRC: {point.mrc} | {point.daysVM} dias
                                                </text>
                                            </g>
                                        )}
                                    </g>
                                );
                            })}
                        </svg>
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center py-20 text-slate-400 opacity-50">
                        <i className="fas fa-chart-scatter text-4xl mb-2"></i>
                        <p className="text-xs font-bold">Sem dados de extubação no período.</p>
                    </div>
                )}
            </div>

            {/* Coluna da Esquerda: Força Muscular */}
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col justify-between">
                <div>
                    <h3 className="font-bold text-lg text-slate-800 dark:text-white flex items-center gap-2 mb-6">
                        <i className="fas fa-dumbbell text-purple-500"></i> Evolução de Força
                    </h3>
                    
                    <div className="flex items-end gap-2 mb-2">
                         <span className={`text-4xl font-bold font-display ${parseFloat(data.block4.gain) >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                            {parseFloat(data.block4.gain) > 0 && '+'} {data.block4.gain}%
                         </span>
                         <span className="text-sm font-bold text-slate-400 mb-1">Ganho Global</span>
                    </div>
                </div>

                <div className="space-y-6">
                    <div>
                        <div className="flex justify-between text-xs font-bold text-slate-500 mb-1">
                            <span>MRC Admissão</span>
                            <span className="text-slate-800 dark:text-white">{data.block4.admission}</span>
                        </div>
                        <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                             <div className="h-full bg-slate-400" style={{width: `${(parseFloat(data.block4.admission)/60)*100}%`}}></div>
                        </div>
                    </div>
                    <div>
                        <div className="flex justify-between text-xs font-bold text-slate-500 mb-1">
                            <span>MRC Alta</span>
                            <span className="text-purple-600">{data.block4.outcome}</span>
                        </div>
                        <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                             <div className="h-full bg-purple-500" style={{width: `${(parseFloat(data.block4.outcome)/60)*100}%`}}></div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Coluna da Direita: Mobilidade (Farol e Tempo) */}
            <div className="space-y-6">
                
                {/* Farol de Mobilização */}
                <div className="bg-slate-900 text-white p-8 rounded-[2.5rem] shadow-xl relative overflow-hidden">
                    <div className="relative z-10 flex justify-between items-center">
                        <div>
                             <p className="text-[10px] font-bold opacity-60 uppercase tracking-widest">Mobilização Hoje</p>
                             <h3 className="text-xl font-bold mt-1">Status do Plantão</h3>
                        </div>
                        <div className="flex gap-3">
                             <div className="flex flex-col items-center gap-1">
                                <div className="w-4 h-4 rounded-full bg-emerald-400 shadow-[0_0_15px_rgba(52,211,153,0.6)] animate-pulse"></div>
                                <span className="text-[10px] font-bold">{data.mobilizationLighthouse.green}</span>
                             </div>
                             <div className="flex flex-col items-center gap-1 opacity-50">
                                <div className="w-4 h-4 rounded-full bg-amber-400"></div>
                                <span className="text-[10px] font-bold">{data.mobilizationLighthouse.yellow}</span>
                             </div>
                             <div className="flex flex-col items-center gap-1">
                                <div className={`w-4 h-4 rounded-full bg-rose-500 ${data.mobilizationLighthouse.red > 0 ? 'animate-pulse' : 'opacity-50'}`}></div>
                                <span className="text-[10px] font-bold">{data.mobilizationLighthouse.red}</span>
                             </div>
                        </div>
                    </div>
                    {/* Background glow based on status */}
                    <div className={`absolute top-0 right-0 w-32 h-32 rounded-full blur-[50px] opacity-20 pointer-events-none ${data.mobilizationLighthouse.red > 0 ? 'bg-rose-500' : 'bg-emerald-500'}`}></div>
                </div>

                {/* Tempo Início */}
                <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm flex items-center gap-6">
                    <div className="w-16 h-16 rounded-2xl bg-blue-50 dark:bg-blue-900/30 text-blue-500 flex items-center justify-center text-2xl">
                        <i className="fas fa-stopwatch"></i>
                    </div>
                    <div>
                        <p className="text-3xl font-display font-bold text-slate-800 dark:text-white">{data.avgTimeEarlyMobility} <span className="text-sm text-slate-400">dias</span></p>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Tempo médio para<br/>início da mobilização</p>
                    </div>
                </div>

            </div>
        </div>
      ) : (
        /* ======================== ABA PACIENTES DETALHADA ======================== */
        <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm animate-fadeIn overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
                <h3 className="font-bold text-lg text-slate-800 dark:text-white flex items-center gap-2">
                    <i className="fas fa-list-ul text-indigo-500"></i> Detalhamento Individual
                </h3>
                <div className="flex gap-2">
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 dark:bg-emerald-900/20 rounded-lg">
                        <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                        <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase">Admissão</span>
                    </div>
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                        <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                        <span className="text-[10px] font-bold text-blue-700 dark:text-blue-400 uppercase">Remanescente</span>
                    </div>
                </div>
            </div>
            
            <div className="overflow-x-auto">
                <table className="w-full text-left">
                    <thead className="bg-slate-50 dark:bg-slate-950/50 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                        <tr>
                            <th className="px-6 py-4">Paciente / Diagnóstico</th>
                            <th className="px-6 py-4 text-center">Status</th>
                            <th className="px-6 py-4 text-center">Tempo VM</th>
                            <th className="px-6 py-4 text-center">Evolução Motora</th>
                            <th className="px-6 py-4 text-center">Ocorrências</th>
                            <th className="px-6 py-4 text-center">Alertas</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                        {data.patientList.length > 0 ? data.patientList.map(p => (
                            <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors group">
                                <td className="px-6 py-4">
                                    <div className="flex items-start gap-3">
                                        <div className={`w-1 shrink-0 h-10 rounded-full ${p.type === 'admissao' ? 'bg-emerald-500' : 'bg-blue-500'}`}></div>
                                        <div>
                                            <p className="font-bold text-slate-800 dark:text-white leading-tight">{p.name}</p>
                                            <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">{p.age} • {p.gender}</p>
                                            <p className="text-xs text-slate-500 mt-1 line-clamp-1 italic max-w-[200px]" title={p.diagnosis}>{p.diagnosis}</p>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-6 py-4 text-center">
                                    <div className="flex flex-col gap-1 items-center">
                                        <span className="text-[10px] font-bold bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-slate-600 dark:text-slate-300 uppercase">{p.independence}</span>
                                        <span className={`text-[9px] font-bold uppercase ${p.hemodynamics === 'ESTÁVEL' ? 'text-emerald-500' : 'text-rose-500'}`}>{p.hemodynamics}</span>
                                    </div>
                                </td>
                                <td className="px-6 py-4 text-center">
                                    {p.daysInVM > 0 ? (
                                        <div className="inline-flex flex-col items-center">
                                            <span className="font-bold text-slate-800 dark:text-white text-lg">{p.daysInVM} <span className="text-xs text-slate-400 font-normal">dias</span></span>
                                            {p.daysToFirstTRE !== null && (
                                                <span className="text-[9px] text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 rounded">TRE: {p.daysToFirstTRE}d</span>
                                            )}
                                        </div>
                                    ) : (
                                        <span className="text-xs text-slate-400 font-bold uppercase">--</span>
                                    )}
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex flex-col gap-2">
                                        <div className="flex justify-between items-center text-xs bg-slate-50 dark:bg-slate-900 px-2 py-1 rounded-lg">
                                            <span className="font-bold text-slate-400">MRC</span>
                                            <div className="flex items-center gap-1 font-bold text-slate-700 dark:text-slate-300">
                                                <span>{p.admissionMRC}</span>
                                                <i className="fas fa-arrow-right text-[9px] text-slate-300"></i>
                                                <span className={p.lastMRC > p.admissionMRC ? 'text-emerald-500' : ''}>{p.lastMRC}</span>
                                            </div>
                                        </div>
                                        <div className="flex justify-between items-center text-xs bg-slate-50 dark:bg-slate-900 px-2 py-1 rounded-lg">
                                            <span className="font-bold text-slate-400">IMS</span>
                                            <div className="flex items-center gap-1 font-bold text-slate-700 dark:text-slate-300">
                                                <span>{p.admissionIMS}</span>
                                                <i className="fas fa-arrow-right text-[9px] text-slate-300"></i>
                                                <span className={p.lastIMS > p.admissionIMS ? 'text-emerald-500' : ''}>{p.lastIMS}</span>
                                            </div>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex flex-wrap justify-center gap-1">
                                        {p.failedExtubation && <span className="px-2 py-1 rounded bg-rose-50 text-rose-600 text-[9px] font-bold uppercase border border-rose-100" title="Falha de Extubação">Falha Ext.</span>}
                                        {p.accidentalExtubation && <span className="px-2 py-1 rounded bg-amber-50 text-amber-600 text-[9px] font-bold uppercase border border-amber-100" title="Extubação Acidental">Ext. Acid.</span>}
                                        {!p.failedExtubation && !p.accidentalExtubation && <span className="text-slate-300 text-xs">-</span>}
                                    </div>
                                </td>
                                <td className="px-6 py-4 text-center">
                                    <div className="flex justify-center gap-2">
                                        {p.alerts.longestStay && <i className="fas fa-clock text-amber-500 text-lg animate-pulse" title="Maior tempo de estadia"></i>}
                                        {p.alerts.longestVM && <i className="fas fa-lungs text-rose-500 text-lg animate-pulse" title="Maior tempo de VM"></i>}
                                        {p.alerts.slowestMob && <i className="fas fa-user-injured text-purple-500 text-lg animate-pulse" title="Demora na mobilização"></i>}
                                        {!p.alerts.longestStay && !p.alerts.longestVM && !p.alerts.slowestMob && <i className="fas fa-check-circle text-emerald-300 text-lg opacity-30"></i>}
                                    </div>
                                </td>
                            </tr>
                        )) : (
                            <tr>
                                <td colSpan={6} className="py-20 text-center text-slate-400 font-medium italic">
                                    Nenhum paciente ativo neste período.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
            
            <div className="p-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-6 text-[10px] font-bold text-slate-400 uppercase">
                <span className="flex items-center gap-1"><i className="fas fa-clock text-amber-500"></i> Maior Estadia</span>
                <span className="flex items-center gap-1"><i className="fas fa-lungs text-rose-500"></i> Maior Tempo VM</span>
                <span className="flex items-center gap-1"><i className="fas fa-user-injured text-purple-500"></i> Demora Mobilização</span>
            </div>
        </div>
      ) : null}

      {/* Assinaturas */}
      <div className="hidden print:block mt-20 pt-10 border-t border-slate-200">
          <div className="grid grid-cols-2 gap-20">
              <div className="text-center">
                  <div className="border-b border-black mb-2 w-2/3 mx-auto"></div>
                  <p className="text-xs font-bold uppercase">Coordenação de Fisioterapia</p>
              </div>
              <div className="text-center">
                  <div className="border-b border-black mb-2 w-2/3 mx-auto"></div>
                  <p className="text-xs font-bold uppercase">Diretoria Técnica</p>
              </div>
          </div>
      </div>
    </div>
  );
};

export default ClinicalDashboard;
