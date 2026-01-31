
import React, { useState, useMemo } from 'react';

interface Props {
  periodLabel: string;
  data: any; 
}

const ClinicalDashboard: React.FC<Props> = ({ data, periodLabel }) => {
  const [activeTab, setActiveTab] = useState<'geral' | 'vent' | 'desfechos' | 'funcional' | 'pacientes' | 'alertas'>('geral');
  const [filterPosto, setFilterPosto] = useState<'all' | 'A' | 'B'>('all');

  if (!data) return null;

  const getPercent = (val: number, total: number) => total > 0 ? Math.round((val / total) * 100) : 0;

  return (
    <div className="space-y-8 animate-fadeIn pb-20">
      
      {/* HEADER DE INDICADORES E FILTROS */}
      <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-8">
            <div>
                <h3 className="text-2xl font-display font-bold text-slate-800 dark:text-white">Análise Assistencial</h3>
                <p className="text-xs font-black text-indigo-500 uppercase tracking-widest mt-1">Escopo: {data.timeframe} • {periodLabel}</p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
                <div className="flex bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl">
                    {[
                      { id: 'geral', label: 'Início', icon: 'fa-home' },
                      { id: 'vent', label: 'Ventilatório', icon: 'fa-lungs' },
                      { id: 'desfechos', label: 'Desfechos', icon: 'fa-door-open' },
                      { id: 'funcional', label: 'Funcional', icon: 'fa-running' },
                      { id: 'pacientes', label: 'Progresso', icon: 'fa-list-ul' },
                      { id: 'alertas', label: 'Alertas', icon: 'fa-exclamation-triangle' }
                    ].map(t => (
                        <button key={t.id} onClick={() => setActiveTab(t.id as any)} className={`px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${activeTab === t.id ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}>
                           <i className={`fas ${t.icon}`}></i> {t.label}
                        </button>
                    ))}
                </div>
                <div className="h-8 w-px bg-slate-200 dark:bg-slate-800 hidden md:block"></div>
                <select value={filterPosto} onChange={e => setFilterPosto(e.target.value as any)} className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 rounded-xl text-[10px] font-black uppercase outline-none">
                    <option value="all">Todos os Postos</option><option value="A">Posto A</option><option value="B">Posto B</option>
                </select>
                <button onClick={() => window.print()} className="w-12 h-12 rounded-xl bg-slate-900 text-white flex items-center justify-center hover:bg-slate-800 transition-all shadow-lg"><i className="fas fa-print"></i></button>
            </div>
        </div>
      </div>

      {/* PAINEL GERAL (KPIs) */}
      {activeTab === 'geral' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 animate-slideUp">
           <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border shadow-sm">
                <p className="text-[10px] font-black text-slate-400 uppercase mb-2">Tempo Médio VM</p>
                <p className="text-4xl font-display font-bold text-cyan-600">{data.stats.avgVMTime} <small className="text-base font-bold text-slate-400">dias</small></p>
           </div>
           <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border shadow-sm">
                <p className="text-[10px] font-black text-slate-400 uppercase mb-2">1º TRE (Elegibilidade)</p>
                <p className="text-4xl font-display font-bold text-indigo-600">{data.stats.avgTimeToFirstTre} <small className="text-base font-bold text-slate-400">dias</small></p>
           </div>
           <div className="bg-rose-50 dark:bg-rose-900/10 p-8 rounded-3xl border border-rose-100 shadow-sm">
                <p className="text-[10px] font-black text-rose-500 uppercase mb-2">Extubação Acidental</p>
                <p className="text-4xl font-display font-bold text-rose-600">{data.stats.accidentalExtubations}</p>
           </div>
           <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border shadow-sm">
                <p className="text-[10px] font-black text-slate-400 uppercase mb-2">TREs Não Realizados</p>
                <p className="text-4xl font-display font-bold text-slate-800 dark:text-white">{data.stats.totalTRENotDone}</p>
           </div>
        </div>
      )}

      {/* PAINEL VENTILATÓRIO */}
      {activeTab === 'vent' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 animate-slideUp">
            <div className="bg-white dark:bg-slate-900 p-10 rounded-[3rem] border shadow-sm">
                <h4 className="text-sm font-black text-slate-400 uppercase mb-8">Fim de VM por Categoria</h4>
                <div className="space-y-6">
                    {Object.entries(data.fimVmBreakdown).map(([cat, val]: [string, any]) => (
                        <div key={cat} className="space-y-2">
                            <div className="flex justify-between text-xs font-bold uppercase">
                                <span>{cat}</span>
                                <span>{val}</span>
                            </div>
                            <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                <div className={`h-full ${cat === 'Sucesso no Desmame' ? 'bg-emerald-500' : cat === 'Óbito' ? 'bg-slate-400' : 'bg-indigo-400'}`} style={{ width: `${getPercent(val, data.stats.totalPatients)}%` }}></div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
            <div className="bg-white dark:bg-slate-900 p-10 rounded-[3rem] border shadow-sm">
                <h4 className="text-sm font-black text-slate-400 uppercase mb-8">Motivos para não realização de TRE</h4>
                <div className="grid grid-cols-1 gap-3">
                    {Object.entries(data.treNotDoneReasons).length > 0 ? Object.entries(data.treNotDoneReasons).map(([motivo, count]: [string, any]) => (
                        <div key={motivo} className="p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl flex justify-between items-center">
                            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">{motivo}</span>
                            <span className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center font-black text-xs">{count}</span>
                        </div>
                    )) : <p className="text-center py-10 text-slate-400 italic">Nenhum registro de omissão de TRE.</p>}
                </div>
            </div>
        </div>
      )}

      {/* PAINEL DE DESFECHOS POR POSTO */}
      {activeTab === 'desfechos' && (
        <div className="bg-white dark:bg-slate-900 p-10 rounded-[3rem] border shadow-sm animate-slideUp">
            <h4 className="text-sm font-black text-slate-400 uppercase mb-10">Monitoramento de Desfechos (Posto A vs Posto B)</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                {['A', 'B'].map(posto => (
                    <div key={posto} className="space-y-8">
                        <div className="flex items-center gap-3 border-b pb-4">
                            <div className={`w-4 h-4 rounded-full ${posto === 'A' ? 'bg-amber-400' : 'bg-purple-500'}`}></div>
                            <h5 className="font-bold text-lg">POSTO {posto}</h5>
                        </div>
                        <div className="grid grid-cols-3 gap-6">
                            {['Alta', 'Óbito', 'Evasão'].map(tipo => {
                                const val = data.wardOutcomes[posto][tipo];
                                return (
                                    <div key={tipo} className="text-center p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl">
                                        <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">{tipo}</p>
                                        <p className={`text-3xl font-display font-bold ${tipo === 'Alta' ? 'text-emerald-500' : tipo === 'Óbito' ? 'text-rose-500' : 'text-amber-500'}`}>{val}</p>
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                ))}
            </div>
        </div>
      )}

      {/* PAINEL FUNCIONAL (PROGRESSO GERAL) */}
      {activeTab === 'funcional' && (
        <div className="bg-white dark:bg-slate-900 p-10 rounded-[3rem] border shadow-sm animate-slideUp">
            <div className="text-center mb-12">
                <h4 className="text-2xl font-display font-bold text-slate-800 dark:text-white">Relatório de Evolução Funcional</h4>
                <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">Status de melhora global (MRC e FSS)</p>
            </div>
            
            <div className="max-w-3xl mx-auto space-y-10">
                <div className="flex items-end justify-around h-64 gap-8">
                    {[
                        { label: 'Melhora', val: data.functionalTrends.improved, color: 'bg-emerald-500 shadow-emerald-200' },
                        { label: 'Estável', val: data.functionalTrends.stable, color: 'bg-slate-400 shadow-slate-200' },
                        { label: 'Regressão', val: data.functionalTrends.worsened, color: 'bg-rose-500 shadow-rose-200' }
                    ].map(trend => (
                        <div key={trend.label} className="flex-1 flex flex-col items-center gap-4 group">
                            <div className="text-2xl font-black text-slate-700 dark:text-white">{trend.val} <small className="text-xs">pcts</small></div>
                            <div className={`w-full ${trend.color} rounded-t-3xl transition-all duration-700 group-hover:brightness-110`} style={{ height: `${getPercent(trend.val, data.functionalTrends.total)}%`, minHeight: '10px' }}></div>
                            <span className="text-xs font-black uppercase text-slate-400">{trend.label}</span>
                        </div>
                    ))}
                </div>
                
                <div className="p-6 bg-slate-50 dark:bg-slate-800 rounded-3xl border border-dashed flex items-center justify-between">
                    <p className="text-sm font-bold text-slate-600 dark:text-slate-300">Taxa de Recuperação Funcional:</p>
                    <span className="text-2xl font-black text-emerald-500">{getPercent(data.functionalTrends.improved, data.functionalTrends.total)}%</span>
                </div>
            </div>
        </div>
      )}

      {/* TABELA DE PACIENTES */}
      {activeTab === 'pacientes' && (
        <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border shadow-sm overflow-hidden animate-slideUp">
            <div className="overflow-x-auto">
                <table className="w-full text-left">
                    <thead>
                        <tr className="bg-slate-50 dark:bg-slate-950/50 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                            <th className="px-6 py-5">Paciente</th>
                            <th className="px-6 py-5">Admissão (MRC/FSS)</th>
                            <th className="px-6 py-5">Atual (MRC/FSS)</th>
                            <th className="px-6 py-5 text-center">Status Motor</th>
                            <th className="px-6 py-5 text-center">Tempo VM</th>
                            <th className="px-6 py-5 text-right">Ações</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {data.patientList.map((p: any) => {
                            const mrcGain = p.lastMRC - p.admissionMRC;
                            return (
                                <tr key={p.id} className="group hover:bg-slate-50/50 transition-colors">
                                    <td className="px-6 py-5">
                                        <div>
                                            <p className="font-bold text-slate-800 dark:text-white leading-tight">{p.name}</p>
                                            <p className="text-[10px] text-slate-400 font-bold uppercase">Posto {p.posto} • L-{p.leito}</p>
                                        </div>
                                    </td>
                                    <td className="px-6 py-5 text-xs font-bold text-slate-500">{p.admissionMRC} pts / {p.admissionFSS} pts</td>
                                    <td className="px-6 py-5 text-xs font-bold text-slate-800 dark:text-white">{p.lastMRC} pts / {p.lastFSS} pts</td>
                                    <td className="px-6 py-5 text-center">
                                        {p.alerts.motorRegression ? (
                                            <span className="px-3 py-1 rounded-full bg-rose-50 text-rose-600 text-[9px] font-black uppercase flex items-center justify-center gap-1 w-fit mx-auto border border-rose-100">
                                                <i className="fas fa-arrow-down"></i> Regressão
                                            </span>
                                        ) : mrcGain > 0 ? (
                                            <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-600 text-[9px] font-black uppercase flex items-center justify-center gap-1 w-fit mx-auto border border-emerald-100">
                                                <i className="fas fa-arrow-up"></i> +{mrcGain} pts
                                            </span>
                                        ) : (
                                            <span className="px-3 py-1 rounded-full bg-slate-50 text-slate-400 text-[9px] font-black uppercase w-fit mx-auto border border-slate-100">Estável</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-5 text-center">
                                        <span className={`text-sm font-bold ${p.alerts.criticalVM ? 'text-rose-500' : p.alerts.prolongedVM ? 'text-amber-500' : 'text-slate-700 dark:text-slate-300'}`}>
                                            {p.daysInVM} dias
                                        </span>
                                    </td>
                                    <td className="px-6 py-5 text-right"><button className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center hover:bg-indigo-600 hover:text-white"><i className="fas fa-external-link-alt text-[10px]"></i></button></td>
                                </tr>
                            )
                        })}
                    </tbody>
                </table>
            </div>
        </div>
      )}

      {/* ALERTAS */}
      {activeTab === 'alertas' && (
        <div className="space-y-6 animate-slideUp">
            {data.patientList.some((p: any) => p.alerts.criticalVM || p.alerts.motorRegression) ? (
                data.patientList.filter((p: any) => p.alerts.prolongedVM || p.alerts.motorRegression || p.failedExtubation).map((p: any) => (
                    <div key={p.id} className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border-l-8 border-rose-500 shadow-sm flex flex-col md:flex-row justify-between items-center gap-6">
                        <div className="flex items-center gap-6">
                            <div className="w-16 h-16 rounded-2xl bg-rose-50 dark:bg-rose-900/20 text-rose-600 flex items-center justify-center text-3xl">
                                <i className="fas fa-user-injured"></i>
                            </div>
                            <div>
                                <h4 className="text-xl font-bold text-slate-800 dark:text-white">{p.name}</h4>
                                <p className="text-xs font-bold text-slate-400 uppercase mt-1">Leito {p.leito} • Posto {p.posto}</p>
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                            {p.alerts.criticalVM && <span className="px-4 py-2 rounded-xl bg-rose-600 text-white text-[10px] font-black uppercase">VM Crítica (+14d)</span>}
                            {p.alerts.motorRegression && <span className="px-4 py-2 rounded-xl bg-amber-100 text-amber-700 text-[10px] font-black uppercase">Perda Funcional</span>}
                            {p.failedExtubation && <span className="px-4 py-2 rounded-xl bg-slate-900 text-white text-[10px] font-black uppercase">Falha Prévia</span>}
                        </div>

                        <button className="px-6 py-3 bg-slate-100 dark:bg-slate-800 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-600 hover:text-white transition-all">Revisar Conduta</button>
                    </div>
                ))
            ) : (
                <div className="bg-white dark:bg-slate-900 p-20 rounded-[3rem] text-center border-2 border-dashed">
                    <div className="w-20 h-20 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center text-3xl mx-auto mb-6"><i className="fas fa-check-circle"></i></div>
                    <h4 className="text-xl font-bold">Nenhum Alerta Crítico</h4>
                    <p className="text-slate-400 mt-2">Todos os pacientes estão dentro dos protocolos de segurança.</p>
                </div>
            )}
        </div>
      )}

    </div>
  );
};

export default ClinicalDashboard;
