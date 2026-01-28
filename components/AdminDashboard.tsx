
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
  
  const [roster, setRoster] = useState<DutyShift[]>([]);
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [isSavingRoster, setIsSavingRoster] = useState(false);

  const [statsForm, setStatsForm] = useState({
    activePatients: 0, occupancyRate: 0, totalExtubations: 0, successExtubations: 0, failExtubations: 0, avgAge: ''
  });

  const [newTitle, setNewTitle] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [newPriority, setNewPriority] = useState<'baixa' | 'media' | 'alta'>('media');
  const [isPublishing, setIsPublishing] = useState(false);

  const monthYear = useMemo(() => `${(currentMonth + 1).toString().padStart(2, '0')}/${currentYear}`, [currentMonth, currentYear]);

  const loadData = async () => {
    setLoading(true);
    try {
      console.log("[ADMIN] Carregando dados globais...");
      const users = await fetchProfiles();
      console.log("[ADMIN] Perfis recebidos:", users.length);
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
      alert("Escala salva!");
    } catch (err: any) { alert(err.message); }
    finally { setIsSavingRoster(false); }
  };

  const handleAddAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle || !newMessage) return;
    setIsPublishing(true);
    try {
      await createAnnouncement(newTitle, newMessage, newPriority);
      setNewTitle(''); setNewMessage('');
      loadData();
    } catch (err) { alert("Erro ao publicar."); }
    finally { setIsPublishing(false); }
  };

  const handleDeleteAnnouncement = async (id: number) => {
    if (!confirm("Excluir?")) return;
    await deleteAnnouncement(id);
    setAnnouncements(prev => prev.filter(a => a.id !== id));
  };

  const handleUpdateStats = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from('unit_stats').update({
      active_patients: statsForm.activePatients,
      occupancy_rate: statsForm.occupancyRate,
      total_extubations: statsForm.totalExtubations,
      success_extubations: statsForm.successExtubations,
      fail_extubations: statsForm.failExtubations,
      avg_age: statsForm.avgAge
    }).eq('id', 1);
    if (error) alert("Erro ao salvar.");
    else alert("Atualizado!");
  };

  const toggleUserRole = async (userId: string, currentRole: string) => {
    const newRole = currentRole === 'admin' ? 'user' : 'admin';
    if (!confirm(`Mudar acesso para ${newRole}?`)) return;
    const { error } = await supabase.from('profiles').update({ role: newRole }).eq('id', userId);
    if (error) alert(error.message);
    else setProfiles(prev => prev.map(p => p.id === userId ? { ...p, role: newRole } : p));
  };

  if (loading) return <div className="h-screen flex items-center justify-center dark:bg-slate-950 text-indigo-500"><i className="fas fa-circle-notch fa-spin text-4xl"></i></div>;

  return (
    <div className="flex h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-white overflow-hidden font-sans">
      <aside className="w-72 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col p-6 shrink-0">
         <div className="flex items-center gap-3 mb-10 px-2">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-lg"><i className="fas fa-user-shield"></i></div>
            <div><h1 className="font-bold">Admin UTI</h1><p className="text-[10px] text-indigo-600 font-bold uppercase tracking-widest">Painel</p></div>
         </div>
         <nav className="flex-1 space-y-2">
            <button onClick={() => setCurrentTab('dashboard')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm ${currentTab === 'dashboard' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-chart-bar w-5"></i> Indicadores</button>
            <button onClick={() => setCurrentTab('users')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm ${currentTab === 'users' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-users w-5"></i> Equipe Global</button>
            <button onClick={() => setCurrentTab('roster')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm ${currentTab === 'roster' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-calendar-alt w-5"></i> Escala Equipe</button>
            <button onClick={() => setCurrentTab('mural')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm ${currentTab === 'mural' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-bullhorn w-5"></i> Mural</button>
         </nav>
         <div className="mt-auto pt-6 border-t border-slate-100 dark:border-slate-800">
            <button onClick={onBack} className="w-full py-3 mb-2 rounded-xl border border-slate-200 dark:border-slate-800 font-bold text-xs uppercase text-slate-600 dark:text-slate-400"><i className="fas fa-desktop mr-2"></i> Ver Portal</button>
            <button onClick={onLogout} className="w-full py-3 rounded-xl bg-rose-600 text-white font-bold text-xs uppercase"><i className="fas fa-power-off mr-2"></i> Sair</button>
         </div>
      </aside>

      <main className="flex-1 p-10 overflow-y-auto">
        <header className="mb-10 flex justify-between items-center">
          <h2 className="text-3xl font-display font-bold">
            {currentTab === 'roster' ? 'Escala Mensal' : currentTab === 'mural' ? 'Mural' : currentTab === 'users' ? 'Equipe' : 'Indicadores'}
          </h2>
          {currentTab === 'roster' && (
            <div className="flex items-center gap-4 bg-white dark:bg-slate-900 p-2 rounded-2xl border border-slate-200">
                <button onClick={() => setCurrentMonth(m => m === 0 ? 11 : m - 1)} className="w-10 h-10 rounded-xl hover:bg-slate-100 flex items-center justify-center"><i className="fas fa-chevron-left text-slate-400"></i></button>
                <span className="text-xs font-bold uppercase min-w-[120px] text-center">{monthName} {currentYear}</span>
                <button onClick={() => setCurrentMonth(m => m === 11 ? 0 : m + 1)} className="w-10 h-10 rounded-xl hover:bg-slate-100 flex items-center justify-center"><i className="fas fa-chevron-right text-slate-400"></i></button>
            </div>
          )}
        </header>

        {currentTab === 'users' && (
          <div className="animate-fadeIn space-y-8">
             <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-sm border border-slate-200 overflow-hidden">
                <div className="p-8 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
                   <h3 className="font-bold flex items-center gap-3"><i className="fas fa-list-ul text-indigo-500"></i> Gestão de Equipe</h3>
                   <input type="text" placeholder="Pesquisar..." value={userSearchTerm} onChange={e => setUserSearchTerm(e.target.value)} className="w-full md:w-80 px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border-none text-sm outline-none" />
                </div>
                <div className="overflow-x-auto">
                   <table className="w-full text-left">
                      <thead>
                         <tr className="text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b">
                            <th className="px-8 py-4">Usuário</th>
                            <th className="px-8 py-4">Status</th>
                            <th className="px-8 py-4 text-right">Ação</th>
                         </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                         {profiles.length > 0 ? filteredProfiles.map((u) => (
                            <tr key={u.id}>
                               <td className="px-8 py-5">
                                  <div className="flex items-center gap-4">
                                     <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold overflow-hidden">
                                        {u.avatar_url ? <img src={u.avatar_url} className="w-full h-full object-cover" /> : u.full_name?.substring(0,2).toUpperCase()}
                                     </div>
                                     <div className="font-bold">{u.full_name}</div>
                                  </div>
                               </td>
                               <td className="px-8 py-5">
                                  <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${u.role === 'admin' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}`}>
                                     {u.role}
                                  </span>
                               </td>
                               <td className="px-8 py-5 text-right">
                                  <button onClick={() => toggleUserRole(u.id, u.role)} className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold">Mudar Cargo</button>
                               </td>
                            </tr>
                         )) : (
                            <tr><td colSpan={3} className="p-20 text-center text-slate-400">Nenhum perfil carregado. Se houver usuários logados, verifique as permissões de RLS no Supabase.</td></tr>
                         )}
                      </tbody>
                   </table>
                </div>
             </div>
          </div>
        )}

        {currentTab === 'roster' && (
          <div className="grid grid-cols-1 xl:grid-cols-4 gap-8">
            <div className="xl:col-span-1 bg-white dark:bg-slate-900 p-6 rounded-[2.5rem] border border-slate-200 h-fit sticky top-0">
               <h3 className="font-bold text-indigo-600 mb-6 flex items-center gap-2"><i className="fas fa-users"></i> Fisioterapeutas</h3>
               <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2 custom-scroll">
                  {profiles.length > 0 ? profiles.map(u => (
                    <div key={u.id} draggable onDragStart={(e) => handleDragStart(e, u.full_name)} className="p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold cursor-grab flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center text-xs overflow-hidden">
                        {u.avatar_url ? <img src={u.avatar_url} className="w-full h-full object-cover" /> : u.full_name?.substring(0,2).toUpperCase()}
                      </div>
                      <span className="truncate">{u.full_name}</span>
                    </div>
                  )) : (
                    <div className="p-10 border-2 border-dashed border-slate-100 rounded-2xl text-center text-slate-400 text-[10px] font-bold">Sem perfis. Peça para a equipe fazer login.</div>
                  )}
               </div>
               <button onClick={saveRoster} disabled={isSavingRoster} className="w-full mt-8 py-4 bg-indigo-600 text-white rounded-2xl font-bold text-xs shadow-lg flex items-center justify-center gap-3">
                  {isSavingRoster ? <i className="fas fa-circle-notch fa-spin"></i> : <i className="fas fa-save"></i>} Salvar Escala
               </button>
            </div>
            <div className="xl:col-span-3">
              <div className="grid grid-cols-7 gap-3">
                {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(d => <div key={d} className="text-center text-[10px] font-bold text-slate-400 uppercase tracking-widest">{d}</div>)}
                {Array.from({ length: firstDay }).map((_, i) => <div key={`empty-${i}`} className="aspect-square opacity-0"></div>)}
                {Array.from({ length: daysInMonth }).map((_, i) => {
                  const day = i + 1;
                  const dateStr = `${day.toString().padStart(2, '0')}/${(currentMonth + 1).toString().padStart(2, '0')}`;
                  return (
                    <div key={day} className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl p-3 flex flex-col gap-2 min-h-[160px]">
                      <span className="text-xs font-black text-slate-300 mb-1">{day}</span>
                      {(['Manhã', 'Tarde', 'Noite'] as const).map(period => {
                        const shift = roster.find(s => s.date === dateStr && s.period === period);
                        return (
                          <div key={period} onDragOver={(e) => e.preventDefault()} onDrop={(e) => handleDrop(e, dateStr, period)} className={`flex-1 rounded-xl p-1.5 border-2 border-dashed transition-all flex flex-col gap-1 min-h-[40px] ${period === 'Manhã' ? 'border-indigo-100' : period === 'Tarde' ? 'border-amber-100' : 'border-purple-100'}`}>
                            <span className="text-[8px] font-black uppercase text-slate-400">{period}</span>
                            {shift?.staff.map(name => (
                              <div key={name} onClick={() => removeStaff(dateStr, period, name)} className={`text-[9px] font-bold px-2 py-1 rounded-md cursor-pointer hover:line-through ${period === 'Manhã' ? 'bg-indigo-600 text-white' : period === 'Tarde' ? 'bg-amber-500 text-white' : 'bg-purple-600 text-white'}`}>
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
