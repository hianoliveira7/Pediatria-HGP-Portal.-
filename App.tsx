import React, { useState, useEffect } from 'react';
import { fetchAnnouncements } from './services/api';
import { Announcement, ResourceItem } from './types';
import QuickActionCard from './components/QuickActionCard';
import AnnouncementsModal from './components/AnnouncementsModal';
import FisioBot from './components/FisioBot';
import SearchBar from './components/SearchBar';
import LiveStatusStrip from './components/LiveStatusStrip';
import AdmissionsView from './components/AdmissionsView';
import MonitoringView from './components/MonitoringView';
import LoginScreen from './components/LoginScreen';
import AdminDashboard from './components/AdminDashboard';
import { MAIN_TOOLS, PROTOCOLS, QUICK_LINKS, EVOLUTION_LINKS, STATION_LINKS, ATTENDANCE_LINKS } from './constants';

const App: React.FC = () => {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('theme') === 'dark';
  });
  
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userRole, setUserRole] = useState<'admin' | 'user' | 'guest'>('guest');
  
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [greeting, setGreeting] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [currentDate, setCurrentDate] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [activeView, setActiveView] = useState<'home' | 'admissions' | 'monitoring' | 'admin'>('home');

  // Toggle Theme
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [darkMode]);

  // Greeting & Date Logic
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const hour = now.getHours();
      
      if (hour >= 5 && hour < 12) setGreeting('Bom dia');
      else if (hour >= 12 && hour < 18) setGreeting('Boa tarde');
      else setGreeting('Boa noite');

      const options: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' };
      setCurrentDate(now.toLocaleDateString('pt-BR', options));
    };

    updateTime();
    const timer = setInterval(updateTime, 60000);
    return () => clearInterval(timer);
  }, []);

  // Initial Data Load
  useEffect(() => {
    if (!isLoggedIn) return;
    
    const loadData = async () => {
      setLoading(true);
      const data = await fetchAnnouncements();
      setAnnouncements(data);
      setLoading(false);

      if (data.length > 0) {
        const lastHash = localStorage.getItem('lastAnnouncementsHash');
        const currentHash = JSON.stringify(data.map(a => a.id));
        const today = new Date().toDateString();
        const lastPopup = localStorage.getItem('lastPopupDate');

        if (lastHash !== currentHash || lastPopup !== today) {
            setHasUnread(true);
            setShowToast(true);
            if (lastPopup !== today) {
                setTimeout(() => setIsModalOpen(true), 1500);
                localStorage.setItem('lastPopupDate', today);
            }
        }
      }
    };

    loadData();
  }, [isLoggedIn]);

  const handleLogin = (role: 'admin' | 'user' | 'guest') => {
    setUserRole(role);
    setIsLoggedIn(true);
    if (role === 'admin') setActiveView('admin');
    else setActiveView('home');
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setActiveView('home');
  };

  const handleOpenModal = () => {
    setIsModalOpen(true);
    setHasUnread(false);
    setShowToast(false);
    if (announcements.length > 0) {
        const currentHash = JSON.stringify(announcements.map(a => a.id));
        localStorage.setItem('lastAnnouncementsHash', currentHash);
    }
  };

  const filterItems = (items: ResourceItem[]) => {
    let filtered = items;
    
    if (userRole !== 'admin') {
      filtered = filtered.filter(item => item.title !== "Indicadores");
    }

    if (!searchTerm) return filtered;
    return filtered.filter(item => 
      item.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
      item.description.toLowerCase().includes(searchTerm.toLowerCase())
    );
  };

  const handleViewChange = (view: 'home' | 'admissions' | 'monitoring' | 'admin') => {
    setActiveView(view);
    setSidebarOpen(false);
  };

  const handleQuickActionClick = (e: React.MouseEvent, title: string) => {
    if (title === "Admissões") {
      e.preventDefault();
      handleViewChange('admissions');
    } else if (title === "Monitorizações") {
      e.preventDefault();
      handleViewChange('monitoring');
    }
  };

  if (!isLoggedIn) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  if (activeView === 'admin' && userRole === 'admin') {
    return <AdminDashboard onBack={() => setActiveView('home')} onLogout={handleLogout} />;
  }

  return (
    <div className="h-screen bg-slate-50 dark:bg-[#0B1120] transition-colors duration-300 flex overflow-hidden font-sans">
      
      <div className="fixed inset-0 pointer-events-none opacity-20 dark:opacity-10 overflow-hidden">
         <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-200 rounded-full blur-[120px]"></div>
         <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-blue-100 rounded-full blur-[120px]"></div>
      </div>

      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/60 z-40 lg:hidden backdrop-blur-md transition-opacity"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* --- SIDEBAR --- */}
      <aside className={`
        fixed lg:relative z-50
        h-[calc(100vh-2rem)] my-4 ml-4
        w-72 
        bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl
        rounded-[2rem]
        border border-slate-200 dark:border-slate-700
        shadow-xl shadow-slate-200/50 dark:shadow-none
        transform transition-transform duration-300 ease-out
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-[110%] lg:translate-x-0'}
        flex flex-col
      `}>
        <div className="h-24 flex items-center px-8">
           <div className="flex items-center gap-3 cursor-pointer" onClick={() => handleViewChange('home')}>
              <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center text-lg shadow-lg shadow-indigo-200 dark:shadow-none transition-transform hover:scale-110">
                <i className="fas fa-heartbeat"></i>
              </div>
              <div>
                <h1 className="font-display font-bold text-lg text-slate-800 dark:text-white leading-none tracking-tight">Portal UTI</h1>
                <p className="text-[10px] text-indigo-500 font-bold uppercase tracking-[0.2em] mt-1">Pediátrica HGP</p>
              </div>
           </div>
        </div>

        <div className="flex-1 overflow-y-auto py-2 px-6 space-y-8">
          <div>
            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4 px-2">Navegação Principal</h3>
            <div className="space-y-2">
              <button onClick={() => handleViewChange('home')} className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl transition-all font-bold text-sm ${activeView === 'home' ? 'bg-indigo-600 text-white shadow-lg' : 'bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-200 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-900/30'}`}>
                <i className="fas fa-home w-5"></i> Início
              </button>
              {userRole === 'admin' && (
                <button onClick={() => handleViewChange('admin')} className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl transition-all font-bold text-sm ${activeView === 'admin' ? 'bg-indigo-600 text-white shadow-lg' : 'bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-200 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-900/30'}`}>
                  <i className="fas fa-user-shield w-5"></i> Painel Admin
                </button>
              )}
              <button onClick={() => handleViewChange('admissions')} className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl transition-all font-bold text-sm ${activeView === 'admissions' ? 'bg-indigo-600 text-white shadow-lg' : 'bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-200 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-900/30'}`}>
                <i className="fas fa-baby-carriage w-5"></i> Admissões
              </button>
              <button onClick={() => handleViewChange('monitoring')} className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl transition-all font-bold text-sm ${activeView === 'monitoring' ? 'bg-indigo-600 text-white shadow-lg' : 'bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-200 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-900/30'}`}>
                <i className="fas fa-heartbeat w-5"></i> Monitorização
              </button>
              <button onClick={handleOpenModal} className="w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-200 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-900/30 transition-all font-bold text-sm">
                <i className="fas fa-bullhorn w-5"></i> Mural {hasUnread && <span className="w-2 h-2 bg-rose-500 rounded-full ml-auto"></span>}
              </button>
            </div>
          </div>

          <div>
            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4 px-2">Postos de Internação</h3>
            <div className="space-y-2">
              {STATION_LINKS.map((station, idx) => (
                 <a key={idx} href={station.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-all text-slate-500 dark:text-slate-400 hover:text-indigo-600 font-bold text-xs uppercase tracking-wider">
                   <i className="fas fa-bed text-[10px]"></i> {station.name}
                 </a>
              ))}
            </div>
          </div>
        </div>
        
        <div className="p-6 space-y-2">
           <button onClick={handleLogout} className="w-full py-3 rounded-xl bg-rose-50 dark:bg-rose-900/20 text-rose-600 font-bold text-xs uppercase tracking-widest hover:bg-rose-100 transition-all">
              <i className="fas fa-sign-out-alt mr-2"></i> Logout
           </button>
           <div className="bg-slate-50 dark:bg-slate-900/50 rounded-2xl p-4 border border-slate-100 dark:border-slate-700 text-center">
              <p className="text-[10px] text-slate-400 font-bold mb-1">PRO SYSTEM V2.6</p>
              <p className="text-[9px] text-slate-300 font-medium">Equipe de Fisioterapia</p>
           </div>
        </div>
      </aside>

      {/* --- MAIN CONTENT --- */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden relative">
        
        <header className="h-20 flex items-center justify-between px-8 sm:px-12 bg-white/40 dark:bg-slate-900/40 backdrop-blur-xl border-b border-slate-200/50 dark:border-slate-700/50 z-30 transition-all">
          <div className="flex items-center gap-6">
             <button onClick={() => setSidebarOpen(true)} className="lg:hidden w-10 h-10 bg-white dark:bg-slate-800 rounded-xl shadow-sm flex items-center justify-center text-slate-500"><i className="fas fa-bars"></i></button>
             <div className="hidden md:flex items-center gap-4 text-slate-400 font-bold text-xs uppercase tracking-widest">
                <span className="flex items-center gap-2"><i className="far fa-calendar-alt text-indigo-500"></i> {currentDate}</span>
             </div>
          </div>

          <div className="flex items-center gap-3">
             <button onClick={() => setDarkMode(!darkMode)} className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 text-slate-400 hover:text-indigo-500 flex items-center justify-center transition-all border border-slate-100 dark:border-slate-700 shadow-sm">{darkMode ? <i className="fas fa-sun"></i> : <i className="fas fa-moon"></i>}</button>
             <div className="h-10 w-px bg-slate-200 dark:bg-slate-700 mx-2"></div>
             <div className="flex items-center gap-3 group cursor-pointer">
                <div className="text-right hidden sm:block">
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">{userRole === 'admin' ? 'Admin Master' : userRole === 'guest' ? 'Convidado' : 'Equipe UTI'}</p>
                    <p className="text-[10px] text-indigo-500 font-bold uppercase tracking-tighter">Fisioterapeuta</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-lg shadow-indigo-100 dark:shadow-none">
                  {userRole === 'admin' ? 'AD' : userRole === 'guest' ? 'CV' : 'FT'}
                </div>
             </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-4 sm:px-8 lg:px-12 pt-6 pb-12">
            <div className="max-w-7xl mx-auto">
                
                {activeView === 'admissions' ? (
                  <AdmissionsView 
                    onBack={() => handleViewChange('home')} 
                  />
                ) : activeView === 'monitoring' ? (
                  <MonitoringView 
                    onBack={() => handleViewChange('home')}
                  />
                ) : (
                  <div className="space-y-12 animate-fadeIn">
                    {/* Hero Section */}
                    <div className="relative mt-4 mb-12">
                        <div className="relative rounded-[2.5rem] p-10 sm:p-14 pb-14 overflow-hidden border border-white/40 dark:border-slate-700 shadow-2xl bg-gradient-to-br from-slate-900 via-indigo-900 to-slate-800">
                             <div className="absolute inset-0 opacity-10 pointer-events-none rounded-[2.5rem]" style={{backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1px)', backgroundSize: '40px 40px'}}></div>
                             <div className="absolute -right-20 -top-20 w-80 h-80 bg-indigo-500/20 rounded-full blur-[100px]"></div>
                            
                            <div className="relative z-10 flex flex-col md:flex-row items-center gap-16 lg:gap-24">
                                <div className="flex-1 text-white max-w-xl">
                                     <h2 className="text-4xl md:text-5xl lg:text-6xl font-display font-bold mb-4 tracking-tight leading-none">
                                        Central de <br/><span className="text-indigo-400">Comando</span>
                                     </h2>
                                     <p className="text-slate-300 text-base md:text-lg font-medium mb-10 leading-relaxed max-w-md">
                                        Monitoramento e ferramentas de suporte para a equipe de fisioterapia pediátrica do HGP.
                                     </p>
                                     
                                     <div className="flex flex-wrap gap-4">
                                         <button onClick={() => handleViewChange('admissions')} className="px-8 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-sm font-bold shadow-xl shadow-indigo-900/40 transition-all flex items-center gap-3 group">
                                            <i className="fas fa-baby-carriage transition-transform group-hover:scale-110"></i> Novas Admissões
                                         </button>
                                         <button onClick={() => handleViewChange('monitoring')} className="px-8 py-3.5 bg-white/10 hover:bg-white/20 backdrop-blur-md rounded-2xl text-sm font-bold transition-all border border-white/10 flex items-center gap-3 group">
                                            <i className="fas fa-heartbeat transition-transform group-hover:scale-110"></i> Monitorizações
                                         </button>
                                     </div>
                                </div>
                                
                                {/* Mascote Integrado no Hero - Ajustado para ficar na direita */}
                                <div className="hidden md:flex flex-col items-end justify-center shrink-0 pr-12 w-[300px]">
                                   <div className="relative pt-4">
                                      <div className="absolute inset-0 bg-indigo-400/20 blur-[60px] rounded-full scale-150 animate-pulse"></div>
                                      <FisioBot greeting={greeting} inHero={true} bubblePosition="left" />
                                   </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="-mt-16 relative z-10 space-y-4">
                        <SearchBar value={searchTerm} onChange={setSearchTerm} />
                        <LiveStatusStrip />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                        <div className="lg:col-span-2 space-y-12">
                            <section>
                                <div className="flex items-center justify-between mb-8 px-2">
                                    <div className="flex items-center gap-3">
                                        <div className="w-2 h-8 bg-indigo-500 rounded-full"></div>
                                        <h2 className="text-xl font-display font-bold text-slate-800 dark:text-slate-100 uppercase tracking-tight">Rotina & Evolução</h2>
                                    </div>
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Acesso Rápido</span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                    {filterItems([...EVOLUTION_LINKS, ...ATTENDANCE_LINKS]).map((tool, idx) => (
                                        <QuickActionCard key={idx} item={tool} />
                                    ))}
                                </div>
                            </section>
                        </div>

                        <div className="space-y-12">
                            <section>
                                 <div className="flex items-center gap-3 mb-8 px-2">
                                    <div className="w-2 h-8 bg-rose-500 rounded-full"></div>
                                    <h2 className="text-xl font-display font-bold text-slate-800 dark:text-slate-100 uppercase tracking-tight">Diretrizes</h2>
                                </div>
                                <div className="space-y-4">
                                    {filterItems(PROTOCOLS).map((tool, idx) => (
                                        <QuickActionCard key={idx} item={tool} />
                                    ))}
                                </div>
                            </section>

                            <section>
                                 <div className="flex items-center gap-3 mb-8 px-2">
                                    <div className="w-2 h-8 bg-slate-300 dark:bg-slate-600 rounded-full"></div>
                                    <h2 className="text-xl font-display font-bold text-slate-800 dark:text-slate-100 uppercase tracking-tight">Sistemas</h2>
                                </div>
                                <div className="grid grid-cols-1 gap-4">
                                    {filterItems(QUICK_LINKS).map((tool, idx) => (
                                        <QuickActionCard key={idx} item={tool} />
                                    ))}
                                </div>
                            </section>
                        </div>
                    </div>

                    <section>
                        <div className="flex items-center gap-3 mb-8 px-2 border-t border-slate-200 dark:border-slate-700 pt-12">
                            <div className="w-2 h-8 bg-amber-500 rounded-full"></div>
                            <h2 className="text-xl font-display font-bold text-slate-800 dark:text-slate-100 uppercase tracking-tight">Gestão Operacional</h2>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                            {filterItems(MAIN_TOOLS).map((tool, idx) => (
                                <QuickActionCard 
                                  key={idx} 
                                  item={tool} 
                                  onClick={(e) => handleQuickActionClick(e, tool.title)}
                                />
                            ))}
                        </div>
                    </section>

                    <div className="h-20"></div>
                  </div>
                )}
            </div>
        </div>
      </main>

      {/* --- Notification Toast --- */}
      {showToast && (
          <div className="fixed bottom-8 right-8 z-[60] bg-slate-900 text-white p-5 rounded-2xl shadow-2xl flex items-center gap-4 animate-slideIn border border-slate-700">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-sm shadow-lg shadow-indigo-900/40">
                  <i className="fas fa-bell"></i>
              </div>
              <div className="flex-1">
                  <h4 className="font-bold text-sm">Atualização do Mural</h4>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Novas mensagens recebidas</p>
              </div>
              <button onClick={() => setShowToast(false)} className="text-slate-500 hover:text-white"><i className="fas fa-times"></i></button>
          </div>
      )}

      {/* Modals */}
      <AnnouncementsModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} announcements={announcements} loading={loading} />
      
      <style>{`
        .animate-fadeIn { animation: fadeIn 0.4s ease-out; }
        .animate-slideIn { animation: slideIn(0.16, 1, 0.3, 1); }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slideIn { from { transform: translateY(100px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
      `}</style>
    </div>
  );
};

export default App;