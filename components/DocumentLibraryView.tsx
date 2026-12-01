import React, { useState, useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import { fetchDocuments } from '../services/api';
import { resolveStoredDocumentBlobUrl } from '../src/lib/firestoreClient';
import { DocumentItem } from '../types';

interface Props {
  category: 'protocolo' | 'estudo';
  onBack: () => void;
}

const DocumentLibraryView: React.FC<Props> = ({ category, onBack }) => {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [openingDocId, setOpeningDocId] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{ title: string; url: string; isBlob: boolean } | null>(null);

  useEffect(() => {
    fetchDocuments().then(data => {
      setDocuments(data.filter(d => d.category === category));
      setLoading(false);
    });
  }, [category]);

  useEffect(() => {
    return () => {
      if (previewDoc?.isBlob) {
        URL.revokeObjectURL(previewDoc.url);
      }
    };
  }, [previewDoc]);

  const closePreview = () => {
    if (previewDoc?.isBlob) {
      URL.revokeObjectURL(previewDoc.url);
    }
    setPreviewDoc(null);
  };

  const handleOpenDocument = async (doc: DocumentItem) => {
    setOpeningDocId(doc.id);
    try {
      const isFirestoreFile = doc.file_path.startsWith('firestore-file://');
      const resolvedUrl = await resolveStoredDocumentBlobUrl(doc.file_path);
      setPreviewDoc({ title: doc.title, url: resolvedUrl, isBlob: isFirestoreFile });
    } catch (err: any) {
      toast.error(err?.message || 'Não foi possível abrir o documento.');
    } finally {
      setOpeningDocId(null);
    }
  };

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
            <p className="text-xs text-slate-500 font-bold uppercase tracking-widest mt-2">Biblioteca Digital UTI Pediátrica</p>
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
        <div className="space-y-6">
          {folders.map(([folder, docs]) => (
            <div key={folder} className="bg-white dark:bg-slate-800 rounded-3xl p-6 border shadow-sm">
               <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4 flex items-center gap-2"><i className="fas fa-folder-open text-indigo-400"></i> {folder}</h3>
               <div className="space-y-2">
                 {docs.map(doc => (
                   <button
                      key={doc.id}
                      type="button"
                      disabled={openingDocId === doc.id}
                      onClick={() => handleOpenDocument(doc)}
                      className="w-full text-left flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-900 rounded-xl hover:bg-indigo-50 dark:hover:bg-indigo-900 transition-all group disabled:opacity-60"
                   >
                      <div className="flex items-center gap-3">
                         <i className="fas fa-file-pdf text-rose-500"></i>
                         <span className="text-sm font-bold text-slate-700 dark:text-slate-200">{doc.title}</span>
                      </div>
                      {openingDocId === doc.id ? (
                        <i className="fas fa-circle-notch fa-spin text-xs text-indigo-500"></i>
                      ) : (
                        <i className="fas fa-eye text-xs text-slate-300 group-hover:text-indigo-500"></i>
                      )}
                   </button>
                 ))}
               </div>
            </div>
          ))}
          {folders.length === 0 && <div className="text-center py-20 text-slate-400 italic">Nenhum documento encontrado nesta categoria.</div>}
        </div>
      )}

      {previewDoc && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 w-full max-w-5xl h-[85vh] rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3 overflow-hidden">
                <i className="fas fa-file-pdf text-rose-500 text-lg shrink-0"></i>
                <h3 className="font-bold text-slate-800 dark:text-white truncate">{previewDoc.title}</h3>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <a
                  href={previewDoc.url}
                  download={`${previewDoc.title}.pdf`}
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold uppercase tracking-wider hover:bg-indigo-700 transition-all flex items-center gap-2"
                >
                  <i className="fas fa-download"></i>
                  Baixar PDF
                </a>
                <button
                  type="button"
                  onClick={closePreview}
                  className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-rose-500 flex items-center justify-center transition-all"
                  aria-label="Fechar visualização"
                >
                  <i className="fas fa-times"></i>
                </button>
              </div>
            </div>
            <iframe
              src={previewDoc.url}
              title={previewDoc.title}
              className="w-full flex-1 bg-slate-100 dark:bg-slate-950"
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default DocumentLibraryView;
