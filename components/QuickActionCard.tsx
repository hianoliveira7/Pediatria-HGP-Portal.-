
import React from 'react';
import { ResourceItem, CardTheme } from '../types';

interface Props {
  item: ResourceItem;
  onClick?: (e: React.MouseEvent) => void;
}

const QuickActionCard: React.FC<Props> = ({ item, onClick }) => {
  const theme = item.theme || 'blue';

  const getAccentColor = (t: CardTheme) => {
    switch (t) {
      case 'pink': return 'text-rose-500 bg-rose-50 dark:bg-rose-900/20 border-rose-100 dark:border-rose-800';
      case 'yellow': return 'text-amber-500 bg-amber-50 dark:bg-amber-900/20 border-amber-100 dark:border-amber-800';
      case 'green': return 'text-emerald-500 bg-emerald-50 dark:bg-emerald-900/20 border-emerald-100 dark:border-emerald-800';
      case 'purple': return 'text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20 border-indigo-100 dark:border-indigo-800';
      case 'blue':
      default: return 'text-blue-500 bg-blue-50 dark:bg-blue-900/20 border-blue-100 dark:border-blue-800';
    }
  };

  const accentStyles = getAccentColor(theme);

  const isExternal = item.url && item.url !== '#';

  return (
    <a 
      href={item.url}
      target={isExternal ? '_blank' : undefined}
      rel={isExternal ? 'noopener noreferrer' : undefined}
      onClick={(e) => {
        if (!isExternal) e.preventDefault();
        onClick?.(e);
      }}
      className="group relative flex flex-col bg-white dark:bg-slate-800 rounded-3xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow-xl hover:border-slate-300 dark:hover:border-slate-600 transition-all duration-300 ease-out hover:-translate-y-1 overflow-hidden"
    >
      <div className={`absolute top-0 left-0 w-full h-1 bg-gradient-to-r ${theme === 'blue' ? 'from-blue-400 to-indigo-400' : theme === 'pink' ? 'from-rose-400 to-pink-400' : theme === 'green' ? 'from-emerald-400 to-teal-400' : theme === 'purple' ? 'from-indigo-400 to-purple-400' : 'from-amber-400 to-yellow-400'} opacity-0 group-hover:opacity-100 transition-opacity`}></div>

      <div className="flex items-center justify-between mb-4">
        <div className={`w-12 h-12 flex items-center justify-center rounded-2xl ${accentStyles} text-xl transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3 border`}>
          <i className={item.icon}></i>
        </div>
        <div className="opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
          <i className="fas fa-chevron-right text-slate-300 dark:text-slate-500"></i>
        </div>
      </div>
      
      <div>
        <h3 className="font-display font-bold text-base text-slate-800 dark:text-slate-100 mb-1 leading-tight group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
          {item.title}
        </h3>
        <p className="text-xs font-sans font-semibold text-slate-500 dark:text-slate-400 line-clamp-2">
          {item.description}
        </p>
      </div>

      <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-slate-50 dark:bg-slate-700/30 rounded-full scale-0 group-hover:scale-100 transition-transform duration-500 -z-10 opacity-50"></div>
    </a>
  );
};

export default QuickActionCard;
