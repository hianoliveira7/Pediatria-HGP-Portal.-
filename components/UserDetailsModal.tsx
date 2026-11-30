
import React from 'react';
import { createPortal } from 'react-dom';
import { UserProfile } from '../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile | null;
}

const UserDetailsModal: React.FC<Props> = ({ isOpen, onClose, user }) => {
  if (!isOpen || !user) return null;

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return 'Não informado';
    return new Date(dateStr).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6">
      <div 
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity" 
        onClick={onClose}
      />
      
      <div className="relative bg-white dark:bg-slate-800 rounded-[2rem] shadow-2xl w-full max-w-lg overflow-hidden flex flex-col animate-fadeIn border border-white/20 z-10">
        
        {/* Header com Avatar e Capa */}
        <div className="relative h-32 bg-gradient-to-r from-slate-800 to-indigo-900 shrink-0">
           <button 
             onClick={onClose}
             className="absolute top-4 right-4 w-8 h-8 rounded-full bg-black/20 hover:bg-black/40 text-white flex items-center justify-center transition-colors backdrop-blur-md z-20"
           >
             <i className="fas fa-times"></i>
           </button>
           
           <div className="absolute -bottom-10 left-8 flex items-end gap-4">
               <div className="w-20 h-20 rounded-2xl bg-white dark:bg-slate-800 p-1 shadow-xl border-2 border-white/10">
                   {user.avatar_url ? (
                       <img src={user.avatar_url} alt="Avatar" className="w-full h-full rounded-xl object-cover" />
                   ) : (
                       <div className="w-full h-full rounded-xl bg-indigo-50 dark:bg-indigo-900/50 flex items-center justify-center text-indigo-500 dark:text-indigo-300 text-2xl font-bold uppercase">
                           {user.full_name?.substring(0, 2) || 'US'}
                       </div>
                   )}
               </div>
               <div className="mb-2">
                   <h2 className="text-xl font-bold text-slate-800 dark:text-white leading-tight">{user.full_name}</h2>
                   <span className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-widest border ${user.role === 'admin' ? 'bg-purple-100 text-purple-700 border-purple-200' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                        {user.role === 'admin' ? 'Administrador' : 'Fisioterapeuta'}
                   </span>
               </div>
           </div>
        </div>

        {/* Content */}
        <div className="pt-14 pb-8 px-8 bg-slate-50/50 dark:bg-slate-900/30 overflow-y-auto max-h-[60vh]">
            
            <div className="space-y-6">
                
                {/* Seção 1: Contato e Registro */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
                    <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4 border-b border-slate-100 dark:border-slate-800 pb-2">Dados Profissionais</h3>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <p className="text-[9px] text-slate-400 uppercase font-bold">Email</p>
                            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 truncate" title={user.email}>{user.email || '—'}</p>
                        </div>
                        <div>
                            <p className="text-[9px] text-slate-400 uppercase font-bold">Registro (CREFITO)</p>
                            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{user.professional_register || '—'}</p>
                        </div>
                        <div>
                            <p className="text-[9px] text-slate-400 uppercase font-bold">Especialidade</p>
                            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{user.specialty || '—'}</p>
                        </div>
                        <div>
                            <p className="text-[9px] text-slate-400 uppercase font-bold">Status</p>
                            <p className={`text-sm font-bold ${user.is_approved ? 'text-emerald-500' : 'text-rose-500'}`}>
                                {user.is_approved ? 'Ativo / Aprovado' : 'Pendente / Bloqueado'}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Seção 2: Dados Pessoais */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
                    <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4 border-b border-slate-100 dark:border-slate-800 pb-2">Dados Pessoais</h3>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <p className="text-[9px] text-slate-400 uppercase font-bold">Telefone / Celular</p>
                            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{user.phone || '—'}</p>
                        </div>
                        <div>
                            <p className="text-[9px] text-slate-400 uppercase font-bold">Data de Nascimento</p>
                            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{formatDate(user.birth_date)}</p>
                        </div>
                    </div>
                </div>

                {/* Seção 3: Emergência */}
                <div className="bg-rose-50/50 dark:bg-rose-900/10 p-5 rounded-2xl border border-rose-100 dark:border-rose-800/30 shadow-sm">
                    <h3 className="text-[10px] font-bold text-rose-400 uppercase tracking-widest mb-4 border-b border-rose-100 dark:border-rose-800/30 pb-2">Em Caso de Emergência</h3>
                    <div>
                        <p className="text-[9px] text-rose-400 uppercase font-bold">Contato (Nome e Telefone)</p>
                        <p className="text-sm font-bold text-slate-700 dark:text-slate-200">{user.emergency_contact || 'Não informado'}</p>
                    </div>
                </div>

                <div className="text-center pt-2">
                    <p className="text-[9px] text-slate-400">ID do Usuário: {user.id}</p>
                    <p className="text-[9px] text-slate-400">Cadastrado em: {new Date(user.created_at || Date.now()).toLocaleDateString()}</p>
                </div>

            </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default UserDetailsModal;
