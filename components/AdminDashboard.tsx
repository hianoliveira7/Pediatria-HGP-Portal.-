
import React, { useState, useEffect, useMemo } from 'react';
import { fetchDashboardData, fetchAnnouncements } from '../services/api';
import { DashboardData, Announcement, DutyShift } from '../types';
import { supabase } from '../lib/supabase';

interface Props {
  onBack: () => void;
  onLogout: () => void;
  darkMode: boolean;
  setDarkMode: (val: boolean) => void;
}

const AdminDashboard: React.FC<Props> = ({ onBack, onLogout, darkMode, setDarkMode }) => {
  const [currentTab, setCurrentTab] = useState<'users' | 'clinical' | 'roster' | 'equipment' | 'protocols' | 'mural'>('users');
  const [data, setData] = useState<DashboardData | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [roster, setRoster] = useState<DutyShift[]>(() => {
    const saved = localStorage.getItem('global_roster');
    return saved ? JSON.parse(saved) : [];
  });
  
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [draggedStaff, setDraggedStaff] = useState<string | null>(null);

  // States para formulários do Mural
  const [newTitle, setNewTitle] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [newPriority, setNewPriority] = useState<'baixa' | 'media' | 'alta'>('media');
  const [newIsActive, setNewIsActive] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadAllData = async () => {
    setLoading(true);
    const [stats, avisos] = await Promise.all([
      fetchDashboardData(),
      fetchAnnouncements()
    ]);
    
    if (stats) setData(stats);
    setAnnouncements(avisos);
    setLoading(false);
  };

  useEffect(() => {
    loadAllData();
  }, []);

  // Calendário
  const daysInMonth = useMemo(() => new Date(currentYear, currentMonth + 1, 0).getDate(), [currentMonth, currentYear]);
  const firstDayOfMonth = useMemo(() => new Date(currentYear, currentMonth, 1).getDay(), [currentMonth, currentYear]);
  const monthName = useMemo(() => new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(currentYear, currentMonth)), [currentMonth, currentYear]);

  // Roster
  const handleDragStart = (name: string) => setDraggedStaff(name);
  const handleDrop = (day: number, period: 'Manhã' | 'Tarde' | 'Noite') => {
    if (!draggedStaff) return;
    const dateStr = `${day.toString().padStart(2, '0')}/${(currentMonth + 1).toString().padStart(2, '0')}`;
    setRoster(prev => {
      const existing = prev.find(s => s.date === dateStr && s.period === period);
      if (existing) {
        if (existing.staff.includes(draggedStaff)) return prev;
        return prev.map(s => s.id === existing.id ? { ...s, staff: [...s.staff, draggedStaff] } : s);
      }
      return [...prev, { id: Math.random().toString(36).substr(2, 9), date: dateStr, period, staff: [draggedStaff] }];
    });
    setDraggedStaff(null);
  };

  const handleRemoveStaff = (id: string, name: string) => {
    setRoster(prev => prev.map(s => s.id === id ? { ...s, staff: s.staff.filter(n => n !== name) } : s).filter(s => s.staff.length > 0));
  };

  const saveRoster = () => {
    localStorage.setItem('global_roster', JSON.stringify(roster));
    alert("Escala publicada localmente com sucesso!");
  };

  // Mural Actions (Supabase)
  const handleAddAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle || !newMessage) return;
    
    setIsSubmitting(true);
    try {
      const { data: inserted, error } = await supabase
        .from('announcements')
        .insert([{
          title: newTitle,
          message: newMessage,
          priority: newPriority,
          active: newIsActive
        }])
        .select();

      if (error) throw error;

      setNewTitle('');
      setNewMessage('');
      setNewPriority('media');
      loadAllData(); // Recarrega para todos verem
    } catch (err) {
      console.error("Erro ao salvar aviso:", err);
      alert("Erro ao salvar aviso no banco de dados.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleAnnouncementStatus = async (id: any, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('announcements')
        .update({ active: !currentStatus })
        .eq('id', id);

      if (error) throw error;
      setAnnouncements(prev => prev.map(a => a.id === id ? { ...a, ativo: !currentStatus } : a));
    } catch (err) {
      console.error("Erro ao atualizar status:", err);
    }
  };

  const deleteAnnouncement = async (id: any) => {
    if (!window.confirm("Deseja realmente excluir este aviso permanentemente?")) return;
    try {
      const { error } = await supabase
        .from('announcements')
        .delete()
        .eq('id', id);

      if (error) throw error;
      setAnnouncements(prev => prev.filter(a => a.id !== id));
    } catch (err) {
      console.error("Erro ao excluir:", err);
    }
  };

  if (loading) return <div className="h-screen bg-white dark:bg-slate-950 flex items-center justify-center text-indigo-500"><i className="fas fa-circle-notch fa-spin text-4xl"></i></div>;

  return (
    <div className="flex h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-white transition-colors duration-300 overflow-hidden font-sans">
      <aside className="w-72 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col p-6 shrink-0 shadow-sm">
         <div className="flex items-center gap-3 mb-10 px-2">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-lg"><i className="fas fa-user-shield"></i></div>
            <div><h1 className="font-bold text-slate-800 dark:text-white">Admin UTI</h1><p className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold uppercase tracking-wider">Gestão HGP</p></div>
         </div>
         <nav className="flex-1 space-y-2 overflow-y-auto pr-2">
            <button onClick={() => setCurrentTab('users')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'users' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-chart-line w-5"></i> Dashboard</button>
            <button onClick={() => setCurrentTab('clinical')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'clinical' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-microscope w-5"></i> Clínica</button>
            <button onClick={() => setCurrentTab('roster')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'roster' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-calendar-alt w-5"></i> Editor de Escala</button>
            <button onClick={() => setCurrentTab('mural')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'mural' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-bullhorn w-5"></i> Mural</button>
         </nav>
         <div className="mt-auto space-y-2 pt-6 border-t border-slate-100 dark:border-slate-800">
            <button onClick={onBack} className="w-full py-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold text-xs uppercase tracking-widest text-slate-600 dark:text-slate-400"><i className="fas fa-desktop mr-2"></i> Ver Portal</button>
            <button onClick={onLogout} className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-700 font-bold text-xs uppercase text-white transition-all"><i className="fas fa-power-off mr-2"></i> Sair</button>
         </div>
      </aside>

      <main className="flex-1 p-10 overflow-y-auto bg-slate-50 dark:bg-slate-950 transition-colors">
        <header className="flex justify-between items-center mb-10">
          <div>
            <h2 className="text-3xl font-display font-bold text-slate-800 dark:text-white">
              {currentTab === 'mural' ? 'Gerenciador do Mural' : 'Painel Administrativo'}
            </h2>
            <p className="text-slate-500 dark:text-slate-400 font-medium">Controle de comunicados e indicadores</p>
          </div>
        </header>

        {currentTab === 'mural' && (
          <div className="animate-fadeIn space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
              <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm h-fit sticky top-10">
                <h3 className="font-bold text-lg mb-6 text-indigo-600 dark:text-indigo-400 flex items-center gap-2"><i className="fas fa-edit"></i> Novo Comunicado</h3>
                <form onSubmit={handleAddAnnouncement} className="space-y-5">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-widest">Título</label>
                    <input required placeholder="Ex: Treinamento de VM" value={newTitle} onChange={e => setNewTitle(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl text-sm outline-none focus:border-indigo-500 transition-all font-medium" />
                  </div>
                  
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-widest">Prioridade</label>
                    <div className="flex gap-2 p-1.5 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800">
                      {(['baixa', 'media', 'alta'] as const).map(p => (
                        <button key={p} type="button" onClick={() => setNewPriority(p)} className={`flex-1 py-2 rounded-xl text-[9px] font-bold uppercase transition-all ${newPriority === p ? (p === 'alta' ? 'bg-rose-500 text-white' : p === 'media' ? 'bg-amber-500 text-white' : 'bg-indigo-500 text-white') : 'text-slate-400 hover:text-slate-600'}`}>
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-widest">Mensagem</label>
                    <textarea required placeholder="Detalhes do comunicado..." rows={4} value={newMessage} onChange={e => setNewMessage(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl text-sm outline-none focus:border-indigo-500 resize-none transition-all font-medium" />
                  </div>
                  
                  <button disabled={isSubmitting} className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-bold text-xs uppercase shadow-lg shadow-indigo-100 dark:shadow-none transition-all flex items-center justify-center gap-3">
                    {isSubmitting ? <i className="fas fa-circle-notch fa-spin"></i> : <i className="fas fa-cloud-upload-alt"></i>}
                    Sincronizar Mural
                  </button>
                </form>
              </div>

              <div className="lg:col-span-2 space-y-4 pb-20">
                <div className="flex items-center gap-3 mb-6">
                   <div className="w-1.5 h-6 bg-indigo-500 rounded-full"></div>
                   <h3 className="font-bold text-slate-500 uppercase tracking-widest text-xs">Histórico de Avisos ({announcements.length})</h3>
                </div>
                {announcements.map(a => (
                  <div key={a.id} className={`bg-white dark:bg-slate-900 p-6 rounded-[2rem] border transition-all flex gap-6 ${a.ativo ? 'border-slate-100 dark:border-slate-800 shadow-sm' : 'border-slate-200 dark:border-slate-800 opacity-60 grayscale-[0.5]'}`}>
                    <div className="flex-1">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <h4 className="font-bold text-lg text-slate-800 dark:text-white leading-tight">{a.titulo}</h4>
                          <span className="text-[10px] text-slate-400 font-mono font-bold uppercase">{a.data}</span>
                        </div>
                        <div className="flex gap-2">
                           <button onClick={() => toggleAnnouncementStatus(a.id, a.ativo)} className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors ${a.ativo ? 'bg-amber-50 text-amber-500' : 'bg-emerald-50 text-emerald-600'}`} title={a.ativo ? "Pausar" : "Ativar"}>
                             <i className={`fas ${a.ativo ? 'fa-pause' : 'fa-play'} text-xs`}></i>
                           </button>
                           <button onClick={() => deleteAnnouncement(a.id)} className="w-8 h-8 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center transition-colors hover:bg-rose-600 hover:text-white">
                             <i className="fas fa-trash-alt text-xs"></i>
                           </button>
                        </div>
                      </div>
                      <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed mb-4">{a.mensagem}</p>
                      <span className={`px-2 py-1 rounded-lg text-[8px] font-bold uppercase tracking-wider ${a.prioridade === 'alta' ? 'bg-rose-50 text-rose-600' : a.prioridade === 'media' ? 'bg-amber-50 text-amber-600' : 'bg-indigo-50 text-indigo-600'}`}>{a.prioridade}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Placeholder para outras abas mantendo o funcionamento */}
        {currentTab === 'users' && data && (
           <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-fadeIn">
              <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
                <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest mb-2">Total de Usuários</p>
                <p className="text-5xl font-display font-bold">{data.userStats.total}</p>
              </div>
              <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
                <p className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest mb-2">Equipe Ativa Hoje</p>
                <p className="text-5xl font-display font-bold">{data.userStats.activeToday}</p>
              </div>
              <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
                <p className="text-[10px] font-bold text-amber-500 uppercase tracking-widest mb-2">Pacientes Ativos</p>
                <p className="text-5xl font-display font-bold">{data.activePatients}</p>
              </div>
           </div>
        )}
      </main>
    </div>
  );
};

export default AdminDashboard;
