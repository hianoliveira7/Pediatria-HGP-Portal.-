import React from 'react';
import { ResourceItem, CardTheme } from '../types';

interface Props {
  item: ResourceItem;
}

const QuickActionCard: React.FC<Props> = ({ item }) => {
  const theme = item.theme || 'blue';

  const getThemeStyles = (t: CardTheme) => {
    switch (t) {
      case 'pink':
        return {
          iconBg: 'bg-pink-100 text-pink-500 dark:bg-pink-900/30 dark:text-pink-300',
          hoverBg: 'group-hover:bg-pink-50/80 dark:group-hover:bg-pink-900/10',
          border: 'group-hover:border-pink-200 dark:group-hover:border-pink-800',
          shadow: 'hover:shadow-pink-100 dark:hover:shadow-none'
        };
      case 'yellow':
        return {
          iconBg: 'bg-yellow-100 text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-300',
          hoverBg: 'group-hover:bg-yellow-50/80 dark:group-hover:bg-yellow-900/10',
          border: 'group-hover:border-yellow-200 dark:group-hover:border-yellow-800',
          shadow: 'hover:shadow-yellow-100 dark:hover:shadow-none'
        };
      case 'green':
        return {
          iconBg: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300',
          hoverBg: 'group-hover:bg-emerald-50/80 dark:group-hover:bg-emerald-900/10',
          border: 'group-hover:border-emerald-200 dark:group-hover:border-emerald-800',
          shadow: 'hover:shadow-emerald-100 dark:hover:shadow-none'
        };
      case 'purple':
        return {
          iconBg: 'bg-purple-100 text-purple-500 dark:bg-purple-900/30 dark:text-purple-300',
          hoverBg: 'group-hover:bg-purple-50/80 dark:group-hover:bg-purple-900/10',
          border: 'group-hover:border-purple-200 dark:group-hover:border-purple-800',
          shadow: 'hover:shadow-purple-100 dark:hover:shadow-none'
        };
      case 'blue':
      default:
        return {
          iconBg: 'bg-blue-100 text-blue-500 dark:bg-blue-900/30 dark:text-blue-300',
          hoverBg: 'group-hover:bg-blue-50/80 dark:group-hover:bg-blue-900/10',
          border: 'group-hover:border-blue-200 dark:group-hover:border-blue-800',
          shadow: 'hover:shadow-blue-100 dark:hover:shadow-none'
        };
    }
  };

  const styles = getThemeStyles(theme);

  return (
    <a 
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
      className={`
        group relative flex flex-col h-full
        bg-white dark:bg-slate-800
        rounded-[2rem] /* Super rounded corners */
        border border-slate-100 dark:border-slate-700
        ${styles.border}
        shadow-sm hover:shadow-xl ${styles.shadow}
        transition-all duration-300 ease-out
        hover:-translate-y-1
        overflow-hidden
      `}
    >
      {/* Background Soft Glow on Hover */}
      <div className={`absolute inset-0 opacity-0 transition-opacity duration-500 ${styles.hoverBg}`}></div>

      <div className="relative p-6 flex-1 flex flex-col items-start z-10">
        <div className="flex justify-between w-full mb-4">
            <div className={`
                w-14 h-14 
                flex items-center justify-center 
                rounded-2xl
                ${styles.iconBg}
                text-2xl
                shadow-sm
                transition-transform duration-300
                group-hover:scale-110 group-hover:rotate-3
            `}>
                <i className={`${item.icon}`}></i>
            </div>
            
            <div className="w-8 h-8 rounded-full bg-slate-50 dark:bg-slate-700 flex items-center justify-center text-slate-300 group-hover:text-slate-500 transition-colors">
                 <i className="fas fa-arrow-right text-xs -rotate-45 group-hover:rotate-0 transition-transform duration-300"></i>
            </div>
        </div>
        
        <h3 className="font-display font-bold text-lg text-slate-700 dark:text-slate-100 mb-2 leading-tight">
          {item.title}
        </h3>
        
        <p className="text-sm font-sans font-medium text-slate-400 dark:text-slate-500 leading-snug">
          {item.description}
        </p>
      </div>
    </a>
  );
};

export default QuickActionCard;