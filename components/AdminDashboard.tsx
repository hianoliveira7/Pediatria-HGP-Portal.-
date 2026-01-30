
import React, { useState, useEffect, useMemo } from 'react';
import { 
  fetchAnnouncements, 
  fetchProfiles, 
  fetchGlobalRoster, 
  createAnnouncement, 
  deleteAnnouncement, 
  updateUserRole, 
  approveUser,
  fetchStaffCatalog,
  addStaffToCatalog,
  removeStaffFromCatalog,
  fetchRealAnalytics,
  fetchConducts,
  addConduct,
  deleteConduct,
  bulkAddConducts
} from '../services/api';
import { CONDUTAS_MOTORAS, CONDUTAS_RESPIRATORIAS } from '../constants';
import { Announcement, DutyShift } from '../types';
import { supabase } from '../lib/supabase';
import ClinicalDashboard from './ClinicalDashboard';
import UserManagementView from './UserManagementView';

interface Props {
  onBack: () => void;
  onLogout: () => void;
  darkMode: boolean;
  setDarkMode: (val: boolean) => void;
}

const AdminDashboard: React.FC<Props> = ({ onBack, onLogout }) => {
  const [currentTab, setCurrentTab] = useState<'dashboard' | 'mural' | 'roster' | 'usuarios' | 'ajustes'>('dashboard');
  const [loading, setLoading] = useState(true);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [realAnalytics, setRealAnalytics] = useState<any>(null);
  const [staffCatalog, setStaffCatalog] = useState<any[]>([]);
  const [conductsList, setConductsList] = useState<any[]>([]);
  
  // Estados da Escala (Roster)
  const [roster, setRoster] = useState<DutyShift[]>([]);
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [isSavingRoster, setIsSavingRoster] = useState(false);
  const [staffSearch, setStaffSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'user'>('all');
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);
  
  // Estado para Modal de Seleção de Turno (Quick Pick)
  const [activeSlot, setActiveSlot] = useState<{date: string, period: 'Manhã'|'Tarde'|'Noite'} | null>(null);
  const [modalSearch, setModalSearch] = useState('');

  // Estados dos Indicadores
  const [dashMonth, setDashMonth] = useState(new Date().getMonth());
  const [dashYear, setDashYear] = useState(new Date().getFullYear());

  // Estados para Ajustes (Staff)
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<'medico' | 'enfermeiro'>('medico');
  const [isAddingStaff, setIsAddingStaff] = useState(false);

  // Estados para Ajustes (Condutas)
  const [newConductName, setNewConductName] = useState('');
  const [newConductType, setNewConductType] = useState<'motora' | 'respiratoria'>('motora');
  const [isAddingConduct, setIsAddingConduct] = useState(false); // Usado para adição única E importação em massa

  // Estados para Mural
  const [newTitle, setNewTitle] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [newPriority, setNewPriority] = useState<'baixa' | 'media' | 'alta'>('media');
  const [isPublishing, setIsPublishing] = useState(false);

  const monthYearRoster = useMemo(() => `${(currentMonth + 1).toString().padStart(2, '0')}/${currentYear}`, [currentMonth, currentYear]);

  const loadData = async () => {
    setLoading(true);
    try {
      const results = await Promise.allSettled([
        fetchRealAnalytics(dashMonth, dashYear),
        fetchAnnouncements(),
        fetchProfiles(),
        fetchGlobalRoster(monthYearRoster),
        fetchStaffCatalog(),
        fetchConducts()
      ]);
      
      if (results[0].status === 'fulfilled') setRealAnalytics(results[0].value);
      if (results[1].status === 'fulfilled') setAnnouncements(results[1].value);
      if (results[2].status === 'fulfilled') setProfiles(results[2].value);
      if (results[3].status === 'fulfilled') setRoster(results[3].value);
      if (results[4].status === 'fulfilled') setStaffCatalog(results[4].value);
      if (results[5].status === 'fulfilled') setConductsList(results[5].value);
      
    } catch (err) {
      console.error("Erro ao carregar dados admin:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, [monthYearRoster, dashMonth, dashYear, currentTab]);

  const handleApprove = async (userId: string) => {
    try {
      await approveUser(userId);
      setProfiles(prev => prev.map(u => u.id === userId ? { ...u, is_approved: true } : u));
    } catch (err: any) { alert(`Erro ao aprovar: ${err.message}`); }
  };

  const handleUpdateRole = async (userId: string, newRole: 'admin' | 'user') => {
    if (!window.confirm(`Alterar cargo para ${newRole}?`)) return;
    try {
      await updateUserRole(userId, newRole);
      setProfiles(prev => prev.map(u => u.id === userId ? { ...u, role: newRole, is_approved: true } : u));
    } catch (err: any) { alert(`Erro: ${err.message}`); }
  };

  // --- Funções de Escala ---
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();
  const monthName = (m: number) => new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(2024, m));

  const handleDragStart = (e: React.DragEvent, name: string) => {
    e.dataTransfer.setData('userName', name);
    (window as any).draggedName = name;
  };

  const addStaffToRosterLogic = (date: string, period: string, name: string) => {
    setRoster(prev => {
      const existing = prev.find(s => s.date === date && s.period === period);
      if (existing) {
        if (existing.staff.includes(name)) return prev;
        return prev.map(s => s === existing ? { ...s, staff: [...s.staff, name] } : s);
      }
      return [...prev, { id: Math.random().toString(), date, period: period as any, staff: [name] }];
    });
  };

  const handleDrop = (e: React.DragEvent, date: string, period: 'Manhã' | 'Tarde' | 'Noite') => {
    e.preventDefault();
    const name = e.dataTransfer.getData('userName') || (window as any).draggedName;
    if (!name) return;
    addStaffToRosterLogic(date, period, name);
    (window as any).draggedName = null;
  };

  const removeStaffFromRoster = (date: string, period: string, name: string) => {
    setRoster(prev => prev.map(s => (s.date === date && s.period === period) ? { ...s, staff: s.staff.filter(n => n !== name) } : s).filter(s => s.staff.length > 0));
  };

  const toggleStaffInActiveSlot = (name: string) => {
    if (!activeSlot) return;
    const { date, period } = activeSlot;
    
    const existingShift = roster.find(s => s.date === date && s.period === period);
    const isPresent = existingShift?.staff.includes(name);

    if (isPresent) {
      removeStaffFromRoster(date, period, name);
    } else {
      addStaffToRosterLogic(date, period, name);
    }
  };

  const clearDay = (date: string) => {
    if(!window.confirm(`Limpar todos os turnos do dia ${date}?`)) return;
    setRoster(prev => prev.filter(s => s.date !== date));
  };

  const clearMonth = () => {
    if(!window.confirm(`ATENÇÃO: Isso apagará toda a escala de ${monthName(currentMonth)}. Continuar?`)) return;
    setRoster([]);
  };

  const saveRoster = async () => {
    setIsSavingRoster(true);
    try {
      await supabase.from('roster').delete().eq('month_year', monthYearRoster);
      const toInsert = roster.map(s => ({ date: s.date, period: s.period, staff: s.staff, month_year: monthYearRoster }));
      if (toInsert.length > 0) await supabase.from('roster').insert(toInsert);
      alert("Escala salva com sucesso!");
    } catch (err: any) { alert(`Erro: ${err.message}`); }
    finally { setIsSavingRoster(false); }
  };

  const staffStats = useMemo(() => {
    const stats: Record<string, number> = {};
    roster.forEach(shift => {
      shift.staff.forEach(name => {
        stats[name] = (stats[name] || 0) + 1;
      });
    });
    return stats;
  }, [roster]);
  
  const rosterBalance = useMemo(() => {
    let manha = 0, tarde = 0, noite = 0;
    roster.forEach(s => {
        if(s.period === 'Manhã') manha += s.staff.length;
        if(s.period === 'Tarde') tarde += s.staff.length;
        if(s.period === 'Noite') noite += s.staff.length;
    });
    return { manha, tarde, noite };
  }, [roster]);

  const filteredPortalUsers = useMemo(() => {
    return profiles.filter(p => {
      const matchesSearch = p.full_name.toLowerCase().includes(staffSearch.toLowerCase());
      const matchesRole = roleFilter === 'all' || p.role === roleFilter;
      return p.is_approved && matchesSearch && matchesRole;
    });
  }, [profiles, staffSearch, roleFilter]);
  
  const modalUsers = useMemo(() => {
     return profiles.filter(p => p.is_approved && p.full_name.toLowerCase().includes(modalSearch.toLowerCase()));
  }, [profiles, modalSearch]);

  const isUserScheduledOnHoveredDate = (userName: string) => {
      if (!hoveredDate) return false;
      return roster.some(s => s.date === hoveredDate && s.staff.includes(userName));
  };

  const handleAddAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newMessage.trim()) return;
    setIsPublishing(true);
    try {
      await createAnnouncement(newTitle, newMessage, newPriority);
      setNewTitle(''); setNewMessage('');
      loadData();
    } catch (err) { alert("Erro ao publicar."); }
    finally { setIsPublishing(false); }
  };

  const handleDeleteAnnouncement = async (id: number) => {
    if (!window.confirm("Excluir aviso?")) return;
    try {
      await deleteAnnouncement(id);
      setAnnouncements(prev => prev.filter(a => a.id !== id));
    } catch (err) { alert("Erro ao excluir."); }
  };

  const handleAddStaffToCatalog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setIsAddingStaff(true);
    try {
      await addStaffToCatalog(newName, newType);
      setNewName('');
      const updated = await fetchStaffCatalog();
      setStaffCatalog(updated);
    } catch (err: any) { alert(`Erro: ${err.message}`); }
    finally { setIsAddingStaff(false); }
  };

  const handleDeleteStaffFromCatalog = async (id: number) => {
    if (!window.confirm("Remover profissional?")) return;
    try {
      await removeStaffFromCatalog(id);
      setStaffCatalog(prev => prev.filter(s => s.id !== id));
    } catch (err: any) { alert("Erro ao remover."); }
  };

  const handleAddConduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newConductName.trim()) return;
    setIsAddingConduct(true);
    try {
        await addConduct(newConductName, newConductType);
        setNewConductName('');
        const updated = await fetchConducts();
        setConductsList(updated);
    } catch (err: any) { alert(`Erro: ${err.message}`); }
    finally { setIsAddingConduct(false); }
  };

  const handleDeleteConduct = async (id: number) => {
    if (!window.confirm("Tem certeza que deseja remover esta conduta?")) return;
    try {
        await deleteConduct(id);
        setConductsList(prev => prev.filter(c => c.id !== id));
    } catch (err: any) { alert("Erro ao remover: " + err.message); }
  };

  const handleImportDefaults = async () => {
    if (!window.confirm("Isso importará as condutas padrão para o banco de dados, permitindo que você as edite ou exclua. Continuar?")) {
        return;
    }
    
    setIsAddingConduct(true);
    try {
        const payload = [
            ...CONDUTAS_MOTORAS.map(c => ({ name: c, type: 'motora' })),
            ...CONDUTAS_RESPIRATORIAS.map(c => ({ name: c, type: 'respiratoria' }))
        ];
        
        await bulkAddConducts(payload);
        
        // Refresh na lista
        const updated = await fetchConducts();
        setConductsList(updated);
        
        alert("Condutas padrão importadas com sucesso! Agora você pode editar ou excluir itens da lista.");
    } catch (err: any) {
        console.error("Erro na importação:", err);
        alert(`Erro ao importar: ${err.message}. \nVerifique se a tabela 'conducts' existe no Supabase e se as permissões (RLS) estão configuradas.`);
    } finally {
        setIsAddingConduct(false);
    }
  };

  const getUserAvatar = (name: string) => {
    const user = profiles.find(p => p.full_name === name);
    return user?.avatar_url;
  };

  if (loading) return <div className="h-screen flex items-center justify-center dark:bg-slate-950 text-indigo-500"><i className="fas fa-circle-notch fa-spin text-4xl"></i></div>;

  return (
    <div className="flex h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-white overflow-hidden font-sans">
      {/* Sidebar Admin (mantida) */}
      <aside className="w-72 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col p-6 shrink-0 shadow-sm no-print sidebar-admin">
         <div className="flex items-center gap-3 mb-10 px-2">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-lg"><i className="fas fa-user-shield"></i></div>
            <div><h1 className="font-bold">Admin UTI</h1><p className="text-[10px] text-indigo-600 font-bold uppercase tracking-widest">Controle</p></div>
         </div>
         <nav className="flex-1 space-y-2">
            <button onClick={() => setCurrentTab('dashboard')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'dashboard' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-chart-bar w-5"></i> Indicadores</button>
            <button onClick={() => setCurrentTab('roster')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'roster' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-calendar-alt w-5"></i> Gestão de Escala</button>
            <button onClick={() => setCurrentTab('usuarios')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'usuarios' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-users-cog w-5"></i> Gestão Equipe</button>
            <button onClick={() => setCurrentTab('mural')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'mural' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-bullhorn w-5"></i> Mural</button>
            <button onClick={() => setCurrentTab('ajustes')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'ajustes' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-cog w-5"></i> Ajustes</button>
         </nav>
         <div className="mt-auto pt-6 border-t border-slate-100 dark:border-slate-800">
            <button onClick={onBack} className="w-full py-3 mb-2 rounded-xl border border-slate-200 dark:border-slate-800 font-bold text-xs uppercase tracking-widest text-slate-600 hover:bg-slate-50 transition-all"><i className="fas fa-desktop mr-2"></i> Portal</button>
            <button onClick={onLogout} className="w-full py-3 rounded-xl bg-rose-600 text-white font-bold text-xs uppercase hover:bg-rose-700 transition-all">Sair</button>
         </div>
      </aside>

      {/* Área Principal */}
      <main className="flex-1 p-10 overflow-y-auto bg-slate-50 dark:bg-slate-950 print:p-0 print:bg-white relative">
        <header className="mb-8 flex justify-between items-center no-print">
          <div>
            <h2 className="text-3xl font-display font-bold">
              {currentTab === 'roster' ? 'Planejamento de Escala' : currentTab === 'mural' ? 'Mural de Avisos' : currentTab === 'usuarios' ? 'Gestão de Usuários' : currentTab === 'ajustes' ? 'Configurações' : 'Indicadores Clínicos'}
            </h2>
            <p className="text-slate-500 dark:text-slate-400 font-medium">Controle da operação UTI</p>
          </div>
          {/* Header Controls (Mantidos) */}
          <div className="flex items-center gap-4">
            {currentTab === 'roster' && (
               <div className="flex gap-2 mr-4">
                  <button onClick={clearMonth} className="px-5 py-2.5 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-rose-100 transition-all flex items-center gap-2"><i className="fas fa-trash-alt"></i> Limpar Mês</button>
               </div>
            )}
            {(currentTab === 'dashboard' || currentTab === 'roster') && (
              <div className="flex items-center gap-4 bg-white dark:bg-slate-900 p-2 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800">
                  <button onClick={() => { if(currentTab === 'roster') setCurrentMonth(m => m === 0 ? 11 : m - 1); else setDashMonth(m => m === 0 ? 11 : m - 1); }} className="w-10 h-10 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"><i className="fas fa-chevron-left text-slate-400"></i></button>
                  <span className="text-xs font-bold uppercase tracking-widest min-w-[140px] text-center dark:text-white">{monthName(currentTab === 'roster' ? currentMonth : dashMonth)} {currentTab === 'roster' ? currentYear : dashYear}</span>
                  <button onClick={() => { if(currentTab === 'roster') setCurrentMonth(m => m === 11 ? 0 : m + 1); else setDashMonth(m => m === 11 ? 0 : m + 1); }} className="w-10 h-10 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"><i className="fas fa-chevron-right text-slate-400"></i></button>
              </div>
            )}
          </div>
        </header>

        {currentTab === 'dashboard' && <ClinicalDashboard data={realAnalytics} periodLabel={`${monthName(dashMonth)} ${dashYear}`} />}
        {currentTab === 'usuarios' && <UserManagementView users={profiles} onUpdateRole={handleUpdateRole} onApprove={handleApprove} />}
        
        {/* Código do Roster e Modal Quick Pick (Mantidos) */}
        {currentTab === 'roster' && (
          <div className="flex gap-8 animate-fadeIn h-[calc(100vh-180px)]">
            <div className="w-80 flex flex-col gap-4 no-print">
              <div className="bg-white dark:bg-slate-900 p-6 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm flex-1 flex flex-col overflow-hidden relative">
                {/* ... Sidebar do Roster ... */}
                <div className="mb-6 space-y-4">
                  <div className="flex justify-between items-center"><h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Equipe</h3><span className="bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-[9px] font-bold px-2 py-1 rounded-full">{filteredPortalUsers.length}</span></div>
                  <div className="space-y-3">
                    <div className="relative group"><i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[10px] group-focus-within:text-indigo-500 transition-colors"></i><input type="text" placeholder="Buscar..." value={staffSearch} onChange={e => setStaffSearch(e.target.value)} className="w-full pl-9 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all font-medium" /></div>
                    <div className="flex gap-1 p-1 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700">{(['all', 'admin', 'user'] as const).map(f => (<button key={f} onClick={() => setRoleFilter(f)} className={`flex-1 py-1.5 rounded-lg text-[9px] font-bold uppercase transition-all ${roleFilter === f ? 'bg-white dark:bg-slate-600 shadow-sm text-indigo-600 dark:text-white' : 'text-slate-400'}`}>{f === 'all' ? 'Todos' : f === 'admin' ? 'Adm' : 'Fisio'}</button>))}</div>
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto pr-2 space-y-3">
                  {filteredPortalUsers.length > 0 ? filteredPortalUsers.map(u => {
                    const scheduledOnHover = isUserScheduledOnHoveredDate(u.full_name);
                    const count = staffStats[u.full_name] || 0;
                    return (
                    <div key={u.id} draggable onDragStart={(e) => handleDragStart(e, u.full_name)} className={`group relative p-3 rounded-2xl border cursor-move transition-all duration-200 select-none ${scheduledOnHover ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800' : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-700 hover:shadow-md'}`}>
                      <div className="flex items-center justify-between"><div className="flex items-center gap-3"><div className="w-9 h-9 rounded-xl shrink-0 shadow-sm overflow-hidden border border-slate-100 dark:border-slate-700">{u.avatar_url ? <img src={u.avatar_url} alt="Avatar" className="w-full h-full object-cover" /> : <div className={`w-full h-full flex items-center justify-center text-[10px] font-bold uppercase ${u.role === 'admin' ? 'bg-gradient-to-br from-indigo-500 to-indigo-700 text-white' : 'bg-gradient-to-br from-slate-100 to-slate-200 text-slate-500 dark:from-slate-700 dark:to-slate-600 dark:text-slate-300'}`}>{u.full_name.substring(0, 2)}</div>}</div><div className="flex flex-col"><span className="text-xs font-bold text-slate-700 dark:text-slate-200 leading-tight">{u.full_name.split(' ')[0]} {u.full_name.split(' ')[1]?.[0]}.</span><span className="text-[9px] opacity-50 font-bold uppercase">{u.role === 'admin' ? 'Coordenador' : 'Fisioterapeuta'}</span></div></div><div className={`flex flex-col items-center justify-center w-8 h-8 rounded-lg ${count > 0 ? 'bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400' : 'bg-slate-50 dark:bg-slate-800 text-slate-300'}`}><span className="text-xs font-black">{count}</span></div></div>
                      {scheduledOnHover && <div className="absolute inset-0 border-2 border-emerald-500 rounded-2xl pointer-events-none animate-pulse"></div>}
                    </div>
                  )}) : <div className="flex flex-col items-center justify-center py-10 text-center opacity-30"><i className="fas fa-ghost text-2xl mb-2"></i><p className="text-[10px] font-bold">Ninguém encontrado.</p></div>}
                </div>
                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800"><button onClick={saveRoster} disabled={isSavingRoster} className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold uppercase text-xs shadow-lg hover:bg-indigo-700 transition-all flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50">{isSavingRoster ? <i className="fas fa-circle-notch fa-spin"></i> : <><i className="fas fa-cloud-upload-alt"></i> Salvar Alterações</>}</button></div>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto bg-white dark:bg-slate-900 rounded-[3rem] p-8 border border-slate-100 dark:border-slate-800 shadow-sm relative">
               {/* ... Grid do Roster ... */}
               <div className="flex items-center justify-between mb-6 px-4 py-3 bg-slate-50 dark:bg-slate-950/50 rounded-2xl border border-slate-100 dark:border-slate-800"><span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Cobertura Mensal</span><div className="flex gap-6"><div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-amber-400"></div><span className="text-[10px] font-bold text-slate-600 dark:text-slate-300">Manhã: {rosterBalance.manha}</span></div><div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-blue-400"></div><span className="text-[10px] font-bold text-slate-600 dark:text-slate-300">Tarde: {rosterBalance.tarde}</span></div><div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-indigo-400"></div><span className="text-[10px] font-bold text-slate-600 dark:text-slate-300">Noite: {rosterBalance.noite}</span></div></div></div>
               <div className="grid grid-cols-7 gap-3">
                  {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(d => <div key={d} className="text-center text-[10px] font-black text-slate-300 uppercase tracking-widest mb-2">{d}</div>)}
                  {Array.from({ length: firstDayOfMonth }).map((_, i) => <div key={`empty-${i}`} className="bg-slate-50/50 dark:bg-slate-800/20 rounded-3xl h-[180px] border border-dashed border-slate-100 dark:border-slate-800"></div>)}
                  {Array.from({ length: daysInMonth }).map((_, i) => {
                    const day = i + 1;
                    const dateStr = `${day.toString().padStart(2, '0')}/${(currentMonth + 1).toString().padStart(2, '0')}`;
                    const isToday = day === new Date().getDate() && currentMonth === new Date().getMonth();
                    return (
                      <div key={day} onMouseEnter={() => setHoveredDate(dateStr)} onMouseLeave={() => setHoveredDate(null)} className={`group/day min-h-[180px] border rounded-[2rem] p-2 flex flex-col gap-1.5 transition-all relative ${isToday ? 'border-indigo-200 bg-indigo-50/20 dark:bg-indigo-900/10 shadow-sm ring-1 ring-indigo-100' : 'border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 hover:border-slate-300 dark:hover:border-slate-600'}`}>
                        <div className="flex justify-between items-center px-2 py-1"><span className={`text-xs font-black ${isToday ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'}`}>{day}</span><button onClick={() => clearDay(dateStr)} className="opacity-0 group-hover/day:opacity-100 w-5 h-5 rounded bg-rose-50 dark:bg-rose-900/30 text-rose-500 text-[10px] transition-all flex items-center justify-center hover:bg-rose-100"><i className="fas fa-eraser"></i></button></div>
                        <div className="flex-1 flex flex-col gap-1">
                            {(['Manhã', 'Tarde', 'Noite'] as const).map(period => {
                            const shift = roster.find(s => s.date === dateStr && s.period === period);
                            const hasStaff = shift && shift.staff.length > 0;
                            const themeClasses = period === 'Manhã' ? 'bg-amber-50/50 border-amber-100/50 hover:border-amber-300 dark:bg-amber-900/10 dark:border-amber-900/30' : period === 'Tarde' ? 'bg-sky-50/50 border-sky-100/50 hover:border-sky-300 dark:bg-sky-900/10 dark:border-sky-900/30' : 'bg-indigo-50/50 border-indigo-100/50 hover:border-indigo-300 dark:bg-indigo-900/10 dark:border-indigo-900/30';
                            const iconClass = period === 'Manhã' ? 'fa-sun text-amber-400' : period === 'Tarde' ? 'fa-cloud-sun text-sky-400' : 'fa-moon text-indigo-400';
                            return (
                                <div key={period} onClick={() => { setActiveSlot({date: dateStr, period}); setModalSearch(''); }} onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add('scale-[1.02]', 'shadow-md'); }} onDragLeave={(e) => { e.currentTarget.classList.remove('scale-[1.02]', 'shadow-md'); }} onDrop={(e) => { e.currentTarget.classList.remove('scale-[1.02]', 'shadow-md'); handleDrop(e, dateStr, period); }} className={`flex-1 rounded-xl border border-dashed p-1 transition-all flex flex-col justify-start relative group/slot cursor-pointer ${themeClasses} ${hasStaff ? 'border-solid' : 'opacity-70 hover:opacity-100'}`}>
                                    {!hasStaff && <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover/slot:opacity-20 pointer-events-none"><i className={`fas ${iconClass} text-xs`}></i></div>}
                                    <div className="flex flex-wrap gap-1 content-start pointer-events-none">
                                        {shift?.staff.map(name => {
                                            const avatar = getUserAvatar(name);
                                            return (<div key={name} className="flex items-center gap-1 bg-white dark:bg-slate-800 pr-1.5 pl-0.5 py-0.5 rounded-full shadow-sm border border-slate-100 dark:border-slate-700 w-full group/pill pointer-events-auto">{avatar ? <img src={avatar} className="w-4 h-4 rounded-full object-cover shrink-0" alt={name[0]} /> : <div className={`w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold text-white shrink-0 ${period === 'Manhã' ? 'bg-amber-400' : period === 'Tarde' ? 'bg-sky-400' : 'bg-indigo-400'}`}>{name[0]}</div>}<span className="text-[8px] font-bold truncate flex-1 text-slate-700 dark:text-slate-300">{name.split(' ')[0]}</span><button onClick={(e) => { e.stopPropagation(); removeStaffFromRoster(dateStr, period, name); }} className="text-slate-300 hover:text-rose-500 transition-colors opacity-0 group-hover/pill:opacity-100"><i className="fas fa-times text-[8px]"></i></button></div>)
                                        })}
                                    </div>
                                </div>
                            );})}
                        </div>
                      </div>
                    );
                  })}
               </div>
            </div>
          </div>
        )}
        
        {/* Modal Quick Pick (Mantido) */}
        {activeSlot && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setActiveSlot(null)}></div>
                <div className="relative bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl w-full max-w-lg overflow-hidden flex flex-col animate-fadeIn border border-white/20 h-[80vh]">
                    <div className="px-8 py-6 border-b border-slate-100 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl">
                        <div className="flex justify-between items-center mb-1">
                           <h3 className="text-xl font-bold dark:text-white flex items-center gap-2"><span className={`w-3 h-3 rounded-full ${activeSlot.period === 'Manhã' ? 'bg-amber-400' : activeSlot.period === 'Tarde' ? 'bg-sky-400' : 'bg-indigo-400'}`}></span>{activeSlot.period}</h3>
                           <button onClick={() => setActiveSlot(null)} className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-rose-100 hover:text-rose-500 transition-colors flex items-center justify-center"><i className="fas fa-times"></i></button>
                        </div>
                        <p className="text-sm text-slate-500 font-bold uppercase tracking-wider">{activeSlot.date} • {currentYear}</p>
                    </div>
                    <div className="p-4 border-b border-slate-100 dark:border-slate-800">
                        <div className="relative"><i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"></i><input autoFocus type="text" placeholder="Filtrar profissionais..." value={modalSearch} onChange={e => setModalSearch(e.target.value)} className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500"/></div>
                    </div>
                    <div className="flex-1 overflow-y-auto p-4 space-y-2">
                        {modalUsers.map(user => {
                            const isSelected = roster.find(s => s.date === activeSlot.date && s.period === activeSlot.period)?.staff.includes(user.full_name);
                            return (
                                <button key={user.id} onClick={() => toggleStaffInActiveSlot(user.full_name)} className={`w-full p-3 rounded-2xl flex items-center justify-between border-2 transition-all ${isSelected ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-500' : 'bg-white dark:bg-slate-800 border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/80'}`}>
                                    <div className="flex items-center gap-3">
                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold uppercase shrink-0 overflow-hidden border ${isSelected ? 'border-emerald-500' : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 border-transparent'}`}>{user.avatar_url ? <img src={user.avatar_url} alt={user.full_name} className="w-full h-full object-cover" /> : user.full_name.substring(0, 2)}</div>
                                        <div className="text-left"><p className={`text-sm font-bold ${isSelected ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-200'}`}>{user.full_name}</p><p className="text-[9px] uppercase font-bold opacity-60 dark:text-slate-400">{user.role}</p></div>
                                    </div>
                                    {isSelected && <div className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center text-xs"><i className="fas fa-check"></i></div>}
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>
        )}

        {/* Mural Tabs (Mantidas) */}
        {currentTab === 'mural' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 animate-fadeIn">
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm h-fit">
              <h3 className="font-bold text-lg mb-6 text-indigo-600 flex items-center gap-2"><i className="fas fa-plus-circle"></i> Novo Aviso</h3>
              <form onSubmit={handleAddAnnouncement} className="space-y-4">
                <input placeholder="Título" value={newTitle} onChange={e => setNewTitle(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 p-4 rounded-2xl text-sm dark:text-white" />
                <textarea placeholder="Mensagem" value={newMessage} onChange={e => setNewMessage(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 p-4 rounded-2xl text-sm dark:text-white" rows={4} />
                <div className="grid grid-cols-3 gap-2">
                  {(['baixa', 'media', 'alta'] as const).map(p => (
                    <button key={p} type="button" onClick={() => setNewPriority(p)} className={`py-2 rounded-xl text-[10px] font-bold uppercase border ${newPriority === p ? 'bg-indigo-600 text-white' : 'bg-slate-50 text-slate-400'}`}>{p}</button>
                  ))}
                </div>
                <button type="submit" disabled={isPublishing} className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold uppercase text-xs">
                  {isPublishing ? <i className="fas fa-circle-notch fa-spin"></i> : 'Publicar'}
                </button>
              </form>
            </div>
            <div className="lg:col-span-2 space-y-4">
              {announcements.map(a => (
                <div key={a.id} className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border-l-4 border-l-indigo-500 shadow-sm flex justify-between items-start">
                  <div>
                    <h4 className="font-bold text-lg dark:text-white">{a.titulo}</h4>
                    <p className="text-sm text-slate-500 mt-2">{a.mensagem}</p>
                    <p className="text-[10px] font-bold text-slate-400 mt-4 uppercase">{a.data}</p>
                  </div>
                  <button onClick={() => handleDeleteAnnouncement(a.id)} className="text-slate-300 hover:text-rose-500 transition-colors"><i className="fas fa-trash-alt"></i></button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Ajustes com Gerenciamento de Condutas e Staff */}
        {currentTab === 'ajustes' && (
          <div className="space-y-10 animate-fadeIn">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
              <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm">
                <h3 className="font-bold text-lg mb-6 flex items-center gap-2"><i className="fas fa-user-plus text-indigo-500"></i> Cadastrar Externo</h3>
                <p className="text-xs text-slate-400 mb-6 italic">Use para profissionais que não possuem conta no portal (Ex: Médicos Plantonistas).</p>
                <form onSubmit={handleAddStaffToCatalog} className="space-y-6">
                  <input placeholder="Nome Completo" value={newName} onChange={e => setNewName(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-100 p-4 rounded-2xl text-sm dark:text-white" />
                  <div className="flex gap-4">
                    <button type="button" onClick={() => setNewType('medico')} className={`flex-1 py-3 rounded-xl text-xs font-bold uppercase border ${newType === 'medico' ? 'bg-indigo-600 text-white' : 'bg-slate-50 text-slate-400'}`}>Médico</button>
                    <button type="button" onClick={() => setNewType('enfermeiro')} className={`flex-1 py-3 rounded-xl text-xs font-bold uppercase border ${newType === 'enfermeiro' ? 'bg-indigo-600 text-white' : 'bg-slate-50 text-slate-400'}`}>Enfermeiro</button>
                  </div>
                  <button type="submit" disabled={isAddingStaff} className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold uppercase text-xs">Adicionar ao Catálogo</button>
                </form>
              </div>
              <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 shadow-sm overflow-y-auto max-h-[400px]">
                 <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-6">Profissionais Externos</h3>
                 <div className="space-y-2">
                   {staffCatalog.map(s => (
                     <div key={s.id} className="flex justify-between items-center p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700">
                       <div className="flex items-center gap-3">
                          <span className={`w-2 h-2 rounded-full ${s.type === 'medico' ? 'bg-indigo-500' : 'bg-emerald-500'}`}></span>
                          <span className="text-sm font-bold dark:text-white">{s.name}</span>
                          <span className="text-[9px] font-black uppercase text-slate-400 tracking-tighter">({s.type})</span>
                       </div>
                       <button onClick={() => handleDeleteStaffFromCatalog(s.id)} className="text-slate-300 hover:text-rose-500"><i className="fas fa-times"></i></button>
                     </div>
                   ))}
                 </div>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm">
                <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h3 className="font-bold text-lg mb-2 flex items-center gap-2"><i className="fas fa-clipboard-list text-purple-500"></i> Personalização de Condutas</h3>
                        <p className="text-xs text-slate-400">Adicione novas opções ou gerencie as existentes.</p>
                    </div>
                    {conductsList.length === 0 && (
                        <button 
                            onClick={handleImportDefaults} 
                            disabled={isAddingConduct}
                            className={`px-6 py-3 bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 rounded-2xl text-xs font-bold uppercase shadow-sm hover:bg-slate-200 dark:hover:bg-slate-700 transition-all flex items-center gap-2 ${isAddingConduct ? 'opacity-50 cursor-not-allowed' : ''}`}
                        >
                            {isAddingConduct ? <i className="fas fa-circle-notch fa-spin"></i> : <i className="fas fa-download"></i>}
                            {isAddingConduct ? 'Importando...' : 'Habilitar Edição (Importar Padrões)'}
                        </button>
                    )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                    <div className="lg:col-span-1 space-y-6">
                        <form onSubmit={handleAddConduct} className="p-6 bg-slate-50 dark:bg-slate-950 rounded-3xl border border-slate-100 dark:border-slate-800">
                            <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Nova Conduta</h4>
                            <div className="space-y-4">
                                <input 
                                    placeholder="Descrição da conduta..." 
                                    value={newConductName} 
                                    onChange={e => setNewConductName(e.target.value)} 
                                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl text-sm dark:text-white outline-none focus:ring-2 focus:ring-purple-500" 
                                />
                                <div className="flex gap-2">
                                    <button type="button" onClick={() => setNewConductType('motora')} className={`flex-1 py-3 rounded-xl text-[10px] font-bold uppercase border transition-all ${newConductType === 'motora' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white dark:bg-slate-800 text-slate-400 border-slate-200'}`}>Motora</button>
                                    <button type="button" onClick={() => setNewConductType('respiratoria')} className={`flex-1 py-3 rounded-xl text-[10px] font-bold uppercase border transition-all ${newConductType === 'respiratoria' ? 'bg-cyan-600 text-white border-cyan-600' : 'bg-white dark:bg-slate-800 text-slate-400 border-slate-200'}`}>Respiratória</button>
                                </div>
                                <button type="submit" disabled={isAddingConduct} className="w-full py-4 bg-purple-600 text-white rounded-2xl font-bold uppercase text-xs hover:bg-purple-700 transition-all">Adicionar</button>
                            </div>
                        </form>
                    </div>

                    <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-3">
                            <h4 className="text-[10px] font-black text-indigo-500 uppercase tracking-widest px-2">Condutas Motoras</h4>
                            <div className="max-h-[300px] overflow-y-auto space-y-2 pr-2">
                                {conductsList.filter(c => c.type === 'motora').length > 0 ? (
                                    conductsList.filter(c => c.type === 'motora').map(c => (
                                        <div key={c.id} className="flex justify-between items-center p-3 bg-indigo-50/50 dark:bg-indigo-900/10 rounded-xl border border-indigo-100 dark:border-indigo-800 group">
                                            <span className="text-xs font-bold text-indigo-900 dark:text-indigo-200">{c.name}</span>
                                            <button onClick={() => handleDeleteConduct(c.id)} className="text-slate-300 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-all"><i className="fas fa-trash-alt"></i></button>
                                        </div>
                                    ))
                                ) : (
                                    <div className="text-center py-8 text-slate-300 text-xs italic bg-slate-50 dark:bg-slate-900 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                                        <p>Lista personalizada vazia.</p>
                                        <p className="text-[9px] mt-1">O sistema usará as condutas padrão (apenas leitura).</p>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="space-y-3">
                            <h4 className="text-[10px] font-black text-cyan-500 uppercase tracking-widest px-2">Condutas Respiratórias</h4>
                            <div className="max-h-[300px] overflow-y-auto space-y-2 pr-2">
                                {conductsList.filter(c => c.type === 'respiratoria').length > 0 ? (
                                    conductsList.filter(c => c.type === 'respiratoria').map(c => (
                                        <div key={c.id} className="flex justify-between items-center p-3 bg-cyan-50/50 dark:bg-cyan-900/10 rounded-xl border border-cyan-100 dark:border-cyan-800 group">
                                            <span className="text-xs font-bold text-cyan-900 dark:text-cyan-200">{c.name}</span>
                                            <button onClick={() => handleDeleteConduct(c.id)} className="text-slate-300 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-all"><i className="fas fa-trash-alt"></i></button>
                                        </div>
                                    ))
                                ) : (
                                    <div className="text-center py-8 text-slate-300 text-xs italic bg-slate-50 dark:bg-slate-900 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                                        <p>Lista personalizada vazia.</p>
                                        <p className="text-[9px] mt-1">O sistema usará as condutas padrão (apenas leitura).</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default AdminDashboard;
