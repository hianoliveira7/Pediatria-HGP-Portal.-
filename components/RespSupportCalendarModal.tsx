import React, { useState } from 'react';
import { createPortal } from 'react-dom';

const RespSupportCalendarModal = ({ isOpen, onClose, data }: any) => {
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  if (!isOpen || !data) return null;

  const today = new Date();
  const currentMonth = data.periodLabel ? parseInt(data.periodLabel.split('/')[0]) - 1 : today.getMonth();
  const currentYear = data.periodLabel ? parseInt(data.periodLabel.split('/')[1]) : today.getFullYear();
  const firstDay = new Date(currentYear, currentMonth, 1).getDay();

  return createPortal(
    <div className="fixed inset-0 z-[150] flex flex-col bg-slate-50 dark:bg-slate-950 animate-fadeIn overflow-hidden">
      <header className="flex-none bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 p-6 flex justify-between items-center shadow-sm z-10">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-cyan-100 text-cyan-600 flex items-center justify-center text-xl shadow-inner">
            <i className="fas fa-lungs"></i>
          </div>
          <div>
            <h3 className="text-xl font-bold">Suporte Respiratório Diário</h3>
            <p className="text-[10px] font-black uppercase text-cyan-500 tracking-widest">{data.periodLabel}</p>
          </div>
        </div>
        <button onClick={onClose} className="w-10 h-10 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center transition-all"><i className="fas fa-times"></i></button>
      </header>

      <div className="flex-1 overflow-y-auto p-8">
        <div className="space-y-8">
          <div className="grid grid-cols-7 gap-3">
            {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(d => (
              <div key={d} className="text-center text-[10px] font-black text-slate-400 uppercase py-2">{d}</div>
            ))}
            {Array.from({ length: firstDay }).map((_, i) => <div key={i} />)}
            {Object.entries(data.dailyStats || {}).map(([day, stats]: any) => (
              <button 
                key={day} 
                onClick={() => setSelectedDay(parseInt(day))}
                className={`aspect-square rounded-2xl border-2 p-2 flex flex-col items-center justify-center transition-all hover:scale-105 ${selectedDay === parseInt(day) ? 'border-cyan-600 bg-cyan-50 dark:bg-cyan-900/30' : 'border-slate-100 dark:border-slate-800'}`}
              >
                <span className="text-xs font-black text-slate-400 mb-1">{day}</span>
                <div className="grid grid-cols-2 gap-1 w-full px-1">
                  <div className="flex flex-col items-center bg-rose-50 dark:bg-rose-900/20 rounded p-0.5" title="Intubados">
                    <span className="text-[8px] font-bold text-rose-500">VM</span>
                    <span className="text-[10px] font-black text-rose-700 dark:text-rose-300">{stats.intubatedDetails?.length || 0}</span>
                  </div>
                  <div className="flex flex-col items-center bg-slate-100 dark:bg-slate-800 rounded p-0.5" title="TQT">
                    <span className="text-[8px] font-bold text-slate-500">TQT</span>
                    <span className="text-[10px] font-black text-slate-700 dark:text-slate-300">{stats.tqtDetails?.length || 0}</span>
                  </div>
                  <div className="flex flex-col items-center bg-blue-50 dark:bg-blue-900/20 rounded p-0.5" title="O2 Suplementar">
                    <span className="text-[8px] font-bold text-blue-500">O2</span>
                    <span className="text-[10px] font-black text-blue-700 dark:text-blue-300">{stats.o2Details?.length || 0}</span>
                  </div>
                  <div className="flex flex-col items-center bg-emerald-50 dark:bg-emerald-900/20 rounded p-0.5" title="VNI">
                    <span className="text-[8px] font-bold text-emerald-500">VNI</span>
                    <span className="text-[10px] font-black text-emerald-700 dark:text-emerald-300">{stats.vniDetails?.length || 0}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>

          {selectedDay && (
            <div className="bg-slate-50 dark:bg-slate-800/50 rounded-3xl p-6 border border-cyan-100 dark:border-cyan-900 animate-slideUp">
              <h4 className="font-bold text-lg mb-6 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
                <span>Pacientes no dia {selectedDay}</span>
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
                {/* Intubados */}
                <div className="space-y-4">
                  <h5 className="text-[10px] font-black text-rose-600 uppercase tracking-widest flex items-center gap-2">
                    <i className="fas fa-procedures"></i> Intubados ({data.dailyStats[selectedDay].intubatedDetails?.length || 0})
                  </h5>
                  <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-slate-200">
                    {data.dailyStats[selectedDay].intubatedDetails?.length > 0 ? data.dailyStats[selectedDay].intubatedDetails.map((p: any, i: number) => (
                      <div key={i} className="flex items-center gap-3 p-3 bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800">
                        <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center text-xs font-bold">
                          <i className="fas fa-user"></i>
                        </div>
                        <div>
                          <p className="text-xs font-bold">{p.patient}</p>
                          <p className="text-[9px] font-black uppercase text-slate-400">Posto {p.posto}</p>
                        </div>
                      </div>
                    )) : <p className="text-[10px] text-slate-400 italic py-2">Nenhum paciente intubado.</p>}
                  </div>
                </div>

                {/* TQT em VM */}
                <div className="space-y-4">
                  <h5 className="text-[10px] font-black text-amber-600 uppercase tracking-widest flex items-center gap-2">
                    <i className="fas fa-lungs"></i> TQT em VM ({data.dailyStats[selectedDay].tqtVmDetails?.length || 0})
                  </h5>
                  <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-slate-200">
                    {data.dailyStats[selectedDay].tqtVmDetails?.length > 0 ? data.dailyStats[selectedDay].tqtVmDetails.map((p: any, i: number) => (
                      <div key={i} className="flex items-center gap-3 p-3 bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800">
                        <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center text-xs font-bold">
                          <i className="fas fa-user"></i>
                        </div>
                        <div>
                          <p className="text-xs font-bold">{p.patient}</p>
                          <p className="text-[9px] font-black uppercase text-slate-400">Posto {p.posto}</p>
                        </div>
                      </div>
                    )) : <p className="text-[10px] text-slate-400 italic py-2">Nenhum paciente.</p>}
                  </div>
                </div>

                {/* TQT fora da VM */}
                <div className="space-y-4">
                  <h5 className="text-[10px] font-black text-orange-600 uppercase tracking-widest flex items-center gap-2">
                    <i className="fas fa-user-minus"></i> TQT fora VM ({data.dailyStats[selectedDay].tqtOutsideVmDetails?.length || 0})
                  </h5>
                  <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-slate-200">
                    {data.dailyStats[selectedDay].tqtOutsideVmDetails?.length > 0 ? data.dailyStats[selectedDay].tqtOutsideVmDetails.map((p: any, i: number) => (
                      <div key={i} className="flex items-center gap-3 p-3 bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800">
                        <div className="w-8 h-8 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center text-xs font-bold">
                          <i className="fas fa-user"></i>
                        </div>
                        <div>
                          <p className="text-xs font-bold">{p.patient}</p>
                          <p className="text-[9px] font-black uppercase text-slate-400">Posto {p.posto}</p>
                        </div>
                      </div>
                    )) : <p className="text-[10px] text-slate-400 italic py-2">Nenhum paciente.</p>}
                  </div>
                </div>

                {/* O2 */}
                <div className="space-y-4">
                  <h5 className="text-[10px] font-black text-blue-600 uppercase tracking-widest flex items-center gap-2">
                    <i className="fas fa-tint"></i> O2 Suplementar ({data.dailyStats[selectedDay].o2Details?.length || 0})
                  </h5>
                  <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-slate-200">
                    {data.dailyStats[selectedDay].o2Details?.length > 0 ? data.dailyStats[selectedDay].o2Details.map((p: any, i: number) => (
                      <div key={i} className="flex items-center gap-3 p-3 bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800">
                        <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center text-xs font-bold">
                          <i className="fas fa-user"></i>
                        </div>
                        <div>
                          <p className="text-xs font-bold">{p.patient}</p>
                          <p className="text-[9px] font-black uppercase text-slate-400">Posto {p.posto} • {p.disp}</p>
                        </div>
                      </div>
                    )) : <p className="text-[10px] text-slate-400 italic py-2">Nenhum paciente em O2.</p>}
                  </div>
                </div>

                {/* VNI */}
                <div className="space-y-4">
                  <h5 className="text-[10px] font-black text-emerald-600 uppercase tracking-widest flex items-center gap-2">
                    <i className="fas fa-wind"></i> VNI ({data.dailyStats[selectedDay].vniDetails?.length || 0})
                  </h5>
                  <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-slate-200">
                    {data.dailyStats[selectedDay].vniDetails?.length > 0 ? data.dailyStats[selectedDay].vniDetails.map((p: any, i: number) => (
                      <div key={i} className="flex items-center gap-3 p-3 bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800">
                        <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center text-xs font-bold">
                          <i className="fas fa-user"></i>
                        </div>
                        <div>
                          <p className="text-xs font-bold">{p.patient}</p>
                          <p className="text-[9px] font-black uppercase text-slate-400">Posto {p.posto}</p>
                        </div>
                      </div>
                    )) : <p className="text-[10px] text-slate-400 italic py-2">Nenhum paciente em VNI.</p>}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default RespSupportCalendarModal;
