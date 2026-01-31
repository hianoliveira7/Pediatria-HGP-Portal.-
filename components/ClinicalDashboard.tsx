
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

  const getPercent = (val: number, total: number) => total > 0 ? Math.round((val / total) * 100) : 0;

  const getTopDiagnosis = () => {
      const counts: Record<string, number> = {};
      data.patientList.forEach(p => {
          if (!p.diagnosis) return;
          const simpleDiag = p.diagnosis.split(' ')[0].replace(',', '').substring(0, 15);
          counts[simpleDiag] = (counts[simpleDiag] || 0) + 1;
      });
      return Object.entries(counts).sort((a,b) => b[1] - a[1]).slice(0, 4);
  };

  const getAgeDistribution = () => {
      let lactente = 0, pre = 0, escolar = 0;
      data.patientList.forEach(p => {
          if (!p.age) return;
          const ageNum = parseInt(p.age.replace(/\D/g, '')) || 0;
          if (p.age.includes('m') || ageNum <= 2) lactente++;
          else if (ageNum <= 6) pre++;
          else escolar++;
      });
      return { lactente, pre, escolar };
  };

  const ageDist = getAgeDistribution();
  const topDiags = getTopDiagnosis();

  const chartWidth = 100;
  const chartHeight = 100;
  const padding = 12;
  const maxDays = 30;

  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const malePercent = getPercent(data.block1.male, data.block1.total);
  const maleStroke = (malePercent / 100) * circumference;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 animate-fadeIn font-sans">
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

                  <button onClick={() => setShowFilters(!showFilters)} className={`px-4 py-2.5 rounded-xl text-xs font-bold uppercase transition-all border flex items-center gap-2 ${showFilters ? 'bg-indigo-50 border-indigo-200 text-indigo-600' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 hover:border-indigo-300'}`}>
                    <i className="fas fa-filter"></i> Filtros
                  </button>

                  <button onClick={handlePrint} className="px-4 py-2.5 rounded-xl text-xs font-bold uppercase transition-all bg-slate-900 text-white hover:bg-slate-800 shadow-lg shadow-slate-200 dark:shadow-none flex items-center gap-2">
                    <i className="fas fa-print"></i> PDF
                  </button>
              </div>
          </div>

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
                   </select>
                </div>
             </div>
          </div>
      </div>

      {activeTab === 'geral' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-slideUp">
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
                        <circle cx="50%" cy="50%" r={radius} stroke="#ec4899" strokeWidth="8" fill="transparent" />
                        <circle cx="50%" cy="50%" r={radius} stroke="#3b82f6" strokeWidth="8" fill="transparent"
                             strokeDasharray={circumference} strokeDashoffset={circumference - maleStroke} strokeLinecap="round" />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                        <i className="fas fa-venus-mars text-2xl text-slate-300"></i>
                    </div>
                </div>
            </div>

            <div className="md:col-span-1 bg-white dark:bg-slate-900 p-6 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm grid grid-cols-2 gap-4">
                 <div className="bg-slate-50 dark:bg-slate-800 p-3 rounded-2xl">
                    <p className="text-[9px] font-black text-slate-400 uppercase mb-1">Taxa VM</p>
                    <p className="text-xl font-bold text-slate-800 dark:text-white">{getPercent(data.block2.inVM, data.patientList.length)}%</p>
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

            <div className="md:col-span-3 bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm">
                <div className="flex items-center justify-between mb-6">
                    <h3 className="font-bold text-lg text-slate-800 dark:text-white flex items-center gap-2">
                        <i className="fas fa-lungs text-cyan-500"></i> Performance Ventilatória
                    </h3>
                </div>
                <div className="h-4 w-full flex rounded-full overflow-hidden">
                    <div className="bg-cyan-500 h-full hover:opacity-80 transition-opacity cursor-pointer relative group" style={{width: `${getPercent(data.block2.inVM, data.patientList.length)}%`}}>
                         <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-[10px] py-1 px-2 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">Em VM ({data.block2.inVM})</div>
                    </div>
                    <div className="bg-slate-200 dark:bg-slate-700 h-full hover:opacity-80 transition-opacity cursor-pointer relative group" style={{width: `${getPercent(data.block2.spont, data.patientList.length)}%`}}>
                         <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-[10px] py-1 px-2 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">Espontâneo ({data.block2.spont})</div>
                    </div>
                </div>
            </div>
        </div>
      ) : activeTab === 'comparativo' && data.comparison ? (
        <div className="space-y-8 animate-slideUp">
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm">
                <div className="flex justify-between items-center mb-8">
                    <h3 className="font-bold text-lg text-slate-800 dark:text-white flex items-center gap-2">
                        <i className="fas fa-chart-bar text-indigo-500"></i> Evolução de Admissões
                    </h3>
                </div>
                <div className="h-64 flex items-end justify-between gap-4 px-4 relative">
                    {data.comparison.admissionsHistory.map((val, i) => {
                        const maxVal = Math.max(...data.comparison!.admissionsHistory, 1);
                        return (
                            <div key={i} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group z-10 relative">
                                <div style={{ height: `${(val / maxVal) * 100}%` }} className="w-full max-w-[60px] bg-indigo-500 rounded-t-lg relative group-hover:brightness-110 transition-all">
                                    <div className="absolute -top-6 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-[10px] py-1 px-2 rounded opacity-0 group-hover:opacity-100 transition-opacity z-20">{val}</div>
                                </div>
                                <span className="text-[10px] font-bold text-slate-400 uppercase">M-{5-i}</span>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
      ) : activeTab === 'funcional' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 animate-slideUp">
            <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm relative overflow-visible group">
                <h3 className="font-bold text-lg text-slate-800 dark:text-white mb-4">Matriz de Risco de Extubação</h3>
                <div className="relative w-full aspect-[21/9] bg-slate-50/50 dark:bg-slate-800/50 rounded-3xl border border-dashed border-slate-200">
                    <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-full overflow-visible">
                        {data.extubationRiskMatrix.map((point, i) => {
                            const cx = padding + ((point.mrc / 60) * (chartWidth - 2 * padding));
                            const cy = (chartHeight - padding) - ((Math.min(point.daysVM, maxDays) / maxDays) * (chartHeight - 2 * padding));
                            return (
                                <circle key={i} cx={cx} cy={cy} r="2" fill={point.status === 'sucesso' ? '#10b981' : '#f43f5e'} stroke="white" strokeWidth="0.5" />
                            );
                        })}
                    </svg>
                </div>
            </div>
        </div>
      ) : activeTab === 'pacientes' ? (
        <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm animate-fadeIn overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full text-left">
                    <thead className="bg-slate-50 dark:bg-slate-950/50 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                        <tr>
                            <th className="px-6 py-4">Paciente</th>
                            <th className="px-6 py-4 text-center">Status</th>
                            <th className="px-6 py-4 text-center">Dias VM</th>
                            <th className="px-6 py-4 text-center">Ocorrências</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                        {data.patientList.map(p => (
                            <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors group">
                                <td className="px-6 py-4">
                                    <p className="font-bold text-slate-800 dark:text-white leading-tight">{p.name}</p>
                                    <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">{p.age} • {p.gender}</p>
                                </td>
                                <td className="px-6 py-4 text-center">
                                    <span className="text-[10px] font-bold bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-slate-600 dark:text-slate-300 uppercase">{p.independence}</span>
                                </td>
                                <td className="px-6 py-4 text-center font-bold">{p.daysInVM}</td>
                                <td className="px-6 py-4">
                                    <div className="flex flex-wrap justify-center gap-1">
                                        {p.failedExtubation && <span className="px-2 py-1 rounded bg-rose-50 text-rose-600 text-[9px] font-bold uppercase">Falha Ext.</span>}
                                        {p.accidentalExtubation && <span className="px-2 py-1 rounded bg-amber-50 text-amber-600 text-[9px] font-bold uppercase">Ext. Acid.</span>}
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
      ) : null}
    </div>
  );
};

export default ClinicalDashboard;
