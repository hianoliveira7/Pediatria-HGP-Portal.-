
import React, { useMemo, useState, useEffect } from 'react';
import { DutyShift, UserProfile } from '../types';
import { fetchGlobalRoster, fetchProfiles } from '../services/api';

interface Props {
  userName: string;
  onBack: () => void;
  userRole?: 'admin' | 'user' | 'guest';
}

const UserRosterView: React.FC<Props> = ({ userName, onBack, userRole }) => {
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [roster, setRoster] = useState<DutyShift[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [allProfiles, setAllProfiles] = useState<UserProfile[]>([]);

  const monthYear = useMemo(() => `${(currentMonth + 1).toString().padStart(2, '0')}/${currentYear}`, [currentMonth, currentYear]);

  useEffect(() => {
    if (userRole === 'guest') {
      setLoading(false);
      return;
    }
    const load = async () => {
      setLoading(true);
      const [rosterData, profilesData] = await Promise.all([
        fetchGlobalRoster(monthYear),
        fetchProfiles() // Busca perfis para mapear fotos
      ]);
      
      setRoster(rosterData);
      setAllProfiles(profilesData);
      
      // Resetar seleção ao mudar de mês
      setSelectedDay(null);
      setLoading(false);
    };
    load();
  }, [monthYear, userRole]);

  const daysInMonth = useMemo(() => new Date(currentYear, currentMonth + 1, 0).getDate(), [currentMonth, currentYear]);
  const firstDayOfMonth = useMemo(() => new Date(currentYear, currentMonth, 1).getDay(), [currentMonth, currentYear]);
  const monthName = useMemo(() => new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(currentYear, currentMonth)), [currentMonth, currentYear]);

  // Plantões apenas do usuário logado (usado para os destaques no calendário)
  const myShifts = useMemo(() => {
    return roster.filter(shift => 
      shift.staff.some(name => name.toLowerCase().trim() === userName.toLowerCase().trim())
    );
  }, [roster, userName]);

  // Estatísticas do mês (do usuário logado)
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

  // Busca TODOS os plantões do dia na escala global (roster)
  const getDayDetails = (dateStr: string) => {
    return roster.filter(s => s.date === dateStr);
  };

  const getUserAvatar = (name: string) => {
    const user = allProfiles.find(p => p.full_name === name);
    return user?.avatar_url;
  };

  if (userRole === 'guest') {
    return (
      <div className="flex flex-col h-full animate-fadeIn pb-20">
        <div className="flex items-center gap-4 mb-12 px-2">
          <button onClick={onBack} className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500">
            <i className="fas fa-arrow-left"></i>
          </button>
          <h2 className="text-3xl font-display font-bold text-slate-800 dark:text-white leading-none">Minha Escala</h2>
        </div>
        
        <div className="flex flex-col items-center justify-center py-20 bg-white dark:bg-slate-800 rounded-[2.5rem] border border-slate-200 dark:border-slate-700 shadow-sm">
          <div className="w-20 h-20 bg-amber-50 dark:bg-amber-900/20 text-amber-500 rounded-full flex items-center justify-center text-3xl mb-6">
            <i className="fas fa-lock"></i>
          </div>
          <h3 className="text-xl font-display font-bold text-slate-800 dark:text-white mb-2">Acesso Restrito</h3>
          <p className="text-slate-500 dark:text-slate-400 font-medium text-center px-8 max-w-md">
            A escala de trabalho contém nomes e horários da equipe e é restrita a usuários autenticados por razões de privacidade.
          </p>
        </div>
      </div>
    );
  }

  if (loading) return <div className="h-full flex items-center justify-center text-indigo-500"><i className="fas fa-circle-notch fa-spin text-4xl"></i></div>;

  return (
    <div className="flex flex-col h-full animate-fadeIn pb-10">
      {/* Header com Navegação */}
      <div className="flex flex-col md:flex-row items-center justify-between mb-8 gap-6 px-2">
        <div className="flex items-center gap-4 w-full md:w-auto">
          <button onClick={onBack} className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-indigo-600 transition-all shadow-sm">
            <i className="fas fa-arrow-left"></i>
          </button>
          <div>
            <h2 className="text-3xl font-display font-bold text-slate-800 dark:text-white leading-none">Minha Escala</h2>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-2">Equipe: {userName}</p>
          </div>
        </div>
        
        <div className="flex items-center gap-4 bg-white dark:bg-slate-800 p-2 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
            <button onClick={() => setCurrentMonth(prev => prev === 0 ? 11 : prev - 1)} className="w-10 h-10 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center transition-colors">
                <i className="fas fa-chevron-left text-slate-400"></i>
            </button>
            <span className="text-xs font-bold uppercase tracking-widest min-w-[120px] text-center dark:text-white">{monthName} {currentYear}</span>
            <button onClick={() => setCurrentMonth(prev => prev === 11 ? 0 : prev + 1)} className="w-10 h-10 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center transition-colors">
                <i className="fas fa-chevron-right text-slate-400"></i>
            </button>
        </div>
      </div>

      {/* Resumo de Plantões */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="bg-white dark:bg-slate-800 p-4 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-4">
              <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 flex items-center justify-center"><i className="fas fa-sun"></i></div>
              <div><p className="text-[10px] font-bold text-slate-400 uppercase">Manhã</p><p className="text-xl font-bold dark:text-white">{stats.manha}</p></div>
          </div>
          <div className="bg-white dark:bg-slate-800 p-4 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-4">
              <div className="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 flex items-center justify-center"><i className="fas fa-cloud-sun"></i></div>
              <div><p className="text-[10px] font-bold text-slate-400 uppercase">Tarde</p><p className="text-xl font-bold dark:text-white">{stats.tarde}</p></div>
          </div>
          <div className="bg-white dark:bg-slate-800 p-4 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-4">
              <div className="w-10 h-10 rounded-2xl bg-purple-50 dark:bg-purple-900/30 text-purple-600 flex items-center justify-center"><i className="fas fa-moon"></i></div>
              <div><p className="text-[10px] font-bold text-slate-400 uppercase">Noite</p><p className="text-xl font-bold dark:text-white">{stats.noite}</p></div>
          </div>
          <div className="bg-white dark:bg-slate-800 p-4 rounded-3xl border-2 border-indigo-600 shadow-md flex items-center gap-4">
              <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center"><i className="fas fa-calendar-check"></i></div>
              <div><p className="text-[10px] font-bold text-indigo-600 uppercase">Total do Mês</p><p className="text-xl font-bold dark:text-white">{stats.total}</p></div>
          </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Calendário */}
        <div className="lg:col-span-2 bg-white/50 dark:bg-slate-800/50 backdrop-blur-md rounded-[3rem] p-8 border border-slate-200 dark:border-slate-700 shadow-xl">
          <div className="grid grid-cols-7 gap-3 sm:gap-4">
            {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(d => (
              <div key={d} className="text-center text-[10px] font-bold text-slate-400 uppercase tracking-widest py-2">{d}</div>
            ))}
            {Array.from({ length: firstDayOfMonth }).map((_, i) => (
              <div key={`empty-${i}`} className="aspect-square opacity-0"></div>
            ))}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const dateStr = `${day.toString().padStart(2, '0')}/${(currentMonth + 1).toString().padStart(2, '0')}`;
              const myDayShifts = myShifts.filter(s => s.date === dateStr);
              const isToday = dateStr === todayStr && currentMonth === new Date().getMonth();
              const isSelected = selectedDay === dateStr;
              
              return (
                <button 
                  key={day} 
                  onClick={() => setSelectedDay(dateStr)}
                  className={`
                    aspect-square rounded-2xl sm:rounded-3xl border flex flex-col items-center justify-center gap-1 transition-all relative overflow-hidden group
                    ${myDayShifts.length > 0 ? 'bg-indigo-600 border-indigo-500 shadow-lg scale-[1.02] z-10' : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 hover:border-indigo-300'}
                    ${isSelected ? 'ring-4 ring-indigo-300 dark:ring-indigo-900' : ''}
                    ${isToday ? 'ring-2 ring-emerald-500' : ''}
                  `}
                >
                  <span className={`text-xs sm:text-sm font-black ${myDayShifts.length > 0 ? 'text-white' : 'text-slate-500'}`}>{day}</span>
                  
                  {myDayShifts.length > 0 && (
                    <div className="flex gap-0.5">
                       {myDayShifts.map((s, idx) => (
                          <div key={idx} className={`w-1.5 h-1.5 rounded-full ${s.period === 'Manhã' ? 'bg-white' : s.period === 'Tarde' ? 'bg-amber-300' : 'bg-purple-300'}`}></div>
                       ))}
                    </div>
                  )}
                  
                  {isToday && <div className="absolute top-1 right-1 w-1.5 h-1.5 bg-emerald-500 rounded-full"></div>}
                </button>
              );
            })}
          </div>
        </div>

        {/* Detalhes do Dia Selecionado - Agora mostra TODOS os escalados */}
        <div className="lg:col-span-1 space-y-6">
            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 shadow-lg h-full flex flex-col">
                <div className="mb-6">
                    <h3 className="text-slate-400 font-bold text-[10px] uppercase tracking-[0.2em] mb-1">Equipe do Dia</h3>
                    <p className="text-2xl font-display font-bold dark:text-white">
                        {selectedDay ? `${selectedDay.split('/')[0]} de ${monthName}` : 'Selecione um dia'}
                    </p>
                </div>

                <div className="flex-1 space-y-4">
                    {selectedDay ? (
                        getDayDetails(selectedDay).length > 0 ? (
                            // Ordena para garantir Manhã -> Tarde -> Noite
                            getDayDetails(selectedDay).sort((a, b) => {
                                const order = { 'Manhã': 1, 'Tarde': 2, 'Noite': 3 };
                                return order[a.period as keyof typeof order] - order[b.period as keyof typeof order];
                            }).map((s, idx) => (
                                <div key={idx} className={`p-5 rounded-3xl border animate-fadeIn flex flex-col gap-3 transition-all ${s.period === 'Manhã' ? 'bg-indigo-50 dark:bg-indigo-900/20 border-indigo-100 dark:border-indigo-800' : s.period === 'Tarde' ? 'bg-amber-50 dark:bg-amber-900/20 border-amber-100 dark:border-amber-800' : 'bg-purple-50 dark:bg-purple-900/20 border-purple-100 dark:border-purple-800'}`}>
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-md ${s.period === 'Manhã' ? 'bg-indigo-600' : s.period === 'Tarde' ? 'bg-amber-500' : 'bg-purple-600'}`}>
                                                <i className={s.period === 'Manhã' ? 'fas fa-sun' : s.period === 'Tarde' ? 'fas fa-cloud-sun' : 'fas fa-moon'}></i>
                                            </div>
                                            <div>
                                                <h4 className={`font-bold text-lg ${s.period === 'Manhã' ? 'text-indigo-900 dark:text-indigo-100' : s.period === 'Tarde' ? 'text-amber-900 dark:text-amber-100' : 'text-purple-900 dark:text-purple-100'}`}>{s.period}</h4>
                                                <p className="text-[10px] font-bold uppercase opacity-60">
                                                    {s.staff.some(n => n.toLowerCase().trim() === userName.toLowerCase().trim()) ? 'Seu Plantão' : 'Escala Equipe'}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                    
                                    <div className="pt-3 border-t border-black/5 dark:border-white/5">
                                        <div className="flex flex-wrap gap-2">
                                            {s.staff.map((name, nIdx) => {
                                                const avatar = getUserAvatar(name);
                                                const isMe = name.toLowerCase().trim() === userName.toLowerCase().trim();
                                                return (
                                                <div key={nIdx} className={`flex items-center gap-1.5 pr-3 pl-1 py-1 rounded-full shadow-sm border transition-all ${isMe ? 'bg-white dark:bg-indigo-600 border-indigo-200 dark:border-indigo-400 scale-105 z-10' : 'bg-white/60 dark:bg-slate-700/50 border-transparent opacity-80'}`}>
                                                    {avatar ? (
                                                        <img src={avatar} className="w-5 h-5 rounded-full object-cover" alt={name[0]} />
                                                    ) : (
                                                        <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-white shrink-0 ${s.period === 'Manhã' ? 'bg-amber-400' : s.period === 'Tarde' ? 'bg-sky-400' : 'bg-indigo-400'}`}>
                                                            {name[0]}
                                                        </div>
                                                    )}
                                                    <span className={`text-[10px] font-bold ${isMe ? 'text-indigo-600 dark:text-white' : 'text-slate-700 dark:text-slate-300'}`}>
                                                        {name.split(' ')[0]} {isMe ? '(Eu)' : ''}
                                                    </span>
                                                </div>
                                            )})}
                                        </div>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="flex flex-col items-center justify-center py-10 opacity-40 text-center">
                                <i className="fas fa-bed text-4xl mb-4"></i>
                                <p className="font-bold text-sm">Sem plantonistas registrados<br/>para este dia.</p>
                            </div>
                        )
                    ) : (
                        <div className="flex flex-col items-center justify-center py-20 opacity-30 text-center">
                            <i className="fas fa-calendar-alt text-5xl mb-4"></i>
                            <p className="font-bold">Clique em um dia no<br/>calendário para ver a equipe.</p>
                        </div>
                    )}
                </div>

                <div className="mt-8 p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                    <p className="text-[10px] font-bold text-slate-400 uppercase mb-3 text-center">Legenda de Turnos</p>
                    <div className="flex justify-between items-center px-2">
                        <div className="flex flex-col items-center gap-1">
                            <div className="w-3 h-3 rounded-full bg-indigo-600"></div>
                            <span className="text-[9px] font-bold text-slate-500">M</span>
                        </div>
                        <div className="flex flex-col items-center gap-1">
                            <div className="w-3 h-3 rounded-full bg-amber-500"></div>
                            <span className="text-[9px] font-bold text-slate-500">T</span>
                        </div>
                        <div className="flex flex-col items-center gap-1">
                            <div className="w-3 h-3 rounded-full bg-purple-500"></div>
                            <span className="text-[9px] font-bold text-slate-500">N</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};

export default UserRosterView;
