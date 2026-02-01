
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
  fetchDocuments,
  uploadDocument,
  deleteDocument,
  fetchAuditedAdmissions,
  sendUserTask
} from '../services/api';
import { Announcement, DutyShift, DocumentItem, UserProfile } from '../types';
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
        fetchAuditedAdmissions()
      ]);
      
      if (results[0].status === 'fulfilled') setRealAnalytics(results[0].value);
      if (results[1].status === 'fulfilled') setAnnouncements(results[1].value);
      if (results[2].status === 'fulfilled') setProfiles(results[2].value as UserProfile[]);
      if (results[3].status === 'fulfilled') setRoster(results[3].value as DutyShift[]);
      if (results[4].status === 'fulfilled') setStaffCatalog(results[4].value as any[]);
      if (results[5].status === 'fulfilled') setConductsList(results[5].value as any[]);
      if (results[6].status === 'fulfilled') setDocuments(results[6].value as DocumentItem[]);
      if (results[7].status === 'fulfilled') setAuditedAdmissions(results[7].value as any[]);
      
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
    <div className="flex h-screen bg-slate-50 dark:bg-slate-955 text-slate-800 dark:text-white overflow-hidden font-sans">
      {/* Sidebar Administrativa */}
      <aside className="w-72 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col p-6 shrink-0 shadow-sm no-print sidebar-admin">
         <div className="flex items-center gap-3 mb-10 px-2">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-lg"><i className="fas fa-user-shield"></i></div>
            <div>
              <h1 className="font-bold text-slate-800 dark:text-white leading-tight text-lg">Admin</h1>
              <p className="text-[10px] text-indigo-600 font-bold uppercase tracking-widest">Painel de Gestão</p>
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
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === item.id ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
              >
                <i className={`${item.icon} w-5`}></i> {item.label}
              </button>
            ))}
         </nav>
         <div className="mt-auto pt-6 border-t border-slate-100 dark:border-slate-800">
            <button onClick={onBack} className="w-full py-3 mb-2 rounded-xl border border-slate-200 dark:border-slate-800 font-bold text-xs uppercase tracking-widest text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all flex items-center justify-center gap-2">
              <i className="fas fa-desktop"></i> Portal Público
            </button>
            <button onClick={onLogout} className="w-full py-3 rounded-xl bg-rose-600 text-white font-bold text-xs uppercase hover:bg-rose-700 transition-all">Sair</button>
         </div>
      </aside>

      <main className="flex-1 p-8 overflow-y-auto bg-slate-50 dark:bg-slate-950">
        
        {/* DASHBOARD INDICADORES */}
        {currentTab === 'dashboard' && (
          <div className="animate-fadeIn">
            <header className="mb-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <h2 className="text-3xl font-display font-bold">Indicadores</h2>
                <p className="text-sm text-slate-400 font-bold uppercase tracking-widest mt-1">Performance da UTI</p>
              </div>
              <div className="flex items-center gap-4 bg-white dark:bg-slate-900 p-2 rounded-2xl border">
                 <button onClick={() => setDashMonth(prev => prev === 0 ? 11 : prev - 1)} className="w-10 h-10 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800"><i className="fas fa-chevron-left"></i></button>
                 <span className="text-xs font-black uppercase tracking-widest min-w-[120px] text-center">{monthName(dashMonth)} {dashYear}</span>
                 <button onClick={() => setDashMonth(prev => prev === 11 ? 0 : prev + 1)} className="w-10 h-10 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800"><i className="fas fa-chevron-right"></i></button>
              </div>
            </header>
            <ClinicalDashboard data={realAnalytics} periodLabel={`${monthName(dashMonth)} ${dashYear}`} />
          </div>
        )}

        {/* AUDITORIA DE DADOS */}
        {currentTab === 'auditoria' && (
            <div className="animate-fadeIn space-y-8">
                <header className="mb-10">
                    <h2 className="text-3xl font-display font-bold">Auditoria de Qualidade</h2>
                    <p className="text-sm text-slate-400 font-bold uppercase tracking-widest mt-1">Status de preenchimento das admissões</p>
                </header>
                
                <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border shadow-sm overflow-hidden">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="bg-slate-50 dark:bg-slate-950/50 text-[10px] font-black text-slate-400 uppercase tracking-widest">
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
                                                <p className="font-bold text-sm text-indigo-600 dark:text-indigo-400 uppercase tracking-tight">{adm.patient_name}</p>
                                                <p className="text-[9px] text-slate-400 uppercase font-black">Posto {adm.posto} • Leito {adm.leito}</p>
                                            </div>
                                        </td>
                                        <td className="px-6 py-5">
                                            <div className="flex items-center gap-3">
                                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-[10px] uppercase ${hasMissing ? 'bg-rose-100 text-rose-500' : 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-500'}`}>
                                                    {adm.creator_name?.substring(0,2) || '??'}
                                                </div>
                                                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">{adm.creator_name || 'Desconhecido'}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-5">
                                            {hasMissing ? (
                                                <div className="flex flex-wrap gap-1">
                                                    {adm.missing_fields.map((f: string) => (
                                                        <span key={f} className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-600 text-[8px] font-black uppercase border border-rose-100">{f}</span>
                                                    ))}
                                                </div>
                                            ) : (
                                                <span className="flex items-center gap-2 text-emerald-500 text-[9px] font-black uppercase tracking-widest">
                                                    <i className="fas fa-check-circle"></i> Registro Completo
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-6 py-5 text-right">
                                            {hasMissing && (
                                                <button 
                                                    onClick={() => handleNotifyUser(adm.created_by, adm.patient_name, adm.missing_fields)}
                                                    disabled={!adm.created_by}
                                                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[9px] font-black uppercase tracking-widest shadow-md disabled:opacity-30 flex items-center gap-2 ml-auto transition-all active:scale-95"
                                                >
                                                    <i className="fas fa-bell"></i> Avisar Usuário
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                );
                            }) : (
                                <tr>
                                    <td colSpan={4} className="py-20 text-center text-slate-400 font-bold">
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
              <h3 className="font-bold text-lg mb-6 text-indigo-600 flex items-center gap-2"><i className="fas fa-plus-circle"></i> Novo Aviso</h3>
              <form onSubmit={handleCreateAnnouncement} className="space-y-4">
                <input value={muralTitle} onChange={e => setMuralTitle(e.target.value)} placeholder="Título" className="w-full bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl text-sm border-none outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white" />
                <textarea value={muralMsg} onChange={e => setMuralMsg(e.target.value)} placeholder="Mensagem..." rows={4} className="w-full bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl text-sm border-none outline-none focus:ring-2 focus:ring-indigo-500 resize-none dark:text-white" />
                <div className="flex gap-2">
                   {['baixa', 'media', 'alta'].map(p => (
                     <button key={p} type="button" onClick={() => setMuralPrio(p)} className={`flex-1 py-2 rounded-xl text-[10px] font-black uppercase border transition-all ${muralPrio === p ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 dark:bg-slate-800 text-slate-400 border-transparent'}`}>{p}</button>
                   ))}
                </div>
                <button type="submit" className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold uppercase text-xs shadow-lg hover:bg-indigo-700 transition-all">Publicar</button>
              </form>
            </div>
            <div className="lg:col-span-2 space-y-4">
               {announcements.map(a => (
                 <div key={a.id} className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm flex justify-between items-start group">
                    <div className="flex gap-4">
                       <div className={`w-1.5 h-12 rounded-full ${a.prioridade === 'alta' ? 'bg-rose-500' : a.prioridade === 'media' ? 'bg-amber-500' : 'bg-blue-500'}`}></div>
                       <div>
                          <h4 className="font-bold dark:text-white">{a.titulo}</h4>
                          <p className="text-xs text-slate-500 mt-1">{a.mensagem}</p>
                          <p className="text-[10px] font-bold text-slate-400 uppercase mt-2">{a.data}</p>
                       </div>
                    </div>
                    <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                       <button onClick={async () => { await toggleAnnouncementStatus(a.id, a.ativo); loadData(); }} className="w-8 h-8 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-indigo-500"><i className={`fas ${a.ativo ? 'fa-eye-slash' : 'fa-eye'}`}></i></button>
                       <button onClick={async () => { if(confirm("Excluir?")) { await deleteAnnouncement(a.id); loadData(); } }} className="w-8 h-8 rounded-lg bg-rose-50 text-rose-500"><i className="fas fa-trash"></i></button>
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
                  <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600">
                    <i className="fas fa-calendar-alt text-xl"></i>
                  </div>
                  <div>
                    <h2 className="text-2xl font-display font-bold">Gestão de Escala</h2>
                    <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">Planejamento Visual de Plantões</p>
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
                        className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${rosterViewMode === mode.id ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                      >
                        <i className={mode.icon}></i> {mode.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-950 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800">
                    <button 
                      onClick={() => {
                        if(rosterViewMode === 'semana') setWeekOffset(prev => prev - 1);
                        else setCurrentMonth(prev => prev === 0 ? 11 : prev - 1);
                      }} 
                      className="w-10 h-10 rounded-lg hover:bg-white dark:hover:bg-slate-800 transition-all flex items-center justify-center"
                    >
                      <i className="fas fa-chevron-left text-slate-400"></i>
                    </button>
                    <h3 className="text-xs font-black uppercase tracking-widest min-w-[140px] text-center">
                      {rosterViewMode === 'semana' ? `Semana ${weekOffset === 0 ? 'Atual' : weekOffset > 0 ? '+'+weekOffset : weekOffset}` : `${monthName(currentMonth)} ${currentYear}`}
                    </h3>
                    <button 
                      onClick={() => {
                        if(rosterViewMode === 'semana') setWeekOffset(prev => prev + 1);
                        else setCurrentMonth(prev => prev === 11 ? 0 : prev + 1);
                      }} 
                      className="w-10 h-10 rounded-lg hover:bg-white dark:hover:bg-slate-800 transition-all flex items-center justify-center"
                    >
                      <i className="fas fa-chevron-right text-slate-400"></i>
                    </button>
                  </div>

                  <button onClick={handleSaveRoster} disabled={isSavingRoster} className="px-6 py-3 bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg hover:bg-indigo-700 transition-all flex items-center gap-2 disabled:opacity-50">
                     {isSavingRoster ? <i className="fas fa-circle-notch fa-spin"></i> : <i className="fas fa-save"></i>} Salvar
                  </button>
               </div>
            </header>

            <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden min-h-[500px]">
               
               {rosterViewMode === 'lista' && (
                 <div className="overflow-x-auto">
                    <table className="w-full border-collapse">
                        <thead>
                          <tr className="bg-slate-50 dark:bg-slate-950 text-[10px] font-black uppercase text-slate-400 border-b dark:border-slate-800">
                              <th className="p-5 border-r dark:border-slate-800 w-28 text-center">Data</th>
                              <th className="p-5 border-r dark:border-slate-800 text-amber-600 bg-amber-50/20"><i className="fas fa-sun mr-2"></i>DIA</th>
                              <th className="p-5 text-purple-600 bg-purple-50/20"><i className="fas fa-moon mr-2"></i>NOITE</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y dark:divide-slate-800">
                          {Array.from({ length: daysInMonth }).map((_, i) => {
                              const day = i + 1;
                              const dateStr = `${day.toString().padStart(2, '0')}/${(currentMonth + 1).toString().padStart(2, '0')}`;
                              const dayW = getDayOfWeek(day);
                              const weekend = isWeekend(day);
                              return (
                                <tr key={day} className={`group transition-colors ${weekend ? 'bg-slate-50/50 dark:bg-slate-900/40' : 'hover:bg-slate-50/30 dark:hover:bg-slate-800/20'}`}>
                                  <td className={`p-4 border-r dark:border-slate-800 text-center ${weekend ? 'bg-indigo-50/30 dark:bg-indigo-900/10' : ''}`}>
                                      <span className={`block text-xl font-display font-bold leading-none ${weekend ? 'text-indigo-600' : 'text-slate-700 dark:text-slate-300'}`}>{day}</span>
                                      <span className={`text-[10px] font-black uppercase tracking-tighter ${weekend ? 'text-indigo-400' : 'text-slate-400'}`}>{dayW}</span>
                                  </td>
                                  {(['Dia', 'Noite'] as const).map(p => {
                                      const shift = roster.find(s => s.date === dateStr && s.period === p);
                                      return (
                                        <td key={p} onClick={() => setActiveSlot({ date: dateStr, period: p })} className="p-4 border-r last:border-r-0 dark:border-slate-800 min-w-[350px] cursor-pointer relative">
                                          <div className="flex flex-wrap gap-2 items-center">
                                              {shift?.staff.map(name => (
                                                <span key={name} className="inline-flex items-center gap-2 px-3 py-1.5 bg-white dark:bg-slate-800 border-2 dark:border-slate-700 rounded-xl text-[11px] font-bold shadow-sm animate-fadeIn group/tag hover:border-indigo-400 transition-all">
                                                  {name.split(' ')[0]}
                                                  <button onClick={(e) => removeStaffFromSlot(e, dateStr, p, name)} className="opacity-0 group-hover/tag:opacity-100 text-slate-300 hover:text-rose-500 transition-all"><i className="fas fa-times-circle"></i></button>
                                                </span>
                                              ))}
                                              <div className="w-10 h-10 rounded-xl border-2 border-dashed border-slate-100 dark:border-slate-800 flex items-center justify-center text-slate-200 hover:border-indigo-300 hover:text-indigo-400 transition-all bg-transparent group-hover:bg-slate-50/50">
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
                          <div key={d} className="bg-slate-50 dark:bg-slate-950 p-4 text-center text-[10px] font-black uppercase text-slate-400">{d}</div>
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
                                <span className="text-sm font-black text-slate-300 group-hover:text-indigo-500 mb-2">{day}</span>
                                <div className="flex flex-col gap-2 flex-1">
                                    {(['Dia', 'Noite'] as const).map(p => {
                                      const s = shifts.find(item => item.period === p);
                                      return (
                                        <div 
                                          key={p} 
                                          onClick={() => setActiveSlot({ date: dateStr, period: p })}
                                          className={`p-2 rounded-xl border cursor-pointer transition-all ${p === 'Dia' ? 'bg-amber-50 border-amber-100 text-amber-700' : 'bg-purple-50 border-purple-100 text-purple-700'} hover:scale-[1.02] shadow-sm`}
                                        >
                                           <div className="flex items-center gap-1.5 mb-1">
                                              <i className={`fas ${p === 'Dia' ? 'fa-sun' : 'fa-moon'} text-[9px]`}></i>
                                              <span className="uppercase text-[7px] font-black truncate">{p}</span>
                                           </div>
                                           <div className="flex flex-wrap gap-1">
                                              {s?.staff.map(name => (
                                                <div key={name} className="w-5 h-5 rounded-lg bg-white dark:bg-slate-800 text-[8px] flex items-center justify-center border border-slate-200 dark:border-slate-700 font-bold shadow-xs truncate" title={name}>
                                                   {name.substring(0, 1)}
                                                </div>
                                              ))}
                                              {(s?.staff.length || 0) === 0 && <div className="w-5 h-5 rounded-lg border border-dashed border-current opacity-20 flex items-center justify-center"><i className="fas fa-plus text-[6px]"></i></div>}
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
                               <p className="text-[10px] font-black text-indigo-500 uppercase tracking-widest">{d.weekday}</p>
                               <p className="text-2xl font-display font-bold dark:text-white">{d.day}</p>
                               <p className="text-[9px] font-bold text-slate-400 uppercase">{monthName(d.month).substring(0,3)}</p>
                            </div>
                            {(['Dia', 'Noite'] as const).map(p => {
                               const s = shifts.find(item => item.period === p);
                               return (
                                 <div 
                                   key={p} 
                                   onClick={() => setActiveSlot({ date: d.dateStr, period: p })}
                                   className={`flex-1 p-4 rounded-[2rem] border-2 cursor-pointer transition-all flex flex-col gap-3 min-h-[180px] hover:border-indigo-400 ${p === 'Dia' ? 'bg-amber-50/30 border-amber-100' : 'bg-purple-50/30 border-purple-100'}`}
                                 >
                                    <div className="flex items-center justify-between">
                                       <i className={`fas ${p === 'Dia' ? 'fa-sun text-amber-500' : 'fa-moon text-purple-500'} text-xs`}></i>
                                       <span className="text-[9px] font-black uppercase opacity-60 tracking-tighter">{p}</span>
                                    </div>
                                    <div className="space-y-1.5">
                                       {s?.staff.map(name => (
                                         <div key={name} className="text-[10px] font-bold bg-white dark:bg-slate-800 p-1.5 rounded-lg shadow-sm border truncate" title={name}>
                                            {name.split(' ')[0]}
                                         </div>
                                       ))}
                                       <div className="py-2 text-center text-slate-300"><i className="fas fa-plus-circle"></i></div>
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
                <h3 className="font-bold text-lg mb-6 flex items-center gap-2"><i className="fas fa-cloud-upload-alt text-indigo-500"></i> Upload</h3>
                <div className="space-y-4">
                   <div className="flex gap-2">
                     <button onClick={() => setUploadCategory('protocolo')} className={`flex-1 py-3 rounded-xl text-xs font-bold border ${uploadCategory === 'protocolo' ? 'bg-indigo-600 text-white border-indigo-600 shadow-md' : 'bg-slate-50 text-slate-400'}`}>Protocolo</button>
                     <button onClick={() => setUploadCategory('estudo')} className={`flex-1 py-3 rounded-xl text-xs font-bold border ${uploadCategory === 'estudo' ? 'bg-indigo-600 text-white border-indigo-600 shadow-md' : 'bg-slate-50 text-slate-400'}`}>Estudo</button>
                   </div>
                   <input placeholder="Nome da Pasta..." value={uploadFolder} onChange={e => setUploadFolder(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-100 p-4 rounded-2xl text-sm" />
                   <input type="file" ref={fileInputRef} accept=".pdf" onChange={handleFileUpload} className="hidden" />
                   <button onClick={() => fileInputRef.current?.click()} disabled={isUploading} className="w-full py-12 border-2 border-dashed border-slate-200 rounded-[2rem] flex flex-col items-center justify-center gap-3 text-slate-400 hover:bg-slate-50 transition-all">
                      {isUploading ? <i className="fas fa-circle-notch fa-spin text-2xl"></i> : <i className="fas fa-file-pdf text-3xl"></i>}
                      <span className="text-xs font-bold">{isUploading ? 'Enviando...' : 'Selecionar PDF'}</span>
                   </button>
                </div>
             </div>
             <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 shadow-sm">
                <div className="overflow-x-auto">
                   <table className="w-full text-left">
                      <thead>
                         <tr className="text-[10px] font-black text-slate-400 uppercase border-b pb-4">
                            <th className="pb-4">Arquivo</th>
                            <th className="pb-4">Pasta</th>
                            <th className="pb-4 text-right">Ações</th>
                         </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                         {documents.map(doc => (
                            <tr key={doc.id} className="group">
                               <td className="py-4 font-bold text-sm">{doc.title}</td>
                               <td className="py-4 text-xs text-slate-400">{doc.folder_name}</td>
                               <td className="py-4 text-right">
                                  <button onClick={() => { if(confirm("Excluir?")) deleteDocument(doc.id, doc.file_path).then(loadData); }} className="text-slate-300 hover:text-rose-500"><i className="fas fa-trash-alt"></i></button>
                               </td>
                            </tr>
                         ))}
                      </tbody>
                   </table>
                </div>
             </div>
          </div>
        )}

        {currentTab === 'ajustes' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 animate-fadeIn">
             <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm">
                <h3 className="font-bold text-lg mb-6 text-indigo-600"><i className="fas fa-user-md mr-2"></i> Profissionais</h3>
                <div className="flex gap-2 mb-6">
                   <input id="newStaffName" placeholder="Nome..." className="flex-1 bg-slate-50 dark:bg-slate-950 p-4 rounded-xl text-sm" />
                   <select id="newStaffType" className="bg-slate-50 dark:bg-slate-950 p-4 rounded-xl text-sm font-bold">
                      <option value="medico">Médico</option>
                      <option value="enfermeiro">Enfermeiro</option>
                   </select>
                   <button onClick={async () => { 
                      const n = (document.getElementById('newStaffName') as HTMLInputElement).value;
                      const t = (document.getElementById('newStaffType') as HTMLSelectElement).value;
                      if(n) { await addStaffToCatalog(n, t as any); loadData(); (document.getElementById('newStaffName') as HTMLInputElement).value = ''; }
                   }} className="px-6 bg-indigo-600 text-white rounded-xl font-bold uppercase text-[10px]">Add</button>
                </div>
                <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                   {staffCatalog.map(s => (
                     <div key={s.id} className="flex justify-between items-center p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                        <span className="text-sm font-bold">{s.name} <small className="ml-2 text-slate-400 font-normal">({s.type})</small></span>
                        <button onClick={async () => { await removeStaffFromCatalog(s.id); loadData(); }} className="text-slate-300 hover:text-rose-500"><i className="fas fa-times"></i></button>
                     </div>
                   ))}
                </div>
             </div>
             <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm">
                <h3 className="font-bold text-lg mb-6 text-emerald-600"><i className="fas fa-clipboard-check mr-2"></i> Condutas</h3>
                <div className="flex gap-2 mb-6">
                   <input id="newCondName" placeholder="Frase..." className="flex-1 bg-slate-50 dark:bg-slate-950 p-4 rounded-xl text-sm" />
                   <select id="newCondType" className="bg-slate-50 dark:bg-slate-950 p-4 rounded-xl text-sm font-bold">
                      <option value="motora">Motora</option>
                      <option value="respiratoria">Respiratória</option>
                   </select>
                   <button onClick={async () => {
                      const n = (document.getElementById('newCondName') as HTMLInputElement).value;
                      const t = (document.getElementById('newCondType') as HTMLSelectElement).value;
                      if(n) { await addConduct(n, t as any); loadData(); (document.getElementById('newCondName') as HTMLInputElement).value = ''; }
                   }} className="px-6 bg-emerald-600 text-white rounded-xl font-bold uppercase text-[10px]">Add</button>
                </div>
                <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                   {conductsList.map(c => (
                     <div key={c.id} className="flex justify-between items-center p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                        <span className="text-sm font-bold">{c.name} <small className="ml-2 text-slate-400 font-normal">({c.type})</small></span>
                        <button onClick={async () => { await deleteConduct(c.id); loadData(); }} className="text-slate-300 hover:text-rose-500"><i className="fas fa-times"></i></button>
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
                    <h3 className="font-bold text-2xl leading-none">{activeSlot.date}</h3>
                    <p className={`text-xs font-black uppercase tracking-[0.2em] mt-2 ${activeSlot.period === 'Dia' ? 'text-amber-500' : 'text-purple-500'}`}>
                      Plantão {activeSlot.period.toUpperCase()}
                    </p>
                 </div>
                 <button onClick={() => setActiveSlot(null)} className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-rose-500"><i className="fas fa-times"></i></button>
              </div>
              <div className="relative mb-6">
                <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-slate-300"></i>
                <input value={modalSearch} onChange={e => setModalSearch(e.target.value)} placeholder="Pesquisar..." className="w-full pl-12 pr-4 py-4 bg-slate-50 dark:bg-slate-950 rounded-2xl text-sm border-none ring-2 ring-transparent focus:ring-indigo-500 dark:text-white" />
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
                         className={`w-full p-4 rounded-2xl border-2 flex items-center justify-between transition-all ${isSelected ? 'bg-indigo-50 dark:bg-indigo-900/30 border-indigo-500 text-indigo-600 dark:text-indigo-400' : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-800 text-slate-500'}`}
                       >
                          <div className="flex items-center gap-3 text-left">
                             <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-[11px] font-black uppercase overflow-hidden">
                                {u.avatar_url ? <img src={u.avatar_url} className="w-full h-full object-cover" /> : u.full_name.substring(0,2)}
                             </div>
                             <div>
                                <p className="font-bold text-sm leading-none">{u.full_name}</p>
                                <p className="text-[10px] opacity-60 mt-1 uppercase font-bold">{u.role}</p>
                             </div>
                          </div>
                          <i className={`fas ${isSelected ? 'fa-check-circle text-indigo-500' : 'fa-plus opacity-20'}`}></i>
                       </button>
                     )
                   })}
              </div>
              <button onClick={() => setActiveSlot(null)} className="w-full mt-8 py-4 bg-slate-900 dark:bg-slate-800 text-white rounded-2xl font-black uppercase text-xs shadow-lg">
                Concluir Atribuição
              </button>
           </div>
        </div>
      )}

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 5px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }
        .dark .custom-scrollbar::-webkit-scrollbar-thumb { background: #1e293b; }
      `}</style>
    </div>
  );
};

export default AdminDashboard;
