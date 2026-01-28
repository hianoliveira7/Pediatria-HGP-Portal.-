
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
  fetchRealAnalytics
} from '../services/api';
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
  
  // Estados da Escala (Roster)
  const [roster, setRoster] = useState<DutyShift[]>([]);
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [isSavingRoster, setIsSavingRoster] = useState(false);
  const [staffSearch, setStaffSearch] = useState('');

  // Estados dos Indicadores
  const [dashMonth, setDashMonth] = useState(new Date().getMonth());
  const [dashYear, setDashYear] = useState(new Date().getFullYear());

  // Estados para Ajustes (Catálogo manual opcional)
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<'medico' | 'enfermeiro'>('medico');
  const [isAddingStaff, setIsAddingStaff] = useState(false);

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
        fetchStaffCatalog()
      ]);
      
      if (results[0].status === 'fulfilled') setRealAnalytics(results[0].value);
      if (results[1].status === 'fulfilled') setAnnouncements(results[1].value);
      if (results[2].status === 'fulfilled') setProfiles(results[2].value);
      if (results[3].status === 'fulfilled') setRoster(results[3].value);
      if (results[4].status === 'fulfilled') setStaffCatalog(results[4].value);
      
    } catch (err) {
      console.error("Erro ao carregar dados admin:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, [monthYearRoster, dashMonth, dashYear, currentTab]);

  // --- Handlers de Usuários ---
  const handleApprove = async (userId: string) => {
    try {
      await approveUser(userId);
      setProfiles(prev => prev.map(u => u.id === userId ? { ...u, is_approved: true } : u));
    } catch (err: any) { alert(`Erro ao aprovar: ${err.message}`); }
  };

  const handleUpdateRole = async (userId: string, newRole: 'admin' | 'user') => {
    if (!confirm(`Alterar cargo para ${newRole}?`)) return;
    try {
      await updateUserRole(userId, newRole);
      setProfiles(prev => prev.map(u => u.id === userId ? { ...u, role: newRole, is_approved: true } : u));
    } catch (err: any) { alert(`Erro: ${err.message}`); }
  };

  // --- Handlers de Escala (Drag and Drop) ---
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();
  const monthName = (m: number) => new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(2024, m));

  const handleDragStart = (e: React.DragEvent, name: string) => {
    e.dataTransfer.setData('userName', name);
    (window as any).draggedName = name;
  };

  const handleDrop = (e: React.DragEvent, date: string, period: 'Manhã' | 'Tarde' | 'Noite') => {
    e.preventDefault();
    const name = e.dataTransfer.getData('userName') || (window as any).draggedName;
    if (!name) return;
    
    setRoster(prev => {
      const existing = prev.find(s => s.date === date && s.period === period);
      if (existing) {
        if (existing.staff.includes(name)) return prev;
        return prev.map(s => s === existing ? { ...s, staff: [...s.staff, name] } : s);
      }
      return [...prev, { id: Math.random().toString(), date, period, staff: [name] }];
    });
    (window as any).draggedName = null;
  };

  const removeStaffFromRoster = (date: string, period: string, name: string) => {
    setRoster(prev => prev.map(s => (s.date === date && s.period === period) ? { ...s, staff: s.staff.filter(n => n !== name) } : s).filter(s => s.staff.length > 0));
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

  // --- Handlers de Mural ---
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
    if (!confirm("Excluir aviso?")) return;
    try {
      await deleteAnnouncement(id);
      setAnnouncements(prev => prev.filter(a => a.id !== id));
    } catch (err) { alert("Erro ao excluir."); }
  };

  // --- Handlers de Ajustes (Catálogo manual opcional) ---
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
    if (!confirm("Remover profissional?")) return;
    try {
      await removeStaffFromCatalog(id);
      setStaffCatalog(prev => prev.filter(s => s.id !== id));
    } catch (err: any) { alert("Erro ao remover."); }
  };

  // Membros aprovados para a escala (APENAS USUÁRIOS DO PORTAL)
  const approvedPortalUsers = useMemo(() => {
    return profiles.filter(p => p.is_approved && p.full_name.toLowerCase().includes(staffSearch.toLowerCase()));
  }, [profiles, staffSearch]);

  if (loading) return <div className="h-screen flex items-center justify-center dark:bg-slate-950 text-indigo-500"><i className="fas fa-circle-notch fa-spin text-4xl"></i></div>;

  return (
    <div className="flex h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:white overflow-hidden font-sans">
      
      {/* Sidebar Admin */}
      <aside className="w-72 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col p-6 shrink-0 shadow-sm no-print sidebar-admin">
         <div className="flex items-center gap-3 mb-10 px-2">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-lg"><i className="fas fa-user-shield"></i></div>
            <div><h1 className="font-bold">Admin UTI</h1><p className="text-[10px] text-indigo-600 font-bold uppercase tracking-widest">Controle</p></div>
         </div>
         <nav className="flex-1 space-y-2">
            <button onClick={() => setCurrentTab('dashboard')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'dashboard' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-chart-bar w-5"></i> Indicadores</button>
            <button onClick={() => setCurrentTab('roster')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'roster' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-calendar-alt w-5"></i> Escala Equipe</button>
            <button onClick={() => setCurrentTab('usuarios')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'usuarios' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-users-cog w-5"></i> Gestão Equipe</button>
            <button onClick={() => setCurrentTab('mural')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'mural' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-bullhorn w-5"></i> Mural</button>
            <button onClick={() => setCurrentTab('ajustes')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'ajustes' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-cog w-5"></i> Ajustes</button>
         </nav>
         <div className="mt-auto pt-6 border-t border-slate-100 dark:border-slate-800">
            <button onClick={onBack} className="w-full py-3 mb-2 rounded-xl border border-slate-200 dark:border-slate-800 font-bold text-xs uppercase tracking-widest text-slate-600 hover:bg-slate-50 transition-all"><i className="fas fa-desktop mr-2"></i> Portal</button>
            <button onClick={onLogout} className="w-full py-3 rounded-xl bg-rose-600 text-white font-bold text-xs uppercase hover:bg-rose-700 transition-all">Sair</button>
         </div>
      </aside>

      {/* Área Principal Admin */}
      <main className="flex-1 p-10 overflow-y-auto bg-slate-50 dark:bg-slate-950 print:p-0 print:bg-white">
        
        <header className="mb-10 flex justify-between items-center no-print">
          <div>
            <h2 className="text-3xl font-display font-bold">
              {currentTab === 'roster' ? 'Gestão de Escala' : currentTab === 'mural' ? 'Mural de Avisos' : currentTab === 'usuarios' ? 'Gestão de Usuários' : currentTab === 'ajustes' ? 'Configurações' : 'Indicadores Clínicos'}
            </h2>
            <p className="text-slate-500 dark:text-slate-400 font-medium">Controle da operação UTI</p>
          </div>

          <div className="flex items-center gap-4">
            {currentTab === 'dashboard' && (
              <button onClick={() => window.print()} className="px-6 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-bold uppercase tracking-widest text-slate-600 dark:text-slate-300 hover:bg-slate-100 transition-all flex items-center gap-2">
                <i className="fas fa-file-pdf text-rose-500"></i> Exportar PDF
              </button>
            )}

            {(currentTab === 'dashboard' || currentTab === 'roster') && (
              <div className="flex items-center gap-4 bg-white dark:bg-slate-900 p-2 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800">
                  <button onClick={() => {
                      if(currentTab === 'roster') setCurrentMonth(m => m === 0 ? 11 : m - 1);
                      else setDashMonth(m => m === 0 ? 11 : m - 1);
                    }} className="w-10 h-10 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center">
                    <i className="fas fa-chevron-left text-slate-400"></i>
                  </button>
                  <span className="text-xs font-bold uppercase tracking-widest min-w-[140px] text-center dark:text-white">
                    {monthName(currentTab === 'roster' ? currentMonth : dashMonth)} {currentTab === 'roster' ? currentYear : dashYear}
                  </span>
                  <button onClick={() => {
                      if(currentTab === 'roster') setCurrentMonth(m => m === 11 ? 0 : m + 1);
                      else setDashMonth(m => m === 11 ? 0 : m + 1);
                    }} className="w-10 h-10 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center">
                    <i className="fas fa-chevron-right text-slate-400"></i>
                  </button>
              </div>
            )}
          </div>
        </header>

        {currentTab === 'dashboard' && <ClinicalDashboard data={realAnalytics} periodLabel={`${monthName(dashMonth)} ${dashYear}`} />}
        
        {currentTab === 'usuarios' && <UserManagementView users={profiles} onUpdateRole={handleUpdateRole} onApprove={handleApprove} />}

        {currentTab === 'roster' && (
          <div className="flex gap-10 animate-fadeIn h-[calc(100vh-180px)]">
            {/* Sidebar de Profissionais (MELHORADA: APENAS USUÁRIOS REAIS DO PORTAL) */}
            <div className="w-80 flex flex-col gap-6 no-print">
              <div className="bg-white dark:bg-slate-900 p-6 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm flex-1 flex flex-col overflow-hidden">
                <div className="mb-6">
                  <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Equipe do Portal</h3>
                  <div className="relative">
                    <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[10px]"></i>
                    <input 
                      type="text" 
                      placeholder="Filtrar por nome..." 
                      value={staffSearch}
                      onChange={e => setStaffSearch(e.target.value)}
                      className="w-full pl-9 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-indigo-500/50"
                    />
                  </div>
                </div>
                
                <div className="flex-1 overflow-y-auto pr-2 space-y-2">
                  {approvedPortalUsers.length > 0 ? approvedPortalUsers.map(u => (
                    <div 
                      key={u.id} 
                      draggable 
                      onDragStart={(e) => handleDragStart(e, u.full_name)} 
                      className="group p-3 bg-slate-50 dark:bg-slate-800 rounded-xl text-xs font-bold cursor-move border border-slate-100 dark:border-slate-700 hover:bg-indigo-50 hover:border-indigo-200 dark:hover:bg-indigo-900/40 transition-all flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <div className="w-6 h-6 rounded-lg bg-indigo-100 dark:bg-indigo-900/50 flex items-center justify-center text-[10px] text-indigo-600 dark:text-indigo-400 shrink-0 uppercase">
                          {u.full_name[0]}
                        </div>
                        <span className="truncate">{u.full_name}</span>
                      </div>
                      <span className={`text-[8px] px-1.5 py-0.5 rounded shrink-0 ${u.role === 'admin' ? 'bg-indigo-600 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400'}`}>
                        {u.role === 'admin' ? 'ADM' : 'FIS'}
                      </span>
                    </div>
                  )) : (
                    <div className="flex flex-col items-center justify-center py-10 text-center opacity-40">
                      <i className="fas fa-user-slash text-2xl mb-2"></i>
                      <p className="text-[10px] font-bold">Nenhum profissional<br/>encontrado.</p>
                    </div>
                  )}
                </div>
                
                <div className="mt-6 pt-4 border-t border-slate-50 dark:border-slate-800">
                  <p className="text-[9px] text-slate-400 italic mb-4">Arraste os nomes para os turnos do calendário.</p>
                  <button onClick={saveRoster} disabled={isSavingRoster} className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold uppercase text-xs shadow-lg hover:bg-indigo-700 transition-all flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50">
                    {isSavingRoster ? <i className="fas fa-circle-notch fa-spin"></i> : <><i className="fas fa-save"></i> Salvar Escala</>}
                  </button>
                </div>
              </div>
            </div>

            {/* Calendário da Escala (Melhorado visualmente) */}
            <div className="flex-1 overflow-y-auto bg-white dark:bg-slate-900 rounded-[3rem] p-8 border border-slate-100 dark:border-slate-800 shadow-sm">
               <div className="grid grid-cols-7 gap-4">
                  {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(d => (
                    <div key={d} className="text-center text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">{d}</div>
                  ))}
                  {Array.from({ length: firstDayOfMonth }).map((_, i) => <div key={`empty-${i}`}></div>)}
                  {Array.from({ length: daysInMonth }).map((_, i) => {
                    const day = i + 1;
                    const dateStr = `${day.toString().padStart(2, '0')}/${(currentMonth + 1).toString().padStart(2, '0')}`;
                    const isToday = day === new Date().getDate() && currentMonth === new Date().getMonth();
                    
                    return (
                      <div key={day} className={`min-h-[140px] border rounded-[2rem] p-3 flex flex-col gap-2 transition-all ${isToday ? 'border-indigo-200 bg-indigo-50/10 dark:bg-indigo-900/5' : 'border-slate-50 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/20'}`}>
                        <div className="flex justify-between items-center mb-1">
                          <span className={`text-[11px] font-black ${isToday ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-300'}`}>{day}</span>
                          {isToday && <div className="w-1 h-1 bg-indigo-500 rounded-full"></div>}
                        </div>
                        {(['Manhã', 'Tarde', 'Noite'] as const).map(period => {
                          const shift = roster.find(s => s.date === dateStr && s.period === period);
                          return (
                            <div 
                              key={period}
                              onDragOver={(e) => e.preventDefault()}
                              onDrop={(e) => handleDrop(e, dateStr, period)}
                              className={`p-1.5 rounded-xl text-[9px] min-h-[32px] border border-dashed transition-colors flex flex-wrap gap-1 content-start ${
                                period === 'Manhã' ? 'border-indigo-100 dark:border-indigo-900/40 bg-indigo-50/30 dark:bg-indigo-900/10' : 
                                period === 'Tarde' ? 'border-amber-100 dark:border-amber-900/40 bg-amber-50/30 dark:bg-amber-900/10' : 
                                'border-purple-100 dark:border-purple-900/40 bg-purple-50/30 dark:bg-purple-900/10'
                              } hover:border-slate-300 dark:hover:border-slate-600`}
                            >
                              <span className="font-black opacity-30 select-none">{period[0]}</span>
                              {shift?.staff.map(name => (
                                <span 
                                  key={name} 
                                  onClick={() => removeStaffFromRoster(dateStr, period, name)} 
                                  className="bg-white dark:bg-slate-800 px-1.5 py-0.5 rounded-lg shadow-sm border border-slate-100 dark:border-slate-700 cursor-pointer hover:bg-rose-50 hover:text-rose-500 hover:border-rose-200 transition-all truncate max-w-full"
                                >
                                  {name.split(' ')[0]}
                                </span>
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

        {currentTab === 'ajustes' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 animate-fadeIn">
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
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 shadow-sm overflow-y-auto max-h-[600px]">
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
        )}
      </main>
    </div>
  );
};

export default AdminDashboard;
