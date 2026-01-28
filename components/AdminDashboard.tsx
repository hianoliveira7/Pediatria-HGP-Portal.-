
import React, { useState, useEffect, useMemo } from 'react';
import { 
  fetchDashboardData, 
  fetchAnnouncements, 
  fetchProfiles, 
  fetchGlobalRoster, 
  createAnnouncement, 
  deleteAnnouncement, 
  updateUserRole, 
  approveUser,
  fetchStaffCatalog,
  addStaffToCatalog,
  removeStaffFromCatalog
} from '../services/api';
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
  const [currentTab, setCurrentTab] = useState<'dashboard' | 'mural' | 'roster' | 'usuarios' | 'ajustes'>('dashboard');
  const [loading, setLoading] = useState(true);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [staffCatalog, setStaffCatalog] = useState<any[]>([]);
  
  const [pendingToasts, setPendingToasts] = useState<NewUserToast[]>([]);

  const [roster, setRoster] = useState<DutyShift[]>([]);
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [isSavingRoster, setIsSavingRoster] = useState(false);
  
  const [activeSlot, setActiveSlot] = useState<SelectedSlot | null>(null);

  // Estados para Ajustes (Catálogo)
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<'medico' | 'enfermeiro'>('medico');
  const [isAddingStaff, setIsAddingStaff] = useState(false);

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
        fetchGlobalRoster(monthYear),
        fetchStaffCatalog()
      ]);
      
      if (results[0].status === 'fulfilled') setDashboardData(results[0].value);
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

  useEffect(() => { loadData(); }, [monthYear, currentTab]); // Recarrega ao mudar de aba também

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
    setRoster(prev => prev.map(s => (s.date === date && s.period === period) ? { ...s, staff: s.staff.filter(n => n !== name) } : s).filter(s => s.staff.length > 0));
  };

  const saveRoster = async () => {
    setIsSavingRoster(true);
    try {
      await supabase.from('roster').delete().eq('month_year', monthYear);
      const toInsert = roster.map(s => ({ date: s.date, period: s.period, staff: s.staff, month_year: monthYear }));
      if (toInsert.length > 0) await supabase.from('roster').insert(toInsert);
      alert("Escala salva com sucesso!");
    } catch (err: any) {
      alert(`Erro ao salvar escala: ${err.message}`);
    } finally {
      setIsSavingRoster(false);
    }
  };

  // Funções do Catálogo de Profissionais (Ajustes)
  const handleAddStaffMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    setIsAddingStaff(true);
    try {
      console.log("Tentando salvar:", newName, newType);
      await addStaffToCatalog(newName, newType);
      setNewName('');
      // Atualiza a lista local imediatamente
      const updated = await fetchStaffCatalog();
      setStaffCatalog(updated);
    } catch (err: any) {
      console.error("Erro ao salvar no banco:", err);
      alert(`Falha ao salvar no banco de dados. Verifique se a tabela 'staff_catalog' existe no seu Supabase. Detalhe: ${err.message}`);
    } finally {
      setIsAddingStaff(false);
    }
  };

  const handleDeleteStaffMember = async (id: number) => {
    if (!confirm("Tem certeza que deseja remover este profissional do catálogo?")) return;
    try {
      await removeStaffFromCatalog(id);
      setStaffCatalog(prev => prev.filter(s => s.id !== id));
    } catch (err: any) {
      alert(`Erro ao remover profissional: ${err.message}`);
    }
  };

  const approvedProfiles = useMemo(() => profiles.filter(p => p.is_approved), [profiles]);
  const doctors = useMemo(() => staffCatalog.filter(s => s.type === 'medico'), [staffCatalog]);
  const nurses = useMemo(() => staffCatalog.filter(s => s.type === 'enfermeiro'), [staffCatalog]);

  if (loading) return <div className="h-screen flex items-center justify-center dark:bg-slate-950 text-indigo-500"><i className="fas fa-circle-notch fa-spin text-4xl"></i></div>;

  return (
    <div className="flex h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:white overflow-hidden font-sans">
      
      {/* Modal Roster Selection */}
      {activeSlot && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-md animate-fadeIn" onClick={() => setActiveSlot(null)}></div>
          <div className="relative bg-white dark:bg-slate-900 w-full max-w-md rounded-[2.5rem] shadow-2xl border border-white/20 overflow-hidden flex flex-col animate-slideUp">
            <div className="px-8 py-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-indigo-50/30 dark:bg-indigo-900/10">
              <div><h3 className="font-display font-bold text-lg text-indigo-600">Escalar Profissional</h3><p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mt-1">Dia {activeSlot.date} • Turno {activeSlot.period}</p></div>
              <button onClick={() => setActiveSlot(null)} className="w-10 h-10 rounded-full hover:bg-white dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 transition-all"><i className="fas fa-times"></i></button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 max-h-[60vh] space-y-2">
              {approvedProfiles.map(u => {
                const isAlreadySelected = roster.find(s => s.date === activeSlot.date && s.period === activeSlot.period)?.staff.includes(u.full_name);
                return (
                  <button key={u.id} onClick={() => { if (!isAlreadySelected) { handleAddStaffToSlot(u.full_name, activeSlot.date, activeSlot.period); setActiveSlot(null); } }} disabled={isAlreadySelected} className={`w-full p-4 rounded-2xl border transition-all flex items-center gap-4 group ${isAlreadySelected ? 'bg-slate-50 dark:bg-slate-800/50 border-slate-100 dark:border-slate-800 opacity-40 cursor-not-allowed' : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 hover:border-indigo-500 hover:shadow-md'}`}>
                    <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center text-indigo-600 font-bold text-sm">{u.full_name.substring(0, 2).toUpperCase()}</div>
                    <div className="text-left flex-1"><p className="font-bold text-sm dark:text-white">{u.full_name}</p><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{u.role}</p></div>
                    {isAlreadySelected ? <i className="fas fa-check-circle text-emerald-500"></i> : <i className="fas fa-plus-circle text-indigo-400 opacity-0 group-hover:opacity-100 transition-opacity"></i>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Sidebar */}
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
            <button onClick={() => setCurrentTab('ajustes')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'ajustes' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-cog w-5"></i> Ajustes da plataforma</button>
         </nav>
         <div className="mt-auto pt-6 border-t border-slate-100 dark:border-slate-800">
            <button onClick={onBack} className="w-full py-3 mb-2 rounded-xl border border-slate-200 dark:border-slate-800 font-bold text-xs uppercase tracking-widest text-slate-600 dark:text-slate-400 hover:bg-slate-50 transition-all"><i className="fas fa-desktop mr-2"></i> Ver Portal</button>
            <button onClick={onLogout} className="w-full py-3 rounded-xl bg-rose-600 text-white font-bold text-xs uppercase hover:bg-rose-700 transition-all"><i className="fas fa-power-off mr-2"></i> Sair</button>
         </div>
      </aside>

      {/* Content */}
      <main className="flex-1 p-10 overflow-y-auto bg-slate-50 dark:bg-slate-950">
        <header className="mb-10">
          <h2 className="text-3xl font-display font-bold">
            {currentTab === 'ajustes' ? 'Ajustes da Plataforma' : 'Painel Administrativo'}
          </h2>
          <p className="text-slate-500 dark:text-slate-400 font-medium">Configure os parâmetros e equipes da UTI</p>
        </header>

        {currentTab === 'dashboard' && dashboardData && <ClinicalDashboard metrics={dashboardData.clinical} />}
        
        {currentTab === 'usuarios' && (
          <UserManagementView users={profiles} onUpdateRole={handleUpdateRole} onApprove={handleApprove} />
        )}

        {currentTab === 'ajustes' && (
          <div className="animate-fadeIn space-y-10 pb-20">
            {/* Formulário de Adição */}
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm">
               <h3 className="font-bold text-lg mb-6 text-indigo-600 flex items-center gap-2"><i className="fas fa-plus-circle"></i> Adicionar ao Catálogo</h3>
               <form onSubmit={handleAddStaffMember} className="flex flex-col md:flex-row gap-4 items-end">
                  <div className="flex-1 space-y-1.5 w-full">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Nome Completo do Profissional</label>
                    <input 
                      required 
                      value={newName} 
                      onChange={e => setNewName(e.target.value)} 
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 p-4 rounded-2xl text-sm outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white transition-all" 
                      placeholder="Ex: Dr. Marcelo Rossi ou Enf. Claudia Dias" 
                    />
                  </div>
                  <div className="w-full md:w-64 space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Categoria</label>
                    <select 
                      value={newType} 
                      onChange={e => setNewType(e.target.value as any)} 
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 p-4 rounded-2xl text-sm outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white transition-all font-bold"
                    >
                      <option value="medico">Médico(a)</option>
                      <option value="enfermeiro">Enfermeiro(a)</option>
                    </select>
                  </div>
                  <button 
                    type="submit" 
                    disabled={isAddingStaff} 
                    className="w-full md:w-auto px-10 py-4 bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg hover:bg-indigo-700 transition-all disabled:opacity-50 flex items-center justify-center gap-3 active:scale-95"
                  >
                    {isAddingStaff ? <i className="fas fa-circle-notch fa-spin"></i> : <i className="fas fa-save"></i>} 
                    {isAddingStaff ? "Salvando..." : "Adicionar"}
                  </button>
               </form>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
              {/* Lista Médicos */}
              <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm">
                <div className="flex items-center justify-between mb-8">
                    <h3 className="font-bold text-lg text-indigo-500 flex items-center gap-2"><i className="fas fa-user-md"></i> Corpo Clínico (Médicos)</h3>
                    <span className="text-[10px] font-black bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 px-3 py-1 rounded-full uppercase tracking-tighter">{doctors.length} Registrados</span>
                </div>
                <div className="space-y-2 max-h-[450px] overflow-y-auto pr-2 custom-scrollbar">
                  {doctors.length > 0 ? doctors.map(s => (
                    <div key={s.id} className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl group border border-slate-100 dark:border-slate-700/50 hover:border-indigo-200 dark:hover:border-indigo-900 transition-all">
                      <div className="flex items-center gap-3">
                         <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-900/50 flex items-center justify-center text-indigo-600 text-xs font-black">MD</div>
                         <span className="font-bold text-sm dark:text-white">{s.name}</span>
                      </div>
                      <button onClick={() => handleDeleteStaffMember(s.id)} className="w-9 h-9 rounded-xl text-slate-300 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-all opacity-0 group-hover:opacity-100 flex items-center justify-center">
                        <i className="fas fa-trash-alt"></i>
                      </button>
                    </div>
                  )) : <p className="text-center py-20 text-slate-400 text-xs italic">Nenhum médico cadastrado no banco.</p>}
                </div>
              </div>

              {/* Lista Enfermeiros */}
              <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm">
                <div className="flex items-center justify-between mb-8">
                    <h3 className="font-bold text-lg text-emerald-500 flex items-center gap-2"><i className="fas fa-user-nurse"></i> Equipe de Enfermagem</h3>
                    <span className="text-[10px] font-black bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 px-3 py-1 rounded-full uppercase tracking-tighter">{nurses.length} Registrados</span>
                </div>
                <div className="space-y-2 max-h-[450px] overflow-y-auto pr-2 custom-scrollbar">
                  {nurses.length > 0 ? nurses.map(s => (
                    <div key={s.id} className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl group border border-slate-100 dark:border-slate-700/50 hover:border-emerald-200 dark:hover:border-emerald-900 transition-all">
                      <div className="flex items-center gap-3">
                         <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center text-emerald-600 text-xs font-black">ENF</div>
                         <span className="font-bold text-sm dark:text-white">{s.name}</span>
                      </div>
                      <button onClick={() => handleDeleteStaffMember(s.id)} className="w-9 h-9 rounded-xl text-slate-300 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-all opacity-0 group-hover:opacity-100 flex items-center justify-center">
                        <i className="fas fa-trash-alt"></i>
                      </button>
                    </div>
                  )) : <p className="text-center py-20 text-slate-400 text-xs italic">Nenhum enfermeiro cadastrado no banco.</p>}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ... (resto do componente se mantêm) */}
      </main>
    </div>
  );
};

export default AdminDashboard;
