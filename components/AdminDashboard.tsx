
import React, { useState, useEffect, useMemo } from 'react';
import { fetchDashboardData, fetchAnnouncements, fetchProfiles, fetchGlobalRoster } from '../services/api';
import { DashboardData, Announcement, DutyShift } from '../types';
import { supabase } from '../lib/supabase';

interface Props {
  onBack: () => void;
  onLogout: () => void;
  darkMode: boolean;
  setDarkMode: (val: boolean) => void;
}

const AdminDashboard: React.FC<Props> = ({ onBack, onLogout, darkMode, setDarkMode }) => {
  const [currentTab, setCurrentTab] = useState<'dashboard' | 'mural' | 'roster'>('dashboard');
  const [loading, setLoading] = useState(true);
  const [profiles, setProfiles] = useState<{full_name: string, role: string}[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  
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
  const [newIsActive, setNewIsActive] = useState(true);

  const monthYear = useMemo(() => `${(currentMonth + 1).toString().padStart(2, '0')}/${currentYear}`, [currentMonth, currentYear]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [stats, avisos, users, escala] = await Promise.all([
        fetchDashboardData(),
        fetchAnnouncements(),
        fetchProfiles(),
        fetchGlobalRoster(monthYear)
      ]);
      
      if (stats) setStatsForm({
        activePatients: stats.activePatients,
        occupancyRate: stats.occupancyRate,
        totalExtubations: stats.extubations.total,
        successExtubations: stats.extubations.success,
        fail_extubations: stats.extubations.fail, // fix mapping
        avgAge: stats.avgAge
      } as any);

      setAnnouncements(avisos);
      setProfiles(users);
      setRoster(escala);
    } catch (err) {
      console.error("Erro ao carregar dados admin:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, [monthYear]);

  // --- ESCALA LOGIC ---
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDay = new Date(currentYear, currentMonth, 1).getDay();
  const monthName = new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(currentYear, currentMonth));

  const handleDragStart = (e: React.DragEvent, name: string) => {
    e.dataTransfer.setData('userName', name);
  };

  const handleDrop = (date: string, period: 'Manhã' | 'Tarde' | 'Noite') => {
    const userName = (window as any).draggedName; // Native fallback if dataTransfer fails in some browsers
    if (!userName) return;

    setRoster(prev => {
      const existing = prev.find(s => s.date === date && s.period === period);
      if (existing) {
        if (existing.staff.includes(userName)) return prev;
        return prev.map(s => s === existing ? { ...s, staff: [...s.staff, userName] } : s);
      }
      return [...prev, { id: Math.random().toString(), date, period, staff: [userName] }];
    });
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
      // 1. Deletar escala antiga do mês
      await supabase.from('roster').delete().eq('month_year', monthYear);
      
      // 2. Inserir nova
      const toInsert = roster.map(s => ({
        date: s.date,
        period: s.period,
        staff: s.staff,
        month_year: monthYear
      }));

      if (toInsert.length > 0) {
        const { error } = await supabase.from('roster').insert(toInsert);
        if (error) throw error;
      }
      
      alert("Escala salva no Supabase com sucesso!");
    } catch (err) {
      alert("Erro ao salvar escala.");
    } finally {
      setIsSavingRoster(false);
    }
  };

  // --- OTHERS ---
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
    } catch (err) { alert("Erro ao salvar."); }
  };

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
              {currentTab === 'roster' ? 'Editor de Escala' : currentTab === 'mural' ? 'Mural de Avisos' : 'Indicadores da Unidade'}
            </h2>
            <p className="text-slate-500 dark:text-slate-400 font-medium">Gerenciamento em tempo real via Supabase</p>
          </div>
          {currentTab === 'roster' && (
            <div className="flex items-center gap-4 bg-white dark:bg-slate-900 p-2 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800">
                <button onClick={() => setCurrentMonth(m => m === 0 ? 11 : m - 1)} className="w-10 h-10 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"><i className="fas fa-chevron-left text-slate-400"></i></button>
                <span className="text-xs font-bold uppercase tracking-widest min-w-[120px] text-center">{monthName} {currentYear}</span>
                <button onClick={() => setCurrentMonth(m => m === 11 ? 0 : m + 1)} className="w-10 h-10 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"><i className="fas fa-chevron-right text-slate-400"></i></button>
            </div>
          )}
        </header>

        {currentTab === 'roster' && (
          <div className="grid grid-cols-1 xl:grid-cols-4 gap-8 animate-fadeIn">
            {/* Sidebar de Usuários */}
            <div className="xl:col-span-1 bg-white dark:bg-slate-900 p-6 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm h-fit sticky top-0">
               <h3 className="font-bold text-indigo-600 mb-6 flex items-center gap-2"><i className="fas fa-users"></i> Fisioterapeutas</h3>
               <div className="space-y-2">
                  {profiles.map(u => (
                    <div 
                      key={u.full_name} 
                      draggable 
                      onDragStart={(e) => {
                        (window as any).draggedName = u.full_name;
                        e.dataTransfer.setData('userName', u.full_name);
                      }}
                      className="p-3 bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-xl text-sm font-bold cursor-grab active:cursor-grabbing hover:border-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-all flex items-center gap-3"
                    >
                      <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center text-indigo-600 text-xs">{u.full_name.substring(0,2).toUpperCase()}</div>
                      {u.full_name}
                    </div>
                  ))}
               </div>
               <div className="mt-8 p-4 bg-indigo-50 dark:bg-indigo-900/20 rounded-2xl border border-indigo-100 dark:border-indigo-800">
                  <p className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold leading-relaxed">
                    <i className="fas fa-info-circle mr-1"></i> Arraste o nome para o dia e turno desejado. Clique no nome escalado para remover.
                  </p>
               </div>
               <button 
                  onClick={saveRoster}
                  disabled={isSavingRoster}
                  className="w-full mt-6 py-4 bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg flex items-center justify-center gap-3 transition-all hover:bg-indigo-700"
                >
                  {isSavingRoster ? <i className="fas fa-circle-notch fa-spin"></i> : <i className="fas fa-save"></i>}
                  Salvar Escala Mensal
                </button>
            </div>

            {/* Calendário de Escala */}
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
                            onDrop={() => handleDrop(dateStr, period)}
                            className={`flex-1 rounded-xl p-1.5 border-2 border-dashed transition-all flex flex-col gap-1 min-h-[40px] ${period === 'Manhã' ? 'border-indigo-100 dark:border-indigo-900/30' : period === 'Tarde' ? 'border-amber-100 dark:border-amber-900/30' : 'border-purple-100 dark:border-purple-900/30'}`}
                          >
                            <span className="text-[8px] font-black uppercase text-slate-400 tracking-tighter">{period}</span>
                            {shift?.staff.map(name => (
                              <div 
                                key={name} 
                                onClick={() => removeStaff(dateStr, period, name)}
                                className={`text-[9px] font-bold px-2 py-1 rounded-md cursor-pointer hover:line-through transition-all ${period === 'Manhã' ? 'bg-indigo-600 text-white' : period === 'Tarde' ? 'bg-amber-500 text-white' : 'bg-purple-600 text-white'}`}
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

        {/* ... (Keep currentTab === 'dashboard' and 'mural' logic as before) ... */}
        {currentTab === 'dashboard' && (
           <div className="animate-fadeIn max-w-4xl">
              <form onSubmit={handleUpdateStats} className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm space-y-8">
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Pacientes Ativos</label>
                      <input type="number" value={statsForm.activePatients} onChange={e => setStatsForm({...statsForm, activePatients: parseInt(e.target.value)})} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl font-bold" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Taxa de Ocupação (%)</label>
                      <input type="number" value={statsForm.occupancyRate} onChange={e => setStatsForm({...statsForm, occupancyRate: parseInt(e.target.value)})} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl font-bold" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Sucessos Extubação</label>
                      <input type="number" value={statsForm.successExtubations} onChange={e => setStatsForm({...statsForm, successExtubations: parseInt(e.target.value)})} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl font-bold text-emerald-500" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Média de Idade</label>
                      <input type="text" value={statsForm.avgAge} onChange={e => setStatsForm({...statsForm, avgAge: e.target.value})} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl font-bold" placeholder="Ex: 10m" />
                    </div>
                 </div>
                 <button className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg">Atualizar Indicadores</button>
              </form>
           </div>
        )}

        {currentTab === 'mural' && (
           <div className="animate-fadeIn space-y-8">
              {/* Mural content from previous turn */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm h-fit sticky top-0">
                  <h3 className="font-bold text-lg mb-6 text-indigo-600">Novo Aviso</h3>
                  <div className="space-y-5">
                    <input placeholder="Título" value={newTitle} onChange={e => setNewTitle(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 p-4 rounded-2xl text-sm outline-none" />
                    <textarea placeholder="Mensagem..." value={newMessage} onChange={e => setNewMessage(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 p-4 rounded-2xl text-sm outline-none resize-none" rows={4} />
                    <button className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg">Publicar Aviso</button>
                  </div>
                </div>
                <div className="lg:col-span-2 space-y-4">
                  {announcements.map(a => (
                    <div key={a.id} className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800">
                      <h4 className="font-bold text-lg">{a.titulo}</h4>
                      <p className="text-sm text-slate-500 mt-1">{a.mensagem}</p>
                      <div className="mt-4 flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-400 uppercase">{a.data}</span>
                        <div className="flex gap-2">
                           <button className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500"><i className="fas fa-trash-alt text-xs"></i></button>
                        </div>
                      </div>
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
