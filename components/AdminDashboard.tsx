
import React, { useState, useEffect, useMemo } from 'react';
import { fetchDashboardData, fetchAnnouncements, fetchProfiles, fetchGlobalRoster, createAnnouncement, deleteAnnouncement, updateUserRole, approveUser } from '../services/api';
import { DashboardData, Announcement, DutyShift } from '../types';
import { supabase } from '../lib/supabase';
import ClinicalDashboard from './ClinicalDashboard';
import UserManagementView from './UserManagementView';

interface Props {
  onBack: () => void;
  onLogout: () => void;
  darkMode: boolean;
  setDarkMode: (val: boolean) => void;
}

interface SelectedSlot {
  date: string;
  period: 'Manhã' | 'Tarde' | 'Noite';
}

interface NewUserToast {
  id: string;
  name: string;
  email: string;
}

const AdminDashboard: React.FC<Props> = ({ onBack, onLogout, darkMode, setDarkMode }) => {
  const [currentTab, setCurrentTab] = useState<'dashboard' | 'mural' | 'roster' | 'usuarios'>('dashboard');
  const [loading, setLoading] = useState(true);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  
  const [pendingToasts, setPendingToasts] = useState<NewUserToast[]>([]);

  const [roster, setRoster] = useState<DutyShift[]>([]);
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [isSavingRoster, setIsSavingRoster] = useState(false);
  
  const [activeSlot, setActiveSlot] = useState<SelectedSlot | null>(null);

  const [newTitle, setNewTitle] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [newPriority, setNewPriority] = useState<'baixa' | 'media' | 'alta'>('media');
  const [isPublishing, setIsPublishing] = useState(false);

  const monthYear = useMemo(() => `${(currentMonth + 1).toString().padStart(2, '0')}/${currentYear}`, [currentMonth, currentYear]);

  const loadData = async () => {
    setLoading(true);
    try {
      const results = await Promise.allSettled([
        fetchDashboardData(),
        fetchAnnouncements(),
        fetchProfiles(),
        fetchGlobalRoster(monthYear)
      ]);
      
      if (results[0].status === 'fulfilled') setDashboardData(results[0].value);
      if (results[1].status === 'fulfilled') setAnnouncements(results[1].value);
      if (results[2].status === 'fulfilled') setProfiles(results[2].value);
      if (results[3].status === 'fulfilled') setRoster(results[3].value);
      
    } catch (err) {
      console.error("Erro ao carregar dados admin:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { 
    loadData(); 
    
    const profileChannel = supabase
      .channel('pending-profiles')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'profiles',
        },
        (payload: any) => {
          if (!payload.new.is_approved) {
            setPendingToasts(prev => [...prev, {
              id: payload.new.id,
              name: payload.new.full_name,
              email: payload.new.email || 'Novo Usuário'
            }]);
            fetchProfiles().then(setProfiles).catch(console.error);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(profileChannel);
    };
  }, [monthYear]);

  const handleApprove = async (userId: string) => {
    try {
      await approveUser(userId);
      setProfiles(prev => prev.map(u => u.id === userId ? { ...u, is_approved: true } : u));
      setPendingToasts(prev => prev.filter(t => t.id !== userId));
    } catch (err: any) {
      alert(`Erro ao aprovar: ${err.message}`);
    }
  };

  const handleUpdateRole = async (userId: string, newRole: 'admin' | 'user') => {
    if (!confirm(`Deseja alterar o cargo deste usuário para ${newRole}?`)) return;
    try {
      await updateUserRole(userId, newRole);
      setProfiles(prev => prev.map(u => u.id === userId ? { ...u, role: newRole, is_approved: true } : u));
    } catch (err: any) {
      alert(`Erro ao atualizar cargo: ${err.message}`);
    }
  };

  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();
  const monthName = new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(currentYear, currentMonth));

  const handleDragStart = (e: React.DragEvent, name: string) => {
    e.dataTransfer.setData('userName', name);
    (window as any).draggedName = name;
  };

  const handleAddStaffToSlot = (userName: string, date: string, period: 'Manhã' | 'Tarde' | 'Noite') => {
    setRoster(prev => {
      const existing = prev.find(s => s.date === date && s.period === period);
      if (existing) {
        if (existing.staff.includes(userName)) return prev;
        return prev.map(s => s === existing ? { ...s, staff: [...s.staff, userName] } : s);
      }
      return [...prev, { id: Math.random().toString(), date, period, staff: [userName] }];
    });
  };

  const handleDrop = (e: React.DragEvent, date: string, period: 'Manhã' | 'Tarde' | 'Noite') => {
    e.preventDefault();
    const userName = e.dataTransfer.getData('userName') || (window as any).draggedName;
    if (!userName) return;
    handleAddStaffToSlot(userName, date, period);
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
      await supabase.from('roster').delete().eq('month_year', monthYear);
      const toInsert = roster.map(s => ({
        date: s.date,
        period: s.period,
        staff: s.staff,
        month_year: monthYear
      }));
      if (toInsert.length > 0) await supabase.from('roster').insert(toInsert);
      alert("Escala salva com sucesso!");
    } catch (err: any) {
      alert(`Erro ao salvar escala: ${err.message}`);
    } finally {
      setIsSavingRoster(false);
    }
  };

  const handleAddAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle || !newMessage) return;
    setIsPublishing(true);
    try {
      await createAnnouncement(newTitle, newMessage, newPriority);
      setNewTitle(''); setNewMessage(''); setNewPriority('media');
      const updated = await fetchAnnouncements();
      setAnnouncements(updated);
    } catch (err) { alert("Erro ao publicar aviso."); }
    finally { setIsPublishing(false); }
  };

  const handleDeleteAnnouncement = async (id: number) => {
    if (!confirm("Excluir este aviso permanentemente?")) return;
    try {
      await deleteAnnouncement(id);
      setAnnouncements(prev => prev.filter(a => a.id !== id));
    } catch (err) { alert("Erro ao excluir aviso."); }
  };

  const approvedProfiles = useMemo(() => profiles.filter(p => p.is_approved), [profiles]);

  if (loading) return <div className="h-screen flex items-center justify-center dark:bg-slate-950 text-indigo-500"><i className="fas fa-circle-notch fa-spin text-4xl"></i></div>;

  return (
    <div className="flex h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:white overflow-hidden font-sans">
      
      {/* Modal de Seleção de Profissional (Ao clicar no turno) */}
      {activeSlot && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-md animate-fadeIn" onClick={() => setActiveSlot(null)}></div>
          <div className="relative bg-white dark:bg-slate-900 w-full max-w-md rounded-[2.5rem] shadow-2xl border border-white/20 overflow-hidden flex flex-col animate-slideUp">
            <div className="px-8 py-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-indigo-50/30 dark:bg-indigo-900/10">
              <div>
                <h3 className="font-display font-bold text-lg text-indigo-600">Escalar Profissional</h3>
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mt-1">Dia {activeSlot.date} • Turno {activeSlot.period}</p>
              </div>
              <button onClick={() => setActiveSlot(null)} className="w-10 h-10 rounded-full hover:bg-white dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 transition-all">
                <i className="fas fa-times"></i>
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-6 max-h-[60vh] space-y-2">
              {approvedProfiles.length > 0 ? approvedProfiles.map(u => {
                const isAlreadySelected = roster.find(s => s.date === activeSlot.date && s.period === activeSlot.period)?.staff.includes(u.full_name);
                return (
                  <button 
                    key={u.id}
                    onClick={() => {
                      if (!isAlreadySelected) {
                        handleAddStaffToSlot(u.full_name, activeSlot.date, activeSlot.period);
                        setActiveSlot(null);
                      }
                    }}
                    disabled={isAlreadySelected}
                    className={`w-full p-4 rounded-2xl border transition-all flex items-center gap-4 group ${isAlreadySelected ? 'bg-slate-50 dark:bg-slate-800/50 border-slate-100 dark:border-slate-800 opacity-40 cursor-not-allowed' : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 hover:border-indigo-500 hover:shadow-md'}`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center text-indigo-600 font-bold text-sm">
                      {u.full_name.substring(0, 2).toUpperCase()}
                    </div>
                    <div className="text-left flex-1">
                      <p className="font-bold text-sm dark:text-white">{u.full_name}</p>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{u.role === 'admin' ? 'Administrador' : 'Fisioterapeuta'}</p>
                    </div>
                    {isAlreadySelected ? (
                      <i className="fas fa-check-circle text-emerald-500"></i>
                    ) : (
                      <i className="fas fa-plus-circle text-indigo-400 opacity-0 group-hover:opacity-100 transition-opacity"></i>
                    )}
                  </button>
                );
              }) : (
                <div className="py-10 text-center text-slate-400">
                  <i className="fas fa-user-slash text-3xl mb-3"></i>
                  <p className="text-sm font-medium">Nenhum profissional disponível.</p>
                </div>
              )}
            </div>
            
            <div className="p-6 bg-slate-50 dark:bg-slate-950 border-t border-slate-100 dark:border-slate-800 text-center">
              <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">Clique no profissional para adicionar ao turno</p>
            </div>
          </div>
        </div>
      )}

      <div className="fixed top-8 right-8 z-[110] space-y-4">
        {pendingToasts.map(toast => (
          <div key={toast.id} className="bg-slate-900 text-white p-5 rounded-3xl shadow-2xl border border-indigo-500/30 animate-slideUp flex items-center gap-4 min-w-[320px]">
            <div className="w-12 h-12 rounded-2xl bg-indigo-600 flex items-center justify-center text-xl shadow-lg animate-pulse">
              <i className="fas fa-user-plus"></i>
            </div>
            <div className="flex-1">
              <h4 className="font-bold text-sm">Novo Cadastro</h4>
              <p className="text-[11px] text-slate-300 font-medium">{toast.name}</p>
              <p className="text-[10px] text-indigo-400 font-bold uppercase mt-0.5 tracking-wider">{toast.email}</p>
            </div>
            <button 
                onClick={() => {
                  setCurrentTab('usuarios');
                  setPendingToasts(prev => prev.filter(t => t.id !== toast.id));
                }} 
                className="w-10 h-10 rounded-xl bg-indigo-600/20 text-indigo-400 hover:bg-indigo-600 hover:text-white transition-all flex items-center justify-center"
            >
              <i className="fas fa-arrow-right"></i>
            </button>
          </div>
        ))}
      </div>

      <aside className="w-72 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col p-6 shrink-0 shadow-sm">
         <div className="flex items-center gap-3 mb-10 px-2">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-lg"><i className="fas fa-user-shield"></i></div>
            <div><h1 className="font-bold">Admin UTI</h1><p className="text-[10px] text-indigo-600 font-bold uppercase tracking-widest">Painel de Controle</p></div>
         </div>
         <nav className="flex-1 space-y-2">
            <button onClick={() => setCurrentTab('dashboard')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'dashboard' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-chart-bar w-5"></i> Indicadores</button>
            <button onClick={() => setCurrentTab('roster')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'roster' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-calendar-alt w-5"></i> Escala Equipe</button>
            <button onClick={() => setCurrentTab('usuarios')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'usuarios' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-users-cog w-5"></i> Gestão Equipe</button>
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
              {currentTab === 'roster' ? 'Editor de Escala' : currentTab === 'mural' ? 'Mural de Avisos' : currentTab === 'usuarios' ? 'Gestão de Usuários' : 'Indicadores Estratégicos'}
            </h2>
            <p className="text-slate-500 dark:text-slate-400 font-medium">Controle e Governança da UTI Pediátrica</p>
          </div>
          {currentTab === 'roster' && (
            <div className="flex items-center gap-4 bg-white dark:bg-slate-900 p-2 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800">
                <button onClick={() => setCurrentMonth(m => m === 0 ? 11 : m - 1)} className="w-10 h-10 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"><i className="fas fa-chevron-left text-slate-400"></i></button>
                <span className="text-xs font-bold uppercase tracking-widest min-w-[120px] text-center">{monthName} {currentYear}</span>
                <button onClick={() => setCurrentMonth(m => m === 11 ? 0 : m + 1)} className="w-10 h-10 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"><i className="fas fa-chevron-right text-slate-400"></i></button>
            </div>
          )}
        </header>

        {currentTab === 'dashboard' && dashboardData && <ClinicalDashboard metrics={dashboardData.clinical} />}
        
        {currentTab === 'usuarios' && (
          <UserManagementView 
            users={profiles} 
            onUpdateRole={handleUpdateRole}
            onApprove={handleApprove}
          />
        )}

        {currentTab === 'roster' && (
          <div className="grid grid-cols-1 xl:grid-cols-4 gap-8 animate-fadeIn">
            <div className="xl:col-span-1 bg-white dark:bg-slate-900 p-6 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm h-fit sticky top-0">
               <h3 className="font-bold text-indigo-600 mb-6 flex items-center gap-2"><i className="fas fa-users"></i> Fisioterapeutas</h3>
               <div className="space-y-2">
                  <div className="p-4 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800 rounded-2xl mb-4">
                    <p className="text-[10px] font-bold text-indigo-600 uppercase mb-2">Instruções:</p>
                    <ul className="text-xs text-slate-500 dark:text-slate-400 space-y-1 italic">
                      <li>• Arraste profissionais para o turno.</li>
                      <li>• Ou clique no turno para escolher.</li>
                      <li>• Clique no nome no turno para remover.</li>
                    </ul>
                  </div>
                  {approvedProfiles.length > 0 ? approvedProfiles.map(u => (
                    <div 
                      key={u.id} draggable onDragStart={(e) => handleDragStart(e, u.full_name)}
                      className="p-3 bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-xl text-sm font-bold cursor-grab active:cursor-grabbing hover:border-indigo-400 hover:bg-indigo-50 transition-all flex items-center gap-3 shadow-sm"
                    >
                      <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center text-indigo-600 text-xs">
                        {u.full_name.substring(0,2).toUpperCase()}
                      </div>
                      <div className="flex-1">
                        <p>{u.full_name}</p>
                        <p className="text-[8px] uppercase tracking-widest text-slate-400">{u.role}</p>
                      </div>
                    </div>
                  )) : (
                    <p className="text-xs text-slate-400 p-4 text-center italic border border-dashed rounded-xl">Libere membros na aba Gestão.</p>
                  )}
               </div>
               <button onClick={saveRoster} disabled={isSavingRoster} className="w-full mt-8 py-4 bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg flex items-center justify-center gap-3 transition-all hover:bg-indigo-700 disabled:opacity-50">
                  {isSavingRoster ? <i className="fas fa-circle-notch fa-spin"></i> : <i className="fas fa-save"></i>} Salvar Escala
                </button>
            </div>
            <div className="xl:col-span-3">
              <div className="grid grid-cols-7 gap-3">
                {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(d => (<div key={d} className="text-center text-[10px] font-bold text-slate-400 uppercase tracking-widest pb-2">{d}</div>))}
                {Array.from({ length: firstDayOfMonth }).map((_, i) => <div key={`empty-${i}`} className="aspect-square opacity-0"></div>)}
                {Array.from({ length: daysInMonth }).map((_, i) => {
                  const day = i + 1;
                  const dateStr = `${day.toString().padStart(2, '0')}/${(currentMonth + 1).toString().padStart(2, '0')}`;
                  return (
                    <div key={day} className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl p-3 flex flex-col gap-2 min-h-[180px] shadow-sm transition-all hover:shadow-md">
                      <span className="text-xs font-black text-slate-300 dark:text-slate-700 mb-1">{day}</span>
                      {(['Manhã', 'Tarde', 'Noite'] as const).map(period => {
                        const shift = roster.find(s => s.date === dateStr && s.period === period);
                        const isActive = activeSlot?.date === dateStr && activeSlot?.period === period;
                        return (
                          <div 
                            key={period} 
                            onDragOver={(e) => e.preventDefault()} 
                            onDrop={(e) => handleDrop(e, dateStr, period)}
                            onClick={() => setActiveSlot({ date: dateStr, period })}
                            className={`flex-1 rounded-xl p-1.5 border-2 border-dashed transition-all flex flex-col gap-1 min-h-[44px] cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/30 dark:hover:bg-indigo-900/10 ${isActive ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20 scale-[1.02]' : period === 'Manhã' ? 'border-indigo-100 dark:border-indigo-900/30' : period === 'Tarde' ? 'border-amber-100 dark:border-amber-900/30' : 'border-purple-100 dark:border-purple-900/30'}`}
                          >
                            <span className="text-[8px] font-black uppercase text-slate-400 tracking-tighter">{period}</span>
                            {shift?.staff.map(name => (
                              <div 
                                key={name} 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  removeStaff(dateStr, period, name);
                                }} 
                                className={`text-[9px] font-bold px-2 py-1 rounded-md cursor-pointer hover:line-through transition-all shadow-sm ${period === 'Manhã' ? 'bg-indigo-600 text-white' : period === 'Tarde' ? 'bg-amber-500 text-white' : 'bg-purple-600 text-white'}`}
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

        {currentTab === 'mural' && (
           <div className="animate-fadeIn space-y-10">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm h-fit">
                  <h3 className="font-bold text-lg mb-6 text-indigo-600 flex items-center gap-2"><i className="fas fa-plus-circle"></i> Novo Aviso</h3>
                  <form onSubmit={handleAddAnnouncement} className="space-y-4">
                    <div className="space-y-1.5"><label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Título</label><input placeholder="Título do aviso" value={newTitle} onChange={e => setNewTitle(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 p-4 rounded-2xl text-sm outline-none focus:ring-2 focus:ring-indigo-500" /></div>
                    <div className="space-y-1.5"><label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Mensagem</label><textarea placeholder="Descreva o comunicado..." value={newMessage} onChange={e => setNewMessage(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 p-4 rounded-2xl text-sm outline-none resize-none focus:ring-2 focus:ring-indigo-500" rows={5} /></div>
                    <div className="space-y-1.5"><label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Prioridade</label>
                      <div className="grid grid-cols-3 gap-2">{(['baixa', 'media', 'alta'] as const).map(p => (<button key={p} type="button" onClick={() => setNewPriority(p)} className={`py-2 rounded-xl text-[10px] font-bold uppercase border transition-all ${newPriority === p ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 dark:bg-slate-800 border-slate-100 dark:border-slate-700 text-slate-400'}`}>{p}</button>))}</div>
                    </div>
                    <button type="submit" disabled={isPublishing} className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg hover:bg-indigo-700 transition-all disabled:opacity-50">{isPublishing ? <i className="fas fa-circle-notch fa-spin"></i> : <><i className="fas fa-paper-plane mr-2"></i> Publicar</>}</button>
                  </form>
                </div>
                <div className="lg:col-span-2 space-y-4">
                  <h3 className="font-bold text-lg mb-2 text-slate-400 flex items-center gap-2"><i className="fas fa-list-ul"></i> Avisos Ativos</h3>
                  {announcements.map(a => (
                    <div key={a.id} className={`bg-white dark:bg-slate-900 p-6 rounded-[2rem] border-l-4 shadow-sm border border-slate-100 dark:border-slate-800 transition-all hover:shadow-md ${a.prioridade === 'alta' ? 'border-l-rose-500' : a.prioridade === 'media' ? 'border-l-amber-500' : 'border-l-blue-500'}`}>
                      <div className="flex justify-between items-start">
                        <div><h4 className="font-bold text-lg text-slate-800 dark:text-slate-100">{a.titulo}</h4><span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md ${a.prioridade === 'alta' ? 'bg-rose-100 text-rose-600' : a.prioridade === 'media' ? 'bg-amber-100 text-amber-600' : 'bg-blue-100 text-blue-600'}`}>Prioridade {a.prioridade}</span></div>
                        <button onClick={() => handleDeleteAnnouncement(a.id)} className="w-10 h-10 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition-all"><i className="fas fa-trash-alt"></i></button>
                      </div>
                      <p className="text-sm text-slate-500 dark:text-slate-400 mt-4 whitespace-pre-line leading-relaxed">{a.mensagem}</p>
                      <div className="mt-4 pt-4 border-t border-slate-50 dark:border-slate-800 flex items-center justify-between"><span className="text-[10px] font-bold text-slate-400 uppercase"><i className="far fa-calendar-alt mr-1"></i> {a.data}</span><div className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span><span className="text-[9px] font-bold text-emerald-500 uppercase tracking-widest">Ativo</span></div></div>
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
