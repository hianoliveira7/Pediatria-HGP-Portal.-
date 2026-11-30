
import React, { useMemo, useState, useEffect } from 'react';
import { DutyShift, UserProfile } from '../types';
import { fetchGlobalRoster, fetchProfiles, updateRosterShift, notifyAdminsAboutSwap } from '../services/api';
import { toast } from 'sonner';

const cleanStaffName = (name: string): string => {
  if (!name) return '';
  return name.replace(/\s*\[.*?\]/g, '').trim();
};

interface Props {
  userName: string;
  onBack: () => void;
  userRole?: 'admin' | 'user';
}

const UserRosterView: React.FC<Props> = ({ userName, onBack, userRole }) => {
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [roster, setRoster] = useState<DutyShift[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'calendario' | 'lista'>('calendario');
  const [allProfiles, setAllProfiles] = useState<UserProfile[]>([]);
  const [filterOnlyMine, setFilterOnlyMine] = useState(true);

  const [proposingSwapShiftId, setProposingSwapShiftId] = useState<string | null>(null);
  const [swapTargetColleague, setSwapTargetColleague] = useState<string>('');
  const [swapTargetShiftId, setSwapTargetShiftId] = useState<string>('');

  const currentUserProfile = useMemo(() => {
    return allProfiles.find(p => p.full_name?.toLowerCase().trim() === userName.toLowerCase().trim()) || null;
  }, [allProfiles, userName]);

  const monthYear = useMemo(() => `${(currentMonth + 1).toString().padStart(2, '0')}/${currentYear}`, [currentMonth, currentYear]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [rosterData, profilesData] = await Promise.all([
          fetchGlobalRoster(monthYear),
          fetchProfiles()
        ]);
        setRoster(rosterData);
        setAllProfiles(profilesData);
        setSelectedDay(null);
      } catch (err) {
        console.error("Erro escala:", err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [monthYear]);

  const daysInMonth = useMemo(() => new Date(currentYear, currentMonth + 1, 0).getDate(), [currentMonth, currentYear]);
  const firstDayOfMonth = useMemo(() => new Date(currentYear, currentMonth, 1).getDay(), [currentMonth, currentYear]);
  const monthName = useMemo(() => new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(currentYear, currentMonth)), [currentYear, currentMonth]);

  const myShifts = useMemo(() => {
    return roster.filter(shift => 
      shift.staff.some(name => name.toLowerCase().trim().includes(userName.toLowerCase().trim()))
    ).sort((a, b) => {
        const dayA = parseInt(a.date.split('/')[0]);
        const dayB = parseInt(b.date.split('/')[0]);
        return dayA - dayB;
    });
  }, [roster, userName]);

  const stats = useMemo(() => {
    return {
      manha: myShifts.filter(s => s.period === 'Manhã').length,
      tarde: myShifts.filter(s => s.period === 'Tarde').length,
      noite: myShifts.filter(s => s.period === 'Noite').length,
      total: myShifts.length
    };
  }, [myShifts]);

  const todayStr = useMemo(() => {
    const d = new Date();
    return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}`;
  }, []);

  const getDayDetails = (dateStr: string) => {
    return roster.filter(s => s.date === dateStr);
  };

  const handleAnnounceShift = async (shift: DutyShift) => {
    try {
      const userIdx = shift.staff.findIndex(n => cleanStaffName(n).toLowerCase() === userName.toLowerCase());
      if (userIdx === -1) {
        toast.error("Você não faz parte deste plantão.");
        return;
      }
      
      const updatedStaff = [...shift.staff];
      updatedStaff[userIdx] = `${cleanStaffName(userName)} [ANUNCIADO]`;
      
      const rosterId = shift.id;
      if (!rosterId) {
        toast.error("Referência da escala inválida.");
        return;
      }
      
      await updateRosterShift(rosterId, updatedStaff);
      
      // Notify admin
      const message = `🔄 [ESCALA] Fisioterapeuta ${cleanStaffName(userName)} colocou o plantão de ${shift.date} (${shift.period}) para anúncio de doação/troca.`;
      await notifyAdminsAboutSwap(cleanStaffName(userName), message);
      
      // Refresh
      const rosterData = await fetchGlobalRoster(monthYear);
      setRoster(rosterData);
      toast.success("Plantão anunciado para troca/doação com sucesso!");
    } catch (err) {
      console.error(err);
      toast.error("Erro ao anunciar plantão.");
    }
  };

  const handleCancelAnnouncement = async (shift: DutyShift) => {
    try {
      const userIdx = shift.staff.findIndex(n => cleanStaffName(n).toLowerCase() === userName.toLowerCase());
      if (userIdx === -1) return;
      
      const updatedStaff = [...shift.staff];
      updatedStaff[userIdx] = cleanStaffName(userName);
      
      const rosterId = shift.id;
      if (!rosterId) return;
      
      await updateRosterShift(rosterId, updatedStaff);
      
      const rosterData = await fetchGlobalRoster(monthYear);
      setRoster(rosterData);
      toast.success("Anúncio de troca do seu plantão foi cancelado e mantido com você.");
    } catch (err) {
      console.error(err);
      toast.error("Erro ao cancelar anúncio.");
    }
  };

  const handleAcceptShift = async (shift: DutyShift, announcedPersonName: string) => {
    try {
      const announcedIdx = shift.staff.indexOf(announcedPersonName);
      if (announcedIdx === -1) {
        toast.error("Este plantão não está mais anunciado.");
        return;
      }
      
      const updatedStaff = [...shift.staff];
      updatedStaff[announcedIdx] = cleanStaffName(userName);
      
      const rosterId = shift.id;
      if (!rosterId) return;
      
      await updateRosterShift(rosterId, updatedStaff);
      
      // Notify Admin
      const message = `🔄 [ESCALA] Fisioterapeuta ${cleanStaffName(userName)} assumiu o plantão de ${shift.date} (${shift.period}) que havia sido anunciado por ${cleanStaffName(announcedPersonName)}.`;
      await notifyAdminsAboutSwap(cleanStaffName(userName), message);
      
      const rosterData = await fetchGlobalRoster(monthYear);
      setRoster(rosterData);
      toast.success(`Parabéns! Você assumiu o plantão de ${cleanStaffName(announcedPersonName)} com sucesso.`);
    } catch (err) {
      console.error(err);
      toast.error("Erro ao assumir plantão anunciado.");
    }
  };

  const handleProposeSwap = async (shift: DutyShift, targetColleague: string, targetColleagueShiftId: string) => {
    try {
      if (!targetColleague || !targetColleagueShiftId) {
        toast.error("Selecione um plantão para realizar a permuta.");
        return;
      }
      
      const userIdx = shift.staff.findIndex(n => cleanStaffName(n).toLowerCase() === userName.toLowerCase());
      if (userIdx === -1) return;
      
      // Encontrar o plantão do outro profissional correspondente
      const targetShift = roster.find(s => s.id === targetColleagueShiftId);
      if (!targetShift) {
        toast.error("Plantão do colega não foi encontrado.");
        return;
      }
      
      const updatedStaff = [...shift.staff];
      // Sub-tag de solicitação de troca contendo: [SOLICITA_TROCA|COLLEAGUE_NAME|COLLEAGUE_SHIFT_ID]
      updatedStaff[userIdx] = `${cleanStaffName(userName)} [SOLICITA_TROCA|${cleanStaffName(targetColleague)}|${targetColleagueShiftId}]`;
      
      const rosterId = shift.id;
      if (!rosterId) return;
      
      await updateRosterShift(rosterId, updatedStaff);
      
      // Notify Admin
      const message = `🔄 [ESCALA] Fisioterapeuta ${cleanStaffName(userName)} propôs uma troca direta do seu plantão de ${shift.date} (${shift.period}) com o plantão de ${cleanStaffName(targetColleague)} de ${targetShift.date} (${targetShift.period}).`;
      await notifyAdminsAboutSwap(cleanStaffName(userName), message);
      
      const rosterData = await fetchGlobalRoster(monthYear);
      setRoster(rosterData);
      
      // Clear input state
      setProposingSwapShiftId(null);
      setSwapTargetColleague('');
      setSwapTargetShiftId('');
      toast.success(`Proposta de permuta enviada para ${cleanStaffName(targetColleague)}!`);
    } catch (err) {
      console.error(err);
      toast.error("Erro ao propor permuta.");
    }
  };

  const handleActionSwapProposal = async (userShift: DutyShift, swapProposerStaffToken: string, action: 'accept' | 'reject') => {
    try {
      const parts = swapProposerStaffToken.match(/\[SOLICITA_TROCA\|(.*?)\|(.*?)\]/);
      if (!parts) return;
      
      const proposerName = cleanStaffName(swapProposerStaffToken.split(' [')[0]);
      const targetColleagueShiftId = parts[2];
      
      // Encontrar o plantão do atual usuário (userName) correspondente ao targetColleagueShiftId
      const colleagueShift = roster.find(s => s.id === targetColleagueShiftId);
      if (!colleagueShift) {
        toast.error("Não foi possível localizar o plantão correspondente.");
        return;
      }
      
      if (action === 'reject') {
        const proposerIdx = userShift.staff.indexOf(swapProposerStaffToken);
        if (proposerIdx !== -1) {
          const updatedProposerStaff = [...userShift.staff];
          updatedProposerStaff[proposerIdx] = proposerName;
          await updateRosterShift(userShift.id!, updatedProposerStaff);
        }
        toast.success("Você recusou a proposta de permuta.");
      } else {
        const proposerIdx = userShift.staff.indexOf(swapProposerStaffToken);
        if (proposerIdx === -1) {
          toast.error("Plantão do proponente não está mais disponível.");
          return;
        }
        
        const recipientIdx = colleagueShift.staff.findIndex(n => cleanStaffName(n).toLowerCase() === userName.toLowerCase());
        if (recipientIdx === -1) {
          toast.error("Seu plantão correspondente não foi localizado ou você não está escalado nele.");
          return;
        }
        
        // Executar a permuta
        const updatedProposerStaff = [...userShift.staff];
        updatedProposerStaff[proposerIdx] = cleanStaffName(userName);
        
        const updatedColleagueStaff = [...colleagueShift.staff];
        updatedColleagueStaff[recipientIdx] = proposerName;
        
        await updateRosterShift(userShift.id!, updatedProposerStaff);
        await updateRosterShift(colleagueShift.id!, updatedColleagueStaff);
        
        // Notify Admins
        const message = `🔄 [ESCALA] Permuta realizada! ${proposerName} e ${cleanStaffName(userName)} trocaram seus plantões: ${userShift.date} (${userShift.period}) passou para ${cleanStaffName(userName)}, e ${colleagueShift.date} (${colleagueShift.period}) passou para ${proposerName}.`;
        await notifyAdminsAboutSwap(cleanStaffName(userName), message);
        
        toast.success(`Sucesso! Seus plantões foram permutados com ${proposerName}.`);
      }
      
      const rosterData = await fetchGlobalRoster(monthYear);
      setRoster(rosterData);
    } catch (err) {
      console.error(err);
      toast.error("Erro ao gerenciar proposta de permuta.");
    }
  };

  const getCellClass = (dayAllShifts: DutyShift[], myShiftsOnDay: DutyShift[], isMyDay: boolean, isSelected: boolean, isToday: boolean) => {
    const anyAnnounced = dayAllShifts.some(s => s.staff.some(n => n.includes('[ANUNCIADO]')));
    const anySwap = dayAllShifts.some(s => s.staff.some(n => n.includes('[SOLICITA_TROCA|')));
    
    const myShiftAnnounced = myShiftsOnDay.some(s => s.staff.some(n => cleanStaffName(n).toLowerCase() === userName.toLowerCase() && n.includes('[ANUNCIADO]')));
    const myShiftSwap = myShiftsOnDay.some(s => s.staff.some(n => cleanStaffName(n).toLowerCase() === userName.toLowerCase() && n.includes('[SOLICITA_TROCA|')));

    let base = 'aspect-square rounded-2xl border flex flex-col items-center justify-center transition-all relative overflow-hidden ';
    if (isMyDay) {
      if (myShiftAnnounced) {
        base += 'bg-gradient-to-br from-amber-500 to-amber-600 border-amber-400 shadow-amber-500/20 shadow-lg text-white scale-[1.05] z-10 animate-pulse';
      } else if (myShiftSwap) {
        base += 'bg-gradient-to-br from-purple-500 to-indigo-600 border-purple-400 shadow-purple-500/20 shadow-lg text-white scale-[1.05] z-10';
      } else {
        base += 'bg-indigo-600 border-indigo-500 shadow-lg text-white scale-[1.05] z-10';
      }
    } else {
      if (anyAnnounced) {
        base += 'bg-amber-50 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 hover:bg-amber-100/90 dark:hover:bg-amber-900/30';
      } else if (anySwap) {
        base += 'bg-purple-50 dark:bg-purple-950/20 border-purple-300 dark:border-purple-800 text-purple-900 dark:text-purple-200 hover:bg-purple-100/90 dark:hover:bg-purple-900/30';
      } else {
        base += 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 hover:border-indigo-300 text-slate-700 dark:text-slate-300';
      }
    }
    
    if (isSelected) base += ' ring-4 ring-indigo-300 dark:ring-indigo-900';
    if (isToday) base += ' ring-2 ring-emerald-500';
    return base;
  };

  const getSpanClass = (dayAllShifts: DutyShift[], isMyDay: boolean) => {
    const anyAnnounced = dayAllShifts.some(s => s.staff.some(n => n.includes('[ANUNCIADO]')));
    const anySwap = dayAllShifts.some(s => s.staff.some(n => n.includes('[SOLICITA_TROCA|')));

    if (isMyDay) return 'text-white text-xs font-black';
    if (anyAnnounced) return 'text-amber-850 dark:text-amber-300 text-xs font-black';
    if (anySwap) return 'text-purple-850 dark:text-purple-300 text-xs font-black';
    return 'text-slate-500 dark:text-slate-400 text-xs font-bold';
  };

  if (loading) return <div className="h-full flex items-center justify-center text-indigo-500"><i className="fas fa-circle-notch fa-spin text-4xl"></i></div>;

  return (
    <div className="flex flex-col h-full animate-fadeIn pb-10">
      <div className="flex flex-col md:flex-row items-center justify-between mb-8 gap-6 px-2">
        <div className="flex items-center gap-4 w-full md:w-auto">
          <button onClick={onBack} className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-indigo-600 transition-all shadow-sm"><i className="fas fa-arrow-left"></i></button>
          <div>
            <h2 className="text-3xl font-display font-bold">Minha Escala</h2>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-2">{userName}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-3 bg-white dark:bg-slate-800 px-4 py-2 rounded-xl border shadow-sm">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Somente meus plantões</span>
                <button 
                  onClick={() => setFilterOnlyMine(!filterOnlyMine)}
                  className={`w-10 h-5 rounded-full transition-all relative ${filterOnlyMine ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-slate-700'}`}
                >
                  <div className={`absolute top-1 w-3 h-3 rounded-full bg-white transition-all ${filterOnlyMine ? 'left-6' : 'left-1'}`}></div>
                </button>
            </div>
            <div className="flex bg-white dark:bg-slate-800 p-1 rounded-xl shadow-sm border">
                <button onClick={() => setViewMode('calendario')} className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${viewMode === 'calendario' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400'}`}>Grade</button>
                <button onClick={() => setViewMode('lista')} className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${viewMode === 'lista' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400'}`}>Lista</button>
            </div>
            <div className="flex items-center gap-4 bg-white dark:bg-slate-800 p-2 rounded-2xl border shadow-sm">
                <button 
                  onClick={() => {
                    setCurrentMonth(prev => {
                      if (prev === 0) {
                        setCurrentYear(y => y - 1);
                        return 11;
                      }
                      return prev - 1;
                    });
                  }} 
                  className="w-10 h-10 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                  <i className="fas fa-chevron-left text-slate-400"></i>
                </button>
                <span className="text-[10px] font-black uppercase tracking-widest min-w-[120px] text-center">{monthName} {currentYear}</span>
                <button 
                  onClick={() => {
                    setCurrentMonth(prev => {
                      if (prev === 11) {
                        setCurrentYear(y => y + 1);
                        return 0;
                      }
                      return prev + 1;
                    });
                  }} 
                  className="w-10 h-10 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                  <i className="fas fa-chevron-right text-slate-400"></i>
                </button>
            </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-10">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-[2rem] border shadow-sm flex items-center gap-5">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 flex items-center justify-center text-2xl"><i className="fas fa-sun"></i></div>
              <div><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">MANHÃ</p><p className="text-3xl font-bold">{stats.manha}</p></div>
          </div>
          <div className="bg-white dark:bg-slate-800 p-6 rounded-[2rem] border shadow-sm flex items-center gap-5">
              <div className="w-14 h-14 rounded-2xl bg-sky-50 dark:bg-sky-900/30 text-sky-600 flex items-center justify-center text-2xl"><i className="fas fa-cloud-sun"></i></div>
              <div><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">TARDE</p><p className="text-3xl font-bold">{stats.tarde}</p></div>
          </div>
          <div className="bg-white dark:bg-slate-800 p-6 rounded-[2rem] border shadow-sm flex items-center gap-5">
              <div className="w-14 h-14 rounded-2xl bg-purple-50 dark:bg-purple-900/30 text-purple-600 flex items-center justify-center text-2xl"><i className="fas fa-moon"></i></div>
              <div><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">NOITE</p><p className="text-3xl font-bold">{stats.noite}</p></div>
          </div>
          <div className="bg-indigo-600 p-6 rounded-[2rem] shadow-xl flex items-center gap-5 text-white">
              <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center text-2xl"><i className="fas fa-calendar-check"></i></div>
              <div><p className="text-[10px] font-black opacity-80 uppercase tracking-widest">Total no Mês</p><p className="text-3xl font-bold">{stats.total}</p></div>
          </div>
      </div>

      {viewMode === 'calendario' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 bg-white/40 dark:bg-slate-800/40 backdrop-blur-md rounded-[3rem] p-8 border border-slate-200 dark:border-slate-700 shadow-xl">
            <div className="grid grid-cols-7 gap-3">
                {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(d => (
                <div key={d} className="text-center text-[10px] font-black text-slate-400 uppercase py-2">{d}</div>
                ))}
                {Array.from({ length: firstDayOfMonth }).map((_, i) => (
                <div key={`empty-${i}`} className="aspect-square opacity-0"></div>
                ))}
                {Array.from({ length: daysInMonth }).map((_, i) => {
                const day = i + 1;
                const dateStr = `${day.toString().padStart(2, '0')}/${(currentMonth + 1).toString().padStart(2, '0')}`;
                const dayAllShifts = getDayDetails(dateStr);
                const myShiftsOnDay = dayAllShifts.filter(s => s.staff.some(n => n.toLowerCase().includes(userName.toLowerCase())));
                const isMyDay = myShiftsOnDay.length > 0;
                const isToday = dateStr === todayStr && currentMonth === new Date().getMonth();
                const isSelected = selectedDay === dateStr;
                
                // Se o filtro estiver ativo, só mostra os turnos do usuário
                const shiftsToShow = filterOnlyMine ? myShiftsOnDay : dayAllShifts;
                
                return (
                    <button 
                    key={day} 
                    onClick={() => setSelectedDay(dateStr)}
                    className={getCellClass(dayAllShifts, myShiftsOnDay, isMyDay, isSelected, isToday)}
                    >
                    <span className={getSpanClass(dayAllShifts, isMyDay)}>{day}</span>
                    <div className="flex gap-0.5 mt-1">
                        {shiftsToShow.map((s, idx) => {
                          const isMe = s.staff.some(n => n.toLowerCase().includes(userName.toLowerCase()));
                           const getDotColor = () => {
                               if(isMe) return 'bg-white';
                               if(s.period === 'Manhã') return 'bg-amber-300';
                               if(s.period === 'Tarde') return 'bg-sky-300';
                               return 'bg-purple-300';
                           };
                           return (
                             <div key={idx} className={`w-2 h-2 rounded-full ${getDotColor()}`}></div>
                           );
                        })}
                    </div>
                    {isToday && !isMyDay && <div className="absolute top-1 right-1 w-2 h-2 bg-emerald-500 rounded-full border border-white"></div>}
                    {dayAllShifts.some(s => s.staff.some(n => n.includes('[ANUNCIADO]'))) && !isMyDay && <div className="absolute top-1 right-1 w-1.5 h-1.5 bg-amber-500 rounded-full"></div>}
                    </button>
                );
                })}
            </div>
            </div>

            <div className="lg:col-span-1 space-y-6">
                <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border shadow-lg h-full flex flex-col">
                    <div className="mb-6">
                        <h3 className="text-slate-400 font-black text-[10px] uppercase tracking-widest mb-1">Dia Selecionado</h3>
                        <p className="text-2xl font-display font-bold">
                            {selectedDay ? `${selectedDay.split('/')[0]} de ${monthName}` : 'Selecione um dia'}
                        </p>
                    </div>
                    <div className="flex-1 space-y-3 overflow-y-auto pr-2 custom-scrollbar">
                        {selectedDay ? (
                            (() => {
                                const dayShifts = getDayDetails(selectedDay);
                                const filteredDayShifts = filterOnlyMine 
                                    ? dayShifts.filter(s => s.staff.some(n => n.toLowerCase().includes(userName.toLowerCase())))
                                    : dayShifts;

                                if (filteredDayShifts.length === 0) {
                                    return (
                                        <div className="flex flex-col items-center justify-center py-10 opacity-30 text-center">
                                            <i className="fas fa-calendar-minus text-4xl mb-4"></i>
                                            <p className="font-bold text-sm">Nenhum plantão {filterOnlyMine ? 'seu' : ''}<br/>neste dia.</p>
                                        </div>
                                    );
                                }

                                return filteredDayShifts.sort((a,b) => {
                                    const order = { 'Manhã': 1, 'Tarde': 2, 'Noite': 3 };
                                    return order[a.period] - order[b.period];
                                }).map((s, idx) => {
                                    const getTheme = () => {
                                        if(s.period === 'Manhã') return 'bg-amber-50 dark:bg-amber-900/10 border-amber-100';
                                        if(s.period === 'Tarde') return 'bg-sky-50 dark:bg-sky-900/10 border-sky-100';
                                        return 'bg-purple-50 dark:bg-purple-900/10 border-purple-100';
                                    };
                                    const getIcon = () => {
                                        if(s.period === 'Manhã') return 'fa-sun bg-amber-500';
                                        if(s.period === 'Tarde') return 'fa-cloud-sun bg-sky-500';
                                         return 'fa-moon bg-purple-600';
                                     };
                                     return (
                                        <div key={idx} className={`p-4 rounded-[1.5rem] border animate-fadeIn flex flex-col gap-3 ${getTheme()}`}>
                                            <div className="flex items-center gap-3">
                                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs ${getIcon().split(' ')[1]}`}>
                                                    <i className={`fas ${getIcon().split(' ')[0]}`}></i>
                                                </div>
                                                <div>
                                                    <h4 className="font-black text-xs uppercase opacity-80">{s.period}</h4>
                                                    <p className="text-[8px] font-bold opacity-60 uppercase">Equipe de Plantão</p>
                                                </div>
                                            </div>
                                            
                                            <div className="flex flex-wrap gap-1.5">
                                                {s.staff.map((name, nIdx) => {
                                                    const isMe = cleanStaffName(name).toLowerCase() === userName.toLowerCase();
                                                    const isAnnouncedTag = name.includes('[ANUNCIADO]');
                                                    const isSwapTag = name.includes('[SOLICITA_TROCA|');
                                                    let statusBadgeShadow = 'border-transparent opacity-65';
                                                    if (isMe) {
                                                      statusBadgeShadow = 'bg-white dark:bg-slate-700 border-indigo-200 ring-1 ring-indigo-500/20 shadow-sm';
                                                    }
                                                    if (isAnnouncedTag) {
                                                      statusBadgeShadow = 'bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-300 shadow-xs animate-pulse';
                                                    } else if (isSwapTag) {
                                                      statusBadgeShadow = 'bg-purple-100 dark:bg-purple-950/40 text-purple-800 dark:text-purple-300 border-purple-300 shadow-xs';
                                                    }
                                                    return (
                                                      <div key={nIdx} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[10px] font-bold ${statusBadgeShadow}`}>
                                                          {cleanStaffName(name).split(' ')[0]}
                                                          {isAnnouncedTag && <i className="fas fa-bullhorn text-amber-500 text-[8px]" title="Anunciado para troca"></i>}
                                                          {isSwapTag && <i className="fas fa-exchange-alt text-purple-500 text-[8px]" title="Aguardando confirmação de permuta"></i>}
                                                      </div>
                                                    );
                                                })}
                                            </div>

                                            {/* CONTROLES DE TROCA/DOAÇÃO EM CURSO */}
                                            <div className="pt-2 border-t border-slate-100 dark:border-slate-800/40 flex flex-col gap-2">
                                                {(() => {
                                                    const isUserOnShift = s.staff.some(n => cleanStaffName(n).toLowerCase() === userName.toLowerCase());
                                                    const isCurrentlyAnnounced = s.staff.some(n => cleanStaffName(n).toLowerCase() === userName.toLowerCase() && n.includes('[ANUNCIADO]'));
                                                    const currentSwapToken = s.staff.find(n => cleanStaffName(n).toLowerCase() === userName.toLowerCase() && n.includes('[SOLICITA_TROCA|'));
                                                    
                                                    if (isUserOnShift) {
                                                      if (isCurrentlyAnnounced) {
                                                        return (
                                                          <button 
                                                            onClick={() => handleCancelAnnouncement(s)}
                                                            className="w-full py-1.5 bg-rose-500 text-white rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-rose-600 transition-all flex items-center justify-center gap-1"
                                                          >
                                                            <i className="fas fa-times"></i> Cancelar Anúncio
                                                          </button>
                                                        );
                                                      } else if (currentSwapToken) {
                                                        return (
                                                          <div className="bg-slate-100/50 dark:bg-slate-800/20 p-2 rounded-xl text-[9px] font-bold text-slate-500 text-center uppercase tracking-wider">
                                                            <i className="fas fa-exchange-alt animate-pulse mr-1"></i> Aguardando proposta de permuta
                                                          </div>
                                                        );
                                                      } else {
                                                        return (
                                                          <div className="flex flex-col gap-2">
                                                            {proposingSwapShiftId === s.id ? (
                                                              <div className="p-3 bg-white dark:bg-slate-800 border-2 border-dashed border-indigo-200 dark:border-indigo-800 rounded-xl flex flex-col gap-2">
                                                                <p className="text-[9px] font-black uppercase text-indigo-600 dark:text-indigo-400">Permutar com um colega:</p>
                                                                <select 
                                                                  value={swapTargetColleague}
                                                                  onChange={(e) => {
                                                                    setSwapTargetColleague(e.target.value);
                                                                    setSwapTargetShiftId('');
                                                                  }}
                                                                  className="w-full p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-[10px] font-bold"
                                                                >
                                                                  <option value="">Selecione o colega...</option>
                                                                  {allProfiles.filter(p => p.full_name?.toLowerCase().trim() !== userName.toLowerCase().trim() && p.is_approved).map(p => (
                                                                    <option key={p.id} value={p.full_name}>{p.full_name}</option>
                                                                  ))}
                                                                </select>

                                                                {swapTargetColleague && (
                                                                  <select
                                                                    value={swapTargetShiftId}
                                                                    onChange={(e) => setSwapTargetShiftId(e.target.value)}
                                                                    className="w-full p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-[10px] font-bold"
                                                                  >
                                                                    <option value="">Selecione o plantão dele para permutar...</option>
                                                                    {roster.filter(item => 
                                                                      item.staff.some(n => cleanStaffName(n).toLowerCase().trim() === swapTargetColleague.toLowerCase().trim()) &&
                                                                      item.id !== s.id
                                                                    ).map(item => (
                                                                      <option key={item.id} value={item.id}>
                                                                        Dia {item.date.split('/')[0]} - {item.period}
                                                                      </option>
                                                                    ))}
                                                                  </select>
                                                                )}

                                                                <div className="flex gap-2">
                                                                  <button 
                                                                    onClick={() => handleProposeSwap(s, swapTargetColleague, swapTargetShiftId)}
                                                                    className="flex-1 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[9px] font-black uppercase tracking-wider"
                                                                  >
                                                                    Trocar
                                                                  </button>
                                                                  <button 
                                                                    onClick={() => setProposingSwapShiftId(null)}
                                                                    className="px-3 py-1 bg-slate-100 dark:bg-slate-700 text-slate-500 rounded-lg text-[9px] font-black uppercase"
                                                                  >
                                                                    Voltar
                                                                  </button>
                                                                </div>
                                                              </div>
                                                            ) : (
                                                              <div className="grid grid-cols-2 gap-2">
                                                                <button 
                                                                  onClick={() => handleAnnounceShift(s)}
                                                                  className="py-1.5 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500 hover:text-white rounded-xl text-[9px] font-black uppercase tracking-widest transition-all text-center flex items-center justify-center gap-1 border border-amber-300/30"
                                                                >
                                                                  <i className="fas fa-bullhorn text-[8px]"></i> Doar / Anunciar
                                                                </button>
                                                                <button 
                                                                  onClick={() => {
                                                                    setProposingSwapShiftId(s.id || null);
                                                                    setSwapTargetColleague('');
                                                                    setSwapTargetShiftId('');
                                                                  }}
                                                                  className="py-1.5 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500 hover:text-white rounded-xl text-[9px] font-black uppercase tracking-widest transition-all text-center flex items-center justify-center gap-1 border border-indigo-300/30"
                                                                >
                                                                  <i className="fas fa-exchange-alt text-[8px]"></i> Propor Permuta
                                                                </button>
                                                              </div>
                                                            )}
                                                          </div>
                                                        );
                                                      }
                                                    } else {
                                                      const announcedPerson = s.staff.find(n => n.includes('[ANUNCIADO]'));
                                                      const pendingProposalForMe = s.staff.find(n => n.includes('[SOLICITA_TROCA|') && n.includes(`|${cleanStaffName(userName)}|`));
                                                      
                                                      if (pendingProposalForMe) {
                                                        const proposerName = cleanStaffName(pendingProposalForMe.split(' [')[0]);
                                                        return (
                                                          <div className="p-3 bg-purple-500/10 border border-purple-400/30 rounded-2xl flex flex-col gap-2">
                                                            <p className="text-[9px] font-bold text-purple-700 dark:text-purple-300 uppercase leading-relaxed">
                                                              <i className="fas fa-exclamation-circle animate-pulse mr-1"></i> Permuta Recebida: <strong>{proposerName}</strong> solicitou permuta com o seu plantão deste mês!
                                                            </p>
                                                            <div className="flex gap-2">
                                                              <button 
                                                                onClick={() => handleActionSwapProposal(s, pendingProposalForMe, 'accept')}
                                                                className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[9px] font-black uppercase tracking-widest"
                                                              >
                                                                Confirmar Troca
                                                              </button>
                                                              <button 
                                                                onClick={() => handleActionSwapProposal(s, pendingProposalForMe, 'reject')}
                                                                className="px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500 hover:text-white text-rose-500 rounded-xl text-[9px] font-black uppercase tracking-widest"
                                                              >
                                                                Recusar
                                                              </button>
                                                            </div>
                                                          </div>
                                                        );
                                                      } else if (announcedPerson) {
                                                        return (
                                                          <button 
                                                            onClick={() => handleAcceptShift(s, announcedPerson)}
                                                            className="w-full py-1.5 bg-amber-500 text-white rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-amber-600 hover:shadow-md transition-all flex items-center justify-center gap-1.5"
                                                          >
                                                            <i className="fas fa-hands-helping"></i> Assumir Plantão Livre
                                                          </button>
                                                        );
                                                      }
                                                    }
                                                    return null;
                                                })()}
                                            </div>
                                        </div>
                                    );
                                });
                            })()
                        ) : (
                            <div className="flex flex-col items-center justify-center py-20 opacity-20 text-center">
                                <i className="fas fa-hand-pointer text-5xl mb-4"></i>
                                <p className="font-bold uppercase tracking-widest text-xs">Selecione uma data<br/>para ver a equipe.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-800 rounded-[3rem] p-8 border shadow-xl animate-fadeIn">
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-8 ml-2">Meus Plantões Confirmados</h3>
            <div className="space-y-3">
                {myShifts.length > 0 ? myShifts.map((s, idx) => {
                    const getTheme = () => {
                        if(s.period === 'Manhã') return 'bg-amber-50/20 border-amber-100';
                        if(s.period === 'Tarde') return 'bg-sky-50/20 border-sky-100';
                        return 'bg-purple-50/20 border-purple-100';
                    };
                    const getIcon = () => {
                        if(s.period === 'Manhã') return 'fa-sun bg-amber-500';
                        if(s.period === 'Tarde') return 'fa-cloud-sun bg-sky-500';
                        return 'fa-moon bg-purple-600';
                    };
                    return (
                        <div key={idx} className={`p-4 rounded-2xl border-2 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all hover:scale-[1.01] ${getTheme()}`}>
                            <div className="flex items-center gap-6">
                                <div className="text-center w-12">
                                    <p className="text-xl font-display font-bold leading-none">{s.date.split('/')[0]}</p>
                                    <p className="text-[9px] font-black uppercase text-slate-400 mt-1">{monthName.substring(0,3)}</p>
                                </div>
                                <div className="h-8 w-px bg-slate-200 dark:bg-slate-700"></div>
                                <div className="flex items-center gap-3">
                                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-white text-xs ${getIcon().split(' ')[1]}`}>
                                        <i className={`fas ${getIcon().split(' ')[0]}`}></i>
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold uppercase">{s.period}</p>
                                        <p className="text-[10px] text-slate-400 font-medium">Equipe Confirmada</p>
                                    </div>
                                </div>
                            </div>
                            <div className="flex flex-wrap gap-1.5 md:justify-end">
                                {s.staff.map((name, nIdx) => {
                                    const isMe = cleanStaffName(name).toLowerCase() === userName.toLowerCase();
                                    return (
                                        <span key={nIdx} className={`px-2 py-0.5 rounded-md text-[9px] font-bold border ${isMe ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white dark:bg-slate-900 text-slate-500'}`}>
                                            {cleanStaffName(name).split(' ')[0]}
                                        </span>
                                    );
                                })}
                            </div>
                        </div>
                    );
                }) : (
                    <div className="text-center py-20 text-slate-300 italic">
                        Nenhum plantão encontrado para você neste mês.
                    </div>
                )}
            </div>
        </div>
      )}
    </div>
  );
};

export default UserRosterView;
