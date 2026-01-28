
import React from 'react';
import { ClinicalMetrics } from '../types';

interface Props {
  metrics: ClinicalMetrics;
}

const ClinicalDashboard: React.FC<Props> = ({ metrics }) => {
  const maxValue = (arr: { value: number }[]) => {
    if (!arr || arr.length === 0) return 1;
    return Math.max(...arr.map(a => a.value), 1);
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* KPIs Rápidos */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-2">
           <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Tempo 1º TRE</span>
           <div className="flex items-baseline gap-2">
              <span className="text-3xl font-display font-bold text-indigo-600 dark:text-indigo-400">{metrics.avgTimeFirstTRE}</span>
              <span className="text-xs font-bold text-slate-400">horas</span>
           </div>
           <div className="mt-2 w-full h-1.5 bg-indigo-50 dark:bg-indigo-900/20 rounded-full overflow-hidden">
              <div className="h-full bg-indigo-500 rounded-full" style={{ width: '65%' }}></div>
           </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-2">
           <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Extubações</span>
           <div className="flex items-baseline gap-2">
              <span className="text-3xl font-display font-bold text-emerald-600 dark:text-emerald-400">{metrics.totalExtubations}</span>
              <span className="text-xs font-bold text-slate-400">total</span>
           </div>
           <p className="text-[10px] font-bold text-emerald-500 uppercase mt-1">
              <i className="fas fa-check-circle mr-1"></i> {metrics.weaningSuccess} sucessos ({metrics.successRate}%)
           </p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-2">
           <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Eventos Críticos</span>
           <div className="flex items-baseline gap-4">
              <div className="flex flex-col">
                <span className="text-2xl font-display font-bold text-rose-500">{metrics.deaths}</span>
                <span className="text-[8px] font-bold text-slate-400 uppercase">Óbitos</span>
              </div>
              <div className="w-px h-8 bg-slate-100 dark:bg-slate-800"></div>
              <div className="flex flex-col">
                <span className="text-2xl font-display font-bold text-amber-500">{metrics.autoExtubations}</span>
                <span className="text-[8px] font-bold text-slate-400 uppercase">Auto-Ext</span>
              </div>
              <div className="w-px h-8 bg-slate-100 dark:bg-slate-800"></div>
              <div className="flex flex-col">
                <span className="text-2xl font-display font-bold text-orange-500">{metrics.reintubations}</span>
                <span className="text-[8px] font-bold text-slate-400 uppercase">Reintub.</span>
              </div>
           </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-2">
           <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Demografia</span>
           <div className="flex items-baseline gap-2">
              <span className="text-3xl font-display font-bold text-blue-500 dark:text-blue-400">{metrics.avgAge}</span>
              <span className="text-xs font-bold text-slate-400">anos (média)</span>
           </div>
           <div className="flex items-center gap-4 mt-1">
              <span className="text-[10px] font-bold text-blue-400"><i className="fas fa-mars mr-1"></i> {metrics.genderDist.male} M</span>
              <span className="text-[10px] font-bold text-pink-400"><i className="fas fa-venus mr-1"></i> {metrics.genderDist.female} F</span>
           </div>
        </div>
      </div>

      {/* Gráficos Mensais */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Admissões VM */}
        <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm">
           <h3 className="font-bold text-slate-700 dark:text-slate-200 mb-8 flex items-center justify-between">
              <span className="flex items-center gap-2"><i className="fas fa-baby text-indigo-500"></i> Admissões em VM p/ Mês</span>
              <span className="text-xs font-normal text-slate-400">Total 6 meses</span>
           </h3>
           <div className="h-48 flex items-end justify-between gap-4">
              {metrics.admissionsVM.map(m => (
                <div key={m.month} className="flex-1 flex flex-col items-center gap-2 group">
                   <div className="text-[10px] font-bold text-indigo-500 opacity-0 group-hover:opacity-100 transition-opacity">{m.value}</div>
                   <div 
                     style={{ height: `${(m.value / maxValue(metrics.admissionsVM)) * 100}%` }} 
                     className="w-full max-w-[40px] bg-gradient-to-t from-indigo-600 to-indigo-400 rounded-t-xl transition-all duration-500 group-hover:scale-x-110 group-hover:brightness-110"
                   ></div>
                   <span className="text-[10px] font-bold text-slate-400 uppercase">{m.month}</span>
                </div>
              ))}
           </div>
        </div>

        {/* Tempo de VM */}
        <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm">
           <h3 className="font-bold text-slate-700 dark:text-slate-200 mb-8 flex items-center justify-between">
              <span className="flex items-center gap-2"><i className="fas fa-clock text-emerald-500"></i> Tempo Médio VM (Dias)</span>
              <span className="text-xs font-normal text-slate-400">Evolução Mensal</span>
           </h3>
           <div className="h-48 flex items-end justify-between gap-4">
              {metrics.avgVMTime.map(m => (
                <div key={m.month} className="flex-1 flex flex-col items-center gap-2 group">
                   <div className="text-[10px] font-bold text-emerald-500 opacity-0 group-hover:opacity-100 transition-opacity">{m.value}d</div>
                   <div 
                     style={{ height: `${(m.value / maxValue(metrics.avgVMTime)) * 100}%` }} 
                     className="w-full max-w-[40px] bg-gradient-to-t from-emerald-600 to-emerald-400 rounded-t-xl transition-all duration-500 group-hover:scale-x-110 group-hover:brightness-110"
                   ></div>
                   <span className="text-[10px] font-bold text-slate-400 uppercase">{m.month}</span>
                </div>
              ))}
           </div>
        </div>

        {/* Traqueostomias */}
        <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm lg:col-span-2">
           <h3 className="font-bold text-slate-700 dark:text-slate-200 mb-8 flex items-center justify-between">
              <span className="flex items-center gap-2"><i className="fas fa-lungs text-purple-500"></i> Traqueostomias Realizadas p/ Mês</span>
              <span className="text-xs font-normal text-slate-400">Intervenções Cirúrgicas</span>
           </h3>
           <div className="h-40 flex items-end justify-between gap-8 px-10">
              {metrics.traqueostomies.map(m => (
                <div key={m.month} className="flex-1 flex flex-col items-center gap-3 group relative">
                   <div className="absolute -top-6 text-[10px] font-black text-purple-500 bg-purple-50 dark:bg-purple-900/30 px-2 py-0.5 rounded-md opacity-0 group-hover:opacity-100 transition-opacity">{m.value}</div>
                   <div 
                     style={{ height: `${(m.value / (maxValue(metrics.traqueostomies) || 1)) * 100}%` }} 
                     className="w-full max-w-[60px] bg-gradient-to-t from-purple-600 to-purple-400 rounded-2xl shadow-lg shadow-purple-200 dark:shadow-none transition-all duration-500 min-h-[4px] group-hover:scale-y-110"
                   ></div>
                   <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{m.month}</span>
                </div>
              ))}
           </div>
        </div>
      </div>
    </div>
  );
};

export default ClinicalDashboard;
