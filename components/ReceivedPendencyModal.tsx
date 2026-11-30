
import React from 'react';
import { UserTask } from '../types';
import { markTaskAsRead } from '../services/api';

interface Props {
  task: UserTask | null;
  onClose: () => void;
  onSnooze: (taskId: string) => void;
}

const ReceivedPendencyModal: React.FC<Props> = ({ task, onClose, onSnooze }) => {
  if (!task) return null;

  const handleComplete = async () => {
    try {
      await markTaskAsRead(task.id);
      onClose();
    } catch (err) {
      console.error("Erro ao marcar como lida:", err);
    }
  };

  const isAdminMsg = task.sender_role === 'admin';

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-fadeIn">
      <div className={`rounded-[3rem] p-1 border-4 shadow-2xl w-full max-w-md overflow-hidden animate-bounce-subtle ${
        isAdminMsg 
          ? 'border-indigo-600/30 shadow-[0_0_50px_rgba(79,70,229,0.4)]' 
          : 'border-rose-500/30 shadow-[0_0_50px_rgba(244,63,94,0.3)]'
      }`}>
        <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-8">
            <div className="flex items-center gap-4 mb-6">
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-2xl shadow-lg ${
                    isAdminMsg ? 'bg-indigo-600 text-white' : 'bg-rose-500 text-white animate-pulse'
                }`}>
                    <i className={isAdminMsg ? 'fas fa-user-shield' : 'fas fa-exclamation-triangle'}></i>
                </div>
                <div>
                    <h2 className="text-xl font-display font-black text-slate-900 dark:text-white leading-tight">
                        {isAdminMsg ? 'Comunicado da Gestão' : 'Nova Pendência!'}
                    </h2>
                    <p className={`text-[10px] font-black uppercase tracking-widest ${
                        isAdminMsg ? 'text-indigo-600' : 'text-rose-500'
                    }`}>
                        {isAdminMsg ? 'Diretriz Administrativa' : 'Ação Necessária Imediata'}
                    </p>
                </div>
            </div>

            <div className="space-y-6">
                <div className={`p-5 rounded-3xl border ${
                    isAdminMsg 
                        ? 'bg-indigo-50/30 dark:bg-indigo-900/10 border-indigo-100 dark:border-indigo-800' 
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-100 dark:border-slate-700'
                }`}>
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-3">
                        Enviado por: <span className={isAdminMsg ? 'text-indigo-600 font-black' : 'text-indigo-600'}>
                            {isAdminMsg ? 'COORDENAÇÃO • ' : ''}{task.sender_name}
                        </span>
                    </p>
                    
                    {task.patient_name && (
                        <div className={`mb-3 p-3 rounded-xl border ${
                            isAdminMsg 
                                ? 'bg-white dark:bg-slate-900 border-indigo-100' 
                                : 'bg-indigo-50 dark:bg-indigo-900/30 border-indigo-100'
                        }`}>
                             <p className={`text-[8px] font-black uppercase mb-1 ${isAdminMsg ? 'text-indigo-600' : 'text-indigo-500'}`}>Paciente Associado</p>
                             <p className="text-sm font-bold text-slate-800 dark:text-white">{task.patient_name}</p>
                        </div>
                    )}
                    
                    <p className={`text-base font-bold leading-relaxed italic ${
                        isAdminMsg ? 'text-slate-800 dark:text-slate-100' : 'text-slate-700 dark:text-slate-200'
                    }`}>
                        "{task.message}"
                    </p>
                </div>

                <div className="flex flex-col gap-3">
                    <button 
                        onClick={handleComplete}
                        className={`w-full py-4 rounded-2xl font-black text-xs uppercase tracking-[0.2em] shadow-xl transition-all active:scale-95 flex items-center justify-center gap-3 ${
                            isAdminMsg ? 'bg-slate-900 text-white hover:bg-black' : 'bg-indigo-600 text-white hover:bg-indigo-700'
                        }`}
                    >
                        <i className="fas fa-check-double"></i> 
                        {isAdminMsg ? 'Confirmar Leitura' : 'Marcar como Concluída'}
                    </button>
                    <button 
                        onClick={() => onSnooze(task.id)}
                        className="w-full py-3 text-slate-400 dark:text-slate-500 font-bold text-[10px] uppercase tracking-widest hover:text-slate-600 transition-colors flex items-center justify-center gap-2"
                    >
                        <i className="fas fa-clock"></i> Lembrar em 1 hora
                    </button>
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};

export default ReceivedPendencyModal;
