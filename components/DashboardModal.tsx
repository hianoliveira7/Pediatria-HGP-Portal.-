import React, { useState, useEffect } from 'react';
import { fetchDashboardData } from '../services/api';
import { DashboardData } from '../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  // isLoading removed from props as it is now handled internally
}

const DashboardModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const loadData = async () => {
        setIsLoading(true);
        setError(false);
        const result = await fetchDashboardData();
        if (result) {
          setData(result);
        } else {
          setError(true);
        }
        setIsLoading(false);
      };
      loadData();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Helper for Donut Chart
  const circumference = 2 * Math.PI * 40; // r=40
  const successRate = data ? (data.extubations.success / data.extubations.total) * 100 : 0;
  const strokeDashoffset = circumference - (successRate / 100) * circumference;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div 
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity" 
        onClick={onClose}
      />
      
      <div className="relative bg-white dark:bg-slate-800 rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col animate-fadeIn border border-white/20">
        
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-700 bg-gradient-to-r from-indigo-50 to-white dark:from-slate-800 dark:to-slate-800 flex justify-between items-center">
          <h2 className="text-xl font-display font-bold text-slate-800 dark:text-white flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-indigo-100 dark:bg-indigo-900/50 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                <i className="fas fa-chart-pie"></i>
            </div>
            Painel de Indicadores
          </h2>
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 transition-colors"
          >
            <i className="fas fa-times"></i>
          </button>
        </div>

        {/* Content - Scrollable */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-50/50 dark:bg-slate-900/50">
          
          {isLoading ? (
            <div className="flex flex-col items-center justify-center h-full min-h-[400px] animate-fadeIn">
              <div className="relative w-16 h-16 mb-4">
                <div className="absolute inset-0 border-4 border-indigo-200 dark:border-indigo-900 rounded-full"></div>
                <div className="absolute inset-0 border-4 border-indigo-500 rounded-full border-t-transparent animate-spin"></div>
              </div>
              <p className="text-slate-500 dark:text-slate-400 font-bold text-lg animate-pulse">Carregando dados da planilha...</p>
            </div>
          ) : error || !data ? (
            <div className="flex flex-col items-center justify-center h-full min-h-[400px] text-slate-400">
               <i className="fas fa-exclamation-triangle text-4xl mb-3 text-red-400"></i>
               <p className="font-bold">Não foi possível carregar os dados.</p>
               <p className="text-sm">Verifique a planilha e tente novamente.</p>
            </div>
          ) : (
            <div className="animate-fadeIn">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                
                {/* KPI Card 1: Total Patients */}
                <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700">
                    <div className="text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">Pacientes Ativos</div>
                    <div className="flex items-end gap-2">
                        <span className="text-3xl font-display font-bold text-slate-800 dark:text-white">{data.activePatients}</span>
                        {/* Removed static trend icon */}
                    </div>
                </div>

                {/* KPI Card 2: Extubation Success Rate */}
                <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700">
                    <div className="text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">Sucesso Extubação</div>
                    <div className="flex items-end gap-2">
                        <span className="text-3xl font-display font-bold text-slate-800 dark:text-white">{isNaN(successRate) ? 0 : Math.round(successRate)}%</span>
                        <span className="text-slate-400 text-xs mb-1 font-medium">({data.extubations.success}/{data.extubations.total})</span>
                    </div>
                </div>

                {/* KPI Card 3: Avg Age */}
                <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700">
                    <div className="text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">Média de Idade</div>
                    <div className="flex items-end gap-2">
                        <span className="text-3xl font-display font-bold text-slate-800 dark:text-white">{data.avgAge}</span>
                    </div>
                </div>

                {/* KPI Card 4: Occupancy */}
                <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700">
                    <div className="text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">Ocupação UTI</div>
                    <div className="flex items-end gap-2">
                        <span className="text-3xl font-display font-bold text-slate-800 dark:text-white">{data.occupancyRate}%</span>
                    </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                
                {/* Chart: Extubations */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-700 flex flex-col items-center">
                    <h3 className="w-full text-lg font-bold text-slate-700 dark:text-slate-200 mb-6 flex items-center gap-2">
                        <i className="fas fa-wind text-cyan-500"></i> Extubações (Total)
                    </h3>
                    <div className="relative w-48 h-48">
                        {/* SVG Donut Chart */}
                        <svg className="w-full h-full transform -rotate-90">
                            <circle
                                cx="50%" cy="50%" r="40"
                                stroke="currentColor" strokeWidth="10" fill="transparent"
                                className="text-slate-100 dark:text-slate-700"
                            />
                            <circle
                                cx="50%" cy="50%" r="40"
                                stroke="currentColor" strokeWidth="10" fill="transparent"
                                strokeDasharray={circumference}
                                strokeDashoffset={isNaN(strokeDashoffset) ? circumference : strokeDashoffset}
                                strokeLinecap="round"
                                className="text-cyan-500 transition-all duration-1000 ease-out"
                            />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                            <span className="text-3xl font-bold text-slate-800 dark:text-white">{data.extubations.total}</span>
                            <span className="text-xs text-slate-500 uppercase font-bold">Total</span>
                        </div>
                    </div>
                    <div className="flex justify-center gap-6 mt-6 w-full">
                        <div className="text-center">
                            <div className="text-2xl font-bold text-emerald-500">{data.extubations.success}</div>
                            <div className="text-xs text-slate-400 font-bold uppercase">Sucesso</div>
                        </div>
                        <div className="w-px bg-slate-200 dark:bg-slate-700"></div>
                        <div className="text-center">
                            <div className="text-2xl font-bold text-red-400">{data.extubations.fail}</div>
                            <div className="text-xs text-slate-400 font-bold uppercase">Falha</div>
                        </div>
                    </div>
                </div>

                {/* Chart: Admissions Trend */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-700">
                    <h3 className="text-lg font-bold text-slate-700 dark:text-slate-200 mb-6 flex items-center gap-2">
                        <i className="fas fa-user-plus text-indigo-500"></i> Admissões (Últimos 6 Meses)
                    </h3>
                    <div className="h-48 w-full flex items-end justify-between gap-2 px-2">
                        {data.admissions.map((count, i) => (
                            <div key={i} className="group relative flex-1 flex flex-col justify-end items-center h-full">
                                <div 
                                    style={{ height: `${Math.min((count / 30) * 100, 100)}%` }} 
                                    className="w-full bg-indigo-100 dark:bg-indigo-900/50 rounded-t-lg relative transition-all duration-500 hover:bg-indigo-200 dark:hover:bg-indigo-800 group-hover:h-full min-h-[4px]"
                                >
                                    <div className="absolute bottom-0 left-0 right-0 top-2 bg-indigo-500 rounded-t-lg opacity-20"></div>
                                    <div className="absolute -top-8 left-1/2 transform -translate-x-1/2 bg-slate-800 text-white text-xs py-1 px-2 rounded opacity-0 group-hover:opacity-100 transition-opacity">
                                        {count}
                                    </div>
                                </div>
                                <div className="mt-2 text-xs text-slate-400 font-bold">M{i+1}</div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Chart: Mechanical Ventilation Time */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-700 lg:col-span-2">
                    <h3 className="text-lg font-bold text-slate-700 dark:text-slate-200 mb-6 flex items-center gap-2">
                        <i className="fas fa-lungs text-pink-500"></i> Tempo de VM (Dias) - Recentes
                    </h3>
                    <div className="h-40 w-full flex items-end justify-between gap-4">
                        {data.mvTime.length > 0 ? data.mvTime.map((days, i) => (
                            <div key={i} className="flex-1 flex flex-col items-center gap-2 group">
                                <div className="text-sm font-bold text-slate-600 dark:text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity transform translate-y-2 group-hover:translate-y-0">{days}d</div>
                                <div 
                                    style={{ height: `${Math.min((days / 30) * 100, 100)}%` }} 
                                    className="w-full max-w-[40px] bg-pink-400 rounded-full shadow-lg shadow-pink-200 dark:shadow-none hover:bg-pink-500 transition-all duration-300 min-h-[4px]"
                                ></div>
                                <div className="text-xs text-slate-400 font-bold">P{i+1}</div>
                            </div>
                        )) : (
                           <div className="w-full h-full flex items-center justify-center text-slate-400">Sem dados recentes de VM</div>
                        )}
                    </div>
                </div>

              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DashboardModal;