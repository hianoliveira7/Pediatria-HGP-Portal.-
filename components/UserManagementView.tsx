
import React, { useState, useMemo } from 'react';

interface User {
  id: string;
  full_name: string;
  role: string;
  email?: string;
  is_approved: boolean;
}

interface Props {
  users: User[];
  onUpdateRole: (userId: string, newRole: 'admin' | 'user') => void;
  onApprove: (userId: string) => void;
}

const UserManagementView: React.FC<Props> = ({ users, onUpdateRole, onApprove }) => {
  const [searchTerm, setSearchTerm] = useState('');

  // Separar para visualização lógica, mas garantir que todos apareçam
  const pendingUsers = useMemo(() => users.filter(u => !u.is_approved), [users]);
  const approvedUsers = useMemo(() => users.filter(u => u.is_approved), [users]);

  const filteredAll = useMemo(() => {
    return users.filter(u => 
      u.full_name.toLowerCase().includes(searchTerm.toLowerCase()) || 
      (u.email || '').toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [users, searchTerm]);

  return (
    <div className="space-y-10 animate-fadeIn">
      {/* SEÇÃO DE PENDENTES (SE EXISTIREM) */}
      {pendingUsers.length > 0 && (
        <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border-2 border-indigo-100 dark:border-indigo-900/50 shadow-xl shadow-indigo-100/50 dark:shadow-none">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center text-xl shadow-lg">
              <i className="fas fa-user-clock"></i>
            </div>
            <div>
              <h3 className="font-bold text-xl text-slate-800 dark:text-white">Aguardando Liberação</h3>
              <p className="text-xs text-indigo-600 font-bold uppercase tracking-widest">Usuários que ainda não podem logar</p>
            </div>
            <span className="ml-auto bg-rose-500 text-white text-[10px] font-black px-3 py-1.5 rounded-full animate-pulse">
              {pendingUsers.length} PENDENTE{pendingUsers.length > 1 ? 'S' : ''}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pendingUsers.map(user => (
              <div key={user.id} className="bg-slate-50 dark:bg-slate-950 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 flex items-center justify-between group hover:border-indigo-400 transition-all">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 flex items-center justify-center text-indigo-600 font-black text-sm shadow-sm border border-slate-100 dark:border-slate-700">
                    {user.full_name.substring(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <p className="font-bold text-slate-800 dark:text-white leading-tight">{user.full_name}</p>
                    <p className="text-[10px] text-slate-500 font-medium">{user.email || 'Sem e-mail'}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                    <button 
                        onClick={() => onUpdateRole(user.id, 'admin')}
                        className="p-2.5 bg-white dark:bg-slate-800 text-indigo-600 rounded-xl text-[10px] font-black uppercase border border-slate-200 dark:border-slate-700 hover:bg-indigo-50"
                        title="Tornar Admin e Liberar"
                    >
                        <i className="fas fa-user-shield"></i>
                    </button>
                    <button 
                        onClick={() => onApprove(user.id)}
                        className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg transition-all flex items-center gap-2"
                    >
                        <i className="fas fa-check"></i> Liberar Acesso
                    </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* LISTA GERAL DE GESTÃO */}
      <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
          <div>
            <h3 className="font-bold text-lg text-slate-800 dark:text-white flex items-center gap-2">
              <i className="fas fa-users-cog text-indigo-500"></i>
              Todos os Cadastros
            </h3>
            <p className="text-xs text-slate-400 font-medium">Gerencie cargos e acessos de toda a equipe.</p>
          </div>
          <div className="relative w-full md:w-80">
            <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-sm"></i>
            <input 
              type="text" 
              placeholder="Filtrar por nome ou e-mail..." 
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
                <th className="px-6 py-4">Membro da Equipe</th>
                <th className="px-6 py-4">Status de Acesso</th>
                <th className="px-6 py-4">Cargo / Nível</th>
                <th className="px-6 py-4 text-right">Ações de Gestão</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-800/50">
              {filteredAll.length > 0 ? filteredAll.map((user) => (
                <tr key={user.id} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors">
                  <td className="px-6 py-5">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-bold text-xs uppercase border border-slate-200 dark:border-slate-800">
                        {user.full_name.substring(0, 2)}
                      </div>
                      <div>
                        <p className="font-bold text-sm text-slate-700 dark:text-slate-200">{user.full_name}</p>
                        <p className="text-[10px] text-slate-400 font-medium">{user.email || 'Sem e-mail'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-5">
                    {user.is_approved ? (
                        <span className="flex items-center gap-2 text-[10px] font-bold text-emerald-500 uppercase tracking-widest">
                            <i className="fas fa-check-circle"></i> Liberado
                        </span>
                    ) : (
                        <span className="flex items-center gap-2 text-[10px] font-bold text-rose-500 uppercase tracking-widest">
                            <i className="fas fa-clock"></i> Bloqueado
                        </span>
                    )}
                  </td>
                  <td className="px-6 py-5">
                    <span className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider ${
                      user.role === 'admin' 
                        ? 'bg-indigo-600 text-white' 
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                    }`}>
                      {user.role}
                    </span>
                  </td>
                  <td className="px-6 py-5 text-right">
                    <div className="flex justify-end gap-2">
                        {!user.is_approved && (
                            <button 
                                onClick={() => onApprove(user.id)}
                                className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-[9px] font-black uppercase hover:bg-indigo-700 transition-all"
                            >
                                Liberar
                            </button>
                        )}
                        <button 
                            onClick={() => onUpdateRole(user.id, user.role === 'admin' ? 'user' : 'admin')}
                            className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase transition-all border ${
                                user.role === 'admin' 
                                    ? 'bg-rose-50 text-rose-600 border-rose-100 hover:bg-rose-600 hover:text-white' 
                                    : 'bg-indigo-50 text-indigo-600 border-indigo-100 hover:bg-indigo-600 hover:text-white'
                            }`}
                        >
                            {user.role === 'admin' ? 'Tornar Usuário' : 'Tornar Admin'}
                        </button>
                    </div>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={4} className="px-6 py-20 text-center text-slate-400 font-medium italic">
                    Nenhum cadastro encontrado para os filtros aplicados.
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
