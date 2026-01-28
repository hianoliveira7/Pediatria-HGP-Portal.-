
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
  const [currentTab, setCurrentTab] = useState<'dashboard' | 'clinical' | 'roster' | 'mural'>('dashboard');
  const [data, setData] = useState<DashboardData | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSavingStats, setIsSavingStats] = useState(false);

  // States para edição de estatísticas
  const [statsForm, setStatsForm] = useState({
    activePatients: 0,
    occupancyRate: 0,
    totalExtubations: 0,
    successExtubations: 0,
    failExtubations: 0,
    avgAge: ''
  });

  // States para formulários do Mural
  const [newTitle, setNewTitle] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [newPriority, setNewPriority] = useState<'baixa' | 'media' | 'alta'>('media');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadAllData = async () => {
    setLoading(true);
    const [stats, avisos] = await Promise.all([
      fetchDashboardData(),
      fetchAnnouncements()
    ]);
    
    if (stats) {
      setData(stats);
      setStatsForm({
        activePatients: stats.activePatients,
        occupancyRate: stats.occupancyRate,
        totalExtubations: stats.extubations.total,
        successExtubations: stats.extubations.success,
        failExtubations: stats.extubations.fail,
        avgAge: stats.avgAge
      });
    }
    setAnnouncements(avisos);
    setLoading(false);
  };

  useEffect(() => {
    loadAllData();
  }, []);

  const handleUpdateStats = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingStats(true);
    try {
      const { error } = await supabase
        .from('unit_stats')
        .update({
          active_patients: statsForm.activePatients,
          occupancy_rate: statsForm.occupancyRate,
          total_extubations: statsForm.totalExtubations,
          success_extubations: statsForm.successExtubations,
          fail_extubations: statsForm.failExtubations,
          avg_age: statsForm.avgAge,
          updated_at: new Date().toISOString()
        })
        .eq('id', 1);

      if (error) throw error;
      alert("Indicadores atualizados no Supabase com sucesso!");
      loadAllData();
    } catch (err) {
      console.error("Erro ao salvar stats:", err);
      alert("Erro ao salvar indicadores.");
    } finally {
      setIsSavingStats(false);
    }
  };

  const handleAddAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle || !newMessage) return;
    
    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('announcements')
        .insert([{
          title: newTitle,
          message: newMessage,
          priority: newPriority,
          active: true
        }]);

      if (error) throw error;

      setNewTitle('');
      setNewMessage('');
      setNewPriority('media');
      loadAllData();
    } catch (err) {
      console.error("Erro ao salvar aviso:", err);
      alert("Erro ao salvar no Supabase.");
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
    if (!window.confirm("Excluir permanentemente do Supabase?")) return;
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
    <div className="flex h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-white overflow-hidden font-sans">
      <aside className="w-72 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col p-6 shrink-0 shadow-sm">
         <div className="flex items-center gap-3 mb-10 px-2">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-lg"><i className="fas fa-user-shield"></i></div>
            <div><h1 className="font-bold">Admin UTI</h1><p className="text-[10px] text-indigo-600 font-bold uppercase tracking-wider">Supabase Only</p></div>
         </div>
         <nav className="flex-1 space-y-2">
            <button onClick={() => setCurrentTab('dashboard')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'dashboard' ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-chart-bar w-5"></i> Indicadores</button>
            <button onClick={() => setCurrentTab('mural')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'mural' ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-bullhorn w-5"></i> Mural</button>
         </nav>
         <div className="mt-auto pt-6 border-t border-slate-100 dark:border-slate-800">
            <button onClick={onBack} className="w-full py-3 mb-2 rounded-xl border border-slate-200 dark:border-slate-800 font-bold text-xs uppercase tracking-widest text-slate-600 dark:text-slate-400"><i className="fas fa-desktop mr-2"></i> Ver Portal</button>
            <button onClick={onLogout} className="w-full py-3 rounded-xl bg-rose-600 text-white font-bold text-xs uppercase"><i className="fas fa-power-off mr-2"></i> Sair</button>
         </div>
      </aside>

      <main className="flex-1 p-10 overflow-y-auto bg-slate-50 dark:bg-slate-950">
        <header className="mb-10">
          <h2 className="text-3xl font-display font-bold text-slate-800 dark:text-white">
            {currentTab === 'mural' ? 'Gerenciador do Mural' : 'Gestão de Indicadores'}
          </h2>
          <p className="text-slate-500 dark:text-slate-400 font-medium">Todos os dados salvos diretamente no Supabase</p>
        </header>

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
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total de Extubações</label>
                    <input type="number" value={statsForm.totalExtubations} onChange={e => setStatsForm({...statsForm, totalExtubations: parseInt(e.target.value)})} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl font-bold" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Sucessos</label>
                    <input type="number" value={statsForm.successExtubations} onChange={e => setStatsForm({...statsForm, successExtubations: parseInt(e.target.value)})} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl font-bold text-emerald-500" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Falhas</label>
                    <input type="number" value={statsForm.failExtubations} onChange={e => setStatsForm({...statsForm, failExtubations: parseInt(e.target.value)})} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl font-bold text-rose-500" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Média de Idade</label>
                    <input type="text" value={statsForm.avgAge} onChange={e => setStatsForm({...statsForm, avgAge: e.target.value})} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl font-bold" placeholder="Ex: 10m" />
                  </div>
               </div>
               <button disabled={isSavingStats} className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-bold text-xs uppercase shadow-lg transition-all flex items-center justify-center gap-3">
                  {isSavingStats ? <i className="fas fa-circle-notch fa-spin"></i> : <i className="fas fa-save"></i>}
                  Salvar Indicadores no Supabase
               </button>
            </form>
          </div>
        )}

        {currentTab === 'mural' && (
          <div className="animate-fadeIn space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
              <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm h-fit sticky top-10">
                <h3 className="font-bold text-lg mb-6 text-indigo-600 flex items-center gap-2"><i className="fas fa-edit"></i> Novo Aviso</h3>
                <form onSubmit={handleAddAnnouncement} className="space-y-5">
                  <input required placeholder="Título" value={newTitle} onChange={e => setNewTitle(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl text-sm outline-none font-medium" />
                  <textarea required placeholder="Mensagem..." rows={4} value={newMessage} onChange={e => setNewMessage(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl text-sm outline-none resize-none font-medium" />
                  <div className="flex gap-2 p-1.5 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800">
                      {(['baixa', 'media', 'alta'] as const).map(p => (
                        <button key={p} type="button" onClick={() => setNewPriority(p)} className={`flex-1 py-2 rounded-xl text-[9px] font-bold uppercase transition-all ${newPriority === p ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}>
                          {p}
                        </button>
                      ))}
                  </div>
                  <button disabled={isSubmitting} className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg transition-all flex items-center justify-center gap-3">
                    {isSubmitting ? <i className="fas fa-circle-notch fa-spin"></i> : <i className="fas fa-cloud-upload-alt"></i>}
                    Publicar no Supabase
                  </button>
                </form>
              </div>

              <div className="lg:col-span-2 space-y-4">
                {announcements.map(a => (
                  <div key={a.id} className={`bg-white dark:bg-slate-900 p-6 rounded-[2rem] border transition-all flex gap-6 ${a.ativo ? 'border-slate-100' : 'opacity-60 grayscale'}`}>
                    <div className="flex-1">
                      <div className="flex justify-between items-start mb-2">
                        <h4 className="font-bold text-lg leading-tight">{a.titulo}</h4>
                        <div className="flex gap-2">
                           <button onClick={() => toggleAnnouncementStatus(a.id, a.ativo)} className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center"><i className={`fas ${a.ativo ? 'fa-pause' : 'fa-play'} text-xs text-slate-500`}></i></button>
                           <button onClick={() => deleteAnnouncement(a.id)} className="w-8 h-8 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center"><i className="fas fa-trash-alt text-xs"></i></button>
                        </div>
                      </div>
                      <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">{a.mensagem}</p>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{a.data} • {a.prioridade}</span>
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
