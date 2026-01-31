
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
  deleteDocument
} from '../services/api';
import { Announcement, DutyShift, DocumentItem, UserProfile } from '../types';
import ClinicalDashboard from './ClinicalDashboard';
import UserManagementView from './UserManagementView';

interface Props {
  onBack: () => void;
  onLogout: () => void;
  darkMode: boolean;
  setDarkMode: (val: boolean) => void;
}

const AdminDashboard: React.FC<Props> = ({ onBack, onLogout }) => {
  const [currentTab, setCurrentTab] = useState<'dashboard' | 'mural' | 'roster' | 'usuarios' | 'biblioteca' | 'ajustes'>('dashboard');
  const [loading, setLoading] = useState(true);
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [realAnalytics, setRealAnalytics] = useState<any>(null);
  const [staffCatalog, setStaffCatalog] = useState<any[]>([]);
  const [conductsList, setConductsList] = useState<any[]>([]);
  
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
        fetchDocuments()
      ]);
      
      if (results[0].status === 'fulfilled') setRealAnalytics(results[0].value);
      if (results[1].status === 'fulfilled') setAnnouncements(results[1].value);
      if (results[2].status === 'fulfilled') setProfiles(results[2].value as UserProfile[]);
      if (results[3].status === 'fulfilled') setRoster(results[3].value as DutyShift[]);
      if (results[4].status === 'fulfilled') setStaffCatalog(results[4].value as any[]);
      if (results[5].status === 'fulfilled') setConductsList(results[5].value as any[]);
      if (results[6].status === 'fulfilled') setDocuments(results[6].value as DocumentItem[]);
      
    } catch (err) {
      console.error("Erro ao carregar dados admin:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, [monthYearRoster, dashMonth, dashYear, currentTab]);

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
    const existing = roster.find(s => s.date === activeSlot.date && s.period === activeSlot.period);
    let newRoster = [...roster];
    if (existing) {
      const staff = existing.staff.includes(name) ? existing.staff.filter(n => n !== name) : [...existing.staff, name];
      newRoster = roster.map(s => (s.date === activeSlot.date && s.period === activeSlot.period) ? { ...s, staff } : s);
    } else {
      newRoster.push({ id: Math.random().toString(), date: activeSlot.date, period: activeSlot.period, staff: [name] });
    }
    setRoster(newRoster);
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

  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const monthName = (m: number) => new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(2024, m));

  if (loading && profiles.length === 0) return <div className="h-screen flex items-center justify-center dark:bg-slate-950 text-indigo-500"><i className="fas fa-circle-notch fa-spin text-4xl"></i></div>;

  return (
    <div className="flex h-screen bg-slate-50 dark:bg-slate-955 text-slate-800 dark:text-white overflow-hidden font-sans">
      {/* Sidebar Administrativa - Restaurada */}
      <aside className="w-72 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col p-6 shrink-0 shadow-sm no-print sidebar-admin">
         <div className="flex items-center gap-3 mb-10 px-2">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-lg"><i className="fas fa-user-shield"></i></div>
            <div>
              <h1 className="font-bold text-slate-800 dark:text-white leading-tight">Admin Portal</h1>
              <p className="text-[10px] text-indigo-600 font-bold uppercase tracking-widest">Painel de Gestão</p>
            </div>
         </div>
         <nav className="flex-1 space-y-2">
            {[
              { id: 'dashboard', label: 'Indicadores', icon: 'fas fa-chart-bar' },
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
            <button onClick={onLogout} className="w-full py-3 rounded-xl bg-rose-600 text-white font-bold text-xs uppercase hover:bg-rose-700 transition-all">Sair do Admin</button>
         </div>
      </aside>

      <main className="flex-1 p-10 overflow-y-auto bg-slate-50 dark:bg-slate-950">
        
        {/* DASHBOARD INDICADORES CLÍNICOS */}
        {currentTab === 'dashboard' && (
          <div className="animate-fadeIn">
            <header className="mb-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <h2 className="text-3xl font-display font-bold">Indicadores de Desempenho</h2>
                <p className="text-sm text-slate-400 font-bold uppercase tracking-widest mt-1">Dados Clínicos da UTI Pediátrica</p>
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

        {/* GESTÃO DE USUÁRIOS E APROVAÇÕES */}
        {currentTab === 'usuarios' && (
          <div className="animate-fadeIn">
            <UserManagementView 
              users={profiles} 
              onUpdateRole={async (id, role) => { await updateUserRole(id, role); loadData(); }} 
              onApprove={async (id) => { await approveUser(id); loadData(); }} 
            />
          </div>
        )}
        
        {/* MURAL DE AVISOS INTERATIVO */}
        {currentTab === 'mural' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 animate-fadeIn">
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm h-fit">
              <h3 className="font-bold text-lg mb-6 text-indigo-600 flex items-center gap-2"><i className="fas fa-plus-circle"></i> Novo Aviso</h3>
              <form onSubmit={handleCreateAnnouncement} className="space-y-4">
                <input value={muralTitle} onChange={e => setMuralTitle(e.target.value)} placeholder="Título do Aviso" className="w-full bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl text-sm border-none outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white" />
                <textarea value={muralMsg} onChange={e => setMuralMsg(e.target.value)} placeholder="Mensagem detalhada para a equipe..." rows={4} className="w-full bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl text-sm border-none outline-none focus:ring-2 focus:ring-indigo-500 resize-none dark:text-white" />
                <div className="flex gap-2">
                   {['baixa', 'media', 'alta'].map(p => (
                     <button key={p} type="button" onClick={() => setMuralPrio(p)} className={`flex-1 py-2 rounded-xl text-[10px] font-black uppercase border transition-all ${muralPrio === p ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 dark:bg-slate-800 text-slate-400 border-transparent'}`}>{p}</button>
                   ))}
                </div>
                <button type="submit" className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold uppercase text-xs shadow-lg hover:bg-indigo-700 transition-all">Publicar no Mural</button>
              </form>
            </div>
            <div className="lg:col-span-2 space-y-4">
               <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2 mb-4">Avisos Ativos</h3>
               {announcements.map(a => (
                 <div key={a.id} className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm flex justify-between items-start group hover:border-indigo-200 transition-all">
                    <div className="flex gap-4">
                       <div className={`w-1 h-12 rounded-full ${a.prioridade === 'alta' ? 'bg-rose-500' : a.prioridade === 'media' ? 'bg-amber-500' : 'bg-blue-500'}`}></div>
                       <div>
                          <h4 className="font-bold dark:text-white">{a.titulo}</h4>
                          <p className="text-xs text-slate-500 mt-1 leading-relaxed">{a.mensagem}</p>
                          <p className="text-[10px] font-bold text-slate-400 uppercase mt-2">{a.data}</p>
                       </div>
                    </div>
                    <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                       <button onClick={async () => { await toggleAnnouncementStatus(a.id, a.ativo); loadData(); }} className={`w-8 h-8 rounded-lg bg-slate-50 dark:bg-slate-800 transition-all ${a.ativo ? 'text-slate-400 hover:text-amber-500' : 'text-amber-500 hover:text-slate-400'}`} title={a.ativo ? 'Desativar' : 'Ativar'}><i className={`fas ${a.ativo ? 'fa-eye-slash' : 'fa-eye'}`}></i></button>
                       <button onClick={async () => { if(confirm("Deseja realmente excluir este aviso?")) { await deleteAnnouncement(a.id); loadData(); } }} className="w-8 h-8 rounded-lg bg-rose-50 dark:bg-rose-900/20 text-rose-500 hover:bg-rose-100"><i className="fas fa-trash"></i></button>
                    </div>
                 </div>
               ))}
               {announcements.length === 0 && <p className="text-center py-10 text-slate-300 italic">Nenhum aviso no mural.</p>}
            </div>
          </div>
        )}

        {/* ESCALA GLOBAL - MODIFICADA DIA/NOITE */}
        {currentTab === 'roster' && (
          <div className="space-y-8 animate-fadeIn">
            <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
               <div>
                  <h2 className="text-3xl font-display font-bold">Gestão de Escala</h2>
                  <p className="text-sm text-slate-400 font-bold uppercase tracking-widest mt-1">Plantões de 12h: DIA (07-19h) e NOITE (19-07h)</p>
               </div>
               <div className="flex items-center gap-4">
                  <div className="flex items-center gap-3 bg-white dark:bg-slate-900 p-2 rounded-2xl border">
                    <button onClick={() => setCurrentMonth(prev => prev === 0 ? 11 : prev - 1)} className="w-10 h-10 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800"><i className="fas fa-chevron-left"></i></button>
                    <h3 className="text-xs font-black uppercase tracking-widest min-w-[140px] text-center">{monthName(currentMonth)} {currentYear}</h3>
                    <button onClick={() => setCurrentMonth(prev => prev === 11 ? 0 : prev + 1)} className="w-10 h-10 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800"><i className="fas fa-chevron-right"></i></button>
                  </div>
                  <button onClick={handleSaveRoster} disabled={isSavingRoster} className="px-8 py-3 bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg hover:bg-indigo-700 transition-all flex items-center gap-2">
                     {isSavingRoster ? <i className="fas fa-circle-notch fa-spin"></i> : <i className="fas fa-save"></i>} Salvar Escala
                  </button>
               </div>
            </header>

            <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
               <div className="overflow-x-auto">
                 <table className="w-full border-collapse">
                    <thead>
                       <tr className="bg-slate-50 dark:bg-slate-950 text-[10px] font-black uppercase text-slate-400 border-b dark:border-slate-800">
                          <th className="p-4 border-r dark:border-slate-800 w-16">Dia</th>
                          <th className="p-4 border-r dark:border-slate-800 text-amber-500">DIA (07h - 19h)</th>
                          <th className="p-4 text-purple-500">NOITE (19h - 07h)</th>
                       </tr>
                    </thead>
                    <tbody className="divide-y dark:divide-slate-800">
                       {Array.from({ length: daysInMonth }).map((_, i) => {
                          const day = i + 1;
                          const dateStr = `${day.toString().padStart(2, '0')}/${(currentMonth + 1).toString().padStart(2, '0')}`;
                          return (
                            <tr key={day} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                               <td className="p-4 border-r dark:border-slate-800 text-center font-black text-slate-300">{day}</td>
                               {(['Dia', 'Noite'] as const).map(p => {
                                  const shift = roster.find(s => s.date === dateStr && s.period === p);
                                  return (
                                    <td key={p} onClick={() => setActiveSlot({ date: dateStr, period: p })} className="p-4 border-r last:border-r-0 dark:border-slate-800 min-w-[300px] cursor-pointer group">
                                       <div className="flex flex-wrap gap-1.5 items-center">
                                          {shift?.staff.map(name => (
                                            <span key={name} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-800 border dark:border-slate-700 rounded-lg text-xs font-bold shadow-sm animate-fadeIn">
                                              {name.split(' ')[0]}
                                              <i className="fas fa-times text-[10px] text-slate-300 hover:text-rose-500 cursor-pointer ml-1"></i>
                                            </span>
                                          ))}
                                          <div className="w-10 h-10 rounded-lg border-2 border-dashed border-slate-100 dark:border-slate-800 flex items-center justify-center text-slate-200 group-hover:border-indigo-200 group-hover:text-indigo-300 transition-all"><i className="fas fa-plus"></i></div>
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
            </div>
          </div>
        )}

        {/* BIBLIOTECA ADMINISTRATIVA */}
        {currentTab === 'biblioteca' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-fadeIn">
             <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm h-fit">
                <h3 className="font-bold text-lg mb-6 flex items-center gap-2"><i className="fas fa-cloud-upload-alt text-indigo-500"></i> Upload de Arquivo</h3>
                <div className="space-y-5">
                   <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Categoria</label>
                      <div className="flex gap-2">
                        <button onClick={() => setUploadCategory('protocolo')} className={`flex-1 py-3 rounded-xl text-xs font-bold uppercase border transition-all ${uploadCategory === 'protocolo' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 dark:bg-slate-800 text-slate-400 border-transparent'}`}>Protocolo</button>
                        <button onClick={() => setUploadCategory('estudo')} className={`flex-1 py-3 rounded-xl text-xs font-bold uppercase border transition-all ${uploadCategory === 'estudo' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 dark:bg-slate-800 text-slate-400 border-transparent'}`}>Estudo</button>
                      </div>
                   </div>
                   <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Pasta / Grupo</label>
                      <input placeholder="Ex: Ventilação Mecânica" value={uploadFolder} onChange={e => setUploadFolder(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-100 p-4 rounded-2xl text-sm dark:text-white" />
                   </div>
                   <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Arquivo PDF</label>
                      <input type="file" ref={fileInputRef} accept=".pdf" onChange={handleFileUpload} className="hidden" />
                      <button onClick={() => fileInputRef.current?.click()} disabled={isUploading} className="w-full py-10 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-[2rem] flex flex-col items-center justify-center gap-3 text-slate-400 hover:border-indigo-400 hover:bg-indigo-50/30 transition-all">
                         {isUploading ? <i className="fas fa-circle-notch fa-spin text-2xl text-indigo-500"></i> : <i className="fas fa-file-pdf text-3xl"></i>}
                         <span className="text-xs font-bold uppercase tracking-widest">{isUploading ? 'Enviando...' : 'Clique para selecionar PDF'}</span>
                      </button>
                   </div>
                </div>
             </div>
             <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 shadow-sm">
                <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-6">Documentos na Nuvem</h3>
                <div className="overflow-x-auto">
                   <table className="w-full text-left">
                      <thead>
                         <tr className="text-[9px] font-black text-slate-400 uppercase border-b pb-4">
                            <th className="pb-4">Arquivo / Pasta</th>
                            <th className="pb-4">Tipo</th>
                            <th className="pb-4 text-right">Ações</th>
                         </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                         {documents.map(doc => (
                            <tr key={doc.id} className="group">
                               <td className="py-4">
                                  <div className="flex items-center gap-3">
                                     <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-900/20 text-rose-500 flex items-center justify-center"><i className="fas fa-file-pdf"></i></div>
                                     <div>
                                       <p className="text-sm font-bold dark:text-white leading-tight">{doc.title}</p>
                                       <p className="text-[10px] text-slate-400 uppercase font-black">{doc.folder_name}</p>
                                     </div>
                                  </div>
                               </td>
                               <td className="py-4"><span className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider ${doc.category === 'protocolo' ? 'bg-purple-100 text-purple-600' : 'bg-blue-100 text-blue-600'}`}>{doc.category}</span></td>
                               <td className="py-4 text-right"><button onClick={() => { if(confirm("Excluir permanentemente?")) deleteDocument(doc.id, doc.file_path).then(loadData); }} className="w-8 h-8 rounded-lg text-slate-300 hover:text-rose-500 transition-colors"><i className="fas fa-trash-alt"></i></button></td>
                            </tr>
                         ))}
                      </tbody>
                   </table>
                </div>
             </div>
          </div>
        )}

        {/* AJUSTES DO SISTEMA - RESTAURAÇÃO COMPLETA */}
        {currentTab === 'ajustes' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 animate-fadeIn">
             {/* CATÁLOGO DE EQUIPE */}
             <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col">
                <header className="mb-8">
                   <h3 className="font-bold text-lg flex items-center gap-2 text-indigo-600"><i className="fas fa-user-md"></i> Catálogo de Profissionais</h3>
                   <p className="text-xs text-slate-400 font-medium">Equipe que aparece nos seletores de Evolução (SBAR)</p>
                </header>
                
                <div className="flex gap-2 mb-8 bg-slate-50 dark:bg-slate-950 p-2 rounded-2xl">
                   <input id="newStaffName" placeholder="Nome Completo..." className="flex-1 bg-white dark:bg-slate-900 p-4 rounded-xl text-sm border-none outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white" />
                   <select id="newStaffType" className="bg-white dark:bg-slate-900 p-4 rounded-xl text-sm font-bold border-none outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white">
                      <option value="medico">Médico</option>
                      <option value="enfermeiro">Enfermeiro</option>
                   </select>
                   <button onClick={async () => { 
                      const n = (document.getElementById('newStaffName') as HTMLInputElement).value;
                      const t = (document.getElementById('newStaffType') as HTMLSelectElement).value;
                      if(n) { await addStaffToCatalog(n, t as any); loadData(); (document.getElementById('newStaffName') as HTMLInputElement).value = ''; }
                   }} className="px-6 bg-indigo-600 text-white rounded-xl font-bold uppercase text-[10px] shadow-md hover:bg-indigo-700 transition-all">Add</button>
                </div>

                <div className="space-y-2 flex-1 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                   {staffCatalog.map(s => (
                     <div key={s.id} className="flex justify-between items-center p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-transparent hover:border-slate-200 transition-all group">
                        <div className="flex items-center gap-3">
                           <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${s.type === 'medico' ? 'bg-blue-100 text-blue-600' : 'bg-emerald-100 text-emerald-600'}`}>
                             {s.type === 'medico' ? 'M' : 'E'}
                           </div>
                           <div>
                             <span className="text-sm font-bold dark:text-white">{s.name}</span>
                             <span className="ml-2 text-[8px] font-black uppercase text-slate-400">{s.type}</span>
                           </div>
                        </div>
                        <button onClick={async () => { if(confirm("Remover profissional?")) { await removeStaffFromCatalog(s.id); loadData(); } }} className="w-8 h-8 rounded-lg text-slate-300 hover:bg-rose-50 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-all"><i className="fas fa-times"></i></button>
                     </div>
                   ))}
                   {staffCatalog.length === 0 && <p className="text-center py-10 text-slate-300 italic">Catálogo vazio.</p>}
                </div>
             </div>

             {/* BANCO DE CONDUTAS */}
             <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col">
                <header className="mb-8">
                   <h3 className="font-bold text-lg flex items-center gap-2 text-emerald-600"><i className="fas fa-clipboard-check"></i> Banco de Condutas</h3>
                   <p className="text-xs text-slate-400 font-medium">Frases padronizadas para agilizar as evoluções</p>
                </header>
                
                <div className="flex gap-2 mb-8 bg-slate-50 dark:bg-slate-950 p-2 rounded-2xl">
                   <input id="newCondName" placeholder="Nova conduta padronizada..." className="flex-1 bg-white dark:bg-slate-900 p-4 rounded-xl text-sm border-none outline-none focus:ring-2 focus:ring-emerald-500 dark:text-white" />
                   <select id="newCondType" className="bg-white dark:bg-slate-900 p-4 rounded-xl text-sm font-bold border-none outline-none focus:ring-2 focus:ring-emerald-500 dark:text-white">
                      <option value="motora">Motora</option>
                      <option value="respiratoria">Respiratória</option>
                   </select>
                   <button onClick={async () => {
                      const n = (document.getElementById('newCondName') as HTMLInputElement).value;
                      const t = (document.getElementById('newCondType') as HTMLSelectElement).value;
                      if(n) { await addConduct(n, t as any); loadData(); (document.getElementById('newCondName') as HTMLInputElement).value = ''; }
                   }} className="px-6 bg-emerald-600 text-white rounded-xl font-bold uppercase text-[10px] shadow-md hover:bg-emerald-700 transition-all">Add</button>
                </div>

                <div className="space-y-2 flex-1 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                   {conductsList.map(c => (
                     <div key={c.id} className="flex justify-between items-center p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-transparent hover:border-slate-200 transition-all group">
                        <div className="flex items-center gap-3">
                           <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-[8px] font-black uppercase ${c.type === 'motora' ? 'bg-indigo-100 text-indigo-600' : 'bg-cyan-100 text-cyan-600'}`}>
                             {c.type === 'motora' ? 'MOT' : 'RES'}
                           </div>
                           <span className="text-sm font-bold dark:text-white">{c.name}</span>
                        </div>
                        <button onClick={async () => { if(confirm("Excluir frase?")) { await deleteConduct(c.id); loadData(); } }} className="w-8 h-8 rounded-lg text-slate-300 hover:bg-rose-50 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-all"><i className="fas fa-times"></i></button>
                     </div>
                   ))}
                   {conductsList.length === 0 && <p className="text-center py-10 text-slate-300 italic">Nenhuma conduta cadastrada.</p>}
                </div>
             </div>
          </div>
        )}

      </main>

      {/* MODAL DE ATRIBUIÇÃO DE EQUIPE (ESCALA) */}
      {activeSlot && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
           <div className="bg-white dark:bg-slate-800 w-full max-w-md rounded-[2.5rem] p-8 shadow-2xl border border-white/20">
              <div className="flex justify-between items-center mb-6">
                 <div>
                    <h3 className="font-bold text-xl dark:text-white leading-tight">{activeSlot.date} - {activeSlot.period.toUpperCase()}</h3>
                    <p className="text-xs text-slate-400 font-medium">Selecione os membros da equipe para este turno</p>
                 </div>
                 <button onClick={() => setActiveSlot(null)} className="w-10 h-10 rounded-full bg-slate-50 dark:bg-slate-900 flex items-center justify-center text-slate-400 hover:text-rose-500 transition-colors">
                    <i className="fas fa-times"></i>
                 </button>
              </div>
              
              <div className="relative mb-6">
                <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-sm"></i>
                <input value={modalSearch} onChange={e => setModalSearch(e.target.value)} placeholder="Pesquisar profissional..." className="w-full pl-12 pr-4 py-4 bg-slate-50 dark:bg-slate-950 rounded-2xl text-sm outline-none border-none ring-2 ring-transparent focus:ring-indigo-500 dark:text-white transition-all" />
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
                         className={`w-full p-4 rounded-2xl border-2 flex items-center justify-between transition-all ${isSelected ? 'bg-indigo-50 border-indigo-500 text-indigo-600' : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-700 text-slate-500 hover:border-indigo-200'}`}
                       >
                          <div className="flex items-center gap-3">
                             <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[10px] font-bold uppercase">
                                {u.avatar_url ? <img src={u.avatar_url} className="w-full h-full rounded-full object-cover" /> : u.full_name.substring(0,2)}
                             </div>
                             <span className="font-bold text-sm">{u.full_name}</span>
                          </div>
                          <i className={`fas ${isSelected ? 'fa-check-circle text-indigo-500' : 'fa-plus opacity-20'}`}></i>
                       </button>
                     )
                   })}
              </div>
              
              <div className="mt-8 flex gap-3">
                <button onClick={() => setActiveSlot(null)} className="flex-1 py-4 bg-slate-900 text-white rounded-2xl font-bold uppercase text-xs shadow-lg hover:bg-slate-800 transition-all">
                  Concluir Atribuição
                </button>
              </div>
           </div>
        </div>
      )}

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 5px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 10px; }
        .dark .custom-scrollbar::-webkit-scrollbar-thumb { background: #334155; }
      `}</style>
    </div>
  );
};

export default AdminDashboard;
