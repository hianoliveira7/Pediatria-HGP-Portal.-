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
          bg: 'bg-fun-pink/40 hover:bg-fun-pink/60 dark:bg-pink-900/30 dark:hover:bg-pink-900/50',
          border: 'border-pink-300 dark:border-pink-700',
          iconBg: 'bg-white text-pink-500 dark:bg-pink-800 dark:text-pink-200',
          text: 'text-pink-900 dark:text-pink-100',
          subtext: 'text-pink-700/70 dark:text-pink-200/60'
        };
      case 'yellow':
        return {
          bg: 'bg-fun-yellow/50 hover:bg-fun-yellow/70 dark:bg-yellow-900/30 dark:hover:bg-yellow-900/50',
          border: 'border-yellow-300 dark:border-yellow-700',
          iconBg: 'bg-white text-yellow-500 dark:bg-yellow-800 dark:text-yellow-200',
          text: 'text-yellow-900 dark:text-yellow-100',
          subtext: 'text-yellow-800/70 dark:text-yellow-200/60'
        };
      case 'green':
        return {
          bg: 'bg-fun-green/50 hover:bg-fun-green/70 dark:bg-emerald-900/30 dark:hover:bg-emerald-900/50',
          border: 'border-emerald-300 dark:border-emerald-700',
          iconBg: 'bg-white text-emerald-500 dark:bg-emerald-800 dark:text-emerald-200',
          text: 'text-emerald-900 dark:text-emerald-100',
          subtext: 'text-emerald-800/70 dark:text-emerald-200/60'
        };
      case 'purple':
        return {
          bg: 'bg-fun-purple/50 hover:bg-fun-purple/70 dark:bg-purple-900/30 dark:hover:bg-purple-900/50',
          border: 'border-purple-300 dark:border-purple-700',
          iconBg: 'bg-white text-purple-500 dark:bg-purple-800 dark:text-purple-200',
          text: 'text-purple-900 dark:text-purple-100',
          subtext: 'text-purple-800/70 dark:text-purple-200/60'
        };
      case 'blue':
      default:
        return {
          bg: 'bg-fun-blue/40 hover:bg-fun-blue/60 dark:bg-blue-900/30 dark:hover:bg-blue-900/50',
          border: 'border-blue-300 dark:border-blue-700',
          iconBg: 'bg-white text-blue-500 dark:bg-blue-800 dark:text-blue-200',
          text: 'text-blue-900 dark:text-blue-100',
          subtext: 'text-blue-800/70 dark:text-blue-200/60'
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
        group relative flex items-center 
        p-6 md:p-7
        ${styles.bg} ${styles.border}
        border-2 
        backdrop-blur-sm
        rounded-[2rem] 
        shadow-[0_4px_0_0_rgba(0,0,0,0.05)] hover:shadow-[0_8px_0_0_rgba(0,0,0,0.05)]
        dark:shadow-none
        transition-all duration-300 transform 
        hover:-translate-y-2 hover:rotate-1
        cursor-pointer
        h-full
      `}
    >
      <div className={`
        flex-shrink-0 w-16 h-16 
        flex items-center justify-center 
        rounded-full 
        ${styles.iconBg}
        text-3xl 
        shadow-sm
        group-hover:scale-110 group-hover:rotate-6 
        transition-transform duration-300
      `}>
        <i className={`${item.icon} group-hover:animate-pulse`}></i>
      </div>
      
      <div className="ml-5 flex-1">
        <h3 className={`font-display font-bold text-xl leading-tight ${styles.text} transition-transform duration-300 origin-left group-hover:scale-105`}>
          {item.title}
        </h3>
        <p className={`text-sm font-sans mt-1.5 font-medium ${styles.subtext}`}>
          {item.description}
        </p>
      </div>

      <div className={`
        opacity-0 group-hover:opacity-100 
        transition-all duration-300 
        ${styles.text} 
        transform translate-x-2 group-hover:translate-x-0
        text-lg
      `}>
        <i className="fas fa-arrow-right"></i>
      </div>
    </a>
  );
};

export default QuickActionCard;