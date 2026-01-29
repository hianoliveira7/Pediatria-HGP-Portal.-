
import React, { useState } from 'react';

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
  } | null;
}

const ClinicalDashboard: React.FC<Props> = ({ data, periodLabel }) => {
  const [activeTab, setActiveTab] = useState<'geral' | 'funcional'>('geral');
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
                  <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl flex">
                      <button onClick={() => setActiveTab('geral')} className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase transition-all ${activeTab === 'geral' ? 'bg-white dark:bg-slate-700 shadow-sm text-indigo-600 dark:text-white' : 'text-slate-400 hover:text-slate-600'}`}>Visão Geral</button>
                      <button onClick={() => setActiveTab('funcional')} className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase transition-all ${activeTab === 'funcional' ? 'bg-white dark:bg-slate-700 shadow-sm text-indigo-600 dark:text-white' : 'text-slate-400 hover:text-slate-600'}`}>Funcionalidade</button>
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
                      <option value="escolar">{'Escolar (> 6 anos)'}</option>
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

        </div>
      ) : (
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
      )}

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
