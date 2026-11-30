
import React from 'react';

interface Props {
  onClick?: () => void;
}

const ExtubationChart: React.FC<Props> = ({ onClick }) => {
  const data = [
    { label: 'Jan', value: 85, height: '65%' },
    { label: 'Fev', value: 92, height: '75%' },
    { label: 'Mar', value: 88, height: '70%' },
    { label: 'Abr', value: 95, height: '85%' },
    { label: 'Mai', value: 82, height: '60%' },
    { label: 'Jun', value: 98, height: '90%' },
  ];

  return (
    <div 
      onClick={onClick}
      className="relative w-full h-full min-h-[260px] bg-white dark:bg-slate-900 rounded-3xl p-8 shadow-sm border border-slate-200 dark:border-slate-800 cursor-pointer group overflow-hidden hover:shadow-xl transition-all duration-300"
    >
      <div className="absolute top-0 right-0 w-32 h-32 bg-brand-500/5 rounded-full blur-2xl pointer-events-none"></div>

      <div className="relative z-10 flex items-start justify-between mb-4">
        <div>
           <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-brand-50 dark:bg-brand-900/20 flex items-center justify-center text-brand-600 dark:text-brand-400 border border-brand-100 dark:border-brand-800">
                 <i className="fas fa-chart-line"></i>
              </div>
              <div>
                <h3 className="font-display font-extrabold text-lg text-slate-800 dark:text-slate-100 leading-none">
                  Sucesso Extubação
                </h3>
                <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mt-1">Série Histórica • 6 Meses</p>
              </div>
           </div>
        </div>
        
        <div className="text-right">
            <div className="text-2xl font-display font-black text-brand-600">90%</div>
            <div className="text-[9px] uppercase font-black text-slate-400 tracking-tighter">KPI Médio</div>
        </div>
      </div>

      <div className="relative h-[140px] w-full flex items-end justify-between gap-3 mt-6 px-2">
        <div className="absolute top-[15%] left-0 right-0 border-t border-dashed border-slate-100 dark:border-slate-800 z-0"></div>

        {data.map((item, index) => (
          <div key={index} className="relative z-10 flex-1 flex flex-col items-center justify-end h-full group/bar">
            <div className="absolute -top-8 bg-slate-900 text-white text-[9px] font-black py-1 px-2 rounded-lg opacity-0 group-hover/bar:opacity-100 transition-all pointer-events-none shadow-lg z-20">
               {item.value}%
            </div>

            <div className="w-full bg-slate-50 dark:bg-slate-800/50 rounded-t-lg h-full relative overflow-hidden flex items-end">
               <div 
                 style={{ height: item.height }} 
                 className={`
                    w-full relative rounded-t-lg transition-all duration-700 ease-out group-hover/bar:brightness-110
                    ${index === data.length - 1 
                        ? 'bg-brand-600 shadow-[0_0_15px_rgba(22,163,74,0.3)]' 
                        : 'bg-teal-500 opacity-60'
                    }
                 `}
               >
               </div>
            </div>

            <span className="text-[9px] font-black text-slate-400 mt-2 uppercase tracking-tighter group-hover/bar:text-brand-600 transition-colors">
                {item.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ExtubationChart;
