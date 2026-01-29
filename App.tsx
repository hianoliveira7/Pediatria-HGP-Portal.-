
import React, { useState, useEffect, useMemo } from 'react';
import { fetchAnnouncements, fetchUserProfile } from './services/api';
import { Announcement, ResourceItem, UserProfile } from './types';
import { supabase } from './lib/supabase';
import QuickActionCard from './components/QuickActionCard';
import AnnouncementsModal from './components/AnnouncementsModal';
import UserProfileModal from './components/UserProfileModal';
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
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [greeting, setGreeting] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [currentDate, setCurrentDate] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [activeView, setActiveView] = useState<ViewType>('home');
  const [activeCategory, setActiveCategory] = useState<Category>('tudo');

  const validateAndFetchProfile = async (userId: string) => {
    try {
      // Usar a nova função que retorna todos os dados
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
        alert("Sua conta ainda não foi liberada por um administrador.");
        return;
      }

      setCurrentUser(profile as UserProfile);
      setUserRole(role === 'admin' ? 'admin' : 'user');
      setIsLoggedIn(true);
    } catch (err: any) {
      console.error("Erro ao carregar perfil:", err);
      // Se houver erro de autenticação ou token inválido ao buscar perfil, força logout
      if (err.message && (err.message.includes('JWT') || err.message.includes('token'))) {
         await supabase.auth.signOut();
      }
      setIsLoggedIn(false);
    }
  };

  const refreshProfile = async () => {
    if (currentUser?.id) {
      await validateAndFetchProfile(currentUser.id);
    }
  };

  useEffect(() => {
    const initSession = async () => {
      const { data, error } = await supabase.auth.getSession();
      
      if (error) {
        console.warn("Session error (Invalid Refresh Token), signing out:", error.message);
        await supabase.auth.signOut();
        setIsLoggedIn(false);
        return;
      }

      if (data.session) {
        validateAndFetchProfile(data.session.user.id);
      }
    };

    initSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session) {
        validateAndFetchProfile(session.user.id);
      } else if (event === 'SIGNED_OUT') {
        setIsLoggedIn(false);
        setCurrentUser(null);
        setUserRole('guest');
        setActiveView('home');
      } else if (event === 'TOKEN_REFRESH_UPDATED') {
        // Token atualizado com sucesso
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
    if (activeCategory !== 'tudo') items = items.filter(item => item.catType === activeCategory);
    if (searchTerm) items = items.filter(item => item.title.toLowerCase().includes(searchTerm.toLowerCase()) || item.description.toLowerCase().includes(searchTerm.toLowerCase()));
    return items;
  }, [allResources, activeCategory, searchTerm, userRole]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setIsLoggedIn(false);
    setActiveView('home');
  };

  const handleViewChange = (view: ViewType) => {
    if (userRole === 'guest' && ['admissions', 'monitoring', 'evolution_a', 'evolution_b', 'roster'].includes(view)) return;
    setActiveView(view);
    setSidebarOpen(false);
  };

  const handleCardClick = (title: string, e: React.MouseEvent) => {
    if (title === "Admissões") {
      e.preventDefault();
      handleViewChange('admissions');
    } else if (title === "Monitorizações") {
      e.preventDefault();
      handleViewChange('monitoring');
    } else if (title === "Escala") {
      e.preventDefault();
      handleViewChange('roster');
    } else if (title === "Posto A") {
      e.preventDefault();
      handleViewChange('evolution_a');
    } else if (title === "Posto B") {
      e.preventDefault();
      handleViewChange('evolution_b');
    }
  };

  if (!isLoggedIn) return <LoginScreen onLogin={() => {}} />;

  if (activeView === 'admin' && userRole === 'admin') {
    return <AdminDashboard onBack={() => setActiveView('home')} onLogout={handleLogout} darkMode={darkMode} setDarkMode={setDarkMode} />;
  }

  const categories: { id: Category; label: string; icon: string }[] = [
    { id: 'tudo', label: 'Tudo', icon: 'fas fa-th-large' },
    { id: 'rotina', label: 'Rotina', icon: 'fas fa-tasks' },
    { id: 'diretrizes', label: 'Diretrizes', icon: 'fas fa-book-medical' },
    { id: 'sistemas', label: 'Sistemas', icon: 'fas fa-laptop-medical' },
    { id: 'gestao', label: 'Gestão', icon: 'fas fa-shield-alt' },
  ];

  return (
    <div className="h-screen bg-slate-50 dark:bg-[#0B1120] transition-colors duration-300 flex overflow-hidden font-sans">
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
              <button onClick={() => handleViewChange('admin')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all font-bold text-sm ${activeView === 'admin' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}><i className="fas fa-user-shield w-5"></i> Painel Admin</button>
            </div>
          )}
        </div>
        <div className="p-6 mt-auto">
           <button onClick={handleLogout} className="w-full py-3 rounded-xl bg-rose-50 dark:bg-rose-900/20 text-rose-600 font-bold text-xs uppercase tracking-widest hover:bg-rose-100 transition-all flex items-center justify-center gap-2"><i className="fas fa-sign-out-alt"></i> Sair</button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col h-screen overflow-hidden relative">
        <header className="h-20 flex items-center justify-between px-8 bg-white/40 dark:bg-slate-900/40 backdrop-blur-xl border-b border-slate-200/50 dark:border-slate-700/50 z-30">
          <div className="flex items-center gap-6">
             <button onClick={() => setSidebarOpen(true)} className="lg:hidden w-10 h-10 bg-white dark:bg-slate-800 rounded-xl shadow-sm flex items-center justify-center text-slate-500"><i className="fas fa-bars"></i></button>
             <span className="hidden md:block text-slate-400 font-bold text-xs uppercase tracking-widest"><i className="far fa-calendar-alt text-indigo-500 mr-2"></i> {currentDate}</span>
          </div>
          <div className="flex items-center gap-3">
             <button onClick={() => setIsModalOpen(true)} className="relative w-10 h-10 rounded-xl bg-white dark:bg-slate-800 text-slate-400 hover:text-indigo-500 flex items-center justify-center transition-all border border-slate-100 dark:border-slate-700">
                <i className="fas fa-bullhorn"></i>
             </button>
             <button onClick={() => setDarkMode(!darkMode)} className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 text-slate-400 hover:text-indigo-500 flex items-center justify-center transition-all border border-slate-100 dark:border-slate-700">
                {darkMode ? <i className="fas fa-sun"></i> : <i className="fas fa-moon"></i>}
             </button>
             
             {/* Área do Usuário Clicável */}
             <button 
                onClick={() => setIsProfileModalOpen(true)}
                className="flex items-center gap-3 ml-2 hover:bg-white/50 dark:hover:bg-slate-800/50 p-1.5 pr-3 rounded-2xl transition-all group"
             >
                <div className="text-right hidden sm:block">
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200 group-hover:text-indigo-600 transition-colors">{currentUser?.full_name || 'Profissional'}</p>
                    <p className="text-[9px] text-indigo-500 font-bold uppercase">{userRole === 'admin' ? 'Admin' : 'Fisioterapeuta'}</p>
                </div>
                {currentUser?.avatar_url ? (
                   <img src={currentUser.avatar_url} alt="Avatar" className="w-10 h-10 rounded-xl object-cover border-2 border-transparent group-hover:border-indigo-500 transition-all" />
                ) : (
                   <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-lg text-sm font-bold uppercase group-hover:scale-105 transition-transform">
                      {currentUser?.full_name?.substring(0,2) || 'US'}
                   </div>
                )}
             </button>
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
                    <UserRosterView userName={currentUser?.full_name || ''} onBack={() => handleViewChange('home')} userRole={userRole} />
                  ) : (activeView === 'evolution_a' || activeView === 'evolution_b') && userRole !== 'guest' ? (
                    <EvolutionView posto={activeView === 'evolution_a' ? 'A' : 'B'} onBack={() => handleViewChange('home')} userRole={userRole} />
                  ) : (
                    <div className="space-y-8 animate-fadeIn">
                      <div className="relative mt-4">
                          <div className="relative rounded-[2.5rem] p-10 overflow-hidden border border-white/40 dark:border-slate-700 shadow-xl bg-gradient-to-br from-slate-900 via-indigo-900 to-slate-800">
                              <div className="relative z-10 flex flex-col md:flex-row items-center gap-16">
                                  <div className="flex-1 text-white text-center md:text-left">
                                       <h2 className="text-4xl md:text-5xl font-display font-bold mb-4 leading-tight">Central de <br/><span className="text-indigo-400">Atendimento</span></h2>
                                       <p className="text-slate-300 text-base mb-10 max-w-md mx-auto md:mx-0">Gestão e suporte assistencial para a fisioterapia pediátrica do HGP.</p>
                                  </div>
                                  <div className="hidden md:block pr-12 w-[300px]">
                                     <FisioBot greeting={greeting} inHero={true} bubblePosition="left" />
                                  </div>
                              </div>
                          </div>
                      </div>

                      <div className="-mt-12 relative z-10 space-y-6">
                          <SearchBar value={searchTerm} onChange={setSearchTerm} />
                          <div className="flex items-center justify-center">
                            <div className="inline-flex flex-wrap items-center justify-center p-1.5 bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl border border-slate-200 dark:border-slate-700 rounded-3xl shadow-lg gap-1">
                              {categories.map((cat) => (
                                <button key={cat.id} onClick={() => setActiveCategory(cat.id)} className={`flex items-center gap-2 px-6 py-2.5 rounded-2xl text-xs font-bold uppercase transition-all duration-300 ${activeCategory === cat.id ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'}`}>
                                  <i className={`${cat.icon} mr-1`}></i> {cat.label}
                                </button>
                              ))}
                            </div>
                          </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                          {filteredResources.map((item, idx) => (
                              <QuickActionCard 
                                key={idx} 
                                item={item} 
                                onClick={(e) => handleCardClick(item.title, e)} 
                              />
                          ))}
                      </div>
                    </div>
                  )}
                </div>
            </div>
        </div>
      </main>
      
      {/* Modais Globais */}
      <AnnouncementsModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} announcements={announcements} loading={loading} />
      <UserProfileModal 
          isOpen={isProfileModalOpen} 
          onClose={() => setIsProfileModalOpen(false)} 
          currentUser={currentUser} 
          onProfileUpdate={refreshProfile}
      />
    </div>
  );
};

export default App;
