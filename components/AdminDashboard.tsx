
import React, { useState, useEffect, useMemo } from 'react';
import { fetchDashboardData, fetchAnnouncements, fetchProfiles, fetchGlobalRoster, createAnnouncement, deleteAnnouncement } from '../services/api';
import { DashboardData, Announcement, DutyShift } from '../types';
import { supabase } from '../lib/supabase';

interface Props {
  onBack: () => void;
  onLogout: () => void;
  darkMode: boolean;
  setDarkMode: (val: boolean) => void;
}

type AdminTab = 'dashboard' | 'mural' | 'roster' | 'users';

const AdminDashboard: React.FC<Props> = ({ onBack, onLogout, darkMode, setDarkMode }) => {
  const [currentTab, setCurrentTab] = useState<AdminTab>('dashboard');
  const [loading, setLoading] = useState(true);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [userSearchTerm, setUserSearchTerm] = useState('');
  
  // Roster States
  const [roster, setRoster] = useState<DutyShift[]>([]);
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [isSavingRoster, setIsSavingRoster] = useState(false);

  // Stats States
  const [statsForm, setStatsForm] = useState({
    activePatients: 0, occupancyRate: 0, totalExtubations: 0, successExtubations: 0, failExtubations: 0, avgAge: ''
  });

  // Mural States
  const [newTitle, setNewTitle] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [newPriority, setNewPriority] = useState<'baixa' | 'media' | 'alta'>('media');
  const [isPublishing, setIsPublishing] = useState(false);

  const monthYear = useMemo(() => `${(currentMonth + 1).toString().padStart(2, '0')}/${currentYear}`, [currentMonth, currentYear]);

  const loadData = async () => {
    setLoading(true);
    try {
      // Carrega perfis separadamente para garantir log individual
      const users = await fetchProfiles();
      setProfiles(users || []);

      const [stats, avisos, escala] = await Promise.all([
        fetchDashboardData(),
        fetchAnnouncements(),
        fetchGlobalRoster(monthYear)
      ]);
      
      if (stats) setStatsForm({
        activePatients: stats.activePatients,
        occupancyRate: stats.occupancyRate,
        totalExtubations: stats.extubations.total,
        successExtubations: stats.extubations.success,
        failExtubations: stats.extubations.fail,
        avgAge: stats.avgAge
      } as any);

      setAnnouncements(avisos);
      setRoster(escala);
    } catch (err) {
      console.error("Erro ao carregar dados admin:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, [monthYear, currentTab]);

  const filteredProfiles = useMemo(() => {
    return profiles.filter(p => 
      p.full_name?.toLowerCase().includes(userSearchTerm.toLowerCase()) ||
      (p.email && p.email.toLowerCase().includes(userSearchTerm.toLowerCase()))
    );
  }, [profiles, userSearchTerm]);

  // --- ESCALA LOGIC ---
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDay = new Date(currentYear, currentMonth, 1).getDay();
  const monthName = new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(currentYear, currentMonth));

  const handleDragStart = (e: React.DragEvent, name: string) => {
    e.dataTransfer.setData('userName', name);
    (window as any).draggedName = name;
  };

  const handleDrop = (e: React.DragEvent, date: string, period: 'Manhã' | 'Tarde' | 'Noite') => {
    e.preventDefault();
    const userName = e.dataTransfer.getData('userName') || (window as any).draggedName;
    
    if (!userName) return;

    setRoster(prev => {
      const existing = prev.find(s => s.date === date && s.period === period);
      if (existing) {
        if (existing.staff.includes(userName)) return prev;
        return prev.map(s => s === existing ? { ...s, staff: [...s.staff, userName] } : s);
      }
      return [...prev, { id: Math.random().toString(), date, period, staff: [userName] }];
    });
    
    (window as any).draggedName = null;
  };

  const removeStaff = (date: string, period: string, name: string) => {
    setRoster(prev => prev.map(s => 
      (s.date === date && s.period === period) 
      ? { ...s, staff: s.staff.filter(n => n !== name) } 
      : s
    ).filter(s => s.staff.length > 0));
  };

  const saveRoster = async () => {
    setIsSavingRoster(true);
    try {
      const { error: delError } = await supabase
        .from('roster')
        .delete()
        .eq('month_year', monthYear);
      
      if (delError) throw delError;
      
      const toInsert = roster.map(s => ({
        date: s.date,
        period: s.period,
        staff: s.staff,
        month_year: monthYear
      }));

      if (toInsert.length > 0) {
        const { error: insError } = await supabase.from('roster').insert(toInsert);
        if (insError) throw insError;
      }
      
      alert("Escala salva com sucesso!");
    } catch (err: any) {
      alert(`Erro ao salvar escala: ${err.message}`);
    } finally {
      setIsSavingRoster(false);
    }
  };

  // --- MURAL LOGIC ---
  const handleAddAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle || !newMessage) return;
    setIsPublishing(true);
    try {
      await createAnnouncement(newTitle, newMessage, newPriority);
      setNewTitle('');
      setNewMessage('');
      setNewPriority('media');
      const updated = await fetchAnnouncements();
      setAnnouncements(updated);
    } catch (err) {
      alert("Erro ao publicar aviso.");
    } finally {
      setIsPublishing(false);
    }
  };

  const handleDeleteAnnouncement = async (id: number) => {
    if (!confirm("Excluir este aviso permanentemente?")) return;
    try {
      await deleteAnnouncement(id);
      setAnnouncements(prev => prev.filter(a => a.id !== id));
    } catch (err) {
      alert("Erro ao excluir aviso.");
    }
  };

  const handleUpdateStats = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { error } = await supabase.from('unit_stats').update({
        active_patients: statsForm.activePatients,
        occupancy_rate: statsForm.occupancyRate,
        total_extubations: statsForm.totalExtubations,
        success_extubations: statsForm.successExtubations,
        fail_extubations: statsForm.failExtubations,
        avg_age: statsForm.avgAge
      }).eq('id', 1);
      if (error) throw error;
      alert("Indicadores atualizados!");
    } catch (err) { alert("Erro ao salvar indicadores."); }
  };

  const toggleUserRole = async (userId: string, currentRole: string) => {
    const newRole = currentRole === 'admin' ? 'user' : 'admin';
    const action = newRole === 'admin' ? 'PROMOVER para ADMINISTRADOR' : 'REBAIXAR para USUÁRIO COMUM';
    if (!confirm(`Deseja realmente ${action} este usuário?`)) return;
    
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ role: newRole })
        .eq('id', userId);
      
      if (error) throw error;
      setProfiles(prev => prev.map(p => p.id === userId ? { ...p, role: newRole } : p));
    } catch (err) {
      alert("Erro ao atualizar cargo do usuário.");
    }
  };

  const userStats = useMemo(() => {
    return {
      total: profiles.length,
      admins: profiles.filter(p => p.role === 'admin').length,
      fisioterapeutas: profiles.filter(p => p.role !== 'admin').length,
    };
  }, [profiles]);

  if (loading) return <div className="h-screen flex items-center justify-center dark:bg-slate-950 text-indigo-500"><i className="fas fa-circle-notch fa-spin text-4xl"></i></div>;

  return (
    <div className="flex h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-white overflow-hidden font-sans">
      <aside className="w-72 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col p-6 shrink-0 shadow-sm">
         <div className="flex items-center gap-3 mb-10 px-2">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-lg"><i className="fas fa-user-shield"></i></div>
            <div><h1 className="font-bold">Admin UTI</h1><p className="text-[10px] text-indigo-600 font-bold uppercase tracking-widest">Painel de Controle</p></div>
         </div>
         <nav className="flex-1 space-y-2">
            <button onClick={() => setCurrentTab('dashboard')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'dashboard' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-chart-bar w-5"></i> Indicadores</button>
            <button onClick={() => setCurrentTab('users')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'users' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-users w-5"></i> Equipe Global</button>
            <button onClick={() => setCurrentTab('roster')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'roster' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-calendar-alt w-5"></i> Escala Equipe</button>
            <button onClick={() => setCurrentTab('mural')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'mural' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-bullhorn w-5"></i> Mural</button>
         </nav>
         <div className="mt-auto pt-6 border-t border-slate-100 dark:border-slate-800">
            <button onClick={onBack} className="w-full py-3 mb-2 rounded-xl border border-slate-200 dark:border-slate-800 font-bold text-xs uppercase tracking-widest text-slate-600 dark:text-slate-400 hover:bg-slate-50 transition-all"><i className="fas fa-desktop mr-2"></i> Ver Portal</button>
            <button onClick={onLogout} className="w-full py-3 rounded-xl bg-rose-600 text-white font-bold text-xs uppercase hover:bg-rose-700 transition-all"><i className="fas fa-power-off mr-2"></i> Sair</button>
         </div>
      </aside>

      <main className="flex-1 p-10 overflow-y-auto bg-slate-50 dark:bg-slate-950">
        <header className="mb-10 flex justify-between items-center">
          <div>
            <h2 className="text-3xl font-display font-bold">
              {currentTab === 'roster' ? 'Editor de Escala' : currentTab === 'mural' ? 'Mural de Avisos' : currentTab === 'users' ? 'Gestão da Equipe' : 'Indicadores da Unidade'}
            </h2>
            <p className="text-slate-500 dark:text-slate-400 font-medium">Painel Administrativo HGP</p>
          </div>
          {currentTab === 'roster' && (
            <div className="flex items-center gap-4 bg-white dark:bg-slate-900 p-2 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800">
                <button onClick={() => setCurrentMonth(m => m === 0 ? 11 : m - 1)} className="w-10 h-10 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"><i className="fas fa-chevron-left text-slate-400"></i></button>
                <span className="text-xs font-bold uppercase tracking-widest min-w-[120px] text-center">{monthName} {currentYear}</span>
                <button onClick={() => setCurrentMonth(m => m === 11 ? 0 : m + 1)} className="w-10 h-10 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"><i className="fas fa-chevron-right text-slate-400"></i></button>
            </div>
          )}
        </header>

        {currentTab === 'users' && (
          <div className="animate-fadeIn space-y-8">
             <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] shadow-sm border border-slate-200 dark:border-slate-800 flex items-center gap-5">
                   <div className="w-14 h-14 rounded-2xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 flex items-center justify-center text-2xl"><i className="fas fa-users"></i></div>
                   <div><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Equipe</p><p className="text-3xl font-bold dark:text-white">{userStats.total}</p></div>
                </div>
                <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] shadow-sm border border-slate-200 dark:border-slate-800 flex items-center gap-5">
                   <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 flex items-center justify-center text-2xl"><i className="fas fa-user-shield"></i></div>
                   <div><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Admins</p><p className="text-3xl font-bold dark:text-white">{userStats.admins}</p></div>
                </div>
                <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] shadow-sm border border-slate-200 dark:border-slate-800 flex items-center gap-5">
                   <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 flex items-center justify-center text-2xl"><i className="fas fa-stethoscope"></i></div>
                   <div><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Fisioterapeutas</p><p className="text-3xl font-bold dark:text-white">{userStats.fisioterapeutas}</p></div>
                </div>
             </div>

             <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="p-8 border-b border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-50/50 dark:bg-slate-800/20">
                   <h3 className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-3"><i className="fas fa-list-ul text-indigo-500"></i> Gestão de Permissões</h3>
                   <div className="relative w-full md:w-80">
                      <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"><i className="fas fa-search"></i></div>
                      <input 
                        type="text" 
                        placeholder="Buscar por nome ou email..."
                        value={userSearchTerm}
                        onChange={e => setUserSearchTerm(e.target.value)}
                        className="w-full pl-12 pr-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                      />
                   </div>
                </div>
                <div className="overflow-x-auto">
                   <table className="w-full text-left">
                      <thead>
                         <tr className="text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-800">
                            <th className="px-8 py-4">Usuário</th>
                            <th className="px-8 py-4">Status de Acesso</th>
                            <th className="px-8 py-4">Contato</th>
                            <th className="px-8 py-4 text-right">Controle de Privilégios</th>
                         </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                         {filteredProfiles.map((u) => (
                            <tr key={u.id} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors">
                               <td className="px-8 py-5">
                                  <div className="flex items-center gap-4">
                                     <div className="w-12 h-12 rounded-xl bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold shadow-sm overflow-hidden">
                                        {u.avatar_url ? (
                                          <img src={u.avatar_url} alt="Avatar" className="w-full h-full object-cover" />
                                        ) : (
                                          u.full_name?.substring(0,2).toUpperCase() || 'FT'
                                        )}
                                     </div>
                                     <div className="font-bold text-slate-700 dark:text-slate-200">{u.full_name || 'Usuário Sem Nome'}</div>
                                  </div>
                               </td>
                               <td className="px-8 py-5">
                                  <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border flex items-center gap-2 w-fit ${u.role === 'admin' ? 'bg-indigo-50 text-indigo-600 border-indigo-200 dark:bg-indigo-900/30 dark:border-indigo-800' : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-400'}`}>
                                     <i className={u.role === 'admin' ? 'fas fa-shield-alt' : 'fas fa-user'}></i>
                                     {u.role === 'admin' ? 'ADMINISTRADOR' : 'FISIOTERAPEUTA'}
                                  </span>
                               </td>
                               <td className="px-8 py-5 text-sm text-slate-500 dark:text-slate-400 font-medium">{u.email || 'Não informado'}</td>
                               <td className="px-8 py-5 text-right">
                                  <button 
                                    onClick={() => toggleUserRole(u.id, u.role)}
                                    className={`px-5 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-wider transition-all shadow-sm border ${u.role === 'admin' ? 'bg-rose-50 border-rose-100 text-rose-600 hover:bg-rose-600 hover:text-white' : 'bg-indigo-600 border-indigo-600 text-white hover:bg-indigo-700'}`}
                                  >
                                     {u.role === 'admin' ? (
                                       <><i className="fas fa-user-minus mr-2"></i> Remover Admin</>
                                     ) : (
                                       <><i className="fas fa-user-plus mr-2"></i> Tornar Admin</>
                                     )}
                                  </button>
                               </td>
                            </tr>
                         ))}
                         {filteredProfiles.length === 0 && (
                           <tr>
                             <td colSpan={4} className="px-8 py-20 text-center text-slate-400 font-bold">Nenhum usuário encontrado com este critério.</td>
                           </tr>
                         )}
                      </tbody>
                   </table>
                </div>
             </div>
          </div>
        )}

        {currentTab === 'roster' && (
          <div className="grid grid-cols-1 xl:grid-cols-4 gap-8 animate-fadeIn">
            <div className="xl:col-span-1 bg-white dark:bg-slate-900 p-6 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm h-fit sticky top-0">
               <div className="flex items-center justify-between mb-6">
                  <h3 className="font-bold text-indigo-600 flex items-center gap-2"><i className="fas fa-users"></i> Fisioterapeutas</h3>
                  <button onClick={loadData} className="w-8 h-8 rounded-lg bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-indigo-600 transition-all shadow-sm" title="Recarregar Lista">
                    <i className="fas fa-sync-alt text-[10px]"></i>
                  </button>
               </div>
               <p className="text-[10px] text-slate-400 font-bold uppercase mb-4 px-1">Arraste para os dias ao lado</p>
               <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2 custom-scroll">
                  {profiles.length > 0 ? profiles.map(u => (
                    <div 
                      key={u.id} 
                      draggable 
                      onDragStart={(e) => handleDragStart(e, u.full_name)}
                      className="p-3 bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-xl text-sm font-bold cursor-grab active:cursor-grabbing hover:border-indigo-400 hover:bg-indigo-50 transition-all flex items-center gap-3 group"
                    >
                      <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center text-indigo-600 text-xs overflow-hidden shadow-sm group-hover:scale-110 transition-transform">
                        {u.avatar_url ? <img src={u.avatar_url} className="w-full h-full object-cover" /> : u.full_name?.substring(0,2).toUpperCase() || 'FT'}
                      </div>
                      <span className="truncate">{u.full_name || 'Usuário'}</span>
                    </div>
                  )) : (
                    <div className="p-6 border-2 border-dashed border-slate-100 dark:border-slate-800 rounded-2xl text-center">
                        <p className="text-[10px] text-slate-400 font-bold uppercase">Nenhum perfil encontrado</p>
                        <p className="text-[9px] text-slate-300 mt-2">Certifique-se que os usuários já se cadastraram no portal.</p>
                    </div>
                  )}
               </div>
               <button 
                  onClick={saveRoster}
                  disabled={isSavingRoster}
                  className="w-full mt-8 py-4 bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg flex items-center justify-center gap-3 transition-all hover:bg-indigo-700 disabled:opacity-50"
                >
                  {isSavingRoster ? <i className="fas fa-circle-notch fa-spin"></i> : <i className="fas fa-save"></i>}
                  Salvar Escala Mensal
                </button>
            </div>

            <div className="xl:col-span-3">
              <div className="grid grid-cols-7 gap-3">
                {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(d => (
                  <div key={d} className="text-center text-[10px] font-bold text-slate-400 uppercase tracking-widest pb-2">{d}</div>
                ))}
                {Array.from({ length: firstDay }).map((_, i) => <div key={`empty-${i}`} className="aspect-square opacity-0"></div>)}
                {Array.from({ length: daysInMonth }).map((_, i) => {
                  const day = i + 1;
                  const dateStr = `${day.toString().padStart(2, '0')}/${(currentMonth + 1).toString().padStart(2, '0')}`;
                  
                  return (
                    <div key={day} className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl p-3 flex flex-col gap-2 min-h-[160px] shadow-sm">
                      <span className="text-xs font-black text-slate-300 dark:text-slate-700 mb-1">{day}</span>
                      
                      {(['Manhã', 'Tarde', 'Noite'] as const).map(period => {
                        const shift = roster.find(s => s.date === dateStr && s.period === period);
                        return (
                          <div 
                            key={period}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => handleDrop(e, dateStr, period)}
                            className={`flex-1 rounded-xl p-1.5 border-2 border-dashed transition-all flex flex-col gap-1 min-h-[40px] ${period === 'Manhã' ? 'border-indigo-100 dark:border-indigo-900/30' : period === 'Tarde' ? 'border-amber-100 dark:border-amber-900/30' : 'border-purple-100 dark:border-purple-900/30'}`}
                          >
                            <span className="text-[8px] font-black uppercase text-slate-400 tracking-tighter">{period}</span>
                            {shift?.staff.map(name => (
                              <div 
                                key={name} 
                                onClick={() => removeStaff(dateStr, period, name)}
                                className={`text-[9px] font-bold px-2 py-1 rounded-md cursor-pointer hover:line-through transition-all ${period === 'Manhã' ? 'bg-indigo-600 text-white shadow-sm' : period === 'Tarde' ? 'bg-amber-500 text-white shadow-sm' : 'bg-purple-600 text-white shadow-sm'}`}
                              >
                                {name.split(' ')[0]}
                              </div>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {currentTab === 'dashboard' && (
           <div className="animate-fadeIn max-w-4xl">
              <form onSubmit={handleUpdateStats} className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm space-y-8">
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Pacientes Ativos</label>
                      <input type="number" value={statsForm.activePatients} onChange={e => setStatsForm({...statsForm, activePatients: parseInt(e.target.value) || 0})} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl font-bold" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Taxa de Ocupação (%)</label>
                      <input type="number" value={statsForm.occupancyRate} onChange={e => setStatsForm({...statsForm, occupancyRate: parseInt(e.target.value) || 0})} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl font-bold" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Sucessos Extubação</label>
                      <input type="number" value={statsForm.successExtubations} onChange={e => setStatsForm({...statsForm, successExtubations: parseInt(e.target.value) || 0})} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl font-bold text-emerald-500" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Média de Idade</label>
                      <input type="text" value={statsForm.avgAge} onChange={e => setStatsForm({...statsForm, avgAge: e.target.value})} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl font-bold" />
                    </div>
                 </div>
                 <button className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg">Salvar Indicadores</button>
              </form>
           </div>
        )}

        {currentTab === 'mural' && (
           <div className="animate-fadeIn space-y-10">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm h-fit">
                  <h3 className="font-bold text-lg mb-6 text-indigo-600 flex items-center gap-2"><i className="fas fa-plus-circle"></i> Novo Aviso</h3>
                  <form onSubmit={handleAddAnnouncement} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Título</label>
                      <input 
                        placeholder="Título do aviso" 
                        value={newTitle} 
                        onChange={e => setNewTitle(e.target.value)} 
                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 p-4 rounded-2xl text-sm outline-none focus:ring-2 focus:ring-indigo-500" 
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Mensagem</label>
                      <textarea 
                        placeholder="Descreva o comunicado..." 
                        value={newMessage} 
                        onChange={e => setNewMessage(e.target.value)} 
                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 p-4 rounded-2xl text-sm outline-none resize-none focus:ring-2 focus:ring-indigo-500" 
                        rows={5} 
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Prioridade</label>
                      <div className="grid grid-cols-3 gap-2">
                        {(['baixa', 'media', 'alta'] as const).map(p => (
                          <button 
                            key={p}
                            type="button"
                            onClick={() => setNewPriority(p)}
                            className={`py-2 rounded-xl text-[10px] font-bold uppercase border transition-all ${newPriority === p ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 dark:bg-slate-800 border-slate-100 dark:border-slate-700 text-slate-400'}`}
                          >
                            {p}
                          </button>
                        ))}
                      </div>
                    </div>
                    <button 
                      type="submit" 
                      disabled={isPublishing}
                      className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg hover:bg-indigo-700 transition-all disabled:opacity-50"
                    >
                      {isPublishing ? <i className="fas fa-circle-notch fa-spin"></i> : <><i className="fas fa-paper-plane mr-2"></i> Publicar</>}
                    </button>
                  </form>
                </div>

                <div className="lg:col-span-2 space-y-4">
                  <h3 className="font-bold text-lg mb-2 text-slate-400 flex items-center gap-2"><i className="fas fa-list-ul"></i> Avisos Ativos</h3>
                  {announcements.length > 0 ? announcements.map(a => (
                    <div 
                      key={a.id} 
                      className={`bg-white dark:bg-slate-900 p-6 rounded-[2rem] border-l-4 shadow-sm border border-slate-100 dark:border-slate-800 transition-all hover:shadow-md ${a.prioridade === 'alta' ? 'border-l-rose-500' : a.prioridade === 'media' ? 'border-l-amber-500' : 'border-l-blue-500'}`}
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="font-bold text-lg text-slate-800 dark:text-slate-100">{a.titulo}</h4>
                          <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md ${a.prioridade === 'alta' ? 'bg-rose-100 text-rose-600' : a.prioridade === 'media' ? 'bg-amber-100 text-amber-600' : 'bg-blue-100 text-blue-600'}`}>
                            Prioridade {a.prioridade}
                          </span>
                        </div>
                        <button 
                          onClick={() => handleDeleteAnnouncement(a.id)}
                          className="w-10 h-10 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition-all"
                        >
                          <i className="fas fa-trash-alt"></i>
                        </button>
                      </div>
                      <p className="text-sm text-slate-500 dark:text-slate-400 mt-4 whitespace-pre-line leading-relaxed">{a.mensagem}</p>
                      <div className="mt-4 pt-4 border-t border-slate-50 dark:border-slate-800 flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-400 uppercase"><i className="far fa-calendar-alt mr-1"></i> {a.data}</span>
                        <div className="flex items-center gap-2">
                           <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                           <span className="text-[9px] font-bold text-emerald-500 uppercase tracking-widest">Ativo</span>
                        </div>
                      </div>
                    </div>
                  )) : (
                    <div className="bg-white dark:bg-slate-900 p-20 rounded-[2.5rem] border border-dashed border-slate-200 dark:border-slate-800 text-center flex flex-col items-center">
                       <i className="fas fa-bullhorn text-4xl text-slate-200 mb-4"></i>
                       <p className="text-slate-400 font-bold">Nenhum aviso publicado.</p>
                    </div>
                  )}
                </div>
              </div>
           </div>
        )}
      </main>
      <style>{`
        .custom-scroll::-webkit-scrollbar { width: 4px; }
        .custom-scroll::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 10px; }
        .dark .custom-scroll::-webkit-scrollbar-thumb { background: #334155; }
      `}</style>
    </div>
  );
};

export default AdminDashboard;
