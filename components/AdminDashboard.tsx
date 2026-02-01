
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  fetchAnnouncements, 
  fetchProfiles, 
  fetchGlobalRoster, 
  saveGlobalRoster,
  createAnnouncement, 
  deleteAnnouncement,
  toggleAnnouncementStatus, 
  updateUserRole, 
  approveUser,
  fetchStaffCatalog,
  addStaffToCatalog,
  removeStaffFromCatalog,
  fetchRealAnalytics,
  fetchConducts,
  addConduct,
  deleteConduct,
  fetchGoals,
  addGoal,
  deleteGoal,
  fetchDocuments,
  uploadDocument,
  deleteDocument,
  fetchAuditedAdmissions,
  sendUserTask
} from '../services/api';
import { Announcement, DutyShift, DocumentItem, UserProfile } from '../types';
import { METAS_MOTORAS, METAS_RESPIRATORIAS, CONDUTAS_MOTORAS, CONDUTAS_RESPIRATORIAS } from '../constants';
import ClinicalDashboard from './ClinicalDashboard';
import UserManagementView from './UserManagementView';

interface Props {
  onBack: () => void;
  onLogout: () => void;
  darkMode: boolean;
  setDarkMode: (val: boolean) => void;
  currentUser: UserProfile | null;
}

const AdminDashboard: React.FC<Props> = ({ onBack, onLogout, currentUser }) => {
  const [currentTab, setCurrentTab] = useState<'dashboard' | 'auditoria' | 'mural' | 'roster' | 'usuarios' | 'biblioteca' | 'ajustes'>('dashboard');
  const [loading, setLoading] = useState(true);
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [realAnalytics, setRealAnalytics] = useState<any>(null);
  const [staffCatalog, setStaffCatalog] = useState<any[]>([]);
  const [conductsList, setConductsList] = useState<any[]>([]);
  const [goalsList, setGoalsList] = useState<any[]>([]);
  const [auditedAdmissions, setAuditedAdmissions] = useState<any[]>([]);
  
  // Mural Form
  const [muralTitle, setMuralTitle] = useState('');
  const [muralMsg, setMuralMsg] = useState('');
  const [muralPrio, setMuralPrio] = useState('media');

  // Biblioteca
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadCategory, setUploadCategory] = useState<'protocolo' | 'estudo'>('protocolo');
  const [uploadFolder, setUploadFolder] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Escala
  const [roster, setRoster] = useState<DutyShift[]>([]);
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [rosterViewMode, setRosterViewMode] = useState<'lista' | 'calendario' | 'semana'>('lista');
  const [weekOffset, setWeekOffset] = useState(0); // Para navegação semanal
  const [isSavingRoster, setIsSavingRoster] = useState(false);
  const [activeSlot, setActiveSlot] = useState<{date: string, period: 'Dia'|'Noite'} | null>(null);
  const [modalSearch, setModalSearch] = useState('');

  // Indicadores
  const [dashMonth, setDashMonth] = useState(new Date().getMonth());
  const [dashYear, setDashYear] = useState(new Date().getFullYear());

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
        fetchConducts(),
        fetchDocuments(),
        fetchAuditedAdmissions(),
        fetchGoals()
      ]);
      
      if (results[0].status === 'fulfilled') setRealAnalytics(results[0].value);
      if (results[1].status === 'fulfilled') setAnnouncements(results[1].value);
      if (results[2].status === 'fulfilled') setProfiles(results[2].value as UserProfile[]);
      if (results[3].status === 'fulfilled') setRoster(results[3].value as DutyShift[]);
      if (results[4].status === 'fulfilled') setStaffCatalog(results[4].value as any[]);
      if (results[5].status === 'fulfilled') setConductsList(results[5].value as any[]);
      if (results[6].status === 'fulfilled') setDocuments(results[6].value as DocumentItem[]);
      if (results[7].status === 'fulfilled') setAuditedAdmissions(results[7].value as any[]);
      if (results[8].status === 'fulfilled') setGoalsList(results[8].value as any[]);
      
    } catch (err) {
      console.error("Erro ao carregar dados admin:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, [monthYearRoster, dashMonth, dashYear, currentTab]);

  const handleNotifyUser = async (recipientId: string, patientName: string, missingFields: string[]) => {
      if (!currentUser) return;
      try {
          const msg = `Auditoria de Admissão: Possui campos não preenchidos: ${missingFields.join(', ')}. Por favor, complete o registro para manter a qualidade dos dados.`;
          await sendUserTask(currentUser.id, currentUser.full_name, recipientId, msg, patientName);
          alert("Notificação enviada com sucesso!");
      } catch (err) {
          alert("Erro ao notificar usuário.");
      }
  };

  // Handlers Mural
  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!muralTitle || !muralMsg) return;
    try {
      await createAnnouncement(muralTitle, muralMsg, muralPrio);
      setMuralTitle(''); setMuralMsg('');
      loadData();
    } catch (err) { alert("Erro ao criar aviso"); }
  };

  // Handlers Escala
  const handleSaveRoster = async () => {
    setIsSavingRoster(true);
    try {
      await saveGlobalRoster(monthYearRoster, roster);
      alert("Escala do mês salva com sucesso!");
    } catch (err) { alert("Erro ao salvar escala"); }
    finally { setIsSavingRoster(false); }
  };

  const updateSlot = (name: string) => {
    if (!activeSlot) return;
    const existingIndex = roster.findIndex(s => s.date === activeSlot.date && s.period === activeSlot.period);
    let newRoster = [...roster];
    
    if (existingIndex !== -1) {
      const existing = newRoster[existingIndex];
      const isRemoving = existing.staff.includes(name);
      const newStaff = isRemoving 
        ? existing.staff.filter(n => n !== name) 
        : [...existing.staff, name];
      
      newRoster[existingIndex] = { ...existing, staff: newStaff };
    } else {
      newRoster.push({ 
        id: `temp-${Date.now()}`, 
        date: activeSlot.date, 
        period: activeSlot.period, 
        staff: [name] 
      });
    }
    setRoster(newRoster);
  };

  const removeStaffFromSlot = (e: React.MouseEvent, date: string, period: 'Dia' | 'Noite', name: string) => {
    e.stopPropagation();
    setRoster(prev => prev.map(s => {
      if (s.date === date && s.period === period) {
        return { ...s, staff: s.staff.filter(n => n !== name) };
      }
      return s;
    }));
  };

  // Handlers Biblioteca
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || file.type !== 'application/pdf') return;
    setIsUploading(true);
    try {
        await uploadDocument(file, uploadCategory, uploadFolder);
        setUploadFolder('');
        if (fileInputRef.current) fileInputRef.current.value = '';
        loadData();
    } catch (err: any) { alert("Erro no upload: " + err.message); }
    finally { setIsUploading(false); }
  };

  // Lógica de Calendário
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();
  
  const getDayOfWeek = (day: number) => {
    const d = new Date(currentYear, currentMonth, day);
    return new Intl.DateTimeFormat('pt-BR', { weekday: 'short' }).format(d).replace('.', '');
  };

  const isWeekend = (day: number) => {
    const d = new Date(currentYear, currentMonth, day).getDay();
    return d === 0 || d === 6;
  };

  const monthName = (m: number) => new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(2024, m));

  // Lógica de Semana
  const weekDays = useMemo(() => {
    const days = [];
    const today = new Date();
    const startOfWeek = new Date(today.setDate(today.getDate() - today.getDay() + (weekOffset * 7)));
    for (let i = 0; i < 7; i++) {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      days.push({
        day: d.getDate(),
        month: d.getMonth(),
        year: d.getFullYear(),
        dateStr: `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}`,
        weekday: new Intl.DateTimeFormat('pt-BR', { weekday: 'short' }).format(d).replace('.', '')
      });
    }
    return days;
  }, [weekOffset]);

  if (loading && profiles.length === 0) return <div className="h-screen flex items-center justify-center dark:bg-slate-950 text-indigo-500"><i className="fas fa-circle-notch fa-spin text-4xl"></i></div>;

  return (
    <div className="flex h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 overflow-hidden font-sans">
      {/* Sidebar Administrativa */}
      <aside className="w-72 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col p-6 shrink-0 shadow-sm no-print sidebar-admin">
         <div className="flex items-center gap-3 mb-10 px-2">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-lg"><i className="fas fa-user-shield"></i></div>
            <div>
              <h1 className="font-bold text-slate-800 dark:text-white leading-tight text-lg">Admin</h1>
              <p className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold uppercase tracking-widest">Painel de Gestão</p>
            </div>
         </div>
         <nav className="flex-1 space-y-2">
            {[
              { id: 'dashboard', label: 'Indicadores', icon: 'fas fa-chart-bar' },
              { id: 'auditoria', label: 'Auditoria de Dados', icon: 'fas fa-tasks' },
              { id: 'roster', label: 'Escala Mensal', icon: 'fas fa-calendar-alt' },
              { id: 'usuarios', label: 'Controle de Equipe', icon: 'fas fa-users-cog' },
              { id: 'biblioteca', label: 'Biblioteca', icon: 'fas fa-book-medical' },
              { id: 'mural', label: 'Mural', icon: 'fas fa-bullhorn' },
              { id: 'ajustes', label: 'Configurações', icon: 'fas fa-cog' }
            ].map(item => (
              <button 
                key={item.id} 
                onClick={() => setCurrentTab(item.id as any)} 
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === item.id ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
              >
                <i className={`${item.icon} w-5`}></i> {item.label}
              </button>
            ))}
         </nav>
         <div className="mt-auto pt-6 border-t border-slate-100 dark:border-slate-800">
            <button onClick={onBack} className="w-full py-3 mb-2 rounded-xl border border-slate-200 dark:border-slate-800 font-bold text-xs uppercase tracking-widest text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all flex items-center justify-center gap-2 font-sans">
              <i className="fas fa-desktop text-indigo-500"></i> Portal Público
            </button>
            <button onClick={onLogout} className="w-full py-3 rounded-xl bg-rose-600 text-white font-bold text-xs uppercase hover:bg-rose-700 transition-all font-sans tracking-widest">Sair</button>
         </div>
      </aside>

      <main className="flex-1 p-8 overflow-y-auto bg-slate-50 dark:bg-slate-950">
        
        {/* DASHBOARD INDICADORES */}
        {currentTab === 'dashboard' && (
          <div className="animate-fadeIn">
            <header className="mb-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <h2 className="text-3xl font-display font-bold text-slate-800 dark:text-white">Indicadores</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 font-bold uppercase tracking-widest mt-1">Performance da UTI</p>
              </div>
              <div className="flex items-center gap-4 bg-white dark:bg-slate-900 p-2 rounded-2xl border border-slate-200 dark:border-slate-800">
                 <button onClick={() => setDashMonth(prev => prev === 0 ? 11 : prev - 1)} className="w-10 h-10 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-500"><i className="fas fa-chevron-left"></i></button>
                 <span className="text-xs font-black uppercase tracking-widest min-w-[120px] text-center text-slate-800 dark:text-white">{monthName(dashMonth)} {dashYear}</span>
                 <button onClick={() => setDashMonth(prev => prev === 11 ? 0 : prev + 1)} className="w-10 h-10 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-500"><i className="fas fa-chevron-right"></i></button>
              </div>
            </header>
            <ClinicalDashboard data={realAnalytics} periodLabel={`${monthName(dashMonth)} ${dashYear}`} />
          </div>
        )}

        {/* AUDITORIA DE DADOS */}
        {currentTab === 'auditoria' && (
            <div className="animate-fadeIn space-y-8">
                <header className="mb-10">
                    <h2 className="text-3xl font-display font-bold text-slate-800 dark:text-white">Auditoria de Qualidade</h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400 font-bold uppercase tracking-widest mt-1">Status de preenchimento das admissões</p>
                </header>
                
                <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="bg-slate-50 dark:bg-slate-950/50 text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                                <th className="px-6 py-5">Paciente</th>
                                <th className="px-6 py-5">Responsável (Admissão)</th>
                                <th className="px-6 py-5">Status / Campos Pendentes</th>
                                <th className="px-6 py-5 text-right">Ação</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {auditedAdmissions.length > 0 ? auditedAdmissions.map((adm) => {
                                const hasMissing = adm.missing_fields.length > 0;
                                return (
                                    <tr key={adm.id} className={`group transition-colors ${hasMissing ? 'bg-rose-50/20 dark:bg-rose-900/10' : 'hover:bg-slate-50/50'}`}>
                                        <td className="px-6 py-5">
                                            <div>
                                                <p className="font-bold text-sm text-indigo-600 dark:text-indigo-400 uppercase tracking-tight font-sans">{adm.patient_name}</p>
                                                <p className="text-[9px] text-slate-500 dark:text-slate-400 uppercase font-black font-sans">Posto {adm.posto} • Leito {adm.leito}</p>
                                            </div>
                                        </td>
                                        <td className="px-6 py-5">
                                            <div className="flex items-center gap-3">
                                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-[10px] uppercase ${hasMissing ? 'bg-rose-100 text-rose-500' : 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400'}`}>
                                                    {adm.creator_name?.substring(0,2) || '??'}
                                                </div>
                                                <span className="text-xs font-bold text-slate-700 dark:text-slate-200 font-sans">{adm.creator_name || 'Desconhecido'}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-5">
                                            {hasMissing ? (
                                                <div className="flex flex-wrap gap-1">
                                                    {adm.missing_fields.map((f: string) => (
                                                        <span key={f} className="px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-900/40 text-rose-600 dark:text-rose-300 text-[8px] font-black uppercase border border-rose-100 dark:border-rose-900">{f}</span>
                                                    ))}
                                                </div>
                                            ) : (
                                                <span className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-[9px] font-black uppercase tracking-widest font-sans">
                                                    <i className="fas fa-check-circle"></i> Registro Completo
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-6 py-5 text-right">
                                            {hasMissing && (
                                                <button 
                                                    onClick={() => handleNotifyUser(adm.created_by, adm.patient_name, adm.missing_fields)}
                                                    disabled={!adm.created_by}
                                                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[9px] font-black uppercase tracking-widest shadow-md disabled:opacity-30 flex items-center gap-2 ml-auto transition-all active:scale-95 font-sans"
                                                >
                                                    <i className="fas fa-bell"></i> Avisar Usuário
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                );
                            }) : (
                                <tr>
                                    <td colSpan={4} className="py-20 text-center text-slate-500 dark:text-slate-400 font-bold">
                                        <i className="fas fa-database text-3xl mb-3 block opacity-20"></i>
                                        Nenhuma admissão registrada no sistema.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        )}

        {/* GESTÃO DE USUÁRIOS */}
        {currentTab === 'usuarios' && (
          <div className="animate-fadeIn">
            <UserManagementView 
              users={profiles} 
              onUpdateRole={async (id, role) => { await updateUserRole(id, role); loadData(); }} 
              onApprove={async (id) => { await approveUser(id); loadData(); }} 
            />
          </div>
        )}
        
        {/* MURAL */}
        {currentTab === 'mural' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 animate-fadeIn">
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm h-fit">
              <h3 className="font-bold text-lg mb-6 text-indigo-600 dark:text-indigo-400 flex items-center gap-2"><i className="fas fa-plus-circle"></i> Novo Aviso</h3>
              <form onSubmit={handleCreateAnnouncement} className="space-y-4">
                <input value={muralTitle} onChange={e => setMuralTitle(e.target.value)} placeholder="Título" className="w-full bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl text-sm border-none outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-white font-bold" />
                <textarea value={muralMsg} onChange={e => setMuralMsg(e.target.value)} placeholder="Mensagem..." rows={4} className="w-full bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl text-sm border-none outline-none focus:ring-2 focus:ring-indigo-500 resize-none text-slate-800 dark:text-white font-semibold" />
                <div className="flex gap-2">
                   {['baixa', 'media', 'alta'].map(p => (
                     <button key={p} type="button" onClick={() => setMuralPrio(p)} className={`flex-1 py-2 rounded-xl text-[10px] font-black uppercase border transition-all ${muralPrio === p ? 'bg-indigo-600 text-white border-indigo-600 shadow-md' : 'bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-transparent'}`}>{p}</button>
                   ))}
                </div>
                <button type="submit" className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold uppercase text-xs shadow-lg hover:bg-indigo-700 transition-all font-sans tracking-widest">Publicar</button>
              </form>
            </div>
            <div className="lg:col-span-2 space-y-4">
               {announcements.map(a => (
                 <div key={a.id} className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm flex justify-between items-start group">
                    <div className="flex gap-4">
                       <div className={`w-1.5 h-12 rounded-full ${a.prioridade === 'alta' ? 'bg-rose-500' : a.prioridade === 'media' ? 'bg-amber-500' : 'bg-blue-500'}`}></div>
                       <div>
                          <h4 className="font-bold text-slate-800 dark:text-white">{a.titulo}</h4>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 font-sans">{a.mensagem}</p>
                          <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mt-2 font-mono">{a.data}</p>
                       </div>
                    </div>
                    <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                       <button onClick={async () => { await toggleAnnouncementStatus(a.id, a.ativo); loadData(); }} className="w-8 h-8 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-500 hover:text-indigo-500"><i className={`fas ${a.ativo ? 'fa-eye-slash' : 'fa-eye'}`}></i></button>
                       <button onClick={async () => { if(confirm("Excluir?")) { await deleteAnnouncement(a.id); loadData(); } }} className="w-8 h-8 rounded-lg bg-rose-50 dark:bg-rose-900/30 text-rose-500"><i className="fas fa-trash"></i></button>
                    </div>
                 </div>
               ))}
            </div>
          </div>
        )}

        {/* ESCALA GLOBAL */}
        {currentTab === 'roster' && (
          <div className="space-y-6 animate-fadeIn pb-20">
            <header className="flex flex-col xl:flex-row xl:items-center justify-between gap-6 bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm">
               <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                    <i className="fas fa-calendar-alt text-xl"></i>
                  </div>
                  <div>
                    <h2 className="text-2xl font-display font-bold text-slate-800 dark:text-white">Gestão de Escala</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-widest mt-1 font-sans">Planejamento Visual de Plantões</p>
                  </div>
               </div>

               <div className="flex flex-wrap items-center gap-4">
                  <div className="flex bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-700">
                    {[
                      { id: 'lista', icon: 'fas fa-list', label: 'Lista' },
                      { id: 'calendario', icon: 'fas fa-th', label: 'Mês' },
                      { id: 'semana', icon: 'fas fa-calendar-week', label: 'Semana' }
                    ].map(mode => (
                      <button 
                        key={mode.id} 
                        onClick={() => setRosterViewMode(mode.id as any)}
                        className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${rosterViewMode === mode.id ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-800'}`}
                      >
                        <i className={mode.icon}></i> {mode.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-950 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-700">
                    <button 
                      onClick={() => {
                        if(rosterViewMode === 'semana') setWeekOffset(prev => prev - 1);
                        else setCurrentMonth(prev => prev === 0 ? 11 : prev - 1);
                      }} 
                      className="w-10 h-10 rounded-lg hover:bg-white dark:hover:bg-slate-800 transition-all flex items-center justify-center text-slate-500"
                    >
                      <i className="fas fa-chevron-left"></i>
                    </button>
                    <h3 className="text-xs font-black uppercase tracking-widest min-w-[140px] text-center text-slate-800 dark:text-white">
                      {rosterViewMode === 'semana' ? `Semana ${weekOffset === 0 ? 'Atual' : weekOffset > 0 ? '+'+weekOffset : weekOffset}` : `${monthName(currentMonth)} ${currentYear}`}
                    </h3>
                    <button 
                      onClick={() => {
                        if(rosterViewMode === 'semana') setWeekOffset(prev => prev + 1);
                        else setCurrentMonth(prev => prev === 11 ? 0 : prev + 1);
                      }} 
                      className="w-10 h-10 rounded-lg hover:bg-white dark:hover:bg-slate-800 transition-all flex items-center justify-center text-slate-500"
                    >
                      <i className="fas fa-chevron-right"></i>
                    </button>
                  </div>

                  <button onClick={handleSaveRoster} disabled={isSavingRoster} className="px-6 py-3 bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg hover:bg-indigo-700 transition-all flex items-center gap-2 disabled:opacity-50 font-sans tracking-widest">
                     {isSavingRoster ? <i className="fas fa-circle-notch fa-spin"></i> : <i className="fas fa-save"></i>} Salvar
                  </button>
               </div>
            </header>

            <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden min-h-[500px]">
               
               {rosterViewMode === 'lista' && (
                 <div className="overflow-x-auto">
                    <table className="w-full border-collapse">
                        <thead>
                          <tr className="bg-slate-50 dark:bg-slate-950 text-[10px] font-black uppercase text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                              <th className="p-5 border-r dark:border-slate-800 w-28 text-center">Data</th>
                              <th className="p-5 border-r dark:border-slate-800 text-amber-600 dark:text-amber-500 bg-amber-50/20"><i className="fas fa-sun mr-2"></i>DIA</th>
                              <th className="p-5 text-purple-600 dark:text-purple-400 bg-purple-50/20"><i className="fas fa-moon mr-2"></i>NOITE</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                          {Array.from({ length: daysInMonth }).map((_, i) => {
                              const day = i + 1;
                              const dateStr = `${day.toString().padStart(2, '0')}/${(currentMonth + 1).toString().padStart(2, '0')}`;
                              const dayW = getDayOfWeek(day);
                              const weekend = isWeekend(day);
                              return (
                                <tr key={day} className={`group transition-colors ${weekend ? 'bg-slate-50/50 dark:bg-slate-950/40' : 'hover:bg-slate-50/30 dark:hover:bg-slate-800/20'}`}>
                                  <td className={`p-4 border-r dark:border-slate-800 text-center ${weekend ? 'bg-indigo-50/30 dark:bg-indigo-900/10' : ''}`}>
                                      <span className={`block text-xl font-display font-bold leading-none ${weekend ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-800 dark:text-slate-200'}`}>{day}</span>
                                      <span className={`text-[10px] font-black uppercase tracking-tighter ${weekend ? 'text-indigo-500 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400'}`}>{dayW}</span>
                                  </td>
                                  {(['Dia', 'Noite'] as const).map(p => {
                                      const shift = roster.find(s => s.date === dateStr && s.period === p);
                                      return (
                                        <td key={p} onClick={() => setActiveSlot({ date: dateStr, period: p })} className="p-4 border-r last:border-r-0 dark:border-slate-800 min-w-[350px] cursor-pointer relative">
                                          <div className="flex flex-wrap gap-2 items-center">
                                              {shift?.staff.map(name => (
                                                <span key={name} className="inline-flex items-center gap-2 px-3 py-1.5 bg-white dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl text-[11px] font-bold text-slate-700 dark:text-slate-200 shadow-sm animate-fadeIn group/tag hover:border-indigo-400 transition-all">
                                                  {name.split(' ')[0]}
                                                  <button onClick={(e) => removeStaffFromSlot(e, dateStr, p, name)} className="opacity-0 group-hover/tag:opacity-100 text-slate-400 hover:text-rose-500 transition-all"><i className="fas fa-times-circle"></i></button>
                                                </span>
                                              ))}
                                              <div className="w-10 h-10 rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-300 hover:border-indigo-400 hover:text-indigo-500 transition-all bg-transparent group-hover:bg-slate-50/50">
                                                <i className="fas fa-plus"></i>
                                              </div>
                                          </div>
                                        </td>
                                      )
                                  })}
                                </tr>
                              )
                          })}
                        </tbody>
                    </table>
                 </div>
               )}

               {rosterViewMode === 'calendario' && (
                 <div className="p-8">
                    <div className="grid grid-cols-7 gap-px bg-slate-200 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-sm">
                        {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(d => (
                          <div key={d} className="bg-slate-50 dark:bg-slate-950 p-4 text-center text-[10px] font-black uppercase text-slate-500 dark:text-slate-400">{d}</div>
                        ))}
                        {Array.from({ length: firstDayOfMonth }).map((_, i) => (
                          <div key={`empty-${i}`} className="bg-white dark:bg-slate-900/50 aspect-square opacity-30"></div>
                        ))}
                        {Array.from({ length: daysInMonth }).map((_, i) => {
                          const day = i + 1;
                          const dateStr = `${day.toString().padStart(2, '0')}/${(currentMonth + 1).toString().padStart(2, '0')}`;
                          const shifts = roster.filter(s => s.date === dateStr);
                          return (
                            <div key={day} className="bg-white dark:bg-slate-900 min-h-[120px] p-3 border-none flex flex-col group transition-all hover:bg-slate-50 dark:hover:bg-slate-800">
                                <span className="text-sm font-black text-slate-400 dark:text-slate-500 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 mb-2">{day}</span>
                                <div className="flex flex-col gap-2 flex-1">
                                    {(['Dia', 'Noite'] as const).map(p => {
                                      const s = shifts.find(item => item.period === p);
                                      return (
                                        <div 
                                          key={p} 
                                          onClick={() => setActiveSlot({ date: dateStr, period: p })}
                                          className={`p-2 rounded-xl border cursor-pointer transition-all ${p === 'Dia' ? 'bg-amber-50 dark:bg-amber-900/30 border-amber-100 dark:border-amber-800 text-amber-700 dark:text-amber-400' : 'bg-purple-50 dark:bg-purple-900/30 border-purple-100 dark:border-purple-800 text-purple-700 dark:text-purple-400'} hover:scale-[1.02] shadow-sm`}
                                        >
                                           <div className="flex items-center gap-1.5 mb-1">
                                              <i className={`fas ${p === 'Dia' ? 'fa-sun' : 'fa-moon'} text-[9px]`}></i>
                                              <span className="uppercase text-[7px] font-black truncate">{p}</span>
                                           </div>
                                           <div className="flex flex-wrap gap-1">
                                              {s?.staff.map(name => (
                                                <div key={name} className="w-5 h-5 rounded-lg bg-white dark:bg-slate-800 text-[8px] flex items-center justify-center border border-slate-200 dark:border-slate-700 font-bold shadow-xs truncate text-slate-800 dark:text-white" title={name}>
                                                   {name.substring(0, 1)}
                                                </div>
                                              ))}
                                              {(s?.staff.length || 0) === 0 && <div className="w-5 h-5 rounded-lg border border-dashed border-current opacity-30 flex items-center justify-center"><i className="fas fa-plus text-[6px]"></i></div>}
                                           </div>
                                        </div>
                                      );
                                    })}
                                </div>
                            </div>
                          )
                        })}
                    </div>
                 </div>
               )}

               {rosterViewMode === 'semana' && (
                  <div className="p-8 grid grid-cols-1 md:grid-cols-7 gap-6">
                    {weekDays.map(d => {
                       const shifts = roster.filter(s => s.date === d.dateStr);
                       return (
                         <div key={d.dateStr} className="flex flex-col gap-4">
                            <div className="text-center p-4 bg-slate-50 dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700">
                               <p className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest font-sans">{d.weekday}</p>
                               <p className="text-2xl font-display font-bold text-slate-800 dark:text-white leading-none mt-1">{d.day}</p>
                               <p className="text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase font-sans">{monthName(d.month).substring(0,3)}</p>
                            </div>
                            {(['Dia', 'Noite'] as const).map(p => {
                               const s = shifts.find(item => item.period === p);
                               return (
                                 <div 
                                   key={p} 
                                   onClick={() => setActiveSlot({ date: d.dateStr, period: p })}
                                   className={`flex-1 p-4 rounded-[2rem] border-2 cursor-pointer transition-all flex flex-col gap-3 min-h-[180px] hover:border-indigo-400 ${p === 'Dia' ? 'bg-amber-50/30 dark:bg-amber-900/10 border-amber-100 dark:border-amber-800' : 'bg-purple-50/30 dark:bg-purple-900/10 border-purple-100 dark:border-purple-800'}`}
                                 >
                                    <div className="flex items-center justify-between">
                                       <i className={`fas ${p === 'Dia' ? 'fa-sun text-amber-500' : 'fa-moon text-purple-500'} text-xs`}></i>
                                       <span className="text-[9px] font-black uppercase text-slate-500 dark:text-slate-400 tracking-tighter">{p}</span>
                                    </div>
                                    <div className="space-y-1.5">
                                       {s?.staff.map(name => (
                                         <div key={name} className="text-[10px] font-bold bg-white dark:bg-slate-800 p-1.5 rounded-lg shadow-sm border border-slate-100 dark:border-slate-700 truncate text-slate-800 dark:text-white" title={name}>
                                            {name.split(' ')[0]}
                                         </div>
                                       ))}
                                       <div className="py-2 text-center text-slate-300 dark:text-slate-600"><i className="fas fa-plus-circle"></i></div>
                                    </div>
                                 </div>
                               )
                            })}
                         </div>
                       )
                    })}
                  </div>
               )}
            </div>
          </div>
        )}

        {/* BIBLIOTECA */}
        {currentTab === 'biblioteca' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-fadeIn">
             <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm h-fit">
                <h3 className="font-bold text-lg mb-6 flex items-center gap-2 text-slate-800 dark:text-white"><i className="fas fa-cloud-upload-alt text-indigo-500"></i> Upload</h3>
                <div className="space-y-4">
                   <div className="flex gap-2">
                     <button onClick={() => setUploadCategory('protocolo')} className={`flex-1 py-3 rounded-xl text-xs font-bold border transition-all ${uploadCategory === 'protocolo' ? 'bg-indigo-600 text-white border-indigo-600 shadow-md' : 'bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-transparent'}`}>Protocolo</button>
                     <button onClick={() => setUploadCategory('estudo')} className={`flex-1 py-3 rounded-xl text-xs font-bold border transition-all ${uploadCategory === 'estudo' ? 'bg-indigo-600 text-white border-indigo-600 shadow-md' : 'bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-transparent'}`}>Estudo</button>
                   </div>
                   <input placeholder="Nome da Pasta..." value={uploadFolder} onChange={e => setUploadFolder(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl text-sm font-bold text-slate-800 dark:text-white" />
                   <input type="file" ref={fileInputRef} accept=".pdf" onChange={handleFileUpload} className="hidden" />
                   <button onClick={() => fileInputRef.current?.click()} disabled={isUploading} className="w-full py-12 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-[2rem] flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all group">
                      {isUploading ? <i className="fas fa-circle-notch fa-spin text-2xl text-indigo-500"></i> : <i className="fas fa-file-pdf text-3xl group-hover:scale-110 transition-transform"></i>}
                      <span className="text-xs font-bold uppercase tracking-widest">{isUploading ? 'Enviando...' : 'Selecionar PDF'}</span>
                   </button>
                </div>
             </div>
             <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm">
                <div className="overflow-x-auto">
                   <table className="w-full text-left">
                      <thead>
                         <tr className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-800">
                            <th className="pb-5">Arquivo</th>
                            <th className="pb-5">Pasta</th>
                            <th className="pb-5 text-right">Ações</th>
                         </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                         {documents.map(doc => (
                            <tr key={doc.id} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors">
                               <td className="py-5 font-bold text-sm text-slate-800 dark:text-white font-sans">{doc.title}</td>
                               <td className="py-5 text-xs text-slate-500 dark:text-slate-400 font-bold font-sans uppercase">{doc.folder_name}</td>
                               <td className="py-5 text-right">
                                  <button onClick={() => { if(confirm("Excluir?")) deleteDocument(doc.id, doc.file_path).then(loadData); }} className="text-slate-400 hover:text-rose-500 transition-colors"><i className="fas fa-trash-alt"></i></button>
                               </td>
                            </tr>
                         ))}
                      </tbody>
                   </table>
                </div>
             </div>
          </div>
        )}

        {/* AJUSTES / CONFIGURAÇÕES */}
        {currentTab === 'ajustes' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-fadeIn">
             {/* Catálogo de Profissionais */}
             <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col h-[600px] overflow-hidden">
                <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-indigo-50/30 dark:bg-indigo-900/10">
                   <h3 className="font-bold text-base text-indigo-700 dark:text-indigo-400 flex items-center gap-2">
                     <i className="fas fa-user-md"></i> Profissionais
                   </h3>
                   <p className="text-[10px] text-slate-500 uppercase font-bold mt-1">Gestão de Médicos e Enfermeiros</p>
                </div>
                
                <div className="p-5 space-y-4 border-b border-slate-100 dark:border-slate-800">
                   <div className="flex flex-col gap-2">
                      <input 
                        id="newStaffName" 
                        placeholder="Nome completo..." 
                        className="w-full bg-slate-50 dark:bg-slate-950 p-3 rounded-xl text-sm font-bold text-slate-800 dark:text-white outline-none border border-slate-200 dark:border-slate-800 focus:border-indigo-500" 
                      />
                      <div className="flex gap-2">
                        <select id="newStaffType" className="flex-1 bg-slate-50 dark:bg-slate-950 p-3 rounded-xl text-sm font-bold text-slate-800 dark:text-white border border-slate-200 dark:border-slate-800 outline-none">
                           <option value="medico">Médico</option>
                           <option value="enfermeiro">Enfermeiro</option>
                        </select>
                        <button onClick={async () => { 
                           const n = (document.getElementById('newStaffName') as HTMLInputElement).value;
                           const t = (document.getElementById('newStaffType') as HTMLSelectElement).value;
                           if(n) { await addStaffToCatalog(n, t as any); loadData(); (document.getElementById('newStaffName') as HTMLInputElement).value = ''; }
                        }} className="px-5 bg-indigo-600 text-white rounded-xl font-black uppercase text-[10px] tracking-widest shadow-md hover:bg-indigo-700 transition-all">Add</button>
                      </div>
                   </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-2 custom-scrollbar">
                   {staffCatalog.map(s => (
                     <div key={s.id} className="flex justify-between items-center p-3.5 bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-700/50 rounded-xl group hover:border-indigo-400 transition-all">
                        <div>
                          <span className="text-sm font-bold text-slate-700 dark:text-slate-200 block leading-tight">{s.name}</span>
                          <span className="text-[9px] text-indigo-500 dark:text-indigo-400 font-black uppercase tracking-tighter">{s.type}</span>
                        </div>
                        <button onClick={async () => { await removeStaffFromCatalog(s.id); loadData(); }} className="text-slate-300 hover:text-rose-500 transition-all opacity-0 group-hover:opacity-100"><i className="fas fa-times-circle text-lg"></i></button>
                     </div>
                   ))}
                </div>
             </div>

             {/* Catálogo de Condutas */}
             <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col h-[600px] overflow-hidden">
                <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-emerald-50/30 dark:bg-emerald-900/10">
                   <h3 className="font-bold text-base text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                     <i className="fas fa-clipboard-check"></i> Condutas
                   </h3>
                   <p className="text-[10px] text-slate-500 uppercase font-bold mt-1">Procedimentos Padrão</p>
                </div>

                <div className="p-5 space-y-4 border-b border-slate-100 dark:border-slate-800">
                   <div className="flex flex-col gap-2">
                      <input 
                        id="newCondName" 
                        placeholder="Descrição da conduta..." 
                        className="w-full bg-slate-50 dark:bg-slate-950 p-3 rounded-xl text-sm font-bold text-slate-800 dark:text-white outline-none border border-slate-200 dark:border-slate-800 focus:border-emerald-500" 
                      />
                      <div className="flex gap-2">
                        <select id="newCondType" className="flex-1 bg-slate-50 dark:bg-slate-950 p-3 rounded-xl text-sm font-bold text-slate-800 dark:text-white border border-slate-200 dark:border-slate-800 outline-none">
                           <option value="motora">Motora</option>
                           <option value="respiratoria">Respiratória</option>
                        </select>
                        <button onClick={async () => {
                           const n = (document.getElementById('newCondName') as HTMLInputElement).value;
                           const t = (document.getElementById('newCondType') as HTMLSelectElement).value;
                           if(n) { await addConduct(n, t as any); loadData(); (document.getElementById('newCondName') as HTMLInputElement).value = ''; }
                        }} className="px-5 bg-emerald-600 text-white rounded-xl font-black uppercase text-[10px] tracking-widest shadow-md hover:bg-emerald-700 transition-all">Add</button>
                      </div>
                   </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-2 custom-scrollbar">
                   {/* Se a lista estiver vazia, mostramos as condutas padrão para que o admin possa excluí-las */}
                   {conductsList.length === 0 && (
                     <div className="p-4 mb-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 rounded-xl">
                        <p className="text-[9px] font-bold text-amber-700">DICA: Para gerenciar as condutas padrão (do sistema), adicione-as aqui e depois poderá editá-las ou excluí-las. A Evolution View prioriza esta lista.</p>
                     </div>
                   )}
                   {conductsList.map(c => (
                     <div key={c.id} className="flex justify-between items-center p-3.5 bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-700/50 rounded-xl group hover:border-emerald-400 transition-all">
                        <div className="flex-1 pr-4">
                          <span className="text-xs font-bold text-slate-700 dark:text-slate-200 block leading-relaxed">{c.name}</span>
                          <span className={`text-[8px] font-black uppercase tracking-tighter ${c.type === 'motora' ? 'text-indigo-500' : 'text-cyan-500'}`}>{c.type}</span>
                        </div>
                        <button onClick={async () => { await deleteConduct(c.id); loadData(); }} className="text-slate-300 hover:text-rose-500 transition-all opacity-0 group-hover:opacity-100 shrink-0"><i className="fas fa-times-circle text-lg"></i></button>
                     </div>
                   ))}
                </div>
             </div>

             {/* Catálogo de Metas */}
             <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col h-[600px] overflow-hidden">
                <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-amber-50/30 dark:bg-amber-900/10">
                   <h3 className="font-bold text-base text-amber-700 dark:text-amber-400 flex items-center gap-2">
                     <i className="fas fa-bullseye"></i> Metas
                   </h3>
                   <p className="text-[10px] text-slate-500 uppercase font-bold mt-1">Alvos Assistenciais</p>
                </div>

                <div className="p-5 space-y-4 border-b border-slate-100 dark:border-slate-800">
                   <div className="flex flex-col gap-2">
                      <input 
                        id="newGoalName" 
                        placeholder="Descrição da meta..." 
                        className="w-full bg-slate-50 dark:bg-slate-950 p-3 rounded-xl text-sm font-bold text-slate-800 dark:text-white outline-none border border-slate-200 dark:border-slate-800 focus:border-amber-500" 
                      />
                      <div className="flex gap-2">
                        <select id="newGoalType" className="flex-1 bg-slate-50 dark:bg-slate-950 p-3 rounded-xl text-sm font-bold text-slate-800 dark:text-white border border-slate-200 dark:border-slate-800 outline-none">
                           <option value="motora">Motora</option>
                           <option value="respiratoria">Respiratória</option>
                        </select>
                        <button onClick={async () => {
                           const n = (document.getElementById('newGoalName') as HTMLInputElement).value;
                           const t = (document.getElementById('newGoalType') as HTMLSelectElement).value;
                           if(n) { await addGoal(n, t as any); loadData(); (document.getElementById('newGoalName') as HTMLInputElement).value = ''; }
                        }} className="px-5 bg-amber-600 text-white rounded-xl font-black uppercase text-[10px] tracking-widest shadow-md hover:bg-amber-700 transition-all">Add</button>
                      </div>
                   </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-2 custom-scrollbar">
                   {/* Dica para o Admin */}
                   {goalsList.length === 0 && (
                     <div className="p-4 mb-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 rounded-xl">
                        <p className="text-[9px] font-bold text-amber-700">DICA: Para gerenciar as metas padrão (do sistema), adicione-as aqui e depois poderá editá-las ou excluí-las. A Evolution View prioriza esta lista.</p>
                     </div>
                   )}
                   {goalsList.map(g => (
                     <div key={g.id} className="flex justify-between items-center p-3.5 bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-700/50 rounded-xl group hover:border-amber-400 transition-all">
                        <div className="flex-1 pr-4">
                          <span className="text-xs font-bold text-slate-700 dark:text-slate-200 block leading-relaxed">{g.name}</span>
                          <span className={`text-[8px] font-black uppercase tracking-tighter ${g.type === 'motora' ? 'text-amber-500' : 'text-emerald-500'}`}>{g.type}</span>
                        </div>
                        <button onClick={async () => { await deleteGoal(g.id); loadData(); }} className="text-slate-300 hover:text-rose-500 transition-all opacity-0 group-hover:opacity-100 shrink-0"><i className="fas fa-times-circle text-lg"></i></button>
                     </div>
                   ))}
                </div>
             </div>
          </div>
        )}

      </main>

      {activeSlot && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fadeIn">
           <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-[2.5rem] p-8 shadow-2xl border border-white/10">
              <div className="flex justify-between items-start mb-6">
                 <div>
                    <h3 className="font-bold text-2xl text-slate-800 dark:text-white leading-none">{activeSlot.date}</h3>
                    <p className={`text-xs font-black uppercase tracking-[0.2em] mt-2 ${activeSlot.period === 'Dia' ? 'text-amber-600 dark:text-amber-50' : 'text-purple-600 dark:text-purple-400'}`}>
                      Plantão {activeSlot.period.toUpperCase()}
                    </p>
                 </div>
                 <button onClick={() => setActiveSlot(null)} className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 hover:text-rose-500 transition-all"><i className="fas fa-times"></i></button>
              </div>
              <div className="relative mb-6">
                <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"></i>
                <input value={modalSearch} onChange={e => setModalSearch(e.target.value)} placeholder="Pesquisar profissional..." className="w-full pl-12 pr-4 py-4 bg-slate-50 dark:bg-slate-950 rounded-2xl text-sm font-bold border-none ring-2 ring-transparent focus:ring-indigo-500 text-slate-800 dark:text-white shadow-inner" />
              </div>
              <div className="space-y-2 max-h-[350px] overflow-y-auto pr-2 custom-scrollbar">
                 {profiles
                   .filter(p => p.full_name.toLowerCase().includes(modalSearch.toLowerCase()))
                   .map(u => {
                     const isSelected = roster.find(s => s.date === activeSlot.date && s.period === activeSlot.period)?.staff.includes(u.full_name);
                     return (
                       <button 
                         key={u.id}
                         onClick={() => updateSlot(u.full_name)}
                         className={`w-full flex items-center gap-3 p-3 rounded-xl border-2 transition-all ${isSelected ? 'bg-indigo-50 dark:bg-indigo-900/40 border-indigo-500 text-indigo-700 dark:text-indigo-300 shadow-sm' : 'bg-white dark:bg-slate-800 border-transparent hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-white'}`}
                       >
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${isSelected ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-400'}`}>
                            {u.full_name.substring(0, 2).toUpperCase()}
                          </div>
                          <span className="text-sm font-bold">{u.full_name}</span>
                          {isSelected && <i className="fas fa-check-circle ml-auto text-indigo-500"></i>}
                       </button>
                     );
                   })}
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
