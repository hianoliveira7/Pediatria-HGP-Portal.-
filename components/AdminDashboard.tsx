import React, { useState, useEffect } from 'react';
import { fetchDashboardData } from '../services/api';
import { DashboardData } from '../types';

interface Props {
  onBack: () => void;
  onLogout: () => void;
}

const AdminDashboard: React.FC<Props> = ({ onBack, onLogout }) => {
  const [clinicalData, setClinicalData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      const data = await fetchDashboardData();
      if (data) setClinicalData(data);
      setLoading(false);
    };
    loadData();
  }, []);

  return (
    <div className="flex flex-col h-screen bg-slate-950 text-white overflow-hidden animate-fadeIn">
      
      <div className="flex h-full">
        {/* Sidebar Admin */}
        <aside className="w-72 bg-slate-900 border-r border-slate-800 flex flex-col p-6">
           <div className="flex items-center gap-3 mb-10 px-2">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center">
                <i className="fas fa-user-shield"></i>
              </div>
              <div>
                <h1 className="font-bold">Admin Master</h1>
                <p className="text-[10px] text-indigo-400 font-bold uppercase">Gestão de Sistema</p>
              </div>
           </div>

           <nav className="flex-1 space-y-2">
              <button className="w-full flex items-center gap-3 px-4 py-3 bg-indigo-600 text-white rounded-xl font-bold text-sm">
                 <i className="fas fa-chart-line w-5"></i> Dashboard Global
              </button>
              <button className="w-full flex items-center gap-3 px-4 py-3 hover:bg-slate-800 rounded-xl font-bold text-sm text-slate-400 transition-all">
                 <i className="fas fa-users w-5"></i> Gerenciar Usuários
              </button>
              <button className="w-full flex items-center gap-3 px-4 py-3 hover:bg-slate-800 rounded-xl font-bold text-sm text-slate-400 transition-all">
                 <i className="fas fa-bullhorn w-5"></i> Mural de Avisos
              </button>
              <button className="w-full flex items-center gap-3 px-4 py-3 hover:bg-slate-800 rounded-xl font-bold text-sm text-slate-400 transition-all">
                 <i className="fas fa-history w-5"></i> Logs de Atividade
              </button>
              <button className="w-full flex items-center gap-3 px-4 py-3 hover:bg-slate-800 rounded-xl font-bold text-sm text-slate-400 transition-all">
                 <i className="fas fa-cog w-5"></i> Configurações
              </button>
           </nav>

           <div className="space-y-2">
              <button onClick={onBack} className="w-full py-3 rounded-xl border border-slate-800 hover:bg-slate-800 font-bold text-xs uppercase tracking-widest transition-all">
                 <i className="fas fa-desktop mr-2"></i> Ver Portal
              </button>
              <button onClick={onLogout} className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-700 font-bold text-xs uppercase tracking-widest transition-all text-white">
                 <i className="fas fa-power-off mr-2"></i> Sair
              </button>
           </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 p-10 overflow-y-auto bg-slate-950">
           <header className="flex justify-between items-center mb-10">
              <div>
                 <h2 className="text-3xl font-display font-bold">Painel de Controle</h2>
                 <p className="text-slate-400 font-medium">Gestão Administrativa e Indicadores Clínicos</p>
              </div>
              <div className="bg-slate-900 px-6 py-3 rounded-2xl border border-slate-800 text-center">
                <p className="text-[10px] text-slate-500 font-bold uppercase">Status do Script</p>
                <p className="text-emerald-400 font-bold">ONLINE</p>
              </div>
           </header>

           {/* Stats Grid - System & Clinical */}
           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
              {/* Stat 1: Clinical Occupancy */}
              <div className="bg-slate-900 p-6 rounded-[2rem] border border-slate-800 shadow-xl">
                 <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center"><i className="fas fa-bed"></i></div>
                    <span className="text-indigo-400 text-xs font-bold uppercase tracking-widest">UTI</span>
                 </div>
                 <p className="text-4xl font-display font-bold">{loading ? '--' : `${clinicalData?.occupancyRate || 0}%`}</p>
                 <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest mt-1">Ocupação Leitos</p>
              </div>

              {/* Stat 2: Extubation Success */}
              <div className="bg-slate-900 p-6 rounded-[2rem] border border-slate-800 shadow-xl">
                 <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center"><i className="fas fa-wind"></i></div>
                    <span className="text-emerald-400 text-xs font-bold uppercase tracking-widest">Clínico</span>
                 </div>
                 <p className="text-4xl font-display font-bold">
                    {loading ? '--' : `${clinicalData ? Math.round((clinicalData.extubations.success / clinicalData.extubations.total) * 100) : 0}%`}
                 </p>
                 <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest mt-1">Sucesso Extubação</p>
              </div>

              {/* Stat 3: Active Patients */}
              <div className="bg-slate-900 p-6 rounded-[2rem] border border-slate-800 shadow-xl">
                 <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-lg bg-cyan-500/10 text-cyan-400 flex items-center justify-center"><i className="fas fa-baby"></i></div>
                    <span className="text-cyan-400 text-xs font-bold uppercase tracking-widest">Censo</span>
                 </div>
                 <p className="text-4xl font-display font-bold">{loading ? '--' : clinicalData?.activePatients || 0}</p>
                 <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest mt-1">Pacientes Ativos</p>
              </div>

              {/* Stat 4: System Users */}
              <div className="bg-slate-900 p-6 rounded-[2rem] border border-slate-800 shadow-xl">
                 <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center"><i className="fas fa-users"></i></div>
                    <span className="text-amber-400 text-xs font-bold uppercase tracking-widest">TI</span>
                 </div>
                 <p className="text-4xl font-display font-bold">48</p>
                 <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest mt-1">Usuários no Sistema</p>
              </div>
           </div>

           <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Activity Log */}
              <div className="lg:col-span-2 bg-slate-900 rounded-[2.5rem] border border-slate-800 overflow-hidden shadow-2xl">
                <div className="p-6 border-b border-slate-800 flex justify-between items-center bg-slate-900/50">
                    <h3 className="font-bold flex items-center gap-2">
                        <i className="fas fa-history text-indigo-400"></i>
                        Acessos Recentes
                    </h3>
                    <button className="text-[10px] font-bold text-indigo-400 hover:underline uppercase tracking-widest">Ver Completo</button>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-slate-950 text-slate-600 text-[10px] uppercase font-bold tracking-widest">
                            <tr>
                                <th className="px-8 py-4">Usuário</th>
                                <th className="px-8 py-4">Ação</th>
                                <th className="px-8 py-4">Status</th>
                            </tr>
                        </thead>
                        <tbody className="text-sm">
                            {[
                                { user: 'João D.', initial: 'JD', action: 'Monitorização Leito 5', time: '09:42', color: 'bg-indigo-500/20 text-indigo-400' },
                                { user: 'Maria S.', initial: 'MS', action: 'Admissão Paciente', time: '08:15', color: 'bg-emerald-500/20 text-emerald-400' },
                                { user: 'Admin Master', initial: 'AM', action: 'Atualização do Mural', time: 'Ontem', color: 'bg-rose-500/20 text-rose-400' },
                            ].map((log, i) => (
                                <tr key={i} className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors">
                                    <td className="px-8 py-5 flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-[10px] font-bold">{log.initial}</div>
                                        <span className="font-bold">{log.user}</span>
                                    </td>
                                    <td className="px-8 py-5 text-slate-400 font-medium">{log.action}</td>
                                    <td className="px-8 py-5"><span className={`px-2 py-1 ${log.color} rounded-md text-[10px] font-bold`}>{log.time}</span></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
              </div>

              {/* Side Tools */}
              <div className="space-y-6">
                 <div className="bg-indigo-600 rounded-[2rem] p-8 text-white shadow-xl shadow-indigo-900/20 relative overflow-hidden">
                    <div className="relative z-10">
                        <h4 className="font-bold text-xl mb-2">Ações Rápidas</h4>
                        <p className="text-indigo-100 text-xs mb-6 leading-relaxed">Gerencie o conteúdo do portal em tempo real.</p>
                        <div className="space-y-3">
                           <button className="w-full py-3 bg-white/10 hover:bg-white/20 border border-white/10 rounded-xl text-xs font-bold uppercase tracking-widest transition-all text-left px-4 flex items-center justify-between">
                              Novo Aviso <i className="fas fa-plus"></i>
                           </button>
                           <button className="w-full py-3 bg-white/10 hover:bg-white/20 border border-white/10 rounded-xl text-xs font-bold uppercase tracking-widest transition-all text-left px-4 flex items-center justify-between">
                              Editar Escala <i className="fas fa-edit"></i>
                           </button>
                        </div>
                    </div>
                    <i className="fas fa-bolt absolute -bottom-4 -right-4 text-7xl opacity-10 rotate-12"></i>
                 </div>

                 <div className="bg-slate-900 border border-slate-800 rounded-[2rem] p-6">
                    <h4 className="font-bold text-sm mb-4 uppercase tracking-widest text-slate-500">Links Diretos de Gestão</h4>
                    <div className="space-y-2">
                        <a href="https://docs.google.com/spreadsheets/d/15wvx-LH-YVAY9tD2sn6nso-GNiN4eHbP" target="_blank" className="block p-3 rounded-xl bg-slate-800/50 hover:bg-slate-800 transition-all text-xs font-bold text-slate-300">
                           <i className="fas fa-file-excel mr-2 text-emerald-500"></i> Planilha Mestra (Database)
                        </a>
                        <a href="https://script.google.com/home" target="_blank" className="block p-3 rounded-xl bg-slate-800/50 hover:bg-slate-800 transition-all text-xs font-bold text-slate-300">
                           <i className="fas fa-code mr-2 text-indigo-400"></i> Google Apps Script
                        </a>
                    </div>
                 </div>
              </div>
           </div>
        </main>
      </div>
    </div>
  );
};

export default AdminDashboard;