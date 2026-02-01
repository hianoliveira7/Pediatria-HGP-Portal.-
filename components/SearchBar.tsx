
import React from 'react';

interface Props {
  value: string;
  onChange: (val: string) => void;
}

const SearchBar: React.FC<Props> = ({ value, onChange }) => {
  return (
    <div className="relative w-full max-w-2xl mx-auto">
      <div className="relative flex items-center bg-white/50 dark:bg-slate-800/50 backdrop-blur-xl rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm focus-within:shadow-md focus-within:border-indigo-400 dark:focus-within:border-indigo-500 transition-all duration-300">
        <div className="pl-5 text-slate-400 dark:text-slate-500">
          <i className="fas fa-search text-base"></i>
        </div>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Pesquisar ferramentas, protocolos ou postos..."
          className="w-full bg-transparent border-0 py-4 px-4 text-slate-800 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:ring-0 outline-none font-sans font-semibold text-sm"
        />
        {value && (
            <button 
                onClick={() => onChange('')}
                className="pr-5 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 transition-colors"
            >
                <i className="fas fa-times-circle"></i>
            </button>
        )}
      </div>
    </div>
  );
};

export default SearchBar;
