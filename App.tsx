import React, { useState, useEffect } from 'react';
import { fetchAnnouncements } from './services/api';
import { Announcement } from './types';
import QuickActionCard from './components/QuickActionCard';
import AnnouncementsModal from './components/AnnouncementsModal';
import DashboardModal from './components/DashboardModal';
import FisioBot from './components/FisioBot';
import LoginScreen from './components/LoginScreen';
import { MAIN_TOOLS, PROTOCOLS, QUICK_LINKS, EVOLUTION_LINKS, STATION_LINKS } from './constants';

const App: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return localStorage.getItem('isAuthenticated') === 'true';
  });

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('theme') === 'dark';
  });
  
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDashboardOpen, setIsDashboardOpen] = useState(false);
  const [isDashboardLoading, setIsDashboardLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [greeting, setGreeting] = useState('');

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

  // Greeting Logic
  useEffect(() => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) setGreeting('Bom dia, equipe!');
    else if (hour >= 12 && hour < 18) setGreeting('Boa tarde, equipe!');
    else setGreeting('Boa noite, guerreiros!');
  }, []);

  // Initial Data Load - Only if authenticated
  useEffect(() => {
    if (!isAuthenticated) return;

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
                setTimeout(() => setIsModalOpen(true), 2000); // Wait for animations
                localStorage.setItem('lastPopupDate', today);
            }
        }
      }
    };

    loadData();
  }, [isAuthenticated]);

  const handleLogin = () => {
    localStorage.setItem('isAuthenticated', 'true');
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    localStorage.removeItem('isAuthenticated');
    setIsAuthenticated(false);
    setAnnouncements([]);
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

  const handleOpenDashboard = () => {
    setIsDashboardOpen(true);
    setIsDashboardLoading(true);
    // Simulate data loading
    setTimeout(() => {
        setIsDashboardLoading(false);
    }, 1500);
  };

  if (!isAuthenticated) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-screen text-slate-800 dark:text-slate-100 transition-colors duration-300 pb-20 overflow-x-hidden">
      
      {/* Decorative Floating Clouds/Shapes */}
      <div className="fixed top-20 left-10 w-24 h-24 bg-fun-blue/30 rounded-full blur-xl animate-float opacity-60 pointer-events-none"></div>
      <div className="fixed top-40 right-20 w-32 h-32 bg-fun-pink/30 rounded-full blur-xl animate-float opacity-60 pointer-events-none" style={{animationDelay: '1s'}}></div>
      <div className="fixed bottom-20 left-10 w-40 h-40 bg-fun-yellow/30 rounded-full blur-xl animate-float opacity-60 pointer-events-none" style={{animationDelay: '2s'}}></div>
      <div className="fixed bottom-40 right-10 w-28 h-28 bg-fun-green/30 rounded-full blur-xl animate-float opacity-60 pointer-events-none" style={{animationDelay: '3s'}}></div>

      {/* --- Top Navigation Bar --- */}
      <nav className="sticky top-4 z-40 w-[95%] max-w-[1400px] mx-auto rounded-3xl bg-white/70 dark:bg-slate-900/70 backdrop-blur-md border border-white/40 dark:border-slate-700/50 shadow-lg transition-all duration-300 animate-fadeIn">
        <div className="px-4 sm:px-6 py-1">
          <div className="flex justify-between h-14 items-center">
            
            {/* Mobile/Desktop Postos Links */}
            <div className="flex items-center gap-3 overflow-x-auto no-scrollbar py-2 flex-1 mr-4">
               {STATION_LINKS.map((station, idx) => (
                 <a 
                   key={idx}
                   href={station.url}
                   target="_blank"
                   rel="noopener noreferrer"
                   className="whitespace-nowrap px-5 py-2 rounded-full text-sm font-bold bg-fun-blue/50 hover:bg-fun-blue hover:scale-105 text-blue-900 dark:bg-blue-900/40 dark:hover:bg-blue-900 dark:text-blue-100 border border-blue-200 dark:border-blue-800 transition-all flex items-center gap-2 shadow-sm"
                 >
                   <i className="fas fa-bed"></i> {station.name}
                 </a>
               ))}
            </div>

            {/* Actions */}
            <div className="flex items-center gap-3 shrink-0">
               <button 
                 onClick={handleOpenDashboard}
                 className="w-11 h-11 flex items-center justify-center rounded-full bg-slate-100 hover:bg-indigo-100 hover:text-indigo-600 dark:bg-slate-800 dark:hover:bg-indigo-900/50 dark:hover:text-indigo-400 text-slate-500 dark:text-slate-400 transition-all shadow-sm"
                 aria-label="Indicadores"
                 title="Dashboard de Indicadores"
               >
                 <i className="fas fa-chart-line text-xl"></i>
               </button>

               <button 
                 onClick={handleOpenModal}
                 className={`relative w-11 h-11 flex items-center justify-center rounded-full transition-all shadow-sm ${hasUnread ? 'bg-red-100 text-red-500 animate-wiggle' : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'}`}
                 aria-label="Avisos"
                 title="Quadro de Avisos"
               >
                 <i className="fas fa-bullhorn text-xl"></i>
                 {hasUnread && (
                   <span className="absolute top-0 right-0 w-3 h-3 bg-red-500 rounded-full border-2 border-white"></span>
                 )}
               </button>

               <button 
                 onClick={() => setDarkMode(!darkMode)}
                 className="w-11 h-11 flex items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 transition-colors shadow-sm"
                 aria-label="Alternar Tema"
                 title="Alternar Tema"
               >
                 {darkMode ? <i className="fas fa-sun text-yellow-500 text-xl"></i> : <i className="fas fa-moon text-indigo-500 text-xl"></i>}
               </button>

               <button 
                 onClick={handleLogout}
                 className="w-11 h-11 flex items-center justify-center rounded-full bg-red-50 hover:bg-red-100 dark:bg-slate-800 dark:hover:bg-red-900/30 text-red-400 dark:text-red-400 transition-colors shadow-sm ml-1"
                 aria-label="Sair"
                 title="Sair"
               >
                 <i className="fas fa-sign-out-alt text-lg"></i>
               </button>
            </div>
          </div>
        </div>
      </nav>

      {/* --- Notification Toast --- */}
      {showToast && (
          <div className="fixed top-24 right-5 z-50 bg-white dark:bg-slate-800 border-l-4 border-fun-pink text-slate-800 dark:text-white px-5 py-4 rounded-r-xl shadow-xl flex items-center gap-4 animate-slideIn max-w-sm">
              <div className="w-10 h-10 rounded-full bg-fun-pink/50 flex items-center justify-center shrink-0 text-pink-700 dark:text-pink-200">
                  <i className="fas fa-bell"></i>
              </div>
              <div className="flex-1">
                  <h4 className="font-display font-bold text-sm">Opa! Novidades!</h4>
                  <p className="text-xs opacity-80">Tem recadinhos novos para você.</p>
              </div>
              <button onClick={() => setShowToast(false)} className="text-slate-400 hover:text-slate-600"><i className="fas fa-times"></i></button>
          </div>
      )}

      {/* --- Main Header --- */}
      <header className="relative pt-24 pb-10 px-4 text-center animate-fadeInUp">
        <div className="max-w-5xl mx-auto relative z-10">
            
            {/* Mascot Container */}
            <div className="flex justify-center mb-8 relative z-20">
                <FisioBot greeting={greeting} />
            </div>

            <h1 className="text-4xl md:text-6xl font-display font-bold text-slate-800 dark:text-white mb-3 tracking-wide drop-shadow-sm">
                Portal UTI <span className="text-fun-blueDark dark:text-fun-blue">Pediátrica</span>
            </h1>
            <div className="flex justify-center items-center gap-3 text-sm md:text-lg font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                <span className="w-2.5 h-2.5 rounded-full bg-fun-yellowDark"></span>
                Fisioterapia HGP
                <span className="w-2.5 h-2.5 rounded-full bg-fun-yellowDark"></span>
            </div>
        </div>
      </header>

      {/* --- Content Grid - Expanded Max Width --- */}
      <main className="w-full max-w-[95%] xl:max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        
        {/* Section: Main Tools */}
        <section className="animate-fadeInUp" style={{animationDelay: '0.1s'}}>
            <div className="flex items-center gap-3 mb-5 pl-2">
                <div className="w-10 h-10 rounded-full bg-fun-blue text-blue-700 flex items-center justify-center shadow-md text-xl">
                    <i className="fas fa-rocket"></i>
                </div>
                <h2 className="text-2xl font-display font-bold text-slate-700 dark:text-slate-200">Principais</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 xl:gap-8">
                {MAIN_TOOLS.map((tool, idx) => <QuickActionCard key={idx} item={tool} />)}
            </div>
        </section>

        {/* Section: Protocols */}
        <section className="animate-fadeInUp" style={{animationDelay: '0.2s'}}>
            <div className="flex items-center gap-3 mb-5 pl-2">
                 <div className="w-10 h-10 rounded-full bg-fun-purple text-purple-700 flex items-center justify-center shadow-md text-xl">
                    <i className="fas fa-book-reader"></i>
                </div>
                <h2 className="text-2xl font-display font-bold text-slate-700 dark:text-slate-200">Estudos & Protocolos</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 xl:gap-8">
                {PROTOCOLS.map((tool, idx) => <QuickActionCard key={idx} item={tool} />)}
            </div>
        </section>

        {/* Section: Evolution */}
        <section className="animate-fadeInUp" style={{animationDelay: '0.3s'}}>
            <div className="flex items-center gap-3 mb-5 pl-2">
                <div className="w-10 h-10 rounded-full bg-fun-pink text-pink-700 flex items-center justify-center shadow-md text-xl">
                    <i className="fas fa-pencil-alt"></i>
                </div>
                <h2 className="text-2xl font-display font-bold text-slate-700 dark:text-slate-200">Evolução Diária</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 xl:gap-8">
                {EVOLUTION_LINKS.map((tool, idx) => <QuickActionCard key={idx} item={tool} />)}
            </div>
        </section>

        {/* Section: Quick Links */}
        <section className="animate-fadeInUp" style={{animationDelay: '0.4s'}}>
             <div className="flex items-center gap-3 mb-5 pl-2">
                <div className="w-10 h-10 rounded-full bg-fun-green text-emerald-700 flex items-center justify-center shadow-md text-xl">
                    <i className="fas fa-external-link-alt"></i>
                </div>
                <h2 className="text-2xl font-display font-bold text-slate-700 dark:text-slate-200">Links Externos</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 xl:gap-8">
                {QUICK_LINKS.map((tool, idx) => <QuickActionCard key={idx} item={tool} />)}
            </div>
        </section>

      </main>

      {/* --- Footer --- */}
      <footer className="mt-20 bg-white/40 dark:bg-slate-900/40 backdrop-blur-md border-t border-white/20 dark:border-slate-800 py-10 animate-fadeIn" style={{animationDelay: '0.5s'}}>
        <div className="max-w-7xl mx-auto px-4 text-center">
            <div className="flex justify-center mb-5">
                <i className="fas fa-shapes text-fun-yellowDark text-3xl animate-spin-slow" style={{animationDuration: '10s'}}></i>
            </div>
            <p className="font-display font-bold text-lg text-slate-600 dark:text-slate-300">Hospital Geral de Palmas</p>
            <p className="text-sm font-bold text-fun-blueDark dark:text-fun-blue mt-2 uppercase tracking-wider">UTI Pediátrica • Fisioterapia</p>
            
            <div className="mt-8 flex justify-center gap-6 text-sm font-medium">
                <a href="mailto:fisioadultohgp@gmail.com" className="text-slate-500 hover:text-fun-pinkDark transition-colors">
                    <i className="fas fa-envelope mr-1"></i> Suporte
                </a>
                <span className="text-slate-300">|</span>
                <a href="https://wa.me/5574988734806" target="_blank" rel="noreferrer" className="text-slate-500 hover:text-fun-greenDark transition-colors">
                    <i className="fab fa-whatsapp mr-1"></i> Hian Oliveira
                </a>
            </div>
        </div>
      </footer>

      {/* --- Modals --- */}
      <AnnouncementsModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        announcements={announcements} 
        loading={loading}
      />
      
      <DashboardModal
        isOpen={isDashboardOpen}
        onClose={() => setIsDashboardOpen(false)}
        isLoading={isDashboardLoading}
      />
      
      <style>{`
        .animate-fadeIn { animation: fadeIn 0.3s ease-out; }
        .animate-fadeInUp { animation: fadeInUp 0.5s ease-out forwards; opacity: 0; transform: translateY(20px); }
        .animate-slideIn { animation: slideIn 0.5s cubic-bezier(0.16, 1, 0.3, 1); }
        .animate-bounce-slow { animation: bounce 3s infinite; }
        
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes fadeInUp { to { opacity: 1; transform: translateY(0); } }
        @keyframes slideIn { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
      `}</style>
    </div>
  );
};

export default App;