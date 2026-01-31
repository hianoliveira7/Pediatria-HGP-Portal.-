
import React, { useState, useEffect, useMemo } from 'react';
import { fetchDocuments } from '../services/api.ts';
import { DocumentItem } from '../types.ts';

interface Props {
  category: 'protocolo' | 'estudo';
  onBack: () => void;
}

const DocumentLibraryView: React.FC<Props> = ({ category, onBack }) => {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchDocuments().then(data => {
      setDocuments(data.filter(d => d.category === category));
      setLoading(false);
    });
  }, [category]);

  const folders = useMemo(() => {
    const map: Record<string, DocumentItem[]> = {};
    documents.filter(d => d.title.toLowerCase().includes(searchTerm.toLowerCase())).forEach(doc => {
      if (!map[doc.folder_name]) map[doc.folder_name] = [];
      map[doc.folder_name].push(doc);
    });
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b));
  }, [documents, searchTerm]);

  return (
    <div className="flex flex-col h-full animate-fadeIn pb-20">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-indigo-600 transition-all shadow-sm"><i className="fas fa-arrow-left"></i></button>
          <div>
            <h2 className="text-3xl font-display font-bold text-slate-800 dark:text-white leading-none uppercase">{category}s</h2>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-2">Biblioteca Digital UTI Pediátrica</p>
          </div>
        </div>
        <div className="relative w-64">
           <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-slate-300"></i>
           <input placeholder="Filtrar arquivos..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-full pl-10 pr-4 py-3 bg-white dark:bg-slate-800 border rounded-2xl text-xs font-bold" />
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20 text-indigo-500"><i className="fas fa-circle-notch fa-spin text-4xl"></i></div>
      ) : (
        <div className="space-y-8">
          {folders.map(([folder, docs]) => (
            <div key={folder} className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border shadow-sm">
               <h3 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] mb-6 flex items-center gap-2"><i className="fas fa-folder-open text-indigo-400"></i> {folder}</h3>
               <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                 {docs.map(doc => (
                   <a key={doc.id} href={doc.file_path} target="_blank" rel="noreferrer" className="flex items-center gap-4 p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl border border-transparent hover:border-indigo-400 hover:bg-white dark:hover:bg-slate-800 transition-all group">
                      <div className="w-12 h-12 rounded-xl bg-white dark:bg-slate-800 flex items-center justify-center text-rose-500 text-xl shadow-sm group-hover:scale-110 transition-transform"><i className="fas fa-file-pdf"></i></div>
                      <div className="overflow-hidden">
                        <p className="text-sm font-bold text-slate-700 dark:text-slate-200 truncate pr-2">{doc.title}</p>
                        <p className="text-[10px] font-black text-indigo-500 uppercase tracking-widest">Visualizar PDF</p>
                      </div>
                   </a>
                 ))}
               </div>
            </div>
          ))}
          {folders.length === 0 && <div className="text-center py-20 text-slate-400 italic">Nenhum documento encontrado nesta categoria.</div>}
        </div>
      )}
    </div>
  );
};

export default DocumentLibraryView;
