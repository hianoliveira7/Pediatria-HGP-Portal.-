
import React, { useMemo, useState, useEffect } from 'react';
import { DutyShift } from '../types';
import { fetchGlobalRoster } from '../services/api';

interface Props {
  userName: string;
  onBack: () => void;
}

const UserRosterView: React.FC<Props> = ({ userName, onBack }) => {
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [roster, setRoster] = useState<DutyShift[]>([]);
  const [loading, setLoading] = useState(true);

  const monthYear = useMemo(() => `${(currentMonth + 1).toString().padStart(2, '0')}/${currentYear}`, [currentMonth, currentYear]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const data = await fetchGlobalRoster(monthYear);
      setRoster(data);
      setLoading(false);
    };
    load();
  }, [monthYear]);

  const daysInMonth = useMemo(() => new Date(currentYear, currentMonth + 1, 0).getDate(), [currentMonth, currentYear]);
  const firstDayOfMonth = useMemo(() => new Date(currentYear, currentMonth, 1).getDay(), [currentMonth, currentYear]);
  const monthName = useMemo(() => new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(currentYear, currentMonth)), [currentMonth, currentYear]);

  const myShifts = useMemo(() => {
    return roster.filter(shift => 
      shift.staff.some(name => name.toLowerCase().includes(userName.toLowerCase()))
    );
  }, [roster, userName]);

  if (loading) return <div className="h-full flex items-center justify-center text-indigo-500"><i className="fas fa-circle-notch fa-spin text-3xl"></i></div>;

  return (
    <div className="flex flex-col h-full animate-fadeIn">
      <div className="flex items-center justify-between mb-8 px-2">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-indigo-600 transition-all">
            <i className="fas fa-arrow-left"></i>
          </button>
          <div>
            <h2 className="text-3xl font-display font-bold text-slate-800 dark:text-white leading-none">Minha Escala</h2>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-2">Olá, {userName}! Confira seus plantões.</p>
          </div>
        </div>
        <div className="flex items-center gap-4 bg-white dark:bg-slate-800 p-2 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
            <button onClick={() => setCurrentMonth(prev => prev === 0 ? 11 : prev - 1)} className="w-10 h-10 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center transition-colors">
                <i className="fas fa-chevron-left text-slate-400"></i>
            </button>
            <span className="text-xs font-bold uppercase tracking-widest px-4 dark:text-white">{monthName} {currentYear}</span>
            <button onClick={() => setCurrentMonth(prev => prev === 11 ? 0 : prev + 1)} className="w-10 h-10 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center transition-colors">
                <i className="fas fa-chevron-right text-slate-400"></i>
            </button>
        </div>
      </div>

      <div className="bg-white/50 dark:bg-slate-800/50 backdrop-blur-md rounded-[3rem] p-8 border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden">
        <div className="grid grid-cols-7 gap-4">
          {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(d => (
            <div key={d} className="text-center text-[10px] font-bold text-slate-400 uppercase tracking-widest py-2">{d}</div>
          ))}
          {Array.from({ length: firstDayOfMonth }).map((_, i) => (
            <div key={`empty-${i}`} className="aspect-square opacity-0"></div>
          ))}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const day = i + 1;
            const dateStr = `${day.toString().padStart(2, '0')}/${(currentMonth + 1).toString().padStart(2, '0')}`;
            const dayShifts = myShifts.filter(s => s.date === dateStr);
            
            return (
              <div key={day} className={`aspect-square rounded-3xl border p-3 flex flex-col items-center justify-center gap-1.5 transition-all relative ${dayShifts.length > 0 ? 'bg-indigo-600 border-indigo-500 shadow-lg shadow-indigo-200 dark:shadow-none transform scale-105 z-10' : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700'}`}>
                <span className={`text-sm font-bold ${dayShifts.length > 0 ? 'text-white' : 'text-slate-400'}`}>{day}</span>
                <div className="flex gap-1">
                   {dayShifts.map((s, idx) => (
                      <div key={idx} className={`w-2 h-2 rounded-full ${s.period === 'Manhã' ? 'bg-white' : s.period === 'Tarde' ? 'bg-amber-300' : 'bg-purple-300'}`} title={s.period}></div>
                   ))}
                </div>
                {dayShifts.length > 0 && (
                    <span className="text-[8px] font-bold text-indigo-100 uppercase tracking-tighter absolute bottom-2 text-center w-full px-1">
                        {dayShifts.map(s => s.period[0]).join('/')}
                    </span>
                )}
              </div>
            );
          })}
        </div>
        
        <div className="mt-12 flex justify-center gap-8 border-t border-slate-200 dark:border-slate-700 pt-8">
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-indigo-600"></div><span className="text-[10px] font-bold text-slate-500 uppercase">Manhã</span></div>
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-amber-500"></div><span className="text-[10px] font-bold text-slate-500 uppercase">Tarde</span></div>
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-purple-500"></div><span className="text-[10px] font-bold text-slate-500 uppercase">Noite</span></div>
        </div>
      </div>
    </div>
  );
};

export default UserRosterView;
