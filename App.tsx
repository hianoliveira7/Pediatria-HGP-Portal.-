
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { fetchAnnouncements, fetchUserProfile, fetchMyPendingTasks, markTaskAsRead } from './services/api.ts';
import { Announcement, ResourceItem, UserProfile, UserTask } from './types.ts';
import { supabase } from './lib/supabase.ts';
import QuickActionCard from './components/QuickActionCard.tsx';
import AnnouncementsModal from './components/AnnouncementsModal.tsx';
import UserProfileModal from './components/UserProfileModal.tsx';
import SendPendencyModal from './components/SendPendencyModal.tsx';
import FisioBot from './components/FisioBot.tsx';
import SearchBar from './components/SearchBar.tsx';
import AdmissionsView from './components/AdmissionsView.tsx';
import MonitoringView from './components/MonitoringView.tsx';
import EvolutionView from './components/EvolutionView.tsx';
import LoginScreen from './components/LoginScreen.tsx';
import AdminDashboard from './components/AdminDashboard.tsx';
import UserRosterView from './components/UserRosterView.tsx';
import CalculatorsView from './components/CalculatorsView.tsx';
import HacorCalculatorView from './components/HacorCalculatorView.tsx';
import DocumentLibraryView from './components/DocumentLibraryView.tsx';
import { MAIN_TOOLS, PROTOCOLS, QUICK_LINKS, EVOLUTION_LINKS, STATION_LINKS, ATTENDANCE_LINKS } from './constants.tsx';

type Category = 'tudo' | 'rotina' | 'diretrizes' | 'sistemas' | 'gestao';
type ViewType = 'home' | 'admissions' | 'monitoring' | 'admin' | 'roster' | 'evolution_a' | 'evolution_b' | 'calculators' | 'hacor' | 'protocols' | 'studies';

const App: React.FC = () => {
  const [darkMode, setDarkMode] = useState<boolean>(() => localStorage.getItem('theme') === 'dark');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userRole, setUserRole] = useState<'admin' | 'user'>('user');
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isPendencyModalOpen, setIsPendencyModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [greeting, setGreeting] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [currentDate, setCurrentDate] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [activeView, setActiveView] = useState<ViewType>('home');
  const [activeCategory, setActiveCategory] = useState<Category>('tudo');
  
  const [instantAviso, setInstantAviso] = useState<Announcement | null>(null);
  const [receivedTask, setReceivedTask] = useState<UserTask | null>(null);

  const validateAndFetchProfile = async (userId: string) => {
    try {
      const profile = await fetchUserProfile(userId);
      if (!profile) { 
        await supabase.auth.signOut(); 
        setIsLoggedIn(false); 
        return; 
      }
      const role = (profile.role || 'user').toLowerCase();
      const isApproved = profile.is_approved === true || role === 'admin';
      if (!isApproved) { 
        await supabase.auth.signOut(); 
        setIsLoggedIn(false); 
        alert("Sua conta ainda não foi liberada."); 
        return; 
      }
      setCurrentUser(profile as UserProfile);
      setUserRole(role === 'admin' ? 'admin' : 'user');
      setIsLoggedIn(true);

      const tasks = await fetchMyPendingTasks(userId);
      if (tasks.length > 0) {
        setReceivedTask(tasks[0]);
      }
    } catch (err) { 
      setIsLoggedIn(false); 
    }
  };

  const handleMarkTaskRead = async () => {
    if (receivedTask) {
      await markTaskAsRead(receivedTask.id);
      setReceivedTask(null);
    }
  };

  const handleMarkAvisoRead = () => {
    if (instantAviso) {
      localStorage.setItem(`lastSeenAviso_${currentUser?.id}`, String(instantAviso.id));
      setInstantAviso(null);
    }
  };

  const isProfileIncomplete = useMemo(() => {
    if (!isLoggedIn || !currentUser) return false;
    return !currentUser.professional_register || !currentUser.phone || !currentUser.avatar_url || !currentUser.specialty;
  }, [isLoggedIn, currentUser]);

  useEffect(() => {
    const handleInitialSession = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) {
          await supabase.auth.signOut();
          setIsLoggedIn(false);
          return;
        }
        if (session) {
          validateAndFetchProfile(session.user.id);
        } else {
          setIsLoggedIn(false);
        }
      } catch (err) {
        setIsLoggedIn(false);
      }
    };
    handleInitialSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_IN' && session) {
        validateAndFetchProfile(session.user.id);
      } else if (event === 'SIGNED_OUT') {
        setIsLoggedIn(false);
        setCurrentUser(null);
        setUserRole('user');
        setActiveView('home');
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!isLoggedIn) return;
    const loadAnnouncements = async (showLoading = true) => {
      if (showLoading) setLoading(true);
      try {
        const data = await fetchAnnouncements();
        setAnnouncements(data);
        
        // Lógica de visualização: se houver avisos ativos e o mais recente não foi visto
        const activeOnly = data.filter(a => a.ativo !== false);
        if (activeOnly.length > 0) {
          const latest = activeOnly[0];
          const lastSeenId = localStorage.getItem(`lastSeenAviso_${currentUser?.id}`);
          if (String(latest.id) !== lastSeenId) {
            setInstantAviso(latest);
          }
        }
      } catch (err) {
        console.error("Erro ao carregar mural:", err);
      } finally {
        if (showLoading) setLoading(false);
      }
    };
    loadAnnouncements();

    // Inscrição em tempo real para novos avisos
    const channel = supabase
      .channel('schema-db-changes')
      .on(
        'postgres_changes',
        { event: 'INSERT', table: 'announcements', schema: 'public' },
        (payload) => {
          const newAviso = {
            id: payload.new.id,
            titulo: payload.new.title,
            mensagem: payload.new.message,
            prioridade: payload.new.priority,
            ativo: payload.new.active,
            data: new Date(payload.new.created_at).toLocaleDateString('pt-BR')
          } as Announcement;
          
          if (newAviso.ativo !== false) {
            setInstantAviso(newAviso);
            setAnnouncements(prev => [newAviso, ...prev]);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [isLoggedIn, currentUser?.id]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const hour = now.getHours();
      setGreeting(hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite');
      setCurrentDate(now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }));
    };
    updateTime();
    const timer = setInterval(updateTime, 60000);
    return () => clearInterval(timer);
  }, []);

  const allResources = useMemo(() => [
    ...MAIN_TOOLS.map(t => ({ ...t, catType: 'gestao' as Category })),
    ...PROTOCOLS.map(t => ({ ...t, catType: 'diretrizes' as Category })),
    ...QUICK_LINKS.map(t => ({ ...t, catType: 'sistemas' as Category })),
    ...EVOLUTION_LINKS.map(t => ({ ...t, catType: 'rotina' as Category })),
    ...ATTENDANCE_LINKS.map(t => ({ ...t, catType: 'rotina' as Category }))
  ], []);

  const filteredResources = useMemo(() => {
    let items = allResources;
    if (activeCategory !== 'tudo') items = items.filter(item => item.catType === activeCategory);
    if (searchTerm) items = items.filter(item => item.title.toLowerCase().includes(searchTerm.toLowerCase()));
    return items;
  }, [allResources, activeCategory, searchTerm]);

  const handleCardClick = (title: string, e: React.MouseEvent) => {
    if (title === "Admissões") { e.preventDefault(); setActiveView('admissions'); }
    else if (title === "Monitorizações") { e.preventDefault(); setActiveView('monitoring'); }
    else if (title === "Escala") { e.preventDefault(); setActiveView('roster'); }
    else if (title === "Posto A") { e.preventDefault(); setActiveView('evolution_a'); }
    else if (title === "Posto B") { e.preventDefault(); setActiveView('evolution_b'); }
    else if (title === "Calc. VM") { e.preventDefault(); setActiveView('calculators'); }
    else if (title === "HACOR") { e.preventDefault(); setActiveView('hacor'); }
    else if (title === "Protocolos") { e.preventDefault(); setActiveView('protocols'); }
    else if (title === "Estudos") { e.preventDefault(); setActiveView('studies'); }
    else if (title === "Pendências") { e.preventDefault(); setIsPendencyModalOpen(true); }
  };

  if (!isLoggedIn) return <LoginScreen onLogin={() => {}} />;
  if (activeView === 'admin' && userRole === 'admin') return <AdminDashboard currentUser={currentUser} onBack={() => setActiveView('home')} onLogout={() => supabase.auth.signOut()} darkMode={darkMode} setDarkMode={setDarkMode} />;

  const navItemClass = (view: ViewType) => `w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all font-bold text-sm ${activeView === view ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'}`;

  return (
    <div className="h-screen bg-slate-50 dark:bg-[#0B1120] transition-colors duration-300 flex overflow-hidden font-sans">
      {sidebarOpen && <div className="fixed inset-0 bg-slate-900/60 z-40 lg:hidden backdrop-blur-md" onClick={() => setSidebarOpen(false)} />}
      
      <aside className={`fixed lg:relative z-50 h-[calc(100vh-2rem)] my-4 ml-4 w-72 bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl rounded-[2rem] border border-slate-200 dark:border-slate-700 shadow-xl transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-[110%] lg:translate-x-0'} flex flex-col`}>
        <div className="h-24 flex items-center px-8 cursor-pointer" onClick={() => { setActiveView('home'); setSidebarOpen(false); }}>
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center text-lg shadow-lg"><i className="fas fa-heartbeat"></i></div>
            <div className="ml-3">
              <h1 className="font-display font-bold text-lg text-slate-800 dark:text-white leading-none">Portal UTI</h1>
              <p className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold uppercase tracking-widest mt-1">Pediátrica HGP</p>
            </div>
        </div>

        <div className="flex-1 overflow-y-auto py-2 px-6 space-y-6">
          <div className="space-y-1">
             <button onClick={() => { setActiveView('home'); setSidebarOpen(false); }} className={navItemClass('home')}><i className="fas fa-home w-5 text-indigo-500 dark:text-indigo-400"></i> Início</button>
             <button onClick={() => setActiveView('admissions')} className={navItemClass('admissions')}><i className="fas fa-baby-carriage w-5 text-indigo-500 dark:text-indigo-400"></i> Admissão</button>
             <button onClick={() => setActiveView('monitoring')} className={navItemClass('monitoring')}><i className="fas fa-heartbeat w-5 text-indigo-500 dark:text-indigo-400"></i> Monitorização</button>
             <button onClick={() => setActiveView('calculators')} className={navItemClass('calculators')}><i className="fas fa-calculator w-5 text-indigo-500 dark:text-indigo-400"></i> Calculadoras</button>
             <button onClick={() => setActiveView('hacor')} className={navItemClass('hacor')}><i className="fas fa-lungs w-5 text-indigo-500 dark:text-indigo-400"></i> HACOR</button>
             <button onClick={() => setActiveView('roster')} className={navItemClass('roster')}><i className="fas fa-calendar-alt w-5 text-indigo-500 dark:text-indigo-400"></i> Minha Escala</button>
          </div>

          <div className="space-y-1">
            <h3 className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest px-4 mb-2">Evoluções</h3>
            <button onClick={() => setActiveView('evolution_a')} className={navItemClass('evolution_a')}><i className="fas fa-notes-medical w-5 text-amber-500"></i> Posto A</button>
            <button onClick={() => setActiveView('evolution_b')} className={navItemClass('evolution_b')}><i className="fas fa-notes-medical w-5 text-purple-500"></i> Posto B</button>
          </div>

          <div className="space-y-1">
            <h3 className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest px-4 mb-2">Biblioteca</h3>
            <button onClick={() => setActiveView('protocols')} className={navItemClass('protocols')}><i className="fas fa-book-medical w-5 text-indigo-500 dark:text-indigo-400"></i> Protocolos</button>
            <button onClick={() => setActiveView('studies')} className={navItemClass('studies')}><i className="fas fa-graduation-cap w-5 text-indigo-500 dark:text-indigo-400"></i> Estudos</button>
          </div>

          {userRole === 'admin' && (
            <div className="space-y-1">
              <h3 className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest px-4 mb-2">Administração</h3>
              <button onClick={() => setActiveView('admin')} className={navItemClass('admin')}><i className="fas fa-user-shield w-5 text-indigo-600 dark:text-indigo-500"></i> Painel Admin</button>
            </div>
          )}
        </div>

        <div className="p-6 mt-auto">
            <button onClick={() => supabase.auth.signOut()} className="w-full py-3 rounded-xl bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 font-bold text-xs uppercase tracking-widest hover:bg-rose-100 transition-all flex items-center justify-center gap-2"><i className="fas fa-sign-out-alt"></i> Sair</button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col h-screen overflow-hidden relative">
        <header className="h-20 flex items-center justify-between px-8 bg-white/40 dark:bg-slate-900/40 backdrop-blur-xl border-b border-slate-200/50 dark:border-slate-700/50 z-30">
          <div className="flex items-center gap-6">
             <button onClick={() => setSidebarOpen(true)} className="lg:hidden w-10 h-10 bg-white dark:bg-slate-800 rounded-xl shadow-sm flex items-center justify-center text-slate-500 dark:text-slate-400"><i className="fas fa-bars"></i></button>
             <span className="hidden md:block text-slate-500 dark:text-slate-300 font-bold text-xs uppercase tracking-widest"><i className="far fa-calendar-alt text-indigo-500 mr-2"></i> {currentDate}</span>
          </div>
          <div className="flex items-center gap-3">
             <button onClick={() => setIsModalOpen(true)} className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-indigo-500 flex items-center justify-center border border-slate-100 dark:border-slate-700 transition-colors shadow-sm"><i className="fas fa-bullhorn"></i></button>
             <button onClick={() => setDarkMode(!darkMode)} className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-indigo-500 flex items-center justify-center border border-slate-100 dark:border-slate-700 transition-colors shadow-sm">{darkMode ? <i className="fas fa-sun"></i> : <i className="fas fa-moon"></i>}</button>
             <button onClick={() => setIsProfileModalOpen(true)} className="flex items-center gap-4 ml-2 hover:bg-white/50 dark:hover:bg-slate-800/50 p-2 pr-4 rounded-3xl transition-all group">
                <div className="text-right hidden sm:block">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors leading-tight">{currentUser?.full_name?.split(' ')[0] || 'Profissional'}</p>
                    <p className="text-[9px] text-indigo-600 dark:text-indigo-400 font-black uppercase tracking-tighter">{userRole === 'admin' ? 'Admin' : 'Fisioterapeuta'}</p>
                </div>
                <div className="w-14 h-14 rounded-2xl bg-indigo-600 flex items-center justify-center text-white shadow-xl text-lg font-black uppercase overflow-hidden border-4 border-white dark:border-slate-800 group-hover:border-indigo-500 group-hover:scale-105 transition-all">
                   {currentUser?.avatar_url ? <img src={currentUser.avatar_url} className="w-full h-full object-cover" /> : (currentUser?.full_name?.substring(0,2) || 'US')}
                </div>
             </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-4 sm:px-8 lg:px-12 pt-6 pb-6">
            <div className="max-w-7xl mx-auto flex flex-col min-h-full">
                <div className="flex-1">
                  {activeView === 'admissions' ? <AdmissionsView currentUser={currentUser} onBack={() => setActiveView('home')} userRole={userRole} /> :
                   activeView === 'monitoring' ? <MonitoringView onBack={() => setActiveView('home')} userRole={userRole} /> :
                   activeView === 'roster' ? <UserRosterView userName={currentUser?.full_name || ''} onBack={() => setActiveView('home')} userRole={userRole} /> :
                   activeView === 'calculators' ? <CalculatorsView onBack={() => setActiveView('home')} /> :
                   activeView === 'hacor' ? <HacorCalculatorView onBack={() => setActiveView('home')} /> :
                   activeView === 'protocols' ? <DocumentLibraryView category="protocolo" onBack={() => setActiveView('home')} /> :
                   activeView === 'studies' ? <DocumentLibraryView category="estudo" onBack={() => setActiveView('home')} /> :
                   (activeView === 'evolution_a' || activeView === 'evolution_b') ? <EvolutionView posto={activeView === 'evolution_a' ? 'A' : 'B'} onBack={() => setActiveView('home')} userRole={userRole} /> :
                    <div className="space-y-8 animate-fadeIn">
                      <div className="relative mt-4">
                          <div className="relative rounded-[2.5rem] p-10 overflow-hidden border border-white/40 dark:border-slate-700 shadow-xl bg-gradient-to-br from-slate-900 via-indigo-900 to-slate-800">
                              <div className="relative z-10 flex flex-col md:flex-row items-center gap-16">
                                  <div className="flex-1 text-white text-center md:text-left">
                                       <h2 className="text-4xl md:text-5xl font-display font-bold mb-4 leading-tight">Central de <br/><span className="text-indigo-400">Atendimento</span></h2>
                                       <p className="text-slate-300 dark:text-slate-200 text-base mb-10 max-w-md mx-auto md:mx-0 font-medium opacity-90">Gestão e suporte assistencial para a fisioterapia pediátrica do HGP.</p>
                                       
                                       <div className="flex flex-wrap gap-4 justify-center md:justify-start">
                                          <button 
                                            onClick={() => setActiveView('admissions')}
                                            className="px-8 py-4 bg-indigo-500 hover:bg-indigo-600 text-white rounded-2xl font-bold text-sm transition-all shadow-lg flex items-center gap-3 active:scale-95"
                                          >
                                            <i className="fas fa-baby-carriage"></i> Nova Admissão
                                          </button>
                                          <button 
                                            onClick={() => setIsPendencyModalOpen(true)}
                                            className="px-8 py-4 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-2xl font-bold text-sm transition-all backdrop-blur-md flex items-center gap-3 active:scale-95"
                                          >
                                            <i className="fas fa-hand-holding-medical"></i> Criar Pendência
                                          </button>
                                       </div>
                                  </div>
                                  <div className="hidden md:block pr-12 w-[300px]"><FisioBot greeting={greeting} inHero={true} bubblePosition="left" /></div>
                              </div>
                          </div>
                      </div>
                      
                      <div className="-mt-12 relative z-10 space-y-6">
                          <SearchBar value={searchTerm} onChange={setSearchTerm} />
                          <div className="flex items-center justify-center">
                            <div className="inline-flex flex-wrap items-center justify-center p-1.5 bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl border border-slate-200 dark:border-slate-700 rounded-3xl shadow-lg gap-1">
                              {['tudo', 'rotina', 'diretrizes', 'sistemas', 'gestao'].map((cat) => (
                                <button key={cat} onClick={() => setActiveCategory(cat as any)} className={`px-6 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-wider transition-all ${activeCategory === cat ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'}`}>{cat}</button>
                              ))}
                            </div>
                          </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                          {filteredResources.map((item, idx) => (
                              <QuickActionCard key={idx} item={item} onClick={(e) => handleCardClick(item.title, e)} />
                          ))}
                      </div>
                    </div>
                  }
                </div>
            </div>
        </div>
      </main>

      {receivedTask && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
            <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-10 max-w-lg w-full shadow-2xl border-4 border-indigo-600 relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-2 bg-indigo-600"></div>
                <div className="flex justify-between items-start mb-6">
                    <div className="w-16 h-16 rounded-2xl bg-indigo-100 dark:bg-indigo-900/40 flex items-center justify-center text-indigo-600 dark:text-indigo-400 text-3xl shadow-inner">
                        <i className="fas fa-hand-holding-medical"></i>
                    </div>
                    <button onClick={handleMarkTaskRead} className="text-slate-400 hover:text-rose-500 transition-colors">
                        <i className="fas fa-times text-xl"></i>
                    </button>
                </div>
                <h3 className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-[0.2em] mb-1">Pendência Direcionada para Você</h3>
                
                {receivedTask.patient_name && (
                   <div className="mb-4 inline-flex items-center gap-2 px-4 py-2 bg-indigo-50 dark:bg-indigo-900/40 border border-indigo-100 dark:border-indigo-800 rounded-xl">
                      <i className="fas fa-user-injured text-indigo-600 dark:text-indigo-400 text-xs"></i>
                      <span className="text-xs font-black text-indigo-700 dark:text-indigo-100 uppercase tracking-tight font-sans">Paciente: {receivedTask.patient_name}</span>
                   </div>
                )}

                <h2 className="text-2xl font-display font-bold text-slate-800 dark:text-white mb-6">De: {receivedTask.sender_name}</h2>
                
                <div className="bg-slate-50 dark:bg-slate-950 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 mb-8">
                    <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed font-bold italic font-sans">"{receivedTask.message}"</p>
                    <p className="text-[9px] text-slate-500 dark:text-slate-400 font-bold uppercase mt-4">Enviado em: {new Date(receivedTask.created_at).toLocaleString('pt-BR')}</p>
                </div>
                <button onClick={handleMarkTaskRead} className="w-full py-5 bg-indigo-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl hover:bg-indigo-700 transition-all active:scale-95">Recebido / Entendido</button>
            </div>
        </div>
      )}

      {instantAviso && (
        <div className="fixed top-6 right-6 z-[110] w-full max-w-sm animate-fadeIn">
            <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 shadow-2xl border border-white/20 relative overflow-hidden ring-4 ring-indigo-600/10">
                <div className={`absolute top-0 left-0 w-full h-1.5 ${instantAviso.prioridade === 'alta' ? 'bg-rose-500' : instantAviso.prioridade === 'media' ? 'bg-amber-500' : 'bg-blue-500'}`}></div>
                <div className="flex justify-between items-start mb-4">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 text-2xl">
                        <i className="fas fa-bullhorn"></i>
                    </div>
                    <button onClick={handleMarkAvisoRead} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors">
                        <i className="fas fa-times text-lg"></i>
                    </button>
                </div>
                <h3 className="text-[9px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest mb-1">Novo Aviso no Mural</h3>
                <h2 className="text-lg font-display font-bold text-slate-800 dark:text-white mb-2 leading-tight">{instantAviso.titulo}</h2>
                <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 mb-4">
                    <p className="text-xs text-slate-700 dark:text-slate-100 leading-relaxed font-medium italic font-sans line-clamp-4">"{instantAviso.mensagem}"</p>
                </div>
                <button 
                  onClick={handleMarkAvisoRead} 
                  className="w-full py-3 bg-indigo-600 text-white rounded-xl font-black text-[10px] uppercase tracking-widest shadow-lg hover:bg-indigo-700 transition-all active:scale-95"
                >
                    Marcar como Lido
                </button>
            </div>
        </div>
      )}

      <AnnouncementsModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} announcements={announcements} loading={loading} />
      
      <SendPendencyModal 
        isOpen={isPendencyModalOpen} 
        onClose={() => setIsPendencyModalOpen(false)} 
        currentUserId={currentUser?.id || ''} 
        currentUserName={currentUser?.full_name || ''} 
      />

      <UserProfileModal 
        isOpen={isProfileModalOpen || isProfileIncomplete} 
        onClose={() => setIsProfileModalOpen(false)} 
        currentUser={currentUser} 
        onProfileUpdate={() => validateAndFetchProfile(currentUser?.id || '')} 
        mandatory={isProfileIncomplete}
      />

      <style>{`
        @keyframes pulse-subtle {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.85; transform: scale(0.98); }
        }
        .animate-pulse-subtle {
          animation: pulse-subtle 3s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
};

export default App;
