import React, { useState, useEffect } from 'react';
import { fetchAnnouncements } from './services/api';
import { Announcement } from './types';
import QuickActionCard from './components/QuickActionCard';
import AnnouncementsModal from './components/AnnouncementsModal';
import DashboardModal from './components/DashboardModal';
import FisioBot from './components/FisioBot';
import ExtubationChart from './components/ExtubationChart';
import { MAIN_TOOLS, PROTOCOLS, QUICK_LINKS, EVOLUTION_LINKS, STATION_LINKS, ATTENDANCE_LINKS } from './constants';

const App: React.FC = () => {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('theme') === 'dark';
  });
  
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDashboardOpen, setIsDashboardOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [greeting, setGreeting] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [currentDate, setCurrentDate] = useState('');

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
  }, []);

  const handleOpenModal = () => {
    setIsModalOpen(true);
    setHasUnread(false);
    setShowToast(false);
    if (announcements.length > 0) {
        const currentHash = JSON.stringify(announcements.map(a => a.id));
        localStorage.setItem('lastAnnouncementsHash', currentHash);
    }
  };

  return (
    <div className="h-screen bg-[#F0F4F8] dark:bg-[#0B1120] transition-colors duration-300 flex overflow-hidden font-sans">
      
      {/* Decorative Soft Blobs (Fixed Background) */}
      <div className="fixed top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-200/30 dark:bg-indigo-900/20 rounded-full blur-[100px] pointer-events-none"></div>
      <div className="fixed bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-pink-200/30 dark:bg-pink-900/20 rounded-full blur-[100px] pointer-events-none"></div>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/40 z-40 lg:hidden backdrop-blur-sm transition-opacity"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* --- SIDEBAR (Floating Style) --- */}
      <aside className={`
        fixed lg:relative z-50
        h-[calc(100vh-2rem)] my-4 ml-4
        w-72 
        bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl
        rounded-[2.5rem]
        border border-white/50 dark:border-slate-700
        shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-none
        transform transition-transform duration-300 ease-out
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-[110%] lg:translate-x-0'}
        flex flex-col
      `}>
        {/* Logo Area */}
        <div className="h-24 flex items-center px-8">
           <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-pediatric-400 to-pediatric-600 text-white flex items-center justify-center text-xl shadow-lg shadow-pediatric-200 dark:shadow-none transform rotate-3">
                <i className="fas fa-heartbeat"></i>
              </div>
              <div>
                <h1 className="font-display font-bold text-xl text-slate-800 dark:text-white leading-none">Portal UTI</h1>
                <p className="text-xs text-pediatric-500 font-bold uppercase tracking-widest mt-1">Pediátrica</p>
              </div>
           </div>
        </div>

        {/* Navigation */}
        <div className="flex-1 overflow-y-auto py-2 px-6 space-y-8">
          
          <div>
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4 px-2">Acesso Rápido</h3>
            <div className="space-y-3">
              <button 
                onClick={() => setIsDashboardOpen(true)}
                className="w-full flex items-center gap-4 px-4 py-4 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white shadow-lg shadow-purple-200 dark:shadow-none hover:shadow-xl hover:scale-[1.02] transition-all group"
              >
                <span className="w-6 flex justify-center text-white/90 group-hover:text-white transition-colors">
                  <i className="fas fa-chart-line text-lg"></i>
                </span>
                <span className="font-bold text-sm">Indicadores</span>
              </button>
              
              <button 
                onClick={handleOpenModal}
                className="w-full flex items-center gap-4 px-4 py-4 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white shadow-lg shadow-purple-200 dark:shadow-none hover:shadow-xl hover:scale-[1.02] transition-all group"
              >
                <div className="relative w-6 flex justify-center text-white/90 group-hover:text-white transition-colors">
                  <i className="fas fa-bullhorn text-lg"></i>
                  {hasUnread && <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-purple-600"></span>}
                </div>
                <span className="font-bold text-sm">Avisos</span>
              </button>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4 px-2">Postos</h3>
            <div className="space-y-3">
              {STATION_LINKS.map((station, idx) => (
                 <a 
                   key={idx}
                   href={station.url}
                   target="_blank"
                   rel="noopener noreferrer"
                   className="flex items-center gap-4 px-4 py-4 rounded-[1.5rem] border border-transparent bg-slate-50 dark:bg-slate-700/30 hover:bg-white hover:border-slate-100 hover:scale-[1.02] hover:shadow-lg transition-all group"
                 >
                   <div className="w-8 h-8 rounded-full bg-white dark:bg-slate-600 flex items-center justify-center text-purple-500 shadow-sm group-hover:bg-purple-50">
                     <i className="fas fa-bed text-xs"></i>
                   </div>
                   <span className="font-bold text-slate-700 dark:text-slate-200 text-sm">{station.name}</span>
                 </a>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4 px-2">Suporte</h3>
            <a href="https://wa.me/5574988734806" target="_blank" rel="noreferrer" className="flex items-center gap-4 px-4 py-3 rounded-2xl text-slate-500 hover:text-emerald-600 hover:bg-emerald-50/50 transition-all">
                <div className="w-6 flex justify-center">
                    <i className="fab fa-whatsapp text-xl"></i>
                </div>
                <span className="text-sm font-bold">Falar com Hian</span>
            </a>
          </div>

        </div>
        
        {/* Sidebar Footer */}
        <div className="p-6">
           <div className="bg-gradient-to-br from-purple-50 to-fuchsia-50 dark:from-slate-700 dark:to-slate-800 rounded-3xl p-5 text-center border border-purple-100/50 dark:border-slate-600">
              <p className="text-xs text-purple-400 dark:text-slate-400 font-bold mb-1">Versão 2.0</p>
              <p className="text-[10px] text-slate-400">Desenvolvido por Hian Oliveira</p>
           </div>
        </div>
      </aside>

      {/* --- MAIN CONTENT --- */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden relative pt-24">
        
        {/* Top Header (Fixed & Full Width) */}
        <header className="fixed top-0 left-0 w-full h-24 flex items-center justify-between px-8 sm:px-12 z-30 bg-white/80 dark:bg-slate-900/80 backdrop-blur-lg border-b border-slate-200/50 dark:border-slate-700/50 transition-all lg:pl-80">
          <div className="flex items-center gap-4">
             <button 
               onClick={() => setSidebarOpen(true)}
               className="lg:hidden p-3 bg-white dark:bg-slate-800 text-slate-500 rounded-2xl shadow-sm"
             >
               <i className="fas fa-bars"></i>
             </button>
             <div className="hidden md:block bg-white/50 dark:bg-slate-800/50 backdrop-blur-md px-6 py-2 rounded-full border border-white/40 dark:border-slate-700">
               <p className="text-sm text-slate-600 dark:text-slate-300 font-bold capitalize flex items-center gap-2">
                 <i className="far fa-calendar text-indigo-400"></i>
                 {currentDate}
               </p>
             </div>
          </div>

          <div className="flex items-center gap-4">
             <button 
                onClick={() => setDarkMode(!darkMode)}
                className="w-12 h-12 rounded-full bg-white dark:bg-slate-800 text-slate-400 hover:text-indigo-500 flex items-center justify-center hover:bg-indigo-50 dark:hover:bg-slate-700 transition-all shadow-sm"
                title="Alternar Tema"
             >
                {darkMode ? <i className="fas fa-sun text-lg"></i> : <i className="fas fa-moon text-lg"></i>}
             </button>
             
             <div className="flex items-center gap-4 pl-4 border-l border-slate-200 dark:border-slate-700">
                <div className="text-right hidden sm:block">
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-200">Equipe Fisio</p>
                    <p className="text-xs text-slate-400 font-bold">Plantão Diurno</p>
                </div>
                <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 p-0.5 shadow-md cursor-pointer hover:scale-105 transition-transform">
                    <div className="w-full h-full bg-white dark:bg-slate-900 rounded-full flex items-center justify-center">
                        <span className="font-bold text-sm bg-clip-text text-transparent bg-gradient-to-r from-indigo-500 to-purple-500">EF</span>
                    </div>
                </div>
             </div>
          </div>
        </header>

        {/* Scrollable Area */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-8 lg:px-12 pb-12 scroll-smooth">
            <div className="max-w-[1600px] mx-auto space-y-12">
                
                {/* Welcome Banner (Curvy) - Increased margin-top for larger mascot/bubble */}
                <div className="relative mt-36 lg:mt-48 group">
                     {/* Floating Mascot positioned absolutely to break container bounds */}
                     {/* Increased scale and adjusted top position */}
                     <div className="absolute -top-6 right-4 md:right-20 z-20 pointer-events-none md:pointer-events-auto">
                        <div className="scale-90 md:scale-125 origin-bottom-right">
                           <FisioBot greeting={greeting} />
                        </div>
                     </div>

                    <div className="relative rounded-[3rem] p-8 sm:p-12 shadow-2xl overflow-hidden bg-indigo-600">
                         {/* Abstract Art Background */}
                         <div className="absolute inset-0 bg-gradient-to-r from-violet-600 to-indigo-600 dark:from-violet-900 dark:to-indigo-900"></div>
                         <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-white opacity-10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4"></div>
                         <div className="absolute bottom-0 left-0 w-[300px] h-[300px] bg-pink-500 opacity-20 rounded-full blur-3xl translate-y-1/3 -translate-x-1/4 mix-blend-overlay"></div>
                        
                        <div className="relative z-10 text-white max-w-2xl">
                             <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md border border-white/20 text-xs font-bold mb-4">
                                <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></span>
                                Sistema Operacional
                             </div>
                             <h2 className="text-4xl md:text-5xl font-display font-bold mb-4 leading-tight">
                                {greeting}, <br/>Equipe!
                             </h2>
                             <p className="text-indigo-100 text-lg md:text-xl font-medium mb-8 leading-relaxed opacity-90">
                                O cuidado transforma vidas. Vamos fazer a diferença na UTI hoje?
                             </p>
                             
                             <div className="flex flex-wrap gap-4">
                                 <button 
                                    onClick={handleOpenModal}
                                    className="px-8 py-4 bg-white/10 hover:bg-white/20 backdrop-blur-md rounded-2xl text-sm font-bold transition-all border border-white/20 flex items-center gap-3 hover:-translate-y-1"
                                 >
                                    <i className="fas fa-bell"></i> Avisos
                                 </button>
                                 <button 
                                    onClick={() => setIsDashboardOpen(true)}
                                    className="px-8 py-4 bg-white text-indigo-600 rounded-2xl text-sm font-bold shadow-lg hover:shadow-indigo-500/30 hover:scale-105 transition-all flex items-center gap-3"
                                 >
                                    <i className="fas fa-chart-pie"></i> Painel Clínico
                                 </button>
                             </div>
                        </div>
                    </div>
                </div>

                {/* Section: Main Tools */}
                <section>
                    <div className="flex items-center gap-4 mb-6 px-2">
                        <div className="w-12 h-12 rounded-2xl bg-blue-100 dark:bg-blue-900/30 text-blue-600 flex items-center justify-center text-xl">
                            <i className="fas fa-th-large"></i>
                        </div>
                        <h2 className="text-2xl font-display font-bold text-slate-700 dark:text-slate-200">
                            Acesso Principal
                        </h2>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                        {MAIN_TOOLS.map((tool, idx) => <QuickActionCard key={idx} item={tool} />)}
                    </div>
                </section>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                     {/* Col 1: Evolution & Attendance - Now only Rotina Diaria */}
                     <div className="space-y-6 lg:col-span-2">
                        <section className="h-full flex flex-col">
                            <div className="flex items-center gap-4 mb-6 px-2">
                                <div className="w-10 h-10 rounded-2xl bg-purple-100 dark:bg-purple-900/30 text-purple-600 flex items-center justify-center">
                                    <i className="fas fa-clipboard-list"></i>
                                </div>
                                <h2 className="text-xl font-display font-bold text-slate-700 dark:text-slate-200">
                                    Rotina Diária
                                </h2>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6">
                                {EVOLUTION_LINKS.map((tool, idx) => <QuickActionCard key={idx} item={tool} />)}
                                {ATTENDANCE_LINKS.map((tool, idx) => <QuickActionCard key={idx} item={tool} />)}
                            </div>
                            
                            {/* Insert Chart Here to fill empty vertical space */}
                            <div className="flex-1">
                                <ExtubationChart onClick={() => setIsDashboardOpen(true)} />
                            </div>
                        </section>
                     </div>

                     {/* Col 2: Protocols - Keeping to the right */}
                     <div className="lg:col-span-1">
                        <section className="h-full flex flex-col">
                            <div className="flex items-center gap-4 mb-6 px-2">
                                <div className="w-10 h-10 rounded-2xl bg-pink-100 dark:bg-pink-900/30 text-pink-600 flex items-center justify-center">
                                    <i className="fas fa-book-medical"></i>
                                </div>
                                <h2 className="text-xl font-display font-bold text-slate-700 dark:text-slate-200">
                                    Protocolos
                                </h2>
                            </div>
                            <div className="grid grid-cols-1 gap-6">
                                {PROTOCOLS.map((tool, idx) => <QuickActionCard key={idx} item={tool} />)}
                            </div>
                        </section>
                     </div>
                </div>

                {/* Section: External Links - Moved to Bottom for Organization */}
                <section>
                    <div className="flex items-center gap-4 mb-6 px-2">
                        <div className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 flex items-center justify-center">
                            <i className="fas fa-link"></i>
                        </div>
                        <h2 className="text-xl font-display font-bold text-slate-700 dark:text-slate-200">
                            Links Externos
                        </h2>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                        {QUICK_LINKS.map((tool, idx) => <QuickActionCard key={idx} item={tool} />)}
                    </div>
                </section>

                {/* Footer Spacer */}
                <div className="h-10"></div>
            </div>
        </div>

      </main>

      {/* --- Notification Toast --- */}
      {showToast && (
          <div className="fixed bottom-8 right-8 z-[60] bg-white dark:bg-slate-800 border-none text-slate-800 dark:text-white p-6 rounded-[2rem] shadow-[0_20px_50px_rgba(0,0,0,0.1)] flex items-center gap-5 animate-slideIn max-w-sm">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-pink-400 to-rose-500 flex items-center justify-center shrink-0 text-white shadow-lg shadow-pink-200">
                  <i className="fas fa-bell"></i>
              </div>
              <div className="flex-1">
                  <h4 className="font-display font-bold text-base">Novas atualizações</h4>
                  <p className="text-sm opacity-60 font-medium mt-0.5">Confira o quadro de avisos.</p>
              </div>
              <button onClick={() => setShowToast(false)} className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-400 flex items-center justify-center transition-colors"><i className="fas fa-times"></i></button>
          </div>
      )}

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
      />
      
      <style>{`
        .animate-fadeIn { animation: fadeIn 0.3s ease-out; }
        .animate-fadeInUp { animation: fadeInUp 0.5s ease-out forwards; opacity: 0; transform: translateY(20px); }
        .animate-slideIn { animation: slideIn 0.5s cubic-bezier(0.16, 1, 0.3, 1); }
        
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes fadeInUp { to { opacity: 1; transform: translateY(0); } }
        @keyframes slideIn { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
      `}</style>
    </div>
  );
};

export default App;