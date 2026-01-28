import React from 'react';

const LiveStatusStrip: React.FC = () => {
  return (
    <div className="w-full max-w-5xl mx-auto mt-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-1 bg-white/40 dark:bg-slate-800/40 backdrop-blur-md rounded-2xl p-1 border border-slate-200/50 dark:border-slate-700/50 overflow-hidden shadow-sm">
        
        {/* Item 1: Status do Plantão */}
        <div className="flex items-center gap-4 px-6 py-3 bg-white/60 dark:bg-slate-800/60 rounded-xl hover:bg-white transition-colors duration-300">
          <div className="relative">
            <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
            </span>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-100 dark:border-emerald-800">
               <i className="fas fa-user-check"></i>
            </div>
          </div>
          <div>
            <p className="text-[10px] uppercase font-bold text-slate-400 tracking-widest mb-0.5">Equipe</p>
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">Plantão Ativo</p>
          </div>
        </div>

        {/* Item 2: Ocupação */}
        <div className="flex items-center gap-4 px-6 py-3 bg-white/60 dark:bg-slate-800/60 rounded-xl hover:bg-white transition-colors duration-300">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center border border-indigo-100 dark:border-indigo-800">
             <i className="fas fa-chart-line"></i>
          </div>
          <div className="flex-1">
             <p className="text-[10px] uppercase font-bold text-slate-400 tracking-widest mb-0.5">Ocupação UTI</p>
             <div className="flex items-center gap-2">
                <p className="text-sm font-bold text-slate-700 dark:text-slate-200">85%</p>
                <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-500 rounded-full w-[85%]"></div>
                </div>
             </div>
          </div>
        </div>

        {/* Item 3: Próximo Evento */}
        <div className="flex items-center gap-4 px-6 py-3 bg-white/60 dark:bg-slate-800/60 rounded-xl hover:bg-white transition-colors duration-300">
          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 flex items-center justify-center border border-amber-100 dark:border-amber-800">
             <i className="fas fa-clock"></i>
          </div>
          <div>
             <p className="text-[10px] uppercase font-bold text-slate-400 tracking-widest mb-0.5">Próximo Round</p>
             <p className="text-sm font-bold text-slate-700 dark:text-slate-200">Hoje às 14:00</p>
          </div>
        </div>

      </div>
    </div>
  );
};

export default LiveStatusStrip;