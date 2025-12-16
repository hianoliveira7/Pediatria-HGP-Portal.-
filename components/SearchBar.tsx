import React from 'react';

interface Props {
  value: string;
  onChange: (val: string) => void;
}

const SearchBar: React.FC<Props> = ({ value, onChange }) => {
  return (
    <div className="relative group w-full max-w-xl mx-auto">
      <div className="absolute -inset-1 bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 rounded-2xl blur opacity-25 group-hover:opacity-60 transition duration-1000 group-hover:duration-200"></div>
      <div className="relative flex items-center bg-white dark:bg-slate-800 rounded-2xl shadow-lg ring-1 ring-black/5">
        <div className="pl-4 text-slate-400">
          <i className="fas fa-search text-lg group-focus-within:text-indigo-500 transition-colors"></i>
        </div>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="O que você procura hoje? (Ex: Escala, VM, Protocolos...)"
          className="w-full bg-transparent border-0 p-4 text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-0 sm:text-base outline-none font-sans font-medium"
        />
        {value && (
            <button 
                onClick={() => onChange('')}
                className="pr-4 text-slate-400 hover:text-red-500 transition-colors"
            >
                <i className="fas fa-times-circle"></i>
            </button>
        )}
      </div>
    </div>
  );
};

export default SearchBar;