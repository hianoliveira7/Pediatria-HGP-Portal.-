import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Toaster, toast } from 'sonner';
import { fetchAnnouncements, fetchMyPendingTasks, fetchProfiles, updateUserStatus } from './services/api';
import { Announcement, UserProfile, UserTask, ChatMessage, PrivateMessage } from './types';
import { supabase } from './lib/supabase';
import {
  auth,
  subscribeFirebaseAuth,
  signOutFirebase,
  getRegistrationInFlight,
  setRegistrationInFlight,
  syncFirebaseProfileInFirestore,
} from './src/lib/firebase';
import QuickActionCard from './components/QuickActionCard';
import AnnouncementsModal from './components/AnnouncementsModal';
import UserProfileModal from './components/UserProfileModal';
import SendPendencyModal from './components/SendPendencyModal';
import ReceivedPendencyModal from './components/ReceivedPendencyModal';
import PrivateChatPopup from './components/PrivateChatPopup';
import OnboardingTutorial from './components/OnboardingTutorial';
import FisioBot from './components/FisioBot';
import SearchBar from './components/SearchBar';
import AdmissionsView from './components/AdmissionsView';
import MonitoringView from './components/MonitoringView';
import EvolutionView from './components/EvolutionView';
import LoginScreen from './components/LoginScreen';
import AdminDashboard from './components/AdminDashboard';
import UserRosterView from './components/UserRosterView';
import CalculatorsView from './components/CalculatorsView';
import HacorCalculatorView from './components/HacorCalculatorView';
import DocumentLibraryView from './components/DocumentLibraryView';
import VMSimulatorView from './components/VMSimulatorView';
import CareIndicatorsModule from './components/indicators/CareIndicatorsModule';
import HomeLiveCardCarousel, { HomeNavTarget } from './components/HomeLiveCardCarousel';
import { MAIN_TOOLS, PROTOCOLS, QUICK_LINKS, EVOLUTION_LINKS, ATTENDANCE_LINKS } from './constants';

type Category = 'tudo' | 'rotina' | 'diretrizes' | 'sistemas' | 'gestao';
type ViewType =
  | 'home'
  | 'admissions'
  | 'monitoring'
  | 'admin'
  | 'roster'
  | 'evolution_a'
  | 'evolution_b'
  | 'passagem'
  | 'calculators'
  | 'hacor'
  | 'vmsim'
  | 'protocols'
  | 'studies'
  | 'care_indicators';

const App: React.FC = () => {
  const [darkMode, setDarkMode] = useState<boolean>(() => localStorage.getItem('theme') === 'dark');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userRole, setUserRole] = useState<'admin' | 'user'>('user');
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isPendencyModalOpen, setIsPendencyModalOpen] = useState(false);
  const [isTutorialOpen, setIsTutorialOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [greeting, setGreeting] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [currentDate, setCurrentDate] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [activeView, setActiveView] = useState<ViewType>('home');
  const [admissionsTab, setAdmissionsTab] = useState<'form' | 'search'>('form');
  const [activeCategory, setActiveCategory] = useState<Category>('tudo');
  const [showPopupBar, setShowPopupBar] = useState(true);

  const [receivedTask, setReceivedTask] = useState<UserTask | null>(null);
  const [allProfiles, setAllProfiles] = useState<UserProfile[]>([]);
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set());
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [isTeamListOpen, setIsTeamListOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatImportant, setIsChatImportant] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [activePrivateChatRecipient, setActivePrivateChatRecipient] = useState<UserProfile | null>(null);
  const [unreadPrivateMessages, setUnreadPrivateMessages] = useState<Record<string, number>>({});
  const [lastNotification, setLastNotification] = useState<{ sender: string; message: string } | null>(null);
  const [intrusiveNotification, setIntrusiveNotification] = useState<{ sender: string; message: string; isPrivate: boolean; isImportant?: boolean } | null>(null);
  const [nextShift, setNextShift] = useState<any>(null);
  const [pendingTasksCount, setPendingTasksCount] = useState(0);

  const chatEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isChatOpen) {
      scrollToBottom();
    }
  }, [isChatOpen, chatMessages]);

  const allProfilesRef = useRef(allProfiles);
  const isTeamListOpenRef = useRef(isTeamListOpen);
  const isChatOpenRef = useRef(isChatOpen);
  const activePrivateChatRecipientRef = useRef(activePrivateChatRecipient);

  useEffect(() => { allProfilesRef.current = allProfiles; }, [allProfiles]);
  useEffect(() => { isTeamListOpenRef.current = isTeamListOpen; }, [isTeamListOpen]);
  useEffect(() => { isChatOpenRef.current = isChatOpen; }, [isChatOpen]);
  useEffect(() => { activePrivateChatRecipientRef.current = activePrivateChatRecipient; }, [activePrivateChatRecipient]);

  const STATUS_OPTIONS = [
    { label: 'Disponível', color: 'bg-emerald-500', icon: 'fa-check-circle' },
    { label: 'No Posto', color: 'bg-blue-500', icon: 'fa-hospital' },
    { label: 'Em Atendimento', color: 'bg-indigo-500', icon: 'fa-user-md' },
    { label: 'Condução de Paciente', color: 'bg-amber-500', icon: 'fa-stretcher' },
    { label: 'Almoço/Intervalo', color: 'bg-rose-500', icon: 'fa-utensils' },
    { label: 'Ocupado', color: 'bg-slate-500', icon: 'fa-minus-circle' }
  ];

  const getStatusColor = (statusName?: string) => {
    const option = STATUS_OPTIONS.find(o => o.label === statusName);
    return option ? option.color : 'bg-slate-300';
  };

  const isProfileIncomplete = useMemo(() => {
    if (!isLoggedIn || !currentUser) return false;
    return !currentUser.full_name ||
      !currentUser.phone ||
      !currentUser.professional_register ||
      !currentUser.avatar_url ||
      !currentUser.specialty;
  }, [isLoggedIn, currentUser]);

  const loadMyTasks = useCallback(async (userId: string) => {
    try {
      const tasks = await fetchMyPendingTasks(userId);
      setPendingTasksCount(tasks.length);
      const now = Date.now();

      const availableTasks = tasks.filter(t => {
        const snoozeUntil = localStorage.getItem(`snooze_${t.id}`);
        if (snoozeUntil && parseInt(snoozeUntil) > now) {
          return false;
        }
        if (snoozeUntil) localStorage.removeItem(`snooze_${t.id}`);
        return true;
      });

      if (availableTasks.length > 0) {
        setReceivedTask(availableTasks[0]);
      } else {
        setReceivedTask(null);
      }
    } catch (err) {
      console.error('Erro ao carregar pendências:', err);
    }
  }, []);

  const handleSnoozeTask = (taskId: string) => {
    const oneHour = 60 * 60 * 1000;
    const snoozeUntil = Date.now() + oneHour;
    localStorage.setItem(`snooze_${taskId}`, snoozeUntil.toString());
    setReceivedTask(null);
  };

  const validateAndFetchProfile = useCallback(async (userId: string, displayName?: string | null) => {
    try {
      const profile = await syncFirebaseProfileInFirestore(displayName || undefined);
      if (!profile) {
        await signOutFirebase();
        setIsLoggedIn(false);
        return;
      }
      const role = (profile.role || 'user').toLowerCase();
      const isApproved = profile.is_approved === true || role === 'admin';
      if (!isApproved) {
        await signOutFirebase();
        setIsLoggedIn(false);
        toast.warning('Sua conta ainda não foi liberada pelo administrador.');
        return;
      }
      setCurrentUser(profile as UserProfile);
      setUserRole(role === 'admin' ? 'admin' : 'user');
      setIsLoggedIn(true);

      loadMyTasks(userId);
    } catch (err: any) {
      if (err?.code === 'NOT_REGISTERED') {
        await signOutFirebase().catch(() => {});
        setIsLoggedIn(false);
        toast.warning('Conta ainda não cadastrada. Solicite acesso na aba "Solicitar Cadastro".');
      } else if (err?.status === 401 || err?.status === 403) {
        await signOutFirebase().catch(() => {});
        setIsLoggedIn(false);
      } else {
        console.error('Erro temporário ao validar sessão:', err);
        toast.error('Banco de dados reconectando. Tente novamente em instantes.');
      }
    }
  }, [loadMyTasks]);

  useEffect(() => {
    const unsubscribe = subscribeFirebaseAuth((firebaseUser) => {
      if (getRegistrationInFlight()) {
        return;
      }
      if (firebaseUser) {
        validateAndFetchProfile(firebaseUser.uid, firebaseUser.displayName);
      } else {
        setIsLoggedIn(false);
        setCurrentUser(null);
        setUserRole('user');
        setActiveView('home');
        setOnlineUserIds(new Set());
        setAllProfiles([]);
      }
    });

    return () => {
      unsubscribe();
    };
  }, [validateAndFetchProfile]);

  const loadAnnouncements = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const data = await fetchAnnouncements();
      setAnnouncements(data);
    } catch (err) {
      console.error('Erro ao carregar mural:', err);
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  const loadProfiles = useCallback(async () => {
    try {
      const profiles = await fetchProfiles();
      setAllProfiles(profiles);
    } catch (err) {
      console.error('Erro ao carregar perfis:', err);
    }
  }, []);

  const loadNextShift = useCallback(async (_userId: string, userName: string) => {
    try {
      const now = new Date();
      const monthYear = `${(now.getMonth() + 1).toString().padStart(2, '0')}/${now.getFullYear()}`;
      const { fetchGlobalRoster } = await import('./services/api');
      const roster = await fetchGlobalRoster(monthYear);

      const myShifts = roster
        .filter(s => s.staff.some(n => n.toLowerCase().trim().includes(userName.toLowerCase().trim())))
        .sort((a, b) => parseInt(a.date.split('/')[0]) - parseInt(b.date.split('/')[0]));

      const today = now.getDate();
      const currentHour = now.getHours();

      const next = myShifts.find(s => {
        const shiftDay = parseInt(s.date.split('/')[0]);
        if (shiftDay > today) return true;
        if (shiftDay === today) {
          if (s.period === 'Manhã' && currentHour < 13) return true;
          if (s.period === 'Tarde' && currentHour < 19) return true;
          if (s.period === 'Noite' && currentHour < 24) return true;
        }
        return false;
      });
      setNextShift(next || null);
    } catch (err) {
      console.error('Erro ao carregar próximo plantão:', err);
    }
  }, []);

  const loadChatMessages = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('chat_messages')
        .select('*')
        .order('created_at', { ascending: true })
        .limit(100);

      if (error) {
        console.error('Error loading messages:', error);
      } else {
        const formatted = (data || []).map((m: any) => {
          if (m.message && m.message.startsWith('[IMPORTANT] ')) {
            return {
              ...m,
              message: m.message.substring(12),
              is_important: true
            };
          }
          return m;
        });
        setChatMessages(formatted);
      }
    } catch (err) {
      console.error('Erro ao carregar chat:', err);
    }
  }, []);

  const sendChatMessage = async () => {
    if (!chatInput.trim() || !currentUser) return;

    const msgContent = chatInput.trim();
    const isImportant = isChatImportant;
    setChatInput('');
    setIsChatImportant(false);

    const optimisticMsg: ChatMessage = {
      id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `msg-${Date.now()}`,
      sender_id: currentUser.id,
      sender_name: currentUser.full_name,
      message: msgContent,
      created_at: new Date().toISOString(),
      is_important: isImportant,
    };

    setChatMessages(prev => [...prev, optimisticMsg].slice(-100));

    try {
      const { error } = await supabase.from('chat_messages').insert([{
        id: optimisticMsg.id,
        sender_id: currentUser.id,
        sender_name: currentUser.full_name,
        message: isImportant ? `[IMPORTANT] ${msgContent}` : msgContent,
      }]);

      if (error) {
        console.error('Error sending message:', error);
        setChatMessages(prev => prev.filter(m => m.id !== optimisticMsg.id));
        toast.error('Erro ao enviar mensagem.');
      }
    } catch (err) {
      console.error('Erro ao enviar mensagem:', err);
      setChatMessages(prev => prev.filter(m => m.id !== optimisticMsg.id));
    }
  };

  const handleStatusChange = async (status: string) => {
    if (!currentUser) return;

    const oldStatus = currentUser.status;
    setCurrentUser(prev => prev ? { ...prev, status } : null);
    setAllProfiles(prev => prev.map(p => p.id === currentUser.id ? { ...p, status } : p));

    try {
      await updateUserStatus(currentUser.id, status);
      setShowStatusMenu(false);
    } catch (err) {
      console.error('Erro ao atualizar status:', err);
      setCurrentUser(prev => prev ? { ...prev, status: oldStatus } : null);
      setAllProfiles(prev => prev.map(p => p.id === currentUser.id ? { ...p, status: oldStatus } : p));
      toast.error('Não foi possível atualizar seu status.');
    }
  };

  useEffect(() => {
    if (!isLoggedIn || !currentUser) return;
    const checkSnoozedInterval = setInterval(() => {
      loadMyTasks(currentUser.id);
    }, 60000);
    return () => clearInterval(checkSnoozedInterval);
  }, [isLoggedIn, currentUser, loadMyTasks]);

  useEffect(() => {
    if (!isLoggedIn || !currentUser?.id) return;
    loadAnnouncements();
    loadProfiles();
    loadChatMessages();
    if (currentUser?.full_name) {
      loadNextShift(currentUser.id, currentUser.full_name);
    }
  }, [isLoggedIn, currentUser?.id, currentUser?.full_name, loadAnnouncements, loadProfiles, loadChatMessages, loadNextShift]);

  useEffect(() => {
    if (!isLoggedIn || !currentUser?.id) return;

    const announcementsChannel = supabase
      .channel('realtime_announcements')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'announcements' },
        (payload: any) => {
          loadAnnouncements(false);
          if (payload.eventType === 'INSERT') {
            setShowPopupBar(true);
          }
        }
      )
      .subscribe();

    const chatChannel = supabase
      .channel('realtime_chat')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'chat_messages' },
        (payload: any) => {
          const rawMsg = payload.new as ChatMessage;
          const msg = { ...rawMsg };
          if (msg.message && msg.message.startsWith('[IMPORTANT] ')) {
            msg.is_important = true;
            msg.message = msg.message.substring(12);
          }

          setChatMessages(prev => {
            if (prev.some(m => m.id === msg.id)) return prev;
            return [...prev, msg].slice(-100);
          });

          if (msg.sender_id !== currentUser.id) {
            if (msg.is_important) {
              setIntrusiveNotification({ sender: msg.sender_name, message: msg.message, isPrivate: false, isImportant: true });
              setLastNotification({ sender: msg.sender_name, message: `🚨 IMPORTANTE: ${msg.message}` });
            } else if (!isTeamListOpenRef.current || !isChatOpenRef.current) {
              setIntrusiveNotification({ sender: msg.sender_name, message: msg.message, isPrivate: false });
              setLastNotification({ sender: msg.sender_name, message: msg.message });
            }
          }
        }
      )
      .subscribe();

    const profilesChannel = supabase
      .channel('realtime_profiles', {
        config: {
          presence: {
            key: currentUser.id,
          },
        },
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'profiles' },
        (payload: any) => {
          if (payload.eventType === 'INSERT') {
            setAllProfiles(prev => [...prev, payload.new as UserProfile].sort((a, b) => (a.full_name || '').localeCompare(b.full_name || '')));
          } else if (payload.eventType === 'UPDATE') {
            setAllProfiles(prev => prev.map(p => p.id === payload.new.id ? { ...p, ...payload.new } : p));
            if (payload.new.id === currentUser.id) {
              setCurrentUser(prev => prev ? { ...prev, ...payload.new } : null);
            }
          }
        }
      )
      .on('presence', { event: 'sync' }, () => {
        const state = profilesChannel.presenceState();
        setOnlineUserIds(new Set(Object.keys(state)));
      })
      .subscribe(async (status: string) => {
        if (status === 'SUBSCRIBED') {
          await profilesChannel.track({
            online_at: new Date().toISOString(),
          });
        }
      });

    const tasksChannel = supabase
      .channel('realtime_tasks')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'user_tasks',
          filter: `recipient_id=eq.${currentUser.id}`
        },
        (payload: any) => {
          if (payload.new.recipient_id === currentUser.id) {
            setReceivedTask(payload.new as UserTask);
            setPendingTasksCount(prev => prev + 1);
          }
        }
      )
      .subscribe();

    const privateMessagesChannel = supabase
      .channel('global_private_messages')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'private_messages',
          filter: `recipient_id=eq.${currentUser.id}`
        },
        (payload: any) => {
          const msg = payload.new as PrivateMessage;
          const senderProfile = allProfilesRef.current.find((p: UserProfile) => p.id === msg.sender_id);
          const senderName = senderProfile?.full_name || 'Colega';

          if (activePrivateChatRecipientRef.current?.id !== msg.sender_id) {
            setIntrusiveNotification({ sender: senderName, message: msg.message, isPrivate: true });

            setUnreadPrivateMessages(prev => ({
              ...prev,
              [msg.sender_id]: (prev[msg.sender_id] || 0) + 1
            }));

            setLastNotification({
              sender: senderName,
              message: msg.message
            });

            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
              new Notification(`Nova mensagem de ${senderName}`, {
                body: msg.message,
                icon: '/favicon.ico'
              });
            }
          }
        }
      )
      .subscribe();

    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }

    return () => {
      announcementsChannel.unsubscribe();
      profilesChannel.unsubscribe();
      tasksChannel.unsubscribe();
      chatChannel.unsubscribe();
      privateMessagesChannel.unsubscribe();
    };
  }, [isLoggedIn, currentUser?.id, loadAnnouncements]);

  useEffect(() => {
    if (lastNotification) {
      const timer = setTimeout(() => setLastNotification(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [lastNotification]);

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
    if (activeCategory !== 'tudo') items = items.filter(item => (item as any).catType === activeCategory);
    if (searchTerm) items = items.filter(item => item.title.toLowerCase().includes(searchTerm.toLowerCase()));
    return items;
  }, [allResources, activeCategory, searchTerm]);

  const activeAnnouncements = useMemo(() =>
    announcements.filter(a => a.ativo !== false),
  [announcements]);

  const latestAnnouncement = useMemo(() => activeAnnouncements[0], [activeAnnouncements]);

  const handleCardClick = (title: string, e: React.MouseEvent) => {
    if (title === 'Admissões') { e.preventDefault(); setActiveView('admissions'); setAdmissionsTab('form'); }
    else if (title === 'Monitorizações') { e.preventDefault(); setActiveView('monitoring'); }
    else if (title === 'Escala') { e.preventDefault(); setActiveView('roster'); }
    else if (title === 'Posto A') { e.preventDefault(); setActiveView('evolution_a'); }
    else if (title === 'Posto B') { e.preventDefault(); setActiveView('evolution_b'); }
    else if (title === 'Passagem de Plantão') { e.preventDefault(); setActiveView('passagem'); }
    else if (title === 'Calc. VM') { e.preventDefault(); setActiveView('calculators'); }
    else if (title === 'Simulador de VM') { e.preventDefault(); setActiveView('vmsim'); }
    else if (title === 'HACOR') { e.preventDefault(); setActiveView('hacor'); }
    else if (title === 'Protocolos') { e.preventDefault(); setActiveView('protocols'); }
    else if (title === 'Estudos') { e.preventDefault(); setActiveView('studies'); }
    else if (title === 'Controle de UTI' || title === 'Indicadores Assistenciais' || title === 'Indicadores de UTI') { e.preventDefault(); setActiveView('care_indicators'); }
    else if (title === 'Pendências') { e.preventDefault(); setIsPendencyModalOpen(true); }
  };

  const handleCarouselNavigate = (target: HomeNavTarget) => {
    if (target === 'admin' && userRole !== 'admin') return;
    if (target === 'admissions') setAdmissionsTab('form');
    setActiveView(target);
  };

  const handleProfileComplete = () => {
    setIsProfileModalOpen(false);
    validateAndFetchProfile(currentUser?.id || '');

    const tutorialSeen = localStorage.getItem('tutorial_v1_seen');
    if (!tutorialSeen && userRole === 'user') {
      setTimeout(() => setIsTutorialOpen(true), 1000);
    }
  };

  const closeTutorial = () => {
    setIsTutorialOpen(false);
    localStorage.setItem('tutorial_v1_seen', 'true');
  };

  const handleLogout = async () => {
    setRegistrationInFlight(false);
    try {
      await signOutFirebase();
    } catch (e) {
      console.error('Sign out error:', e);
    }
    setIsLoggedIn(false);
    setCurrentUser(null);
    setUserRole('user');
    setActiveView('home');
    setOnlineUserIds(new Set());
    setAllProfiles([]);
  };

  if (!isLoggedIn) {
    return (
      <LoginScreen
        onLogin={(role, _name, _email, profile) => {
          if (profile) {
            setCurrentUser(profile);
            setUserRole(role);
            setIsLoggedIn(true);
            loadMyTasks(profile.id);
          } else if (auth.currentUser) {
            validateAndFetchProfile(auth.currentUser.uid, auth.currentUser.displayName);
          }
        }}
      />
    );
  }
  if (activeView === 'admin' && userRole === 'admin') {
    return (
      <AdminDashboard
        currentUser={currentUser}
        onBack={() => setActiveView('home')}
        onLogout={handleLogout}
        darkMode={darkMode}
        setDarkMode={setDarkMode}
      />
    );
  }

  const navItemClass = (view: ViewType, activeOverride?: boolean) => {
    const isActive = activeOverride !== undefined ? activeOverride : activeView === view;
    return `w-full flex items-center ${isSidebarCollapsed ? 'justify-center px-0' : 'gap-3 px-4'} py-3 rounded-2xl transition-all font-bold text-sm ${
      isActive
        ? 'bg-indigo-600 text-white shadow-lg'
        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
    }`;
  };

  return (
    <div className="h-screen bg-slate-50 dark:bg-[#0B1120] transition-colors duration-300 flex overflow-hidden font-sans">
      <Toaster position="top-right" richColors />
      {sidebarOpen && <div className="fixed inset-0 bg-slate-900/60 z-40 lg:hidden backdrop-blur-md" onClick={() => setSidebarOpen(false)} />}

      <aside className={`fixed lg:relative z-50 h-[calc(100vh-2rem)] my-4 ml-4 ${isSidebarCollapsed ? 'w-20' : 'w-72'} bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl rounded-[2rem] border border-slate-200 dark:border-slate-700 shadow-xl transition-all duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-[115%] lg:translate-x-0'} flex flex-col`}>
        <div className={`h-24 flex items-center ${isSidebarCollapsed ? 'justify-center px-0' : 'px-8'} relative`}>
          <div className="flex items-center cursor-pointer" onClick={() => { setActiveView('home'); setSidebarOpen(false); }}>
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center text-lg shadow-lg shrink-0"><i className="fas fa-heartbeat"></i></div>
            {!isSidebarCollapsed && (
              <div className="ml-3 overflow-hidden whitespace-nowrap">
                <h1 className="font-display font-bold text-lg text-slate-800 dark:text-white leading-none">Portal UTI</h1>
                <p className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold uppercase tracking-widest mt-1">Pediátrica HGP</p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            className="hidden lg:flex absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-full items-center justify-center text-[10px] text-slate-400 hover:text-indigo-600 shadow-sm z-50 transition-transform"
            style={{ transform: `translateY(-50%) rotate(${isSidebarCollapsed ? '180deg' : '0deg'})` }}
            title={isSidebarCollapsed ? 'Expandir menu' : 'Recolher menu'}
          >
            <i className="fas fa-chevron-left"></i>
          </button>
        </div>

        <div className={`flex-1 overflow-y-auto py-2 ${isSidebarCollapsed ? 'px-2' : 'px-6'} space-y-6`}>
          <div className="space-y-1">
            <button onClick={() => { setActiveView('home'); setSidebarOpen(false); }} className={navItemClass('home')} title={isSidebarCollapsed ? 'Início' : ''}><i className={`fas fa-home w-5 ${activeView === 'home' ? 'text-white' : 'text-indigo-500 dark:text-indigo-400'}`}></i> {!isSidebarCollapsed && 'Início'}</button>
            <button
              onClick={() => { setActiveView('admissions'); setAdmissionsTab('form'); setSidebarOpen(false); }}
              className={navItemClass('admissions', activeView === 'admissions' && admissionsTab === 'form')}
              title={isSidebarCollapsed ? 'Admissão' : ''}
            >
              <i className={`fas fa-baby-carriage w-5 ${activeView === 'admissions' && admissionsTab === 'form' ? 'text-white' : 'text-indigo-500 dark:text-indigo-400'}`}></i> {!isSidebarCollapsed && 'Admissão'}
            </button>
            <button
              onClick={() => { setActiveView('admissions'); setAdmissionsTab('search'); setSidebarOpen(false); }}
              className={navItemClass('admissions', activeView === 'admissions' && admissionsTab === 'search')}
              title={isSidebarCollapsed ? 'Buscar Pacientes' : ''}
            >
              <i className={`fas fa-search w-5 ${activeView === 'admissions' && admissionsTab === 'search' ? 'text-white' : 'text-indigo-500 dark:text-indigo-400'}`}></i> {!isSidebarCollapsed && 'Buscar Pacientes'}
            </button>
            <button onClick={() => { setActiveView('passagem'); setSidebarOpen(false); }} className={navItemClass('passagem')} title={isSidebarCollapsed ? 'Passagem de Plantão' : ''}><i className={`fas fa-print w-5 ${activeView === 'passagem' ? 'text-white' : 'text-indigo-500 dark:text-indigo-400'}`}></i> {!isSidebarCollapsed && 'Passagem de Plantão'}</button>
            <button onClick={() => { setActiveView('monitoring'); setSidebarOpen(false); }} className={navItemClass('monitoring')} title={isSidebarCollapsed ? 'Monitorização' : ''}><i className={`fas fa-heartbeat w-5 ${activeView === 'monitoring' ? 'text-white' : 'text-indigo-500 dark:text-indigo-400'}`}></i> {!isSidebarCollapsed && 'Monitorização'}</button>
            <button onClick={() => { setActiveView('care_indicators'); setSidebarOpen(false); }} className={navItemClass('care_indicators')} title={isSidebarCollapsed ? 'Indicadores UTI' : ''}><i className={`fas fa-chart-line w-5 ${activeView === 'care_indicators' ? 'text-white' : 'text-sky-500'}`}></i> {!isSidebarCollapsed && 'Indicadores UTI'}</button>
            <button onClick={() => { setActiveView('calculators'); setSidebarOpen(false); }} className={navItemClass('calculators')} title={isSidebarCollapsed ? 'Calculadoras' : ''}><i className={`fas fa-calculator w-5 ${activeView === 'calculators' ? 'text-white' : 'text-indigo-500 dark:text-indigo-400'}`}></i> {!isSidebarCollapsed && 'Calculadoras'}</button>
            <button onClick={() => { setActiveView('hacor'); setSidebarOpen(false); }} className={navItemClass('hacor')} title={isSidebarCollapsed ? 'HACOR' : ''}><i className={`fas fa-lungs w-5 ${activeView === 'hacor' ? 'text-white' : 'text-indigo-500 dark:text-indigo-400'}`}></i> {!isSidebarCollapsed && 'HACOR'}</button>
            <button onClick={() => { setActiveView('vmsim'); setSidebarOpen(false); }} className={navItemClass('vmsim')} title={isSidebarCollapsed ? 'Simulador de VM' : ''}><i className={`fas fa-laptop-medical w-5 ${activeView === 'vmsim' ? 'text-white' : 'text-emerald-500'}`}></i> {!isSidebarCollapsed && 'Simulador de VM'}</button>
            <button onClick={() => { setActiveView('roster'); setSidebarOpen(false); }} className={navItemClass('roster')} title={isSidebarCollapsed ? 'Minha Escala' : ''}><i className={`fas fa-calendar-alt w-5 ${activeView === 'roster' ? 'text-white' : 'text-indigo-500 dark:text-indigo-400'}`}></i> {!isSidebarCollapsed && 'Minha Escala'}</button>
          </div>

          <div className="space-y-1">
            {!isSidebarCollapsed && <h3 className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest px-4 mb-2">Evoluções</h3>}
            <button onClick={() => { setActiveView('evolution_a'); setSidebarOpen(false); }} className={navItemClass('evolution_a')} title={isSidebarCollapsed ? 'Posto A' : ''}><i className={`fas fa-notes-medical w-5 ${activeView === 'evolution_a' ? 'text-white' : 'text-amber-500'}`}></i> {!isSidebarCollapsed && 'Posto A'}</button>
            <button onClick={() => { setActiveView('evolution_b'); setSidebarOpen(false); }} className={navItemClass('evolution_b')} title={isSidebarCollapsed ? 'Posto B' : ''}><i className={`fas fa-notes-medical w-5 ${activeView === 'evolution_b' ? 'text-white' : 'text-purple-500'}`}></i> {!isSidebarCollapsed && 'Posto B'}</button>
          </div>

          <div className="space-y-1">
            {!isSidebarCollapsed && <h3 className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest px-4 mb-2">Biblioteca</h3>}
            <button onClick={() => { setActiveView('protocols'); setSidebarOpen(false); }} className={navItemClass('protocols')} title={isSidebarCollapsed ? 'Protocolos' : ''}><i className={`fas fa-book-medical w-5 ${activeView === 'protocols' ? 'text-white' : 'text-indigo-500 dark:text-indigo-400'}`}></i> {!isSidebarCollapsed && 'Protocolos'}</button>
            <button onClick={() => { setActiveView('studies'); setSidebarOpen(false); }} className={navItemClass('studies')} title={isSidebarCollapsed ? 'Estudos' : ''}><i className={`fas fa-graduation-cap w-5 ${activeView === 'studies' ? 'text-white' : 'text-indigo-500 dark:text-indigo-400'}`}></i> {!isSidebarCollapsed && 'Estudos'}</button>
          </div>

          {userRole === 'admin' && (
            <div className="space-y-1">
              {!isSidebarCollapsed && <h3 className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest px-4 mb-2">Administração</h3>}
              <button onClick={() => { setActiveView('admin'); setSidebarOpen(false); }} className={navItemClass('admin')} title={isSidebarCollapsed ? 'Painel Admin' : ''}><i className="fas fa-user-shield w-5 text-indigo-600 dark:text-indigo-500"></i> {!isSidebarCollapsed && 'Painel Admin'}</button>
            </div>
          )}
        </div>

        <div className={`p-5 mt-auto ${isSidebarCollapsed ? 'flex flex-col items-center' : ''}`}>
          {userRole === 'user' && (
            <button
              onClick={() => setIsTutorialOpen(true)}
              className="w-full py-2.5 mb-2 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-400 font-bold text-[10px] uppercase tracking-widest transition-all flex items-center justify-center gap-2 hover:bg-indigo-100"
              title={isSidebarCollapsed ? 'Ajuda / Guia' : ''}
            >
              <i className="fas fa-question-circle"></i> {!isSidebarCollapsed && 'Ajuda / Guia'}
            </button>
          )}
          <button onClick={handleLogout} className="w-full py-3 rounded-xl bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 font-bold text-xs uppercase tracking-widest hover:bg-rose-100 transition-all flex items-center justify-center gap-2" title={isSidebarCollapsed ? 'Sair' : ''}><i className="fas fa-sign-out-alt"></i> {!isSidebarCollapsed && 'Sair'}</button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col h-screen overflow-hidden relative">
        <header className="h-20 flex items-center justify-between px-8 bg-white/40 dark:bg-slate-900/40 backdrop-blur-xl border-b border-slate-200/50 dark:border-slate-700/50 z-30">
          <div className="flex items-center gap-6">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden w-10 h-10 bg-white dark:bg-slate-800 rounded-xl shadow-sm flex items-center justify-center text-slate-500 dark:text-slate-400"><i className="fas fa-bars"></i></button>
            <span className="hidden md:block text-slate-500 dark:text-slate-300 font-bold text-xs uppercase tracking-widest"><i className="far fa-calendar-alt text-indigo-500 mr-2"></i> {currentDate}</span>
          </div>

          <div className="flex items-center gap-3">
            <button onClick={() => setIsModalOpen(true)} className="relative w-10 h-10 rounded-xl bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-indigo-500 flex items-center justify-center border border-slate-100 dark:border-slate-700 transition-colors shadow-sm">
              <i className="fas fa-bullhorn"></i>
              {activeAnnouncements.length > 0 && <span className="absolute -top-1 -right-1 w-3 h-3 bg-rose-500 border-2 border-white dark:border-slate-900 rounded-full"></span>}
            </button>
            <button onClick={() => setDarkMode(!darkMode)} className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-indigo-500 flex items-center justify-center border border-slate-100 dark:border-slate-700 transition-colors shadow-sm">{darkMode ? <i className="fas fa-sun"></i> : <i className="fas fa-moon"></i>}</button>

            <div className="relative">
              <button
                onClick={() => setShowStatusMenu(!showStatusMenu)}
                className="flex items-center gap-4 ml-2 hover:bg-white/50 dark:hover:bg-slate-800/50 p-2 pr-3 rounded-3xl transition-all group"
              >
                <div className="text-right hidden sm:block">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors leading-tight">{currentUser?.full_name?.split(' ')[0] || 'Profissional'}</p>
                  <div className="flex items-center justify-end gap-1.5 mt-0.5">
                    <span className={`w-2 h-2 rounded-full ${getStatusColor(currentUser?.status)}`}></span>
                    <p className="text-[9px] text-indigo-600 dark:text-indigo-400 font-black uppercase tracking-tighter">
                      {currentUser?.status || (userRole === 'admin' ? 'Admin' : 'Fisioterapeuta')}
                    </p>
                  </div>
                </div>
                <div className="relative w-12 h-12 rounded-2xl bg-indigo-600 flex items-center justify-center text-white shadow-xl text-base font-black uppercase overflow-hidden border-2 border-white dark:border-slate-800 group-hover:border-indigo-500 group-hover:scale-105 transition-all">
                  {currentUser?.avatar_url ? <img src={currentUser.avatar_url} className="w-full h-full object-cover" alt="avatar" /> : (currentUser?.full_name?.substring(0, 2) || 'US')}
                  <div className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-slate-900 ${getStatusColor(currentUser?.status)} shadow-sm`}></div>
                </div>
              </button>

              {showStatusMenu && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowStatusMenu(false)}></div>
                  <div className="absolute top-full right-0 mt-3 w-64 bg-white dark:bg-slate-800 rounded-3xl shadow-2xl border border-slate-100 dark:border-slate-700 z-50 overflow-hidden animate-fadeIn">
                    <div className="p-4 border-b border-slate-50 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50">
                      <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Definir meu Status</h4>
                    </div>
                    <div className="p-2">
                      {STATUS_OPTIONS.map((opt) => (
                        <button
                          key={opt.label}
                          onClick={() => handleStatusChange(opt.label)}
                          className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all hover:bg-slate-50 dark:hover:bg-slate-700/50 group ${currentUser?.status === opt.label ? 'bg-indigo-50 dark:bg-indigo-900/20' : ''}`}
                        >
                          <div className={`w-8 h-8 rounded-lg ${opt.color} text-white flex items-center justify-center text-xs shadow-sm group-hover:scale-110 transition-transform`}>
                            <i className={`fas ${opt.icon}`}></i>
                          </div>
                          <span className={`text-xs font-bold ${currentUser?.status === opt.label ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-600 dark:text-slate-300'}`}>{opt.label}</span>
                          {currentUser?.status === opt.label && <i className="fas fa-check ml-auto text-indigo-600 text-[10px]"></i>}
                        </button>
                      ))}
                    </div>
                    <div className="p-2 border-t border-slate-50 dark:border-slate-700">
                      <button
                        onClick={() => { setIsProfileModalOpen(true); setShowStatusMenu(false); }}
                        className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-all"
                      >
                        <i className="fas fa-user-circle w-8 text-center"></i>
                        <span className="text-xs font-bold">Ver Perfil Completo</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-4 sm:px-8 lg:px-12 pt-6 pb-6">
          <div className="max-w-7xl mx-auto flex flex-col min-h-full">
            <div className="flex-1">
              {activeView === 'admissions' ? (
                <AdmissionsView
                  currentUser={currentUser}
                  onBack={() => setActiveView('home')}
                  userRole={userRole}
                  initialTab={admissionsTab}
                  onTabChange={(tab) => setAdmissionsTab(tab)}
                />
              ) :
               activeView === 'monitoring' ? <MonitoringView onBack={() => setActiveView('home')} userRole={userRole} /> :
               activeView === 'vmsim' ? <VMSimulatorView onBack={() => setActiveView('home')} /> :
               activeView === 'roster' ? <UserRosterView userName={currentUser?.full_name || ''} onBack={() => setActiveView('home')} userRole={userRole} /> :
               activeView === 'calculators' ? <CalculatorsView onBack={() => setActiveView('home')} /> :
               activeView === 'hacor' ? <HacorCalculatorView onBack={() => setActiveView('home')} /> :
               activeView === 'protocols' ? <DocumentLibraryView category="protocolo" onBack={() => setActiveView('home')} /> :
               activeView === 'studies' ? <DocumentLibraryView category="estudo" onBack={() => setActiveView('home')} /> :
               activeView === 'evolution_a' ? <EvolutionView key="evolution-a" posto="A" onBack={() => setActiveView('home')} userRole={userRole} currentUser={currentUser} /> :
               activeView === 'evolution_b' ? <EvolutionView key="evolution-b" posto="B" onBack={() => setActiveView('home')} userRole={userRole} currentUser={currentUser} /> :
               activeView === 'passagem' ? <EvolutionView key="passagem" posto="A" onBack={() => setActiveView('home')} userRole={userRole} currentUser={currentUser} initialPrintModalOpen={true} /> :
               activeView === 'care_indicators' && currentUser ? <CareIndicatorsModule currentUser={currentUser} onBack={() => setActiveView('home')} /> :
                <div className="space-y-8 animate-fadeIn pb-24">
                  <HomeLiveCardCarousel
                    greeting={greeting}
                    userRole={userRole}
                    currentUser={currentUser}
                    allProfiles={allProfiles}
                    onlineUserIds={onlineUserIds}
                    latestAnnouncement={latestAnnouncement}
                    pendingTasksCount={pendingTasksCount}
                    nextShift={nextShift}
                    isHomeActive={activeView === 'home'}
                    onNavigate={handleCarouselNavigate}
                    onOpenTeam={() => setIsTeamListOpen(true)}
                    onOpenAnnouncements={() => setIsModalOpen(true)}
                    onOpenPendency={() => setIsPendencyModalOpen(true)}
                  />

                  <div className="relative z-10 space-y-6">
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

            {activeView === 'home' && (
              <footer className="mt-auto py-8 text-center border-t border-slate-200/50 dark:border-slate-800/50">
                <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.3em]">Portal UTI Pediátrica HGP • Desenvolvido por Hian Oliveira</p>
              </footer>
            )}
          </div>
        </div>

        {/* Barra Pop-up de Avisos */}
        {activeView !== 'admin' && latestAnnouncement && showPopupBar && (
          <div className="fixed top-24 right-6 w-full max-w-md px-4 z-[60] animate-fadeIn">
            <div className={`flex items-center gap-4 p-4 rounded-3xl border shadow-2xl backdrop-blur-xl bg-white/90 dark:bg-slate-900/90 transition-all ${
              latestAnnouncement.prioridade?.toLowerCase().includes('alta') ? 'border-rose-500/50' :
              latestAnnouncement.prioridade?.toLowerCase().includes('baixa') ? 'border-sky-400/50' : 'border-amber-400/50'
            }`}>
              <div className={`w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center text-xl shadow-lg ${
                latestAnnouncement.prioridade?.toLowerCase().includes('alta') ? 'bg-rose-500 text-white' :
                latestAnnouncement.prioridade?.toLowerCase().includes('baixa') ? 'bg-sky-400 text-white' : 'bg-amber-400 text-white'
              }`}>
                <i className="fas fa-bullhorn animate-bounce"></i>
              </div>
              <div className="flex-1 overflow-hidden cursor-pointer" onClick={() => setIsModalOpen(true)}>
                <div className="flex items-center gap-2 mb-0.5">
                  <h4 className="font-bold text-slate-800 dark:text-white text-sm truncate">{latestAnnouncement.titulo}</h4>
                  <span className="text-[8px] font-black uppercase text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded-md">{latestAnnouncement.data}</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 font-medium">{latestAnnouncement.mensagem}</p>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => setIsModalOpen(true)} className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl text-[9px] font-black uppercase tracking-widest text-slate-600 dark:text-slate-300 transition-all">Ver Todos</button>
                <button onClick={() => setShowPopupBar(false)} className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:bg-rose-50 hover:text-rose-500 transition-all">
                  <i className="fas fa-times"></i>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      <AnnouncementsModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} announcements={announcements} loading={loading} />
      <SendPendencyModal isOpen={isPendencyModalOpen} onClose={() => setIsPendencyModalOpen(false)} currentUserId={currentUser?.id || ''} currentUserName={currentUser?.full_name || ''} />
      <ReceivedPendencyModal
        task={receivedTask}
        onClose={() => { setReceivedTask(null); if (currentUser) loadMyTasks(currentUser.id); }}
        onSnooze={handleSnoozeTask}
      />
      <UserProfileModal
        isOpen={isProfileModalOpen || isProfileIncomplete}
        onClose={() => setIsProfileModalOpen(false)}
        currentUser={currentUser}
        onProfileUpdate={handleProfileComplete}
        mandatory={isProfileIncomplete}
      />
      <OnboardingTutorial isOpen={isTutorialOpen} onClose={closeTutorial} />

      {/* Alerta Intrusivo para Mensagens */}
      {intrusiveNotification && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-fadeIn">
          <div className={`w-full max-w-md bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 shadow-2xl border-4 ${intrusiveNotification.isImportant ? 'border-rose-500 shadow-[0_0_50px_rgba(244,63,94,0.4)]' : 'border-indigo-500 shadow-[0_0_50px_rgba(79,70,229,0.4)]'} relative overflow-hidden`}>
            <div className="flex flex-col items-center text-center">
              <div className={`w-20 h-20 rounded-3xl ${intrusiveNotification.isImportant ? 'bg-rose-600' : 'bg-indigo-600'} text-white flex items-center justify-center text-3xl shadow-xl mb-6 animate-bounce`}>
                <i className={`fas ${intrusiveNotification.isImportant ? 'fa-exclamation-triangle' : (intrusiveNotification.isPrivate ? 'fa-comment-medical' : 'fa-users')}`}></i>
              </div>

              <h3 className={`text-2xl font-display font-black ${intrusiveNotification.isImportant ? 'text-rose-600' : 'text-slate-900 dark:text-white'} mb-2`}>
                {intrusiveNotification.isImportant ? 'COMUNICADO IMPORTANTE' : (intrusiveNotification.isPrivate ? 'Mensagem Privada' : 'Mensagem do Grupo')}
              </h3>

              <p className={`text-[10px] font-black ${intrusiveNotification.isImportant ? 'text-rose-600/60' : 'text-indigo-600 dark:text-indigo-400'} uppercase tracking-[0.2em] mb-6`}>
                Enviado por: {intrusiveNotification.sender}
              </p>

              <div className={`w-full p-6 rounded-3xl ${intrusiveNotification.isImportant ? 'bg-rose-50 dark:bg-rose-900/30 border-rose-100 dark:border-rose-800' : 'bg-slate-50 dark:bg-slate-900/50 border-slate-100 dark:border-slate-700'} border mb-8`}>
                <p className={`text-lg italic font-medium leading-relaxed ${intrusiveNotification.isImportant ? 'text-rose-900 dark:text-rose-100' : 'text-slate-800 dark:text-slate-200'}`}>
                  "{intrusiveNotification.message}"
                </p>
              </div>

              <button
                onClick={() => setIntrusiveNotification(null)}
                className={`w-full py-4 ${intrusiveNotification.isImportant ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-500/30' : 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-500/30'} text-white rounded-2xl font-bold text-sm uppercase tracking-widest shadow-xl transition-all active:scale-95`}
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}

      {currentUser && activePrivateChatRecipient && (
        <PrivateChatPopup
          currentUser={currentUser}
          recipient={activePrivateChatRecipient}
          onClose={() => setActivePrivateChatRecipient(null)}
        />
      )}

      {/* Widget Flutuante da Equipe (FAB) */}
      <div className="fixed bottom-8 right-8 z-[70] flex flex-col items-end gap-4">
        {isTeamListOpen && (
          <div className="w-80 bg-white dark:bg-slate-900 rounded-[2rem] shadow-2xl border border-slate-100 dark:border-slate-800 overflow-hidden animate-fadeIn">
            <div className="p-5 border-b border-slate-50 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex items-center justify-between">
              <div>
                <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Equipe & Chat</h4>
                <p className="text-[8px] text-indigo-600 dark:text-indigo-400 font-bold uppercase mt-0.5">Comunicação em tempo real</p>
              </div>
              <button onClick={() => setIsTeamListOpen(false)} className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-400 hover:bg-rose-50 hover:text-rose-500 transition-all">
                <i className="fas fa-times text-xs"></i>
              </button>
            </div>

            <div className="flex border-b border-slate-50 dark:border-slate-800">
              <button
                onClick={() => setIsChatOpen(false)}
                className={`flex-1 py-3 text-[10px] font-black uppercase tracking-widest transition-all ${!isChatOpen ? 'text-indigo-600 border-b-2 border-indigo-600' : 'text-slate-400'}`}
              >
                Equipe
              </button>
              <button
                onClick={() => setIsChatOpen(true)}
                className={`flex-1 py-3 text-[10px] font-black uppercase tracking-widest transition-all ${isChatOpen ? 'text-indigo-600 border-b-2 border-indigo-600' : 'text-slate-400'}`}
              >
                Chat
              </button>
            </div>

            {!isChatOpen ? (
              <div className="max-h-96 overflow-y-auto p-3 space-y-2">
                {allProfiles.filter(p => p.id !== currentUser?.id && onlineUserIds.has(p.id)).length === 0 ? (
                  <div className="py-8 text-center">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Nenhum colega online</p>
                  </div>
                ) : (
                  allProfiles.filter(p => p.id !== currentUser?.id && onlineUserIds.has(p.id)).map((profile) => (
                    <div
                      key={profile.id}
                      onClick={() => {
                        setActivePrivateChatRecipient(profile);
                        setUnreadPrivateMessages(prev => {
                          const newUnread = { ...prev };
                          delete newUnread[profile.id];
                          return newUnread;
                        });
                      }}
                      className="flex items-center gap-3 p-2.5 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-all group cursor-pointer relative"
                    >
                      <div className="relative shrink-0">
                        <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold text-[10px] overflow-hidden border border-indigo-200 dark:border-indigo-800">
                          {profile.avatar_url ? <img src={profile.avatar_url} className="w-full h-full object-cover" alt="avatar" /> : (profile.full_name?.substring(0, 2) || 'US')}
                        </div>
                        <div className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-slate-900 ${getStatusColor(profile.status)} shadow-sm`}></div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-bold text-slate-800 dark:text-white truncate">{profile.full_name}</p>
                        <p className={`text-[8px] font-black uppercase tracking-tighter ${profile.status ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'}`}>
                          {profile.status || 'Offline'}
                        </p>
                      </div>
                      {unreadPrivateMessages[profile.id] > 0 && (
                        <div className="absolute top-2 right-2 w-5 h-5 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center animate-bounce shadow-lg">
                          {unreadPrivateMessages[profile.id]}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="flex flex-col h-96">
                <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/30 dark:bg-slate-900/30">
                  {chatMessages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-slate-400">
                      <i className="fas fa-comments text-2xl mb-2 opacity-20"></i>
                      <p className="text-[10px] font-bold uppercase tracking-widest">Inicie a conversa</p>
                    </div>
                  ) : (
                    chatMessages.map((msg, idx) => (
                      <div key={msg.id || idx} className={`flex flex-col ${msg.sender_id === currentUser?.id ? 'items-end' : 'items-start'}`}>
                        <div className="flex items-center gap-1.5 mb-1">
                          {msg.is_important && (
                            <span className="text-[7px] font-black bg-rose-500 text-white px-1 rounded-sm uppercase flex items-center gap-0.5">
                              <i className="fas fa-exclamation-triangle"></i> Importante
                            </span>
                          )}
                          <span className={`${msg.is_important ? 'text-rose-600 font-black' : 'text-slate-400 font-bold'} text-[8px]`}>
                            {msg.sender_name}
                          </span>
                        </div>
                        <div className={`px-3 py-2 rounded-2xl text-[11px] max-w-[85%] shadow-sm ${
                          msg.sender_id === currentUser?.id
                            ? (msg.is_important ? 'bg-rose-600 text-white rounded-tr-none' : 'bg-indigo-600 text-white rounded-tr-none')
                            : (msg.is_important ? 'bg-rose-50 dark:bg-rose-900/20 text-rose-800 dark:text-rose-200 rounded-tl-none border border-rose-200 dark:border-rose-800' : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-tl-none border border-slate-100 dark:border-slate-700')
                        }`}>
                          {msg.message}
                        </div>
                      </div>
                    ))
                  )}
                  <div ref={chatEndRef} />
                </div>
                <div className="p-3 border-t border-slate-50 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col gap-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && sendChatMessage()}
                      placeholder="Mensagem..."
                      className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-xl px-3 py-2 text-[11px] focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    />
                    <button
                      onClick={sendChatMessage}
                      disabled={!chatInput.trim()}
                      className={`w-9 h-9 ${isChatImportant ? 'bg-rose-600 animate-pulse' : 'bg-indigo-600'} text-white rounded-xl flex items-center justify-center hover:opacity-80 transition-all disabled:opacity-50 disabled:cursor-not-allowed`}
                    >
                      <i className={`fas ${isChatImportant ? 'fa-exclamation-triangle' : 'fa-paper-plane'} text-xs`}></i>
                    </button>
                  </div>

                  {userRole === 'admin' && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setIsChatImportant(!isChatImportant)}
                        className={`text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-lg border-2 transition-all flex items-center gap-1.5 ${
                          isChatImportant
                            ? 'bg-rose-50 text-rose-600 border-rose-200'
                            : 'bg-slate-50 text-slate-400 border-slate-100'
                        }`}
                      >
                        <i className="fas fa-bullhorn text-[10px]"></i>
                        Importante
                        {isChatImportant && <span className="w-1.5 h-1.5 bg-rose-500 rounded-full animate-ping"></span>}
                      </button>
                      <span className="text-[8px] text-slate-400 italic font-medium">Ativar para notificar todos</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {lastNotification && !isTeamListOpen && (
          <div className="bg-white dark:bg-slate-900 px-6 py-4 rounded-[2rem] shadow-2xl border border-indigo-100 dark:border-indigo-800 animate-fadeIn max-w-[280px] relative group cursor-pointer" onClick={() => setIsTeamListOpen(true)}>
            <div className="absolute -bottom-2 right-8 w-4 h-4 bg-white dark:bg-slate-900 border-r border-b border-indigo-100 dark:border-indigo-800 rotate-45"></div>
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 shrink-0 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-lg">
                <i className="fas fa-comment-dots"></i>
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest mb-0.5">Nova Mensagem</p>
                <p className="text-xs font-bold text-slate-800 dark:text-white truncate">{lastNotification.sender}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-tight mt-1 italic">"{lastNotification.message}"</p>
              </div>
            </div>
          </div>
        )}

        <button
          onClick={() => setIsTeamListOpen(!isTeamListOpen)}
          className={`group relative flex items-center gap-3 p-4 rounded-full shadow-2xl transition-all duration-500 hover:scale-105 active:scale-95 ${isTeamListOpen ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900' : 'bg-indigo-600 text-white'}`}
        >
          <div className="flex items-center gap-2 px-1">
            <div className="relative">
              <i className={`fas ${isTeamListOpen ? 'fa-users-slash' : 'fa-users'} text-lg`}></i>
              {!isTeamListOpen && allProfiles.filter(p => p.id !== currentUser?.id && onlineUserIds.has(p.id)).length > 0 && (
                <span className="absolute -top-2 -right-2 w-5 h-5 bg-rose-500 text-white text-[10px] font-black flex items-center justify-center rounded-full border-2 border-indigo-600 animate-bounce">
                  {allProfiles.filter(p => p.id !== currentUser?.id && onlineUserIds.has(p.id)).length}
                </span>
              )}
            </div>
            {!isTeamListOpen && (
              <span className="text-[10px] font-black uppercase tracking-widest pr-2 hidden sm:block">Equipe</span>
            )}
          </div>
        </button>
      </div>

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
