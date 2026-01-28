
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { fetchAnnouncements, updateUserProfile, uploadAvatar, fetchSingleProfile } from './services/api';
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
  const [userAvatar, setUserAvatar] = useState('');
  const [userId, setUserId] = useState('');
  
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [greeting, setGreeting] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [currentDate, setCurrentDate] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [activeView, setActiveView] = useState<ViewType>('home');
  const [activeCategory, setActiveCategory] = useState<Category>('tudo');

  // Perfil Update States
  const [tempName, setTempName] = useState('');
  const [tempAvatar, setTempAvatar] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchUserProfile = async (uid: string) => {
    try {
      // BUSCA REAL NO BANCO DE DADOS (Não confia no metadata local)
      const data = await fetchSingleProfile(uid);
      
      if (data) {
        const role = (data.role || 'user').toLowerCase().trim();
        console.log(`[VERIFICAÇÃO DE ACESSO] Usuário: ${data.full_name} | Cargo no Banco: ${role}`);
        
        setUserName(data.full_name);
        setTempName(data.full_name);
        setUserAvatar(data.avatar_url || '');
        setTempAvatar(data.avatar_url || '');
        
        // Se no banco for 'admin', garante o acesso
        setUserRole(role === 'admin' ? 'admin' : 'user');
      }
    } catch (err) {
      console.error("Falha crítica ao buscar perfil. Verifique sua conexão ou ID no Supabase.", err);
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        setUserId(session.user.id);
        setUserEmail(session.user.email || '');
        setIsLoggedIn(true);
        fetchUserProfile(session.user.id);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session) {
        setUserId(session.user.id);
        setUserEmail(session.user.email || '');
        setIsLoggedIn(true);
        fetchUserProfile(session.user.id);
      } else {
        setIsLoggedIn(false);
        setUserRole('guest');
        setUserName('');
        setUserId('');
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
    if (isLoggedIn) {
      const loadData = async () => {
        setLoading(true);
        const data = await fetchAnnouncements();
        setAnnouncements(data);
        setLoading(false);
      };

      loadData();

      const channel = supabase
        .channel('schema-db-changes')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'announcements' },
          async (payload) => {
            const updatedData = await fetchAnnouncements();
            setAnnouncements(updatedData);
            if (payload.eventType === 'INSERT' && payload.new.active) {
              setHasUnread(true);
              setShowToast(true);
            }
          }
        )
        .subscribe();

      return () => { supabase.removeChannel(channel); };
    }
  }, [isLoggedIn]);

  const allResources = useMemo(() => [
    ...MAIN_TOOLS.map(t => ({ ...t, catType: 'gestao' as Category })),
    ...PROTOCOLS.map(t => ({ ...t, catType: 'diretrizes' as Category })),
    ...QUICK_LINKS.map(t => ({ ...t, catType: 'sistemas' as Category })),
    ...EVOLUTION_LINKS.map(t => ({ ...t, catType: 'rotina' as Category })),
    ...ATTENDANCE_LINKS.map(t => ({ ...t, catType: 'rotina' as Category }))
  ], []);

  const filteredResources = useMemo(() => {
    let items = allResources;
    if (userRole !== 'admin') {
      items = items.filter(item => item.title !== "Indicadores");
    }
    if (activeCategory !== 'tudo') {
      items = items.filter(item => item.catType === activeCategory);
    }
    if (searchTerm) {
      items = items.filter(item => 
        item.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
        item.description.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    return items;
  }, [allResources, activeCategory, searchTerm, userRole]);

  const handleLogin = (role: 'admin' | 'user' | 'guest', name: string, email?: string) => {
    setUserRole(role);
    setUserName(name);
    setUserEmail(email || '');
    setIsLoggedIn(true);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setIsLoggedIn(false);
    setActiveView('home');
    setUserName('');
    setUserRole('guest');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      // PREVIEW LOCAL IMEDIATO PARA VELOCIDADE VISUAL
      const reader = new FileReader();
      reader.onload = (event) => {
        setTempAvatar(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveProfile = async () => {
    if (!userId) return;
    setIsUpdatingProfile(true);
    try {
      let finalAvatarUrl = userAvatar;

      if (selectedFile) {
        // Mostra feedback de upload
        finalAvatarUrl = await uploadAvatar(userId, selectedFile);
      }

      await updateUserProfile(userId, { 
        full_name: tempName, 
        avatar_url: finalAvatarUrl 
      });

      // Atualiza o estado global para refletir no cabeçalho imediatamente
      setUserName(tempName);
      setUserAvatar(finalAvatarUrl);
      setIsProfileModalOpen(false);
      setSelectedFile(null);
      
      // Força recarregamento do perfil para confirmar cargo
      await fetchUserProfile(userId);
      
      alert("Perfil atualizado com sucesso!");
    } catch (err: any) {
      alert(`Erro: ${err.message}. Verifique se o bucket 'avatars' existe no seu Supabase Storage.`);
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const debugAdminStatus = async () => {
    alert(`DEBUG:\nID: ${userId}\nNome: ${userName}\nCargo Local: ${userRole}\nVerifique o console (F12) para detalhes do banco.`);
    await fetchUserProfile(userId);
  };

  const categories: { id: Category; label: string; icon: string }[] = [
    { id: 'tudo', label: 'Tudo', icon: 'fas fa-grid-2' },
    { id: 'rotina', label: 'Rotina', icon: 'fas fa-clipboard-list' },
    { id: 'diretrizes', label: 'Diretrizes', icon: 'fas fa-book-medical' },
    { id: 'sistemas', label: 'Sistemas', icon: 'fas fa-laptop-medical' },
    { id: 'gestao', label: 'Gestão', icon: 'fas fa-tasks' },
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

      {sidebarOpen && <div className="fixed inset-0 bg-slate-900/60 z-40 lg:hidden backdrop-blur-md transition-opacity" onClick={() => setSidebarOpen(false)} />}

      <aside className={`fixed lg:relative z-50 h-[calc(100vh-2rem)] my-4 ml-4 w-72 bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl rounded-[2rem] border border-slate-200 dark:border-slate-700 shadow-xl transform transition-transform duration-300 ease-out ${sidebarOpen ? 'translate-x-0' : '-translate-x-[110%] lg:translate-x-0'} flex flex-col`}>
        <div className="h-24 flex items-center px-8">
           <div className="flex items-center gap-3 cursor-pointer" onClick={() => setActiveView('home')}>
              <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center text-lg shadow-lg"><i className="fas fa-heartbeat"></i></div>
              <div>
                <h1 className="font-display font-bold text-lg text-slate-800 dark:text-white leading-none tracking-tight">Portal UTI</h1>
                <p className="text-[10px] text-indigo-500 font-bold uppercase tracking-[0.2em] mt-1">Pediátrica HGP</p>
              </div>
           </div>
        </div>

        <div className="flex-1 overflow-y-auto py-2 px-6 space-y-6">
          <div>
            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4 px-2">Navegação Principal</h3>
            <div className="space-y-1.5">
              <button onClick={() => setActiveView('home')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all font-bold text-sm ${activeView === 'home' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/50'}`}><i className="fas fa-home w-5"></i> Início</button>
              <button onClick={() => setActiveView('admissions')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all font-bold text-sm ${activeView === 'admissions' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/50'}`}><i className="fas fa-baby-carriage w-5"></i> Admissão</button>
              <a href="https://docs.google.com/forms/d/e/1FAIpQLSffVPFNbkxavLnGcz7PT4IzlBSrdecHqav29a8pSRiue9aPeQ/viewform?hr_submission=ChkI68rZt7YVEhAIopbW4aoUEgcI44rsqJkREAA" target="_blank" rel="noopener noreferrer" className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all font-bold text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/50"><i className="fas fa-clipboard-check w-5 text-amber-500"></i> Censo</a>
              <button onClick={() => setActiveView('monitoring')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all font-bold text-sm ${activeView === 'monitoring' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/50'}`}><i className="fas fa-heartbeat w-5 text-rose-500"></i> Monitorização</button>
              <button onClick={() => setActiveView('roster')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all font-bold text-sm ${activeView === 'roster' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/50'}`}><i className="fas fa-calendar-alt w-5 text-emerald-500"></i> Minha Escala</button>
            </div>
          </div>
          <div>
            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-4 mb-3">Evoluções</h3>
            <div className="space-y-1.5">
              <button onClick={() => setActiveView('evolution_a')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all font-bold text-sm ${activeView === 'evolution_a' ? 'bg-amber-500 text-white shadow-lg' : 'text-slate-500 dark:text-slate-400 hover:bg-amber-50 dark:hover:bg-amber-900/20 hover:text-amber-600'}`}><i className="fas fa-notes-medical w-5"></i> Posto A</button>
              <button onClick={() => setActiveView('evolution_b')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all font-bold text-sm ${activeView === 'evolution_b' ? 'bg-purple-600 text-white shadow-lg' : 'text-slate-500 dark:text-slate-400 hover:bg-purple-50 dark:hover:bg-purple-900/20 hover:text-purple-600'}`}><i className="fas fa-notes-medical w-5"></i> Posto B</button>
            </div>
          </div>
          {userRole === 'admin' && (
            <div className="pt-2">
              <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-4 mb-3">Administração</h3>
              <button onClick={() => setActiveView('admin')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all font-bold text-sm ${activeView === 'admin' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/50'}`}><i className="fas fa-user-shield w-5 text-indigo-500"></i> Painel Admin</button>
            </div>
          )}
        </div>
        <div className="p-6 mt-auto">
           <button onClick={handleLogout} className="w-full py-3 rounded-xl bg-rose-50 dark:bg-rose-900/20 text-rose-600 font-bold text-xs uppercase tracking-widest hover:bg-rose-100 transition-all flex items-center justify-center gap-2"><i className="fas fa-sign-out-alt"></i> Sair</button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col h-screen overflow-hidden relative">
        <header className="h-20 flex items-center justify-between px-8 sm:px-12 bg-white/40 dark:bg-slate-900/40 backdrop-blur-xl border-b border-slate-200/50 dark:border-slate-700/50 z-30 transition-all">
          <div className="flex items-center gap-6">
             <button onClick={() => setSidebarOpen(true)} className="lg:hidden w-10 h-10 bg-white dark:bg-slate-800 rounded-xl shadow-sm flex items-center justify-center text-slate-500"><i className="fas fa-bars"></i></button>
             <div className="hidden md:flex items-center gap-4 text-slate-400 font-bold text-xs uppercase tracking-widest">
                <span className="flex items-center gap-2"><i className="far fa-calendar-alt text-indigo-500"></i> {currentDate}</span>
             </div>
          </div>
          <div className="flex items-center gap-3">
             <button onClick={() => setIsModalOpen(true)} className="relative w-10 h-10 rounded-xl bg-white dark:bg-slate-800 text-slate-400 hover:text-indigo-500 flex items-center justify-center transition-all border border-slate-100 dark:border-slate-700 shadow-sm">
                <i className="fas fa-bell"></i>
                {hasUnread && <span className="absolute -top-1 -right-1 w-3 h-3 bg-rose-500 rounded-full border-2 border-white dark:border-slate-900 animate-pulse"></span>}
             </button>
             <button onClick={() => setDarkMode(!darkMode)} className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 text-slate-400 hover:text-indigo-500 flex items-center justify-center transition-all border border-slate-100 dark:border-slate-700 shadow-sm">
                {darkMode ? <i className="fas fa-sun"></i> : <i className="fas fa-moon"></i>}
             </button>
             <div className="h-10 w-px bg-slate-200 dark:bg-slate-700 mx-2"></div>
             
             {/* BOTÃO DE PERFIL NO CABEÇALHO */}
             <div 
                onClick={() => setIsProfileModalOpen(true)}
                className="flex items-center gap-3 group cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 p-1.5 rounded-2xl transition-all"
             >
                <div className="text-right hidden sm:block">
                    <div className="flex items-center gap-2 justify-end">
                      {userRole === 'admin' && <span className="px-1.5 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 text-[9px] font-black uppercase tracking-wider border border-indigo-200 dark:border-indigo-800">Admin</span>}
                      <p className="text-xs font-bold text-slate-700 dark:text-slate-200">{userName || 'Membro'}</p>
                    </div>
                    <p className="text-[10px] text-indigo-500 font-bold uppercase tracking-tighter">{userRole === 'admin' ? 'Administrador' : 'Fisioterapeuta'}</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-indigo-600 overflow-hidden flex items-center justify-center text-white shadow-lg ring-2 ring-transparent group-hover:ring-indigo-400 transition-all relative">
                  {userAvatar ? (
                    <img src={userAvatar} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    userName ? userName.substring(0,2).toUpperCase() : 'FT'
                  )}
                  {isUpdatingProfile && (
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                        <i className="fas fa-circle-notch fa-spin text-xs"></i>
                    </div>
                  )}
                </div>
             </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-4 sm:px-8 lg:px-12 pt-6 pb-12">
            <div className="max-w-7xl mx-auto">
                {activeView === 'admissions' ? (
                  <AdmissionsView onBack={() => setActiveView('home')} />
                ) : activeView === 'monitoring' ? (
                  <MonitoringView onBack={() => setActiveView('home')} />
                ) : activeView === 'roster' ? (
                  <UserRosterView userName={userName} onBack={() => setActiveView('home')} />
                ) : activeView === 'evolution_a' ? (
                  <EvolutionView posto="A" onBack={() => setActiveView('home')} />
                ) : activeView === 'evolution_b' ? (
                  <EvolutionView posto="B" onBack={() => setActiveView('home')} />
                ) : (
                  <div className="space-y-8 animate-fadeIn">
                    <div className="relative mt-4">
                        <div className="relative rounded-[2.5rem] p-10 sm:p-14 pb-14 overflow-hidden border border-white/40 dark:border-slate-700 shadow-2xl bg-gradient-to-br from-slate-900 via-indigo-900 to-slate-800">
                             <div className="absolute inset-0 opacity-10 pointer-events-none rounded-[2.5rem]" style={{backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1px)', backgroundSize: '40px 40px'}}></div>
                             <div className="absolute -right-20 -top-20 w-80 h-80 bg-indigo-500/20 rounded-full blur-[100px]"></div>
                            <div className="relative z-10 flex flex-col md:flex-row items-center gap-16 lg:gap-24">
                                <div className="flex-1 text-white max-w-xl text-center md:text-left">
                                     <h2 className="text-4xl md:text-5xl lg:text-6xl font-display font-bold mb-4 tracking-tight leading-none">Central de <br/><span className="text-indigo-400">Comando</span></h2>
                                     <p className="text-slate-300 text-base md:text-lg font-medium mb-10 leading-relaxed max-w-md mx-auto md:mx-0">Monitoramento e ferramentas de suporte para a equipe de fisioterapia pediátrica do HGP.</p>
                                     <div className="flex flex-wrap justify-center md:justify-start gap-4">
                                         <button onClick={() => setActiveView('roster')} className="px-8 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-sm font-bold shadow-xl shadow-indigo-900/40 transition-all flex items-center gap-3 group"><i className="fas fa-calendar-alt transition-transform group-hover:scale-110"></i> Minha Escala</button>
                                         <button onClick={() => setActiveView('monitoring')} className="px-8 py-3.5 bg-white/10 hover:bg-white/20 backdrop-blur-md rounded-2xl text-sm font-bold transition-all border border-white/10 flex items-center gap-3 group"><i className="fas fa-heartbeat transition-transform group-hover:scale-110"></i> Monitorizações</button>
                                     </div>
                                </div>
                                <div className="hidden md:flex flex-col items-end justify-center shrink-0 pr-12 w-[300px]">
                                   <div className="relative pt-4">
                                      <div className="absolute inset-0 bg-indigo-400/20 blur-[60px] rounded-full scale-150 animate-pulse"></div>
                                      <FisioBot greeting={hasUnread ? "Ei! Tem avisos novos no mural!" : greeting} inHero={true} bubblePosition="left" />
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
                              <button key={cat.id} onClick={() => setActiveCategory(cat.id)} className={`flex items-center gap-2.5 px-6 py-2.5 rounded-2xl text-xs font-bold uppercase tracking-wider transition-all duration-300 ${activeCategory === cat.id ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-indigo-600'}`}>
                                <i className={`${cat.icon}`}></i> {cat.label}
                              </button>
                            ))}
                          </div>
                        </div>
                    </div>

                    <div className="min-h-[400px]">
                        <div className="flex items-center gap-3 mb-8 px-2">
                            <div className="w-2 h-8 bg-indigo-500 rounded-full"></div>
                            <h2 className="text-xl font-display font-bold text-slate-800 dark:text-slate-100 uppercase tracking-tight">{categories.find(c => c.id === activeCategory)?.label}</h2>
                        </div>
                        {filteredResources.length > 0 ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 animate-fadeIn">
                              {filteredResources.map((item, idx) => (
                                  <QuickActionCard key={`${activeCategory}-${idx}`} item={item} onClick={(e) => {
                                      if (item.title === "Admissões") { e.preventDefault(); setActiveView('admissions'); }
                                      else if (item.title === "Monitorizações") { e.preventDefault(); setActiveView('monitoring'); }
                                      else if (item.title === "Escala") { e.preventDefault(); setActiveView('roster'); }
                                      else if (item.title === "Posto A") { e.preventDefault(); setActiveView('evolution_a'); }
                                      else if (item.title === "Posto B") { e.preventDefault(); setActiveView('evolution_b'); }
                                  }} />
                              ))}
                          </div>
                        ) : (
                          <div className="flex flex-col items-center justify-center py-20 text-slate-400 animate-fadeIn">
                             <div className="w-20 h-20 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-4 text-3xl"><i className="fas fa-search"></i></div>
                             <p className="font-bold">Nenhum resultado encontrado.</p>
                          </div>
                        )}
                    </div>
                  </div>
                )}
            </div>
        </div>
      </main>

      {/* MODAL DE PERFIL MELHORADO */}
      {isProfileModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/70 backdrop-blur-md" onClick={() => setIsProfileModalOpen(false)}></div>
          <div className="relative bg-white dark:bg-slate-900 w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800 animate-fadeInUp">
            <div className="p-8 text-center">
              <h3 className="text-2xl font-display font-bold mb-6 text-slate-800 dark:text-white">Gerenciar Perfil</h3>
              
              <div className="flex flex-col items-center gap-4 mb-8">
                 <div 
                    onClick={() => fileInputRef.current?.click()}
                    className="w-32 h-32 rounded-[2.5rem] bg-indigo-600 overflow-hidden shadow-2xl ring-4 ring-indigo-50 dark:ring-indigo-900/20 cursor-pointer relative group transition-all hover:scale-105"
                 >
                    {tempAvatar ? (
                      <img src={tempAvatar} alt="Preview" className="w-full h-full object-cover group-hover:opacity-60 transition-opacity" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-4xl font-bold text-white uppercase group-hover:opacity-60 transition-opacity">
                        {tempName.substring(0,2)}
                      </div>
                    )}
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/20">
                        <div className="bg-white/90 text-indigo-600 p-2 rounded-full"><i className="fas fa-camera text-xl"></i></div>
                    </div>
                    {isUpdatingProfile && (
                        <div className="absolute inset-0 bg-indigo-600/60 flex items-center justify-center z-20">
                             <i className="fas fa-circle-notch fa-spin text-white text-3xl"></i>
                        </div>
                    )}
                 </div>
                 <input 
                    type="file" 
                    ref={fileInputRef} 
                    className="hidden" 
                    accept="image/*"
                    onChange={handleFileChange}
                 />
                 <div className="space-y-1">
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">Foto de Perfil</p>
                    <p className="text-[10px] text-slate-400 font-medium">PNG, JPG ou GIF até 2MB</p>
                 </div>
              </div>

              <div className="space-y-4 text-left">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Seu Nome no Portal</label>
                  <input 
                    type="text" 
                    value={tempName} 
                    onChange={e => setTempName(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-indigo-500 transition-all" 
                  />
                </div>
                <div className="p-5 bg-slate-50 dark:bg-slate-950/80 rounded-[1.5rem] border border-slate-100 dark:border-slate-800">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Cargo Atual</span>
                        <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${userRole === 'admin' ? 'bg-indigo-600 text-white shadow-md' : 'bg-slate-200 dark:bg-slate-800 text-slate-500'}`}>
                            {userRole.toUpperCase()}
                        </span>
                    </div>
                    <div className="space-y-2">
                        <p className="text-[10px] text-slate-400">ID da Conta:</p>
                        <div className="bg-white dark:bg-slate-900 p-2 rounded-xl border border-slate-100 dark:border-slate-800 font-mono text-[9px] text-slate-500 break-all select-all flex justify-between items-center">
                            {userId}
                            <i className="fas fa-copy ml-2 opacity-50"></i>
                        </div>
                    </div>
                </div>
              </div>

              <div className="flex flex-col gap-3 mt-8">
                <button 
                  onClick={handleSaveProfile}
                  disabled={isUpdatingProfile}
                  className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold shadow-xl shadow-indigo-100 dark:shadow-none hover:bg-indigo-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isUpdatingProfile ? <i className="fas fa-circle-notch fa-spin"></i> : <i className="fas fa-check-circle"></i>}
                  Salvar Todas as Mudanças
                </button>
                <button onClick={debugAdminStatus} className="text-[9px] font-bold text-slate-400 uppercase hover:text-indigo-500 transition-all underline decoration-slate-200 underline-offset-4">Diagnosticar Erros de Acesso</button>
                <button onClick={() => setIsProfileModalOpen(false)} className="w-full py-3 rounded-2xl font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-all text-sm">Fechar</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showToast && (
          <div onClick={() => setIsModalOpen(true)} className="fixed bottom-8 right-8 z-[60] bg-slate-900 text-white p-5 rounded-3xl shadow-2xl flex items-center gap-5 animate-slideUp cursor-pointer hover:scale-105 transition-all border border-slate-700 min-w-[300px]">
              <div className="w-12 h-12 rounded-2xl bg-indigo-600 flex items-center justify-center text-lg shadow-lg animate-bounce"><i className="fas fa-bullhorn"></i></div>
              <div className="flex-1"><h4 className="font-bold text-sm">Novo Aviso no Mural</h4><p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5 tracking-wider">Clique para ler as atualizações</p></div>
              <button onClick={(e) => { e.stopPropagation(); setShowToast(false); }} className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-slate-500 hover:text-white"><i className="fas fa-times"></i></button>
          </div>
      )}

      <AnnouncementsModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} announcements={announcements} loading={loading} />
      <style>{`
        .animate-fadeIn { animation: fadeIn 0.4s ease-out; }
        .animate-slideUp { animation: slideUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        .animate-fadeInUp { animation: fadeInUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes slideUp { from { transform: translateY(100px) scale(0.9); opacity: 0; } to { transform: translateY(0) scale(1); opacity: 1; } }
        @keyframes fadeInUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>
    </div>
  );
};

export default App;
