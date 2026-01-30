
import React, { useState, useMemo } from 'react';
import { UserProfile } from '../types';
import UserDetailsModal from './UserDetailsModal';

interface Props {
  users: UserProfile[];
  onUpdateRole: (userId: string, newRole: 'admin' | 'user') => void;
  onApprove: (userId: string) => void;
}

const UserManagementView: React.FC<Props> = ({ users, onUpdateRole, onApprove }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [viewUser, setViewUser] = useState<UserProfile | null>(null);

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
                            <button 
                                onClick={() => onApprove(user.id)}
                                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[9px] font-black uppercase tracking-widest transition-all shadow-md"
                            >
                                <i className="fas fa-check mr-1"></i> Liberar
                            </button>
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
