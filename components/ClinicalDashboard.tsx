
import React, { useState } from 'react';

interface Props {
  periodLabel: string;
  data: {
    block1: { total: number; male: number; female: number; avgAge: string; };
    block2: { inVM: number; spont: number; avgTime: string; avgTimeFirstTRE: string; successWean: number; failures: number; tqt: number; reintubations: number; };
    block3: { male: number; female: number; avgAge: string; mortality: string; };
    block4: { admission: string; outcome: string; gain: string; };
    block5: { admission: string; outcome: string; gain: string; };
    // Novos campos
    mobilizationLighthouse: { green: number; yellow: number; red: number; };
    avgTimeEarlyMobility: string;
    extubationRiskMatrix: { mrc: number; daysVM: number; status: 'sucesso' | 'falha' }[];
  } | null;
}

const ClinicalDashboard: React.FC<Props> = ({ data, periodLabel }) => {
  const [activeTab, setActiveTab] = useState<'geral' | 'funcional'>('geral');
  const [hoveredPoint, setHoveredPoint] = useState<number | null>(null);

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

  // Scatter Plot Dimensions
  const chartWidth = 100;
  const chartHeight = 100;
  const padding = 10;
  
  // Risk Matrix Data Normalization (Max MRC 60, Max VM Days assume 30 for visualization limit)
  const maxDays = 30;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      
      {/* Cabeçalho de Impressão e Controles */}
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 pb-4 border-b-2 border-slate-100 dark:border-slate-800">
          <div>
              <h1 className="text-3xl font-bold text-slate-900 dark:text-white uppercase tracking-tight">Indicadores de Fisioterapia</h1>
              <p className="text-sm font-bold uppercase tracking-widest mt-1 text-indigo-500">UTI Pediátrica • {periodLabel}</p>
          </div>
          <div className="flex flex-wrap gap-2 mt-4 md:mt-0 no-print">
              <button onClick={() => setActiveTab('geral')} className={`px-4 py-2 rounded-xl text-xs font-bold uppercase transition-all ${activeTab === 'geral' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-800 text-slate-400'}`}>Visão Geral</button>
              <button onClick={() => setActiveTab('funcional')} className={`px-4 py-2 rounded-xl text-xs font-bold uppercase transition-all ${activeTab === 'funcional' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-800 text-slate-400'}`}>Funcionalidade & Risco</button>
              <div className="w-px bg-slate-200 dark:bg-slate-700 mx-2"></div>
              <button 
                onClick={handlePrint} 
                className="px-4 py-2 rounded-xl text-xs font-bold uppercase transition-all bg-rose-600 text-white hover:bg-rose-700 shadow-md shadow-rose-200 dark:shadow-none flex items-center gap-2"
              >
                <i className="fas fa-file-pdf"></i> Salvar PDF
              </button>
          </div>
      </div>

      {activeTab === 'geral' ? (
        <>
            {/* BLOCO 1: VISÃO GERAL */}
            <section className="print:break-inside-avoid">
                <div className="flex items-center gap-3 mb-4 px-2">
                    <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center text-sm shadow-md"><i className="fas fa-hospital-user"></i></div>
                    <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest">1. Censo & Demografia</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Card Total */}
                    <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm relative overflow-hidden group hover:shadow-lg transition-all">
                        <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-110 transition-transform"><i className="fas fa-users text-6xl"></i></div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Total de Admissões</p>
                        <div className="flex items-baseline gap-2">
                            <span className="text-4xl font-display font-bold text-slate-800 dark:text-white">{data.block1.total}</span>
                            <span className="text-xs font-bold text-emerald-500 bg-emerald-50 dark:bg-emerald-900/20 px-2 py-0.5 rounded-md">Pacientes</span>
                        </div>
                    </div>

                    {/* Card Gênero */}
                    <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Distribuição por Gênero</p>
                        <div className="flex items-center gap-4">
                            <div className="flex-1 space-y-1">
                                <div className="flex justify-between text-xs font-bold"><span className="text-blue-500">Masculino</span><span className="dark:text-white">{data.block1.male}</span></div>
                                <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden"><div className="h-full bg-blue-500" style={{width: `${getPercent(data.block1.male, data.block1.total)}%`}}></div></div>
                            </div>
                            <div className="flex-1 space-y-1">
                                <div className="flex justify-between text-xs font-bold"><span className="text-pink-500">Feminino</span><span className="dark:text-white">{data.block1.female}</span></div>
                                <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden"><div className="h-full bg-pink-500" style={{width: `${getPercent(data.block1.female, data.block1.total)}%`}}></div></div>
                            </div>
                        </div>
                    </div>

                    {/* Card Idade */}
                    <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm flex items-center justify-between">
                        <div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Média de Idade</p>
                            <span className="text-4xl font-display font-bold text-indigo-600 dark:text-indigo-400">{data.block1.avgAge}</span>
                            <span className="text-xs font-bold text-slate-400 ml-1">Anos</span>
                        </div>
                        <div className="w-12 h-12 rounded-full bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-300">
                            <i className="fas fa-birthday-cake"></i>
                        </div>
                    </div>
                </div>
            </section>

            {/* BLOCO 2: VENTILAÇÃO MECÂNICA */}
            <section className="print:break-inside-avoid">
                <div className="flex items-center gap-3 mb-4 px-2">
                    <div className="w-8 h-8 rounded-lg bg-cyan-500 text-white flex items-center justify-center text-sm shadow-md"><i className="fas fa-lungs"></i></div>
                    <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest">2. Ventilação Mecânica</h3>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                    {/* Card Principal VM */}
                    <div className="lg:col-span-2 bg-gradient-to-br from-cyan-500 to-blue-600 p-8 rounded-[2rem] text-white shadow-lg relative overflow-hidden group print:bg-cyan-600 print:text-white">
                        <div className="absolute -right-6 -bottom-6 opacity-20 group-hover:scale-105 transition-transform duration-500"><i className="fas fa-wind text-9xl"></i></div>
                        <div className="flex justify-between items-start mb-6">
                            <div>
                                <p className="text-xs font-bold opacity-80 uppercase tracking-widest">Pacientes em VM</p>
                                <p className="text-5xl font-display font-bold mt-2">{data.block2.inVM}</p>
                            </div>
                            <div className="text-right">
                                <p className="text-xs font-bold opacity-80 uppercase tracking-widest">Espontânea</p>
                                <p className="text-3xl font-display font-bold mt-1 opacity-90">{data.block2.spont}</p>
                            </div>
                        </div>
                        <div className="bg-white/20 backdrop-blur-md rounded-xl p-4 flex justify-between items-center">
                            <span className="text-xs font-bold uppercase">Taxa de Uso de VM</span>
                            <span className="text-xl font-bold">{getPercent(data.block2.inVM, data.block1.total)}%</span>
                        </div>
                    </div>

                    {/* Stats VM */}
                    <div className="lg:col-span-2 grid grid-cols-2 gap-4">
                        <div className="bg-white dark:bg-slate-900 p-5 rounded-[2rem] border border-slate-100 dark:border-slate-800">
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2">Tempo Médio VM</p>
                            <div className="flex items-end gap-1">
                                <span className="text-2xl font-bold text-slate-800 dark:text-white">{data.block2.avgTime}</span>
                                <span className="text-[10px] font-bold text-slate-400 mb-1">Dias</span>
                            </div>
                        </div>
                        <div className="bg-white dark:bg-slate-900 p-5 rounded-[2rem] border border-slate-100 dark:border-slate-800">
                            <p className="text-[9px] font-black text-orange-500 uppercase tracking-widest mb-2">Tempo até 1º TRE</p>
                            <div className="flex items-end gap-1">
                                <span className="text-2xl font-bold text-orange-500 dark:text-orange-400">{data.block2.avgTimeFirstTRE}</span>
                                <span className="text-[10px] font-bold text-slate-400 mb-1">Dias</span>
                            </div>
                        </div>
                        <div className="bg-white dark:bg-slate-900 p-5 rounded-[2rem] border border-slate-100 dark:border-slate-800">
                            <p className="text-[9px] font-black text-emerald-500 uppercase tracking-widest mb-2">Sucesso Desmame</p>
                            <div className="flex items-end gap-1">
                                <span className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{data.block2.successWean}</span>
                                <span className="text-[10px] font-bold text-slate-400 mb-1">Casos</span>
                            </div>
                        </div>
                        <div className="bg-white dark:bg-slate-900 p-5 rounded-[2rem] border border-slate-100 dark:border-slate-800">
                            <p className="text-[9px] font-black text-rose-500 uppercase tracking-widest mb-2">Falhas Extubação</p>
                            <div className="flex items-end gap-1">
                                <span className="text-2xl font-bold text-rose-600 dark:text-rose-400">{data.block2.failures}</span>
                                <span className="text-[10px] font-bold text-slate-400 mb-1">Casos</span>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
        </>
      ) : (
        <>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            
                {/* BLOCO 4: FORÇA MUSCULAR */}
                <section className="print:break-inside-avoid">
                    <div className="flex items-center gap-3 mb-4 px-2">
                        <div className="w-8 h-8 rounded-lg bg-purple-500 text-white flex items-center justify-center text-sm shadow-md"><i className="fas fa-dumbbell"></i></div>
                        <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest">4. Força Muscular (MRC)</h3>
                    </div>
                    <div className="bg-white dark:bg-slate-900 p-6 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm h-full">
                        <div className="flex items-center justify-between mb-8">
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Ganho de Força</p>
                                <p className={`text-2xl font-bold ${parseFloat(data.block4.gain) >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                                {parseFloat(data.block4.gain) > 0 && '+'} {data.block4.gain}%
                                </p>
                            </div>
                            <div className="h-10 w-1 bg-slate-100 dark:bg-slate-800 rounded-full"></div>
                            <div className="text-right">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Pontuação Média</p>
                                <p className="text-xl font-bold text-slate-700 dark:text-slate-200">{data.block4.outcome} <span className="text-xs text-slate-400">/ 60</span></p>
                            </div>
                        </div>
                        
                        <div className="relative pt-6">
                            <div className="flex justify-between text-xs font-bold text-slate-500 mb-2">
                                <span>Admissão: {data.block4.admission}</span>
                                <span>Alta: {data.block4.outcome}</span>
                            </div>
                            <div className="h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden relative">
                                <div className="absolute top-0 left-0 h-full bg-slate-300 dark:bg-slate-600 rounded-full" style={{width: `${(parseFloat(data.block4.admission)/60)*100}%`}}></div>
                                <div className="absolute top-0 left-0 h-full bg-purple-500/50 rounded-full" style={{width: `${(parseFloat(data.block4.outcome)/60)*100}%`}}></div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* BLOCO 5: MOBILIDADE E NOVO WIDGET */}
                <section className="print:break-inside-avoid">
                    <div className="flex items-center gap-3 mb-4 px-2">
                        <div className="w-8 h-8 rounded-lg bg-emerald-500 text-white flex items-center justify-center text-sm shadow-md"><i className="fas fa-walking"></i></div>
                        <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest">5. Mobilidade (IMS)</h3>
                    </div>
                    <div className="grid grid-cols-2 gap-4 h-full">
                        {/* Ganho Funcional */}
                        <div className="bg-white dark:bg-slate-900 p-5 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm col-span-2">
                            <div className="flex justify-between items-center mb-4">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Evolução Funcional</p>
                                <p className="text-xl font-bold text-emerald-500">+{data.block5.gain}%</p>
                            </div>
                            <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden relative mb-2">
                                <div className="absolute h-full bg-emerald-500/50 rounded-full transition-all duration-1000" style={{width: `${(parseFloat(data.block5.outcome)/10)*100}%`}}></div>
                            </div>
                            <p className="text-xs text-center font-bold text-slate-500">Média Alta: {data.block5.outcome}/10</p>
                        </div>

                        {/* Tempo para Mobilização */}
                        <div className="bg-white dark:bg-slate-900 p-5 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col justify-center items-center text-center">
                            <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-500 flex items-center justify-center mb-2"><i className="fas fa-stopwatch"></i></div>
                            <span className="text-2xl font-bold text-slate-800 dark:text-white">{data.avgTimeEarlyMobility}</span>
                            <span className="text-[9px] font-bold text-slate-400 uppercase leading-tight">Dias p/ Início<br/>Mobilização</span>
                        </div>

                        {/* Farol de Mobilização */}
                        <div className="bg-white dark:bg-slate-900 p-5 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col justify-center">
                             <p className="text-[9px] font-bold text-slate-400 uppercase text-center mb-2">Status Mobilização</p>
                             <div className="flex justify-center gap-2">
                                <div className="flex flex-col items-center">
                                    <div className="w-3 h-3 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]"></div>
                                    <span className="text-[10px] font-bold text-emerald-600 mt-1">{data.mobilizationLighthouse.green}</span>
                                </div>
                                <div className="flex flex-col items-center">
                                    <div className="w-3 h-3 rounded-full bg-amber-400"></div>
                                    <span className="text-[10px] font-bold text-amber-500 mt-1">{data.mobilizationLighthouse.yellow}</span>
                                </div>
                                <div className="flex flex-col items-center">
                                    <div className="w-3 h-3 rounded-full bg-rose-500"></div>
                                    <span className="text-[10px] font-bold text-rose-500 mt-1">{data.mobilizationLighthouse.red}</span>
                                </div>
                             </div>
                             <p className="text-[8px] text-center text-slate-300 mt-1">Hoje</p>
                        </div>
                    </div>
                </section>

                {/* NOVO WIDGET: MATRIZ DE RISCO DE EXTUBAÇÃO */}
                <section className="lg:col-span-2 print:break-inside-avoid">
                     <div className="flex items-center gap-3 mb-4 px-2">
                        <div className="w-8 h-8 rounded-lg bg-rose-500 text-white flex items-center justify-center text-sm shadow-md"><i className="fas fa-project-diagram"></i></div>
                        <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest">Matriz de Risco de Extubação</h3>
                    </div>
                    <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm relative overflow-hidden">
                        <div className="absolute top-4 right-6 flex gap-4 text-[10px] font-bold uppercase text-slate-400">
                             <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-emerald-500"></div> Sucesso</div>
                             <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-rose-500"></div> Falha</div>
                        </div>

                        {data.extubationRiskMatrix.length > 0 ? (
                            <div className="relative w-full aspect-[2/1] mt-4">
                                {/* SVG Scatter Plot */}
                                <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-full overflow-visible">
                                    {/* Eixos */}
                                    <line x1={padding} y1={chartHeight - padding} x2={chartWidth - padding} y2={chartHeight - padding} stroke="#94a3b8" strokeWidth="0.5" />
                                    <line x1={padding} y1={padding} x2={padding} y2={chartHeight - padding} stroke="#94a3b8" strokeWidth="0.5" />
                                    
                                    {/* Labels Eixos */}
                                    <text x={chartWidth/2} y={chartHeight} fontSize="3" textAnchor="middle" fill="#94a3b8" fontWeight="bold">Força Muscular (MRC)</text>
                                    <text x={0} y={chartHeight/2} fontSize="3" textAnchor="middle" fill="#94a3b8" fontWeight="bold" transform={`rotate(-90 2 ${chartHeight/2})`}>Dias em VM</text>

                                    {/* Pontos */}
                                    {data.extubationRiskMatrix.map((point, i) => {
                                        // Normalização das coordenadas
                                        const cx = padding + ((point.mrc / 60) * (chartWidth - 2 * padding));
                                        // Invertendo Y pois SVG Y cresce para baixo. Max dias assumido 30 para escala.
                                        const cy = (chartHeight - padding) - ((Math.min(point.daysVM, maxDays) / maxDays) * (chartHeight - 2 * padding));
                                        
                                        return (
                                            <g key={i} onMouseEnter={() => setHoveredPoint(i)} onMouseLeave={() => setHoveredPoint(null)}>
                                                <circle 
                                                    cx={cx} 
                                                    cy={cy} 
                                                    r={hoveredPoint === i ? 2 : 1.5} 
                                                    fill={point.status === 'sucesso' ? '#10b981' : '#f43f5e'} 
                                                    className="transition-all duration-300 cursor-pointer opacity-80 hover:opacity-100"
                                                />
                                                {hoveredPoint === i && (
                                                    <text x={cx} y={cy - 4} fontSize="3" textAnchor="middle" fill="#334155" className="font-bold bg-white">
                                                        MRC:{point.mrc} | {point.daysVM}d
                                                    </text>
                                                )}
                                            </g>
                                        );
                                    })}
                                </svg>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center py-10 text-slate-400 opacity-50">
                                <i className="fas fa-chart-scatter text-4xl mb-2"></i>
                                <p className="text-xs font-bold">Sem dados de extubação no período.</p>
                            </div>
                        )}
                        <p className="text-[9px] text-center text-slate-400 mt-2 italic">Correlação: Força Muscular na Extubação x Tempo de Dependência de VM</p>
                    </div>
                </section>
            </div>
        </>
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
