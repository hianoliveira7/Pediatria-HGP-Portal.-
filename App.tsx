
import React, { useState, useEffect, useMemo } from 'react';
import { fetchAnnouncements } from './services/api';
import { Announcement, ResourceItem } from './types';
import { supabase } from './lib/supabase';
import QuickActionCard from './components/QuickActionCard';
import AnnouncementsModal from './components/AnnouncementsModal';
import FisioBot from './components/FisioBot';
import SearchBar from './components/SearchBar';
import AdmissionsView from './components/AdmissionsView';
import MonitoringView from './components/MonitoringView';
import EvolutionView from './components/EvolutionView';
import LoginScreen from './components/LoginScreen';
import AdminDashboard from './components/AdminDashboard';
import UserRosterView from './components/UserRosterView';
import { MAIN_TOOLS, PROTOCOLS, QUICK_LINKS, EVOLUTION_LINKS, STATION_LINKS, ATTENDANCE_LINKS } from './constants';

type Category = 'tudo' | 'rotina' | 'diretrizes' | 'sistemas' | 'gestao';
type ViewType = 'home' | 'admissions' | 'monitoring' | 'admin' | 'roster' | 'evolution_a' | 'evolution_b';

const App: React.FC = () => {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('theme') === 'dark';
  });
  
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userRole, setUserRole] = useState<'admin' | 'user' | 'guest'>('guest');
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [greeting, setGreeting] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [currentDate, setCurrentDate] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [activeView, setActiveView] = useState<ViewType>('home');
  const [activeCategory, setActiveCategory] = useState<Category>('tudo');

  const validateAndFetchProfile = async (userId: string) => {
    try {
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('full_name, role, is_approved')
        .eq('id', userId)
        .single();
      
      if (error || !profile) {
        await supabase.auth.signOut();
        setIsLoggedIn(false);
        return;
      }

      const role = (profile.role || 'user').toLowerCase();
      const isApproved = profile.is_approved === true || role === 'admin';

      if (!isApproved) {
        await supabase.auth.signOut();
        setIsLoggedIn(false);
        alert("Sua conta ainda não foi liberada por um administrador.");
        return;
      }

      setUserName(profile.full_name);
      setUserRole(role === 'admin' ? 'admin' : 'user');
      setIsLoggedIn(true);
    } catch (err) {
      console.error("Erro ao carregar perfil:", err);
      setIsLoggedIn(false);
    }
  };

  useEffect(() => {
    // Verificar sessão ao iniciar
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        setUserEmail(session.user.email || '');
        validateAndFetchProfile(session.user.id);
      }
    });

    // Escutar mudanças na autenticação
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session) {
        setUserEmail(session.user.email || '');
        validateAndFetchProfile(session.user.id);
      } else if (event === 'SIGNED_OUT') {
        setIsLoggedIn(false);
        setUserName('');
        setUserRole('guest');
        setUserEmail('');
        setActiveView('home');
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [darkMode]);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const hour = now.getHours();
      if (hour >= 5 && hour < 12) setGreeting('Bom dia');
      else if (hour >= 12 && hour < 18) setGreeting('Boa tarde');
      else setGreeting('Boa noite');
      setCurrentDate(now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }));
    };
    updateTime();
    const timer = setInterval(updateTime, 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!isLoggedIn || userRole === 'guest') return;
    
    const loadAnnouncements = async () => {
      setLoading(true);
      const data = await fetchAnnouncements();
      setAnnouncements(data);
      setLoading(false);
    };

    loadAnnouncements();

    const channel = supabase
      .channel('announcement-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'announcements' }, async (payload) => {
        const updated = await fetchAnnouncements();
        setAnnouncements(updated);
        if (payload.eventType === 'INSERT') {
          setHasUnread(true);
          setShowToast(true);
        }
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [isLoggedIn, userRole]);

  const allResources = useMemo(() => [
    ...MAIN_TOOLS.map(t => ({ ...t, catType: 'gestao' as Category })),
    ...PROTOCOLS.map(t => ({ ...t, catType: 'diretrizes' as Category })),
    ...QUICK_LINKS.map(t => ({ ...t, catType: 'sistemas' as Category })),
    ...EVOLUTION_LINKS.map(t => ({ ...t, catType: 'rotina' as Category })),
    ...ATTENDANCE_LINKS.map(t => ({ ...t, catType: 'rotina' as Category }))
  ], []);

  const filteredResources = useMemo(() => {
    let items = allResources;
    
    if (userRole === 'guest') {
      const restricted = ["Admissões", "Monitorizações", "Posto A", "Posto B", "Controle Lado A", "Controle Lado B", "Censo Diário", "Drive Equipe", "Escala"];
      items = items.filter(item => !restricted.includes(item.title));
    }

    if (userRole !== 'admin') {
      items = items.filter(item => item.title !== "Indicadores");
    }

    if (activeCategory !== 'tudo') {
      items = items.filter(item => item.catType === activeCategory);
    }
    if (searchTerm) {
      items = items.filter(item => item.title.toLowerCase().includes(searchTerm.toLowerCase()) || item.description.toLowerCase().includes(searchTerm.toLowerCase()));
    }
    return items;
  }, [allResources, activeCategory, searchTerm, userRole]);

  const handleLogin = (role: 'admin' | 'user' | 'guest', name: string, email?: string) => {
    if (role === 'guest') {
      setUserRole('guest');
      setUserName('Convidado');
      setIsLoggedIn(true);
    } else {
      // O validateAndFetchProfile será chamado pelo onAuthStateChange
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setIsLoggedIn(false);
    setUserName('');
    setUserRole('guest');
    setUserEmail('');
    setActiveView('home');
    setSearchTerm('');
  };

  const handleOpenModal = () => { setIsModalOpen(true); setHasUnread(false); setShowToast(false); };

  const handleViewChange = (view: ViewType) => {
    if (userRole === 'guest' && ['admissions', 'monitoring', 'evolution_a', 'evolution_b', 'roster'].includes(view)) return;
    setActiveView(view);
    setSidebarOpen(false);
  };

  const categories: { id: Category; label: string; icon: string }[] = [
    { id: 'tudo', label: 'Tudo', icon: 'fas fa-th-large' },
    { id: 'rotina', label: 'Rotina', icon: 'fas fa-tasks' },
    { id: 'diretrizes', label: 'Diretrizes', icon: 'fas fa-book-medical' },
    { id: 'sistemas', label: 'Sistemas', icon: 'fas fa-laptop-medical' },
    { id: 'gestao', label: 'Gestão', icon: 'fas fa-shield-alt' },
  ];

  if (!isLoggedIn) return <LoginScreen onLogin={handleLogin} />;

  if (activeView === 'admin' && userRole === 'admin') {
    return <AdminDashboard onBack={() => setActiveView('home')} onLogout={handleLogout} darkMode={darkMode} setDarkMode={setDarkMode} />;
  }

  return (
    <div className="h-screen bg-slate-50 dark:bg-[#0B1120] transition-colors duration-300 flex overflow-hidden font-sans">
      <div className="fixed inset-0 pointer-events-none opacity-20 dark:opacity-10 overflow-hidden">
         <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-200 rounded-full blur-[120px]"></div>
         <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-blue-100 rounded-full blur-[120px]"></div>
      </div>

      {sidebarOpen && <div className="fixed inset-0 bg-slate-900/60 z-40 lg:hidden backdrop-blur-md" onClick={() => setSidebarOpen(false)} />}

      <aside className={`fixed lg:relative z-50 h-[calc(100vh-2rem)] my-4 ml-4 w-72 bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl rounded-[2rem] border border-slate-200 dark:border-slate-700 shadow-xl transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-[110%] lg:translate-x-0'} flex flex-col`}>
        <div className="h-24 flex items-center px-8 cursor-pointer" onClick={() => handleViewChange('home')}>
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center text-lg shadow-lg"><i className="fas fa-heartbeat"></i></div>
            <div className="ml-3">
              <h1 className="font-display font-bold text-lg text-slate-800 dark:text-white leading-none">Portal UTI</h1>
              <p className="text-[10px] text-indigo-500 font-bold uppercase tracking-widest mt-1">Pediátrica HGP</p>
            </div>
        </div>

        <div className="flex-1 overflow-y-auto py-2 px-6 space-y-6">
          <div className="space-y-1.5">
            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-2 mb-4">Início</h3>
            <button onClick={() => handleViewChange('home')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all font-bold text-sm ${activeView === 'home' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}><i className="fas fa-home w-5"></i> Início</button>
            
            {userRole !== 'guest' && (
              <>
                <button onClick={() => handleViewChange('admissions')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all font-bold text-sm ${activeView === 'admissions' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}><i className="fas fa-baby-carriage w-5"></i> Admissão</button>
                <button onClick={() => handleViewChange('monitoring')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all font-bold text-sm ${activeView === 'monitoring' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}><i className="fas fa-heartbeat w-5"></i> Monitorização</button>
                <button onClick={() => handleViewChange('roster')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all font-bold text-sm ${activeView === 'roster' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}><i className="fas fa-calendar-alt w-5"></i> Minha Escala</button>
              </>
            )}
          </div>
          
          {userRole !== 'guest' && (
            <div className="space-y-1.5">
              <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-4 mb-3">Evoluções</h3>
              <button onClick={() => handleViewChange('evolution_a')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all font-bold text-sm ${activeView === 'evolution_a' ? 'bg-amber-500 text-white shadow-lg' : 'text-slate-500 dark:text-slate-400 hover:bg-amber-50 dark:hover:bg-amber-900/20'}`}><i className="fas fa-notes-medical w-5"></i> Posto A</button>
              <button onClick={() => handleViewChange('evolution_b')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all font-bold text-sm ${activeView === 'evolution_b' ? 'bg-purple-600 text-white shadow-lg' : 'text-slate-500 dark:text-slate-400 hover:bg-purple-50 dark:hover:bg-purple-900/20'}`}><i className="fas fa-notes-medical w-5"></i> Posto B</button>
            </div>
          )}

          {userRole === 'admin' && (
            <div className="space-y-1.5">
              <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-4 mb-3">Administração</h3>
              <button onClick={() => handleViewChange('admin')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all font-bold text-sm ${activeView === 'admin' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}><i className="fas fa-user-shield w-5 text-indigo-500"></i> Painel Admin</button>
            </div>
          )}
        </div>
        <div className="p-6 mt-auto">
           <button onClick={handleLogout} className="w-full py-3 rounded-xl bg-rose-50 dark:bg-rose-900/20 text-rose-600 font-bold text-xs uppercase tracking-widest hover:bg-rose-100 transition-all flex items-center justify-center gap-2"><i className="fas fa-sign-out-alt"></i> Sair da Conta</button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col h-screen overflow-hidden relative">
        <header className="h-20 flex items-center justify-between px-8 bg-white/40 dark:bg-slate-900/40 backdrop-blur-xl border-b border-slate-200/50 dark:border-slate-700/50 z-30">
          <div className="flex items-center gap-6">
             <button onClick={() => setSidebarOpen(true)} className="lg:hidden w-10 h-10 bg-white dark:bg-slate-800 rounded-xl shadow-sm flex items-center justify-center text-slate-500"><i className="fas fa-bars"></i></button>
             <span className="hidden md:block text-slate-400 font-bold text-xs uppercase tracking-widest"><i className="far fa-calendar-alt text-indigo-500 mr-2"></i> {currentDate}</span>
          </div>
          <div className="flex items-center gap-3">
             <button onClick={handleOpenModal} className="relative w-10 h-10 rounded-xl bg-white dark:bg-slate-800 text-slate-400 hover:text-indigo-500 flex items-center justify-center transition-all border border-slate-100 dark:border-slate-700">
                <i className="fas fa-bell"></i>
                {hasUnread && <span className="absolute -top-1 -right-1 w-3 h-3 bg-rose-500 rounded-full border-2 border-white dark:border-slate-900 animate-pulse"></span>}
             </button>
             <button onClick={() => setDarkMode(!darkMode)} className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 text-slate-400 hover:text-indigo-500 flex items-center justify-center transition-all border border-slate-100 dark:border-slate-700">
                {darkMode ? <i className="fas fa-sun"></i> : <i className="fas fa-moon"></i>}
             </button>
             <div className="h-8 w-px bg-slate-200 dark:bg-slate-700 mx-2"></div>
             <div className="flex items-center gap-3">
                <div className="text-right hidden sm:block">
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">{userName || 'Usuário'}</p>
                    <p className="text-[9px] text-indigo-500 font-bold uppercase">{userRole === 'admin' ? 'Administrador' : userRole === 'guest' ? 'Convidado' : 'Fisioterapeuta'}</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-lg text-sm font-bold">
                  {userName ? userName.substring(0,2).toUpperCase() : 'FT'}
                </div>
             </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-4 sm:px-8 lg:px-12 pt-6 pb-6">
            <div className="max-w-7xl mx-auto flex flex-col min-h-full">
                <div className="flex-1">
                  {activeView === 'admissions' && userRole !== 'guest' ? (
                    <AdmissionsView onBack={() => handleViewChange('home')} userRole={userRole} />
                  ) : activeView === 'monitoring' && userRole !== 'guest' ? (
                    <MonitoringView onBack={() => handleViewChange('home')} userRole={userRole} />
                  ) : activeView === 'roster' && userRole !== 'guest' ? (
                    <UserRosterView userName={userName} onBack={() => handleViewChange('home')} userRole={userRole} />
                  ) : activeView === 'evolution_a' && userRole !== 'guest' ? (
                    <EvolutionView posto="A" onBack={() => handleViewChange('home')} userRole={userRole} />
                  ) : activeView === 'evolution_b' && userRole !== 'guest' ? (
                    <EvolutionView posto="B" onBack={() => handleViewChange('home')} userRole={userRole} />
                  ) : (
                    <div className="space-y-8 animate-fadeIn">
                      <div className="relative mt-4">
                          <div className="relative rounded-[2.5rem] p-10 sm:p-14 pb-14 overflow-hidden border border-white/40 dark:border-slate-700 shadow-2xl bg-gradient-to-br from-slate-900 via-indigo-900 to-slate-800">
                               <div className="absolute inset-0 opacity-10 pointer-events-none rounded-[2.5rem]" style={{backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1px)', backgroundSize: '40px 40px'}}></div>
                              <div className="relative z-10 flex flex-col md:flex-row items-center gap-16">
                                  <div className="flex-1 text-white text-center md:text-left">
                                       <h2 className="text-4xl md:text-5xl font-display font-bold mb-4 leading-tight">Central de <br/><span className="text-indigo-400">Comando</span></h2>
                                       <p className="text-slate-300 text-base mb-10 max-w-md mx-auto md:mx-0">Ferramentas de suporte assistencial para a fisioterapia pediátrica do HGP.</p>
                                       <div className="flex flex-wrap justify-center md:justify-start gap-4">
                                           {userRole !== 'guest' && (
                                             <button onClick={() => handleViewChange('roster')} className="px-8 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-sm font-bold shadow-xl transition-all flex items-center gap-3"><i className="fas fa-calendar-alt"></i> Ver Minha Escala</button>
                                           )}
                                       </div>
                                  </div>
                                  <div className="hidden md:flex flex-col items-end pr-12 w-[300px]">
                                     <div className="relative pt-4">
                                        <FisioBot greeting={hasUnread ? "Novos avisos no mural!" : greeting} inHero={true} bubblePosition="left" />
                                     </div>
                                  </div>
                              </div>
                          </div>
                      </div>

                      <div className="-mt-12 relative z-10 space-y-6">
                          <SearchBar value={searchTerm} onChange={setSearchTerm} />
                          <div className="flex items-center justify-center">
                            <div className="inline-flex flex-wrap items-center justify-center p-1.5 bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl border border-slate-200 dark:border-slate-700 rounded-3xl shadow-lg gap-1">
                              {categories.map((cat) => (
                                <button key={cat.id} onClick={() => setActiveCategory(cat.id)} className={`flex items-center gap-2 px-6 py-2.5 rounded-2xl text-xs font-bold uppercase transition-all duration-300 ${activeCategory === cat.id ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-indigo-600'}`}>
                                  <i className={`${cat.icon} mr-1`}></i> {cat.label}
                                </button>
                              ))}
                            </div>
                          </div>
                      </div>

                      <div className="min-h-[400px]">
                          <div className="flex items-center gap-3 mb-8 px-2">
                              <div className="w-1.5 h-6 bg-indigo-500 rounded-full"></div>
                              <h2 className="text-lg font-display font-bold text-slate-800 dark:text-slate-100 uppercase tracking-tight">{categories.find(c => c.id === activeCategory)?.label}</h2>
                          </div>
                          {filteredResources.length > 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 animate-fadeIn">
                                {filteredResources.map((item, idx) => (
                                    <QuickActionCard key={`${activeCategory}-${idx}`} item={item} />
                                ))}
                            </div>
                          ) : (
                            <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                               <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-4 text-2xl"><i className="fas fa-search"></i></div>
                               <p className="font-bold">Nenhum resultado para "{searchTerm}"</p>
                            </div>
                          )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Rodapé Renovado: Clean & Premium */}
                <footer className="mt-16 pt-10 pb-8 border-t border-slate-200/60 dark:border-slate-800/60 flex flex-col sm:flex-row items-center justify-between gap-6 relative">
                  <div className="flex flex-col items-center sm:items-start gap-1">
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 shadow-[0_0_8px_rgba(79,70,229,0.5)]"></div>
                      <span className="text-slate-400 dark:text-slate-500 text-[10px] font-bold uppercase tracking-[0.2em]">&copy; 2024 Portal UTI Pediátrica</span>
                    </div>
                    <p className="text-[9px] text-slate-300 dark:text-slate-600 font-medium ml-3.5 uppercase tracking-widest">HGP - Excelência em Fisioterapia</p>
                  </div>
                  
                  <div className="group relative">
                    {/* Brilho traseiro sutil */}
                    <div className="absolute -inset-0.5 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-2xl blur opacity-10 group-hover:opacity-30 transition duration-500"></div>
                    
                    <div className="relative flex items-center gap-4 px-6 py-3 bg-white/50 dark:bg-slate-800/50 backdrop-blur-md rounded-2xl border border-white/20 dark:border-slate-700/50 shadow-sm group-hover:shadow-md group-hover:-translate-y-0.5 transition-all duration-300">
                      <div className="flex flex-col items-end">
                        <span className="text-[8px] text-slate-400 dark:text-slate-500 font-black uppercase tracking-[0.25em] leading-none mb-1">Developed by</span>
                        <span className="font-display font-bold text-sm text-slate-800 dark:text-slate-100 tracking-tight group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">Hian Oliveira</span>
                      </div>
                      <div className="h-8 w-px bg-slate-200/60 dark:bg-slate-700/60"></div>
                      <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-900/40 flex items-center justify-center text-indigo-600 dark:text-indigo-400 text-xs shadow-inner">
                        <i className="fas fa-code"></i>
                      </div>
                    </div>
                  </div>
                </footer>
            </div>
        </div>
      </main>

      {showToast && (
          <div onClick={handleOpenModal} className="fixed bottom-8 right-8 z-[60] bg-slate-900 text-white p-5 rounded-3xl shadow-2xl flex items-center gap-5 animate-slideUp cursor-pointer border border-slate-700">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-lg animate-bounce"><i className="fas fa-bullhorn"></i></div>
              <div className="flex-1"><h4 className="font-bold text-sm">Novo Aviso</h4><p className="text-[10px] text-slate-400 uppercase tracking-wider">Mural atualizado</p></div>
          </div>
      )}

      <AnnouncementsModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} announcements={announcements} loading={loading} />
    </div>
  );
};

export default App;
