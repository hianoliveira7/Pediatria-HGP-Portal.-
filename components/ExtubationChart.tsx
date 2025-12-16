import React from 'react';

interface Props {
  onClick?: () => void;
}

const ExtubationChart: React.FC<Props> = ({ onClick }) => {
  // Dados simulados para visualização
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
      className="relative w-full h-full min-h-[260px] bg-white dark:bg-slate-800 rounded-[2rem] p-6 shadow-sm border border-slate-100 dark:border-slate-700 cursor-pointer group overflow-hidden hover:shadow-xl hover:scale-[1.01] transition-all duration-300"
    >
      {/* Background Decor */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/5 rounded-full blur-2xl pointer-events-none"></div>
      <div className="absolute bottom-0 left-0 w-32 h-32 bg-blue-500/5 rounded-full blur-2xl pointer-events-none"></div>

      {/* Header */}
      <div className="relative z-10 flex items-start justify-between mb-2">
        <div>
           <div className="flex items-center gap-3 mb-1">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-purple-100 to-indigo-100 dark:from-purple-900/30 dark:to-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shadow-sm">
                 <i className="fas fa-chart-bar"></i>
              </div>
              <div>
                <h3 className="font-display font-bold text-lg text-slate-700 dark:text-slate-200 leading-none">
                  Sucesso Extubação
                </h3>
                <p className="text-xs text-slate-400 font-bold mt-1">Últimos 6 meses</p>
              </div>
           </div>
        </div>
        
        {/* Badge de Média */}
        <div className="text-right">
            <div className="text-2xl font-display font-bold text-emerald-500">90%</div>
            <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Média Geral</div>
        </div>
      </div>

      {/* Chart Area */}
      <div className="relative h-[160px] w-full flex items-end justify-between gap-2 sm:gap-4 mt-4 px-2">
        
        {/* Linha de Meta (Pontilhada) */}
        <div className="absolute top-[15%] left-0 right-0 border-t border-dashed border-slate-200 dark:border-slate-600 z-0 flex items-center">
            <span className="bg-slate-50 dark:bg-slate-800 text-[10px] text-slate-400 px-1 ml-auto mr-2">Meta: 95%</span>
        </div>

        {data.map((item, index) => (
          <div key={index} className="relative z-10 flex-1 flex flex-col items-center justify-end h-full group/bar">
            
            {/* Tooltip on Hover */}
            <div className="absolute -top-8 bg-slate-800 text-white text-[10px] font-bold py-1 px-2 rounded-lg opacity-0 group-hover/bar:opacity-100 transition-all duration-300 transform translate-y-2 group-hover/bar:translate-y-0 pointer-events-none shadow-lg whitespace-nowrap z-20">
               {item.value}%
            </div>

            {/* Bar Container */}
            <div className="w-full bg-slate-100 dark:bg-slate-700/50 rounded-t-xl h-full relative overflow-hidden flex items-end">
               {/* Animated Bar */}
               <div 
                 style={{ height: item.height }} 
                 className={`
                    w-full relative rounded-t-xl transition-all duration-700 ease-out group-hover/bar:brightness-110
                    ${index === data.length - 1 
                        ? 'bg-gradient-to-t from-emerald-500 to-teal-400 shadow-[0_0_15px_rgba(52,211,153,0.4)]' 
                        : 'bg-gradient-to-t from-indigo-500 to-purple-400 opacity-80'
                    }
                 `}
               >
                  {/* Subtle shine effect */}
                  <div className="absolute top-0 left-0 right-0 h-[1px] bg-white/40"></div>
               </div>
            </div>

            {/* Label */}
            <span className="text-[10px] font-bold text-slate-400 mt-2 uppercase tracking-wide group-hover/bar:text-indigo-500 transition-colors">
                {item.label}
            </span>
          </div>
        ))}
      </div>

      {/* Hover Overlay Hint */}
      <div className="absolute inset-0 bg-white/60 dark:bg-slate-900/60 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center z-20">
         <div className="bg-white dark:bg-slate-800 px-4 py-2 rounded-full shadow-lg transform translate-y-4 group-hover:translate-y-0 transition-transform duration-300 flex items-center gap-2">
            <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400">Ver Detalhes</span>
            <i className="fas fa-external-link-alt text-xs text-indigo-400"></i>
         </div>
      </div>
    </div>
  );
};

export default ExtubationChart;