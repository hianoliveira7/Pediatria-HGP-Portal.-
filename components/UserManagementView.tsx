
import React, { useState, useMemo } from 'react';
import { UserProfile, PasswordResetRequest } from '../types';
import UserDetailsModal from './UserDetailsModal';

interface Props {
  users: UserProfile[];
  passwordRequests?: PasswordResetRequest[];
  onUpdateRole: (userId: string, newRole: 'admin' | 'user') => void;
  onApprove: (userId: string) => void;
  onReject: (userId: string) => void;
  onDeleteUser: (userId: string) => void;
  onApproveReset?: (requestId: string) => void;
  onRejectReset?: (requestId: string) => void;
}

const UserManagementView: React.FC<Props> = ({ 
  users, 
  passwordRequests = [], 
  onUpdateRole, 
  onApprove, 
  onReject,
  onDeleteUser,
  onApproveReset,
  onRejectReset
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [viewUser, setViewUser] = useState<UserProfile | null>(null);

  const pendingUsers = useMemo(() => {
    return users.filter(u => !u.is_approved);
  }, [users]);

  const filteredUsers = useMemo(() => {
    return users.filter(u => 
      u.full_name.toLowerCase().includes(searchTerm.toLowerCase()) || 
      (u.email || '').toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [users, searchTerm]);

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Modal de Detalhes */}
      <UserDetailsModal 
        isOpen={!!viewUser} 
        onClose={() => setViewUser(null)} 
        user={viewUser} 
      />

      {/* Solicitações de Cadastro Pendentes */}
      {pendingUsers.length > 0 && (
        <div className="bg-rose-50/70 dark:bg-rose-900/10 p-8 rounded-[2.5rem] border border-rose-200 dark:border-rose-800/50 shadow-sm">
          <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-lg text-rose-800 dark:text-rose-300 flex items-center gap-2">
                <i className="fas fa-user-clock"></i>
                Solicitações de Cadastro Pendentes ({pendingUsers.length})
              </h3>
              <p className="text-xs text-rose-600/80 dark:text-rose-400/70 font-medium mt-1">
                Novos profissionais aguardando liberação do Administrador para acessar o portal.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {pendingUsers.map(reqUser => (
              <div key={reqUser.id} className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-rose-100 dark:border-rose-800/60 shadow-sm flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-indigo-50 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-bold text-xs uppercase shrink-0 overflow-hidden">
                      {reqUser.avatar_url ? (
                        <img src={reqUser.avatar_url} alt="Avatar" className="w-full h-full object-cover" />
                      ) : (
                        reqUser.full_name.substring(0, 2)
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-slate-800 dark:text-white truncate">{reqUser.full_name}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{reqUser.email}</p>
                    </div>
                  </div>

                  <div className="p-3.5 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-1.5 text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="text-[10px] font-black text-slate-400 uppercase">CREFITO:</span>
                      <span className="font-bold text-slate-700 dark:text-slate-200">{reqUser.professional_register || 'Não informado'}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[10px] font-black text-slate-400 uppercase">Especialidade:</span>
                      <span className="font-bold text-slate-700 dark:text-slate-200">{reqUser.specialty || 'Não informado'}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[10px] font-black text-slate-400 uppercase">Telefone:</span>
                      <span className="font-bold text-slate-700 dark:text-slate-200">{reqUser.phone || 'Não informado'}</span>
                    </div>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => onApprove(reqUser.id)}
                    className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-md"
                  >
                    <i className="fas fa-check mr-1"></i> Aprovar Acesso
                  </button>
                  <button
                    onClick={() => {
                      if (confirm(`Deseja recusar e remover a solicitação de ${reqUser.full_name}?`)) {
                        onReject(reqUser.id);
                      }
                    }}
                    className="py-2.5 px-4 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-md"
                  >
                    <i className="fas fa-times"></i>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Seção de Solicitações de Senha */}
      {passwordRequests.length > 0 && (
        <div className="bg-amber-50 dark:bg-amber-900/10 p-8 rounded-[2.5rem] border border-amber-100 dark:border-amber-800/50 shadow-sm">
          <div className="mb-6">
            <h3 className="font-bold text-lg text-amber-800 dark:text-amber-400 flex items-center gap-2">
              <i className="fas fa-key"></i>
              Solicitações de Redefinição de Senha
            </h3>
            <p className="text-xs text-amber-600/70 dark:text-amber-400/50 font-medium uppercase tracking-widest mt-1">Aprovação necessária para alteração de credenciais.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {passwordRequests.map(req => (
              <div key={req.id} className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-amber-100 dark:border-amber-800 shadow-sm flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center text-amber-600">
                    <i className="fas fa-user"></i>
                  </div>
                  <div>
                    <p className="font-bold text-sm text-slate-800 dark:text-white">{req.full_name}</p>
                    <p className="text-[10px] text-slate-400 font-medium uppercase tracking-tighter">{req.email}</p>
                  </div>
                </div>
                
                <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-100 dark:border-slate-800">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Nova Senha Solicitada</p>
                  <p className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300">••••••••</p>
                </div>

                <div className="flex gap-2 mt-2">
                  <button 
                    onClick={() => onApproveReset?.(req.id)}
                    className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[9px] font-black uppercase tracking-widest transition-all shadow-md"
                  >
                    Aprovar
                  </button>
                  <button 
                    onClick={() => onRejectReset?.(req.id)}
                    className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-[9px] font-black uppercase tracking-widest transition-all shadow-md"
                  >
                    Recusar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
          <div>
            <h3 className="font-bold text-lg text-slate-800 dark:text-white flex items-center gap-2">
              <i className="fas fa-users-cog text-indigo-500"></i>
              Membros da Equipe
            </h3>
            <p className="text-xs text-slate-400 font-medium">Controle total sobre cargos e permissões de acesso.</p>
          </div>
          <div className="relative w-full md:w-80">
            <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-sm"></i>
            <input 
              type="text" 
              placeholder="Buscar por nome ou e-mail..." 
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-12 pr-6 py-3.5 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 rounded-2xl text-sm outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                <th className="px-6 py-4">Membro</th>
                <th className="px-6 py-4">Acesso</th>
                <th className="px-6 py-4">Cargo Atual</th>
                <th className="px-6 py-4 text-center">Ficha</th>
                <th className="px-6 py-4 text-right">Ações de Gestão</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-800/50">
              {filteredUsers.length > 0 ? filteredUsers.map((user) => (
                <tr key={user.id} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors">
                  <td className="px-6 py-5">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-bold text-xs uppercase border border-slate-100 dark:border-slate-800">
                        {user.avatar_url ? (
                           <img src={user.avatar_url} alt="Avatar" className="w-full h-full rounded-xl object-cover" />
                        ) : (
                           user.full_name.substring(0, 2)
                        )}
                      </div>
                      <div>
                        <p className="font-bold text-sm text-slate-700 dark:text-slate-200">{user.full_name}</p>
                        <p className="text-[10px] text-slate-400 font-medium">
                          {user.professional_register ? `CREFITO: ${user.professional_register}` : (user.email || 'Sem e-mail')}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-5">
                    {user.is_approved ? (
                        <span className="flex items-center gap-2 text-[10px] font-bold text-emerald-500 uppercase tracking-widest">
                            <i className="fas fa-check-circle"></i> Liberado
                        </span>
                    ) : (
                        <span className="flex items-center gap-2 text-[10px] font-bold text-rose-500 uppercase tracking-widest animate-pulse">
                            <i className="fas fa-clock"></i> Pendente
                        </span>
                    )}
                  </td>
                  <td className="px-6 py-5">
                    <span className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider border ${
                      user.role === 'admin' 
                        ? 'bg-indigo-600 text-white border-indigo-700' 
                        : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                    }`}>
                      {user.role}
                    </span>
                  </td>
                  <td className="px-6 py-5 text-center">
                    <button 
                        onClick={() => setViewUser(user)}
                        className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-all flex items-center justify-center mx-auto shadow-sm"
                        title="Ver Dados Pessoais"
                    >
                        <i className="fas fa-id-badge"></i>
                    </button>
                  </td>
                  <td className="px-6 py-5 text-right">
                    <div className="flex justify-end gap-2">
                        {!user.is_approved && (
                            <>
                                <button 
                                    onClick={() => onApprove(user.id)}
                                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[9px] font-black uppercase tracking-widest transition-all shadow-md"
                                >
                                    <i className="fas fa-check mr-1"></i> Liberar
                                </button>
                                <button 
                                    onClick={() => {
                                        if(confirm(`Deseja recusar a solicitação de ${user.full_name}?`)) {
                                            onReject(user.id);
                                        }
                                    }}
                                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-[9px] font-black uppercase tracking-widest transition-all shadow-md"
                                >
                                    <i className="fas fa-times mr-1"></i> Recusar
                                </button>
                            </>
                        )}
                        <button 
                            onClick={() => onUpdateRole(user.id, user.role === 'admin' ? 'user' : 'admin')}
                            className={`px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all border shadow-sm ${
                                user.role === 'admin' 
                                    ? 'bg-white dark:bg-slate-800 text-rose-500 border-rose-100 dark:border-rose-900 hover:bg-rose-50' 
                                    : 'bg-white dark:bg-slate-800 text-indigo-600 border-indigo-100 dark:border-indigo-900 hover:bg-indigo-50'
                            }`}
                        >
                            {user.role === 'admin' ? 'Tornar Usuário' : 'Tornar Admin'}
                        </button>
                        <button 
                            onClick={() => onDeleteUser(user.id)}
                            className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition-all flex items-center justify-center shadow-sm"
                            title="Excluir Usuário"
                        >
                            <i className="fas fa-trash-alt"></i>
                        </button>
                    </div>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={5} className="px-6 py-20 text-center text-slate-400 font-medium italic">
                    Nenhum membro encontrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default UserManagementView;
