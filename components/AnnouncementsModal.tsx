
import React from 'react';
import { Announcement } from '../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  announcements: Announcement[];
  loading: boolean;
}

const AnnouncementsModal: React.FC<Props> = ({ isOpen, onClose, announcements, loading }) => {
  if (!isOpen) return null;

  // Filtrar apenas avisos ativos (se for undefined ou null, assume ativo)
  const activeAnnouncements = announcements.filter(a => a.ativo !== false);

  const getPriorityColor = (priority: string) => {
    const p = priority?.toLowerCase() || 'media';
    if (p.includes('alta') || p === 'high') return 'border-l-red-500 bg-red-50 dark:bg-red-900/20';
    if (p.includes('baixa') || p === 'low') return 'border-l-blue-400 bg-blue-50 dark:bg-blue-900/20';
    return 'border-l-yellow-400 bg-yellow-50 dark:bg-yellow-900/20';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div 
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity" 
        onClick={onClose}
      />
      
      <div className="relative bg-white dark:bg-slate-800 rounded-3xl shadow-2xl w-full max-w-lg max-h-[80vh] overflow-hidden flex flex-col animate-fadeIn border border-white/20">
        
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-700 bg-gradient-to-r from-pediatric-50 to-white dark:from-slate-800 dark:to-slate-800 flex justify-between items-center">
          <h2 className="text-xl font-display font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <i className="fas fa-bullhorn text-pediatric-500"></i>
            Quadro de Avisos
          </h2>
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 transition-colors"
          >
            <i className="fas fa-times"></i>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {loading ? (
            <div className="text-center py-10 text-slate-400">
              <i className="fas fa-circle-notch fa-spin text-3xl mb-3 text-pediatric-400"></i>
              <p>Buscando novidades...</p>
            </div>
          ) : activeAnnouncements.length === 0 ? (
            <div className="text-center py-10 text-slate-400 opacity-70">
              <i className="fas fa-check-circle text-4xl mb-3 text-emerald-400"></i>
              <p>Tudo em ordem! Nenhum aviso novo.</p>
            </div>
          ) : (
            activeAnnouncements.map((aviso) => (
              <div 
                key={aviso.id} 
                className={`p-4 rounded-xl border-l-4 shadow-sm ${getPriorityColor(aviso.prioridade)} animate-fadeIn`}
              >
                <div className="flex justify-between items-start mb-2">
                  <h3 className="font-bold text-slate-800 dark:text-slate-100">{aviso.titulo}</h3>
                  <span className="text-xs bg-white/50 dark:bg-black/20 px-2 py-1 rounded-md text-slate-600 dark:text-slate-300 font-mono">
                    {aviso.data}
                  </span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {aviso.mensagem}
                </p>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-700 text-center">
          <button 
            onClick={onClose}
            className="px-6 py-2 bg-pediatric-600 hover:bg-pediatric-700 text-white rounded-full text-sm font-medium transition-colors shadow-md shadow-pediatric-200 dark:shadow-none"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};

export default AnnouncementsModal;
