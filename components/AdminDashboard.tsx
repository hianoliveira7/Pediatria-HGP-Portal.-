
import React, { useState, useEffect, useMemo } from 'react';
import { fetchDashboardData, fetchAnnouncements } from '../services/api';
import { DashboardData, Announcement, DutyShift, Ventilator, ProtocolDocument } from '../types';

interface Props {
  onBack: () => void;
  onLogout: () => void;
  darkMode: boolean;
  setDarkMode: (val: boolean) => void;
}

const AdminDashboard: React.FC<Props> = ({ onBack, onLogout, darkMode, setDarkMode }) => {
  const [currentTab, setCurrentTab] = useState<'users' | 'clinical' | 'roster' | 'equipment' | 'protocols' | 'mural'>('users');
  const [data, setData] = useState<DashboardData | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Estado da Escala - Carregamento do LocalStorage
  const [roster, setRoster] = useState<DutyShift[]>(() => {
    const saved = localStorage.getItem('global_roster');
    return saved ? JSON.parse(saved) : [];
  });
  
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [draggedStaff, setDraggedStaff] = useState<string | null>(null);

  // States para formulários do Mural
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState(new Date().toISOString().split('T')[0]);
  const [newMessage, setNewMessage] = useState('');
  const [newPriority, setNewPriority] = useState<'baixa' | 'media' | 'alta'>('media');
  const [newIsActive, setNewIsActive] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      const [stats, avisos] = await Promise.all([
        fetchDashboardData(),
        fetchAnnouncements()
      ]);
      
      const mockData: DashboardData = stats || {
        activePatients: 18,
        occupancyRate: 90,
        extubations: { total: 45, success: 40, fail: 5 },
        avgAge: "4a 2m",
        mvTime: [5, 7, 3, 12, 4],
        admissions: [12, 15, 10, 18, 14, 20],
        userStats: {
          total: 48,
          activeToday: 12,
          byRole: [{ role: 'Fisioterapeuta', count: 32 }, { role: 'Admin', count: 4 }],
          recentActivity: [
            { id: '1', name: 'Dra. Ana Paula', role: 'Fisioterapeuta', lastLogin: '10:45', status: 'online' },
            { id: '2', name: 'Dr. Marcos Souza', role: 'Admin', lastLogin: '09:30', status: 'offline' },
            { id: '3', name: 'Mariana Lima', role: 'Residente', lastLogin: '11:15', status: 'online' },
          ]
        },
        clinical: {
          avgVmTime: 6.4, avgTimeFirstTre: 36.5, totalExtubations: 124, successRate: 92, reintubationRate: 4.2,
          extubationsHistory: [
            { patient: 'L.M.S', date: '22/05', result: 'sucesso' },
            { patient: 'K.R.O', date: '21/05', result: 'falha', reason: 'Fadiga muscular precoce' },
            { patient: 'M.V.P', date: '20/05', result: 'sucesso' }
          ]
        },
        inventory: [
          { id: 'V01', model: 'PB 980', serial: '001', status: 'Em Uso', lastCalibration: '10/01', nextCalibration: '10/07' },
          { id: 'V02', model: 'Servo-i', serial: '442', status: 'Disponível', lastCalibration: '15/03', nextCalibration: '15/09' },
          { id: 'V03', model: 'PB 840', serial: '129', status: 'Manutenção', lastCalibration: '02/05', nextCalibration: '02/11' }
        ],
        roster: roster.length > 0 ? roster : [],
        protocols: [
          { id: 'P01', title: 'Protocolo Desmame Ventilatório', category: 'VMI', isMandatory: true, readCount: 28, totalUsers: 32, version: 'V2.1' },
          { id: 'P02', title: 'Bundle de Prevenção de PAV', category: 'Segurança', isMandatory: true, readCount: 32, totalUsers: 32, version: 'V1.4' },
          { id: 'P03', title: 'Mobilização Precoce em Pediatria', category: 'Motor', isMandatory: false, readCount: 15, totalUsers: 32, version: 'V1.0' }
        ]
      };

      setData(mockData);
      setAnnouncements(avisos.map(a => ({ ...a, ativo: a.ativo ?? true })));
      setLoading(false);
    };
    loadData();
  }, []);

  // Lógica do Calendário para Escala
  const daysInMonth = useMemo(() => new Date(currentYear, currentMonth + 1, 0).getDate(), [currentMonth, currentYear]);
  const firstDayOfMonth = useMemo(() => new Date(currentYear, currentMonth, 1).getDay(), [currentMonth, currentYear]);
  const monthName = useMemo(() => new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(currentYear, currentMonth)), [currentMonth, currentYear]);

  // Drag and Drop Logic
  const handleDragStart = (name: string) => setDraggedStaff(name);
  const handleDrop = (day: number, period: 'Manhã' | 'Tarde' | 'Noite') => {
    if (!draggedStaff) return;
    const dateStr = `${day.toString().padStart(2, '0')}/${(currentMonth + 1).toString().padStart(2, '0')}`;
    
    setRoster(prev => {
      const existing = prev.find(s => s.date === dateStr && s.period === period);
      if (existing) {
        if (existing.staff.includes(draggedStaff)) return prev;
        return prev.map(s => s.id === existing.id ? { ...s, staff: [...s.staff, draggedStaff] } : s);
      }
      return [...prev, { id: Math.random().toString(36).substr(2, 9), date: dateStr, period, staff: [draggedStaff] }];
    });
    setDraggedStaff(null);
  };

  const handleRemoveStaff = (id: string, name: string) => {
    setRoster(prev => prev.map(s => s.id === id ? { ...s, staff: s.staff.filter(n => n !== name) } : s).filter(s => s.staff.length > 0));
  };

  const saveRoster = () => {
    localStorage.setItem('global_roster', JSON.stringify(roster));
    alert("Escala publicada com sucesso!");
  };

  // Mural Actions
  const handleAddAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    const newEntry: Announcement = {
      id: Date.now(),
      titulo: newTitle,
      data: newDate.split('-').reverse().join('/'),
      mensagem: newMessage,
      prioridade: newPriority,
      ativo: newIsActive
    };
    setTimeout(() => {
      setAnnouncements([newEntry, ...announcements]);
      setNewTitle(''); setNewMessage(''); setNewPriority('media'); setNewIsActive(true);
      setIsSubmitting(false);
    }, 800);
  };

  const toggleAnnouncementStatus = (id: number) => {
    setAnnouncements(prev => prev.map(a => a.id === id ? { ...a, ativo: !a.ativo } : a));
  };

  if (loading) return <div className="h-screen bg-white dark:bg-slate-950 flex items-center justify-center text-indigo-500"><i className="fas fa-circle-notch fa-spin text-4xl"></i></div>;

  return (
    <div className="flex h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-white transition-colors duration-300 overflow-hidden font-sans">
      {/* SIDEBAR ADMINISTRATIVA */}
      <aside className="w-72 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col p-6 shrink-0 shadow-sm">
         <div className="flex items-center gap-3 mb-10 px-2">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-lg"><i className="fas fa-user-shield"></i></div>
            <div><h1 className="font-bold text-slate-800 dark:text-white">Admin UTI</h1><p className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold uppercase tracking-wider">Gestão HGP</p></div>
         </div>
         <nav className="flex-1 space-y-2 overflow-y-auto pr-2">
            <button onClick={() => setCurrentTab('users')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'users' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-chart-line w-5"></i> Dashboard</button>
            <button onClick={() => setCurrentTab('clinical')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'clinical' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-microscope w-5"></i> Clínica</button>
            <button onClick={() => setCurrentTab('roster')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'roster' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-calendar-alt w-5"></i> Editor de Escala</button>
            <button onClick={() => setCurrentTab('equipment')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'equipment' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-lungs w-5"></i> Inventário</button>
            <button onClick={() => setCurrentTab('protocols')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'protocols' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-folder-open w-5"></i> Protocolos</button>
            <button onClick={() => setCurrentTab('mural')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${currentTab === 'mural' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><i className="fas fa-bullhorn w-5"></i> Mural</button>
         </nav>
         <div className="mt-auto space-y-2 pt-6 border-t border-slate-100 dark:border-slate-800">
            <button onClick={onBack} className="w-full py-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold text-xs uppercase tracking-widest text-slate-600 dark:text-slate-400"><i className="fas fa-desktop mr-2"></i> Ver Portal</button>
            <button onClick={onLogout} className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-700 font-bold text-xs uppercase text-white transition-all"><i className="fas fa-power-off mr-2"></i> Sair</button>
         </div>
      </aside>

      <main className="flex-1 p-10 overflow-y-auto bg-slate-50 dark:bg-slate-950 transition-colors">
        <header className="flex justify-between items-center mb-10">
          <div>
            <h2 className="text-3xl font-display font-bold text-slate-800 dark:text-white">
              {currentTab === 'users' ? 'Painel de Controle' : 
               currentTab === 'clinical' ? 'Análise Clínica' : 
               currentTab === 'roster' ? 'Editor de Escala' : 
               currentTab === 'equipment' ? 'Controle de Equipamentos' : 
               currentTab === 'protocols' ? 'Gestão de Protocolos' : 'Mural Administrativo'}
            </h2>
            <p className="text-slate-500 dark:text-slate-400 font-medium">Controle centralizado da unidade</p>
          </div>
          <button 
            onClick={() => setDarkMode(!darkMode)} 
            className="px-5 py-2.5 rounded-2xl bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-indigo-600 flex items-center gap-3 transition-all border border-slate-200 dark:border-slate-800 shadow-sm font-bold text-sm"
          >
            {darkMode ? <><i className="fas fa-sun text-amber-500"></i> Modo Claro</> : <><i className="fas fa-moon text-indigo-500"></i> Modo Escuro</>}
          </button>
        </header>

        {/* --- ABA DASHBOARD GERAL --- */}
        {currentTab === 'users' && data && (
          <div className="animate-fadeIn space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
                <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest mb-2">Total de Usuários</p>
                <p className="text-5xl font-display font-bold">{data.userStats.total}</p>
              </div>
              <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
                <p className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest mb-2">Equipe Ativa Hoje</p>
                <p className="text-5xl font-display font-bold">{data.userStats.activeToday}</p>
              </div>
              <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
                <p className="text-[10px] font-bold text-amber-500 uppercase tracking-widest mb-2">Pacientes Ativos</p>
                <p className="text-5xl font-display font-bold">{data.activePatients}</p>
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-8 border border-slate-100 dark:border-slate-800 shadow-sm">
              <h3 className="font-bold text-lg mb-6 flex items-center gap-3"><i className="fas fa-user-clock text-indigo-500"></i>Últimos Acessos</h3>
              <div className="space-y-3">
                {data.userStats.recentActivity.map(user => (
                  <div key={user.id} className="flex justify-between items-center p-4 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-100 dark:border-slate-800">
                    <div>
                      <p className="font-bold text-slate-800 dark:text-slate-100">{user.name}</p>
                      <p className="text-[10px] text-slate-500 uppercase font-bold tracking-tighter">{user.role}</p>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-mono text-slate-400">{user.lastLogin}</span>
                      <div className={`w-2 h-2 rounded-full ml-auto mt-1 ${user.status === 'online' ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}`}></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* --- ABA ANÁLISE CLÍNICA --- */}
        {currentTab === 'clinical' && data && (
          <div className="animate-fadeIn space-y-8">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm">
                <p className="text-[10px] font-bold text-slate-500 uppercase mb-1 tracking-widest">Média Dias VM</p>
                <p className="text-3xl font-display font-bold text-indigo-600 dark:text-indigo-400">{data.clinical.avgVmTime}d</p>
              </div>
              <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm">
                <p className="text-[10px] font-bold text-slate-500 uppercase mb-1 tracking-widest">Taxa de Sucesso</p>
                <p className="text-3xl font-display font-bold text-emerald-600 dark:text-emerald-400">{data.clinical.successRate}%</p>
              </div>
              <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm">
                <p className="text-[10px] font-bold text-slate-500 uppercase mb-1 tracking-widest">Reintubação</p>
                <p className="text-3xl font-display font-bold text-rose-500">{data.clinical.reintubationRate}%</p>
              </div>
              <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm">
                <p className="text-[10px] font-bold text-slate-500 uppercase mb-1 tracking-widest">Total Extubações</p>
                <p className="text-3xl font-display font-bold text-blue-500">{data.clinical.totalExtubations}</p>
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
               <table className="w-full text-left">
                 <thead className="bg-slate-50 dark:bg-slate-950 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                   <tr><th className="p-6">Paciente</th><th className="p-6">Data</th><th className="p-6">Status</th><th className="p-6">Observação</th></tr>
                 </thead>
                 <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.clinical.extubationsHistory.map((ex, i) => (
                      <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-950/50 transition-colors">
                        <td className="p-6 text-sm font-bold text-slate-700 dark:text-slate-200">{ex.patient}</td>
                        <td className="p-6 text-xs text-slate-500">{ex.date}</td>
                        <td className="p-6"><span className={`px-3 py-1 rounded-full text-[9px] font-bold uppercase ${ex.result === 'sucesso' ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>{ex.result}</span></td>
                        <td className="p-6 text-xs italic text-slate-400">{ex.reason || 'Sem intercorrências'}</td>
                      </tr>
                    ))}
                 </tbody>
               </table>
            </div>
          </div>
        )}

        {/* --- ABA EDITOR DE ESCALA (CALENDÁRIO DRAG-AND-DROP) --- */}
        {currentTab === 'roster' && (
          <div className="animate-fadeIn flex flex-col h-full gap-8">
            <div className="flex justify-between items-end">
              <div className="flex bg-white dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 items-center">
                <button onClick={() => setCurrentMonth(m => m === 0 ? 11 : m - 1)} className="w-10 h-10 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl flex items-center justify-center text-slate-400"><i className="fas fa-chevron-left"></i></button>
                <span className="px-6 text-xs font-bold uppercase tracking-widest dark:text-slate-300">{monthName} {currentYear}</span>
                <button onClick={() => setCurrentMonth(m => m === 11 ? 0 : m + 1)} className="w-10 h-10 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl flex items-center justify-center text-slate-400"><i className="fas fa-chevron-right"></i></button>
              </div>
              <button onClick={saveRoster} className="px-8 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-bold text-sm uppercase shadow-lg shadow-indigo-100 dark:shadow-none flex items-center gap-3"><i className="fas fa-save"></i> Publicar Escala</button>
            </div>

            <div className="flex-1 flex gap-8 overflow-hidden">
              <div className="flex-1 overflow-y-auto pr-4 pb-20">
                <div className="grid grid-cols-7 gap-4 mb-4">
                  {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(d => <div key={d} className="text-center text-[10px] font-bold text-slate-400 uppercase tracking-widest">{d}</div>)}
                  {Array.from({ length: firstDayOfMonth }).map((_, i) => <div key={i} className="opacity-0 h-40"></div>)}
                  {Array.from({ length: daysInMonth }).map((_, i) => {
                    const day = i + 1;
                    const dateStr = `${day.toString().padStart(2, '0')}/${(currentMonth + 1).toString().padStart(2, '0')}`;
                    const dayShifts = roster.filter(s => s.date === dateStr);
                    return (
                      <div key={day} className="min-h-[16rem] bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-200 dark:border-slate-800 p-3 flex flex-col gap-2 shadow-sm">
                        <span className="text-xs font-bold text-slate-400">{day}</span>
                        {['Manhã', 'Tarde', 'Noite'].map(period => (
                          <div 
                            key={period} 
                            onDragOver={e => e.preventDefault()} 
                            onDrop={() => handleDrop(day, period as any)}
                            className="flex-1 bg-slate-50 dark:bg-slate-950/50 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl p-1.5 flex flex-col gap-1 overflow-y-auto min-h-[3.5rem]"
                          >
                            <span className="text-[7px] font-bold uppercase text-slate-400">{period[0]}</span>
                            {dayShifts.find(s => s.period === period)?.staff.map((name, idx) => (
                              <div key={idx} className={`text-[9px] font-bold px-2 py-1 rounded-lg flex justify-between items-center ${period === 'Manhã' ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-900/20' : period === 'Tarde' ? 'bg-amber-50 text-amber-600 dark:bg-amber-900/20' : 'bg-purple-50 text-purple-600 dark:bg-purple-900/20'}`}>
                                <span className="truncate">{name.split(' ')[0]}</span>
                                <button onClick={() => handleRemoveStaff(dayShifts.find(s => s.period === period)!.id, name)} className="opacity-40 hover:opacity-100"><i className="fas fa-times"></i></button>
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </div>
              <aside className="w-64 bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 p-6 flex flex-col gap-6 h-fit shrink-0">
                <h3 className="font-bold text-sm text-slate-800 dark:text-white flex items-center gap-2"><i className="fas fa-users text-indigo-500"></i> Staff Staff</h3>
                <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2">
                  {data?.userStats.recentActivity.map(u => (
                    <div key={u.id} draggable onDragStart={() => handleDragStart(u.name)} className="bg-slate-50 dark:bg-slate-950 p-3 rounded-2xl border border-slate-100 dark:border-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-grab active:cursor-grabbing hover:border-indigo-500 transition-all">
                      {u.name}
                    </div>
                  ))}
                </div>
              </aside>
            </div>
          </div>
        )}

        {/* --- ABA INVENTÁRIO (EQUIPAMENTOS) --- */}
        {currentTab === 'equipment' && data && (
          <div className="animate-fadeIn space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {data.inventory.map(v => (
                <div key={v.id} className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 flex justify-between items-center shadow-sm">
                  <div className="flex items-center gap-5">
                    <div className="w-14 h-14 bg-slate-50 dark:bg-slate-950 rounded-[1.5rem] flex items-center justify-center text-indigo-600"><i className="fas fa-lungs text-xl"></i></div>
                    <div>
                      <p className="font-bold text-lg text-slate-800 dark:text-slate-100">{v.model}</p>
                      <p className="text-[10px] text-slate-400 font-bold">S/N: {v.serial}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className={`block px-3 py-1 rounded-full text-[9px] font-bold uppercase mb-2 ${v.status === 'Disponível' ? 'bg-emerald-50 text-emerald-600' : v.status === 'Em Uso' ? 'bg-indigo-50 text-indigo-600' : 'bg-rose-50 text-rose-600'}`}>{v.status}</span>
                    <p className="text-[8px] text-slate-400 font-bold uppercase">Prox: {v.nextCalibration}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* --- ABA PROTOCOLOS (POPS) --- */}
        {currentTab === 'protocols' && data && (
          <div className="animate-fadeIn space-y-8">
            <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
               <table className="w-full text-left">
                 <thead className="bg-slate-50 dark:bg-slate-950 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                   <tr><th className="p-6">Protocolo / POP</th><th className="p-6">Engajamento Leitura</th><th className="p-6">Versão</th><th className="p-6">Status</th></tr>
                 </thead>
                 <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.protocols.map(p => (
                      <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-950/50 transition-colors">
                        <td className="p-6"><p className="font-bold text-slate-700 dark:text-slate-200">{p.title}</p><p className="text-[9px] text-indigo-500 font-bold uppercase">{p.category}</p></td>
                        <td className="p-6">
                          <div className="flex items-center gap-3">
                            <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full max-w-[120px] overflow-hidden"><div className="h-full bg-indigo-500" style={{ width: `${(p.readCount/p.totalUsers)*100}%` }}></div></div>
                            <span className="text-xs font-bold text-slate-500">{p.readCount}/{p.totalUsers}</span>
                          </div>
                        </td>
                        <td className="p-6 text-xs font-mono text-slate-400">{p.version}</td>
                        <td className="p-6">
                           <div className={`w-8 h-8 rounded-full flex items-center justify-center ${p.isMandatory ? 'bg-amber-100 text-amber-600' : 'bg-slate-100 text-slate-400'}`}><i className="fas fa-exclamation-circle text-xs"></i></div>
                        </td>
                      </tr>
                    ))}
                 </tbody>
               </table>
            </div>
          </div>
        )}

        {/* --- ABA GESTÃO DE MURAL (COM GATILHOS) --- */}
        {currentTab === 'mural' && (
          <div className="animate-fadeIn space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
              {/* Formulário lateral */}
              <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm h-fit sticky top-10">
                <h3 className="font-bold text-lg mb-6 text-indigo-600 dark:text-indigo-400 flex items-center gap-2"><i className="fas fa-edit"></i> Publicar Comunicado</h3>
                <form onSubmit={handleAddAnnouncement} className="space-y-5">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-widest">Título</label>
                    <input required placeholder="Título do aviso..." value={newTitle} onChange={e => setNewTitle(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl text-sm outline-none focus:border-indigo-500 transition-all font-medium" />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-widest">Data</label>
                      <input required type="date" value={newDate} onChange={e => setNewDate(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 rounded-2xl text-xs outline-none focus:border-indigo-500 font-bold" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-widest">Ativar?</label>
                      <button type="button" onClick={() => setNewIsActive(!newIsActive)} className={`w-full p-3 rounded-2xl text-[10px] font-bold uppercase border transition-all flex items-center justify-center gap-2 ${newIsActive ? 'bg-emerald-50 border-emerald-200 text-emerald-600' : 'bg-slate-50 border-slate-200 text-slate-400'}`}>
                        {newIsActive ? <><i className="fas fa-check-circle"></i> Sim</> : <><i className="fas fa-pause-circle"></i> Não</>}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-widest">Prioridade</label>
                    <div className="flex gap-2 p-1.5 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800">
                      {(['baixa', 'media', 'alta'] as const).map(p => (
                        <button key={p} type="button" onClick={() => setNewPriority(p)} className={`flex-1 py-2 rounded-xl text-[9px] font-bold uppercase transition-all ${newPriority === p ? (p === 'alta' ? 'bg-rose-500 text-white' : p === 'media' ? 'bg-amber-500 text-white' : 'bg-indigo-500 text-white') : 'text-slate-400 hover:text-slate-600'}`}>
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-widest">Mensagem</label>
                    <textarea required placeholder="Explique os detalhes..." rows={3} value={newMessage} onChange={e => setNewMessage(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl text-sm outline-none focus:border-indigo-500 resize-none transition-all font-medium" />
                  </div>
                  
                  <button disabled={isSubmitting} className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-bold text-xs uppercase shadow-lg shadow-indigo-100 dark:shadow-none transition-all flex items-center justify-center gap-3">
                    {isSubmitting ? <i className="fas fa-circle-notch fa-spin"></i> : <i className="fas fa-paper-plane"></i>}
                    Publicar Agora
                  </button>
                </form>
              </div>

              {/* Lista para Gerenciamento */}
              <div className="lg:col-span-2 space-y-4 pb-20">
                <div className="flex items-center gap-3 mb-6">
                   <div className="w-1.5 h-6 bg-indigo-500 rounded-full"></div>
                   <h3 className="font-bold text-slate-500 uppercase tracking-widest text-xs">Avisos ({announcements.length})</h3>
                </div>
                {announcements.map(a => (
                  <div key={a.id} className={`bg-white dark:bg-slate-900 p-6 rounded-[2rem] border transition-all flex gap-6 ${a.ativo ? 'border-slate-100 dark:border-slate-800' : 'border-slate-200 dark:border-slate-800 opacity-60 grayscale-[0.5]'}`}>
                    <div className="flex flex-col items-center gap-3 pt-1">
                      <div className={`w-3 h-3 rounded-full ${a.ativo ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}`}></div>
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <h4 className="font-bold text-lg text-slate-800 dark:text-white leading-tight">{a.titulo}</h4>
                          <span className="text-[10px] text-slate-400 font-mono font-bold uppercase">{a.data}</span>
                        </div>
                        <div className="flex gap-2">
                           <span className={`px-2 py-1 rounded-lg text-[8px] font-bold uppercase tracking-wider ${a.prioridade === 'alta' ? 'bg-rose-50 text-rose-600 dark:bg-rose-900/20' : a.prioridade === 'media' ? 'bg-amber-50 text-amber-600 dark:bg-amber-900/20' : 'bg-indigo-50 text-indigo-600 dark:bg-indigo-900/20'}`}>{a.prioridade}</span>
                           <button onClick={() => toggleAnnouncementStatus(a.id)} className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors ${a.ativo ? 'bg-slate-50 text-slate-400' : 'bg-emerald-50 text-emerald-600'}`}><i className={`fas ${a.ativo ? 'fa-pause' : 'fa-play'} text-xs`}></i></button>
                        </div>
                      </div>
                      <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">{a.mensagem}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default AdminDashboard;
