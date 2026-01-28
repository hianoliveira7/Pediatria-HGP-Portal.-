
import React from 'react';

interface Props {
  periodLabel: string;
  data: {
    general: {
      total: number;
      male: number;
      female: number;
      avgAge: string;
    };
    respiratory: {
      inVM: number;
      spont: number;
      vmPercent: string;
    };
    motor: {
      avgIMS: string;
      avgMRC: string;
    };
  } | null;
}

const ClinicalDashboard: React.FC<Props> = ({ data, periodLabel }) => {
  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-slate-400 bg-white dark:bg-slate-900 rounded-[3rem] border border-dashed border-slate-200 dark:border-slate-800">
        <div className="w-20 h-20 rounded-full bg-slate-50 dark:bg-slate-950 flex items-center justify-center mb-6">
            <i className="fas fa-calendar-day text-3xl opacity-20"></i>
        </div>
        <p className="font-bold text-lg">Sem dados para este período</p>
        <p className="text-xs uppercase tracking-widest mt-1">Nenhuma admissão registrada no mês selecionado.</p>
      </div>
    );
  }

  return (
    <div className="space-y-10 animate-fadeIn">
      
      {/* Cabeçalho de Impressão (Oculto na tela normal) */}
      <div className="hidden print:block mb-10 border-b-2 border-slate-200 pb-6">
          <div className="flex justify-between items-center">
              <div>
                  <h1 className="text-2xl font-bold text-slate-900 uppercase">Relatório Assistencial de Fisioterapia</h1>
                  <p className="text-sm text-slate-500 font-bold uppercase tracking-widest mt-1">UTI Pediátrica HGP - Período: {periodLabel}</p>
              </div>
              <div className="text-right">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Gerado em:</p>
                  <p className="text-xs font-bold">{new Date().toLocaleString('pt-BR')}</p>
              </div>
          </div>
      </div>

      {/* SEÇÃO 1: DADOS GERAIS */}
      <section className="space-y-6">
        <div className="flex items-center gap-3 px-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 flex items-center justify-center text-indigo-600 dark:text-indigo-400 no-print">
                <i className="fas fa-users text-sm"></i>
            </div>
            <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest print:text-indigo-600">Admissões do Período</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-110 transition-transform no-print"><i className="fas fa-baby-carriage text-4xl"></i></div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter mb-1">Total Admitidos</p>
                <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-display font-bold text-slate-800 dark:text-white">{data.general.total}</span>
                    <span className="text-[10px] font-bold text-emerald-500 uppercase">Pacientes</span>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter mb-2">Gênero</p>
                <div className="flex flex-col gap-3">
                    <div className="space-y-1">
                        <div className="flex justify-between text-[10px] font-bold">
                            <span className="text-blue-500">Masculino</span>
                            <span className="dark:text-white">{data.general.male}</span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div className="h-full bg-blue-500" style={{ width: `${(data.general.male/data.general.total)*100}%` }}></div>
                        </div>
                    </div>
                    <div className="space-y-1">
                        <div className="flex justify-between text-[10px] font-bold">
                            <span className="text-pink-500">Feminino</span>
                            <span className="dark:text-white">{data.general.female}</span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div className="h-full bg-pink-500" style={{ width: `${(data.general.female/data.general.total)*100}%` }}></div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter mb-1">Média de Idade</p>
                <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-display font-bold text-indigo-600 dark:text-indigo-400">{data.general.avgAge}</span>
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Anos</span>
                </div>
            </div>

            <div className="bg-gradient-to-br from-indigo-600 to-blue-700 p-6 rounded-[2rem] shadow-xl text-white print:border print:border-slate-200 print:text-black print:bg-white print:shadow-none">
                <p className="text-[10px] font-bold opacity-70 uppercase tracking-tighter mb-4 print:opacity-100">Status</p>
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center backdrop-blur-md no-print">
                        <i className="fas fa-filter"></i>
                    </div>
                    <div>
                        <p className="text-sm font-bold">Mensal Real</p>
                        <p className="text-[9px] opacity-60 uppercase print:opacity-100">Sincronizado</p>
                    </div>
                </div>
            </div>
        </div>
      </section>

      {/* SEÇÃO 2: PERFIL RESPIRATÓRIO */}
      <section className="space-y-6">
        <div className="flex items-center gap-3 px-2">
            <div className="w-8 h-8 rounded-lg bg-cyan-100 dark:bg-cyan-900/40 flex items-center justify-center text-cyan-600 dark:text-cyan-400 no-print">
                <i className="fas fa-lungs text-sm"></i>
            </div>
            <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest print:text-cyan-600">Perfil Respiratório</h3>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-center gap-10">
                <div className="relative w-32 h-32 shrink-0">
                    <svg className="w-full h-full transform -rotate-90">
                        <circle cx="50%" cy="50%" r="45%" stroke="currentColor" strokeWidth="12" fill="transparent" className="text-slate-100 dark:text-slate-800" />
                        <circle cx="50%" cy="50%" r="45%" stroke="currentColor" strokeWidth="12" fill="transparent" strokeDasharray="100 100" strokeDashoffset={100 - parseFloat(data.respiratory.vmPercent)} strokeLinecap="round" className="text-cyan-500" />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-xl font-bold dark:text-white print:text-slate-900">{data.respiratory.vmPercent}%</span>
                    </div>
                </div>
                <div className="flex-1 space-y-6 w-full">
                    <div className="flex justify-between items-end">
                        <div>
                            <h4 className="font-bold text-slate-700 dark:text-slate-200 print:text-slate-900">Suporte Ventilatório</h4>
                            <p className="text-xs text-slate-400">Incidência de VM Invasiva no período</p>
                        </div>
                        <div className="text-right">
                            <span className="block text-2xl font-display font-bold text-cyan-500">{data.respiratory.inVM}</span>
                            <span className="text-[10px] font-bold text-slate-400 uppercase">Em VM</span>
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="p-4 rounded-2xl bg-cyan-50 dark:bg-cyan-900/20 border border-cyan-100 print:bg-white">
                            <p className="text-[9px] font-black text-cyan-600 uppercase mb-1">Invasiva</p>
                            <p className="text-sm font-bold dark:text-white print:text-slate-900">{data.respiratory.inVM} Casos</p>
                        </div>
                        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 print:bg-white">
                            <p className="text-[9px] font-black text-emerald-600 uppercase mb-1">Espontânea</p>
                            <p className="text-sm font-bold dark:text-white print:text-slate-900">{data.respiratory.spont} Casos</p>
                        </div>
                    </div>
                </div>
            </div>
            
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col justify-center print:border-slate-200">
                <div className="text-center space-y-2">
                    <h4 className="text-sm font-bold dark:text-white print:text-slate-900">Complexidade</h4>
                    <p className="text-xs text-slate-400 px-4">Taxa de pacientes críticos no período.</p>
                    <div className="pt-4">
                        <span className="px-4 py-2 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-black uppercase text-slate-500 print:border print:border-slate-200">
                            {parseFloat(data.respiratory.vmPercent) > 50 ? 'Alta Demanda' : 'Demanda Moderada'}
                        </span>
                    </div>
                </div>
            </div>
        </div>
      </section>

      {/* SEÇÃO 3: PERFIL MOTOR */}
      <section className="space-y-6">
        <div className="flex items-center gap-3 px-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400 no-print">
                <i className="fas fa-walking text-sm"></i>
            </div>
            <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest print:text-emerald-600">Perfil Motor</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm print:border-slate-200">
                <div className="flex justify-between items-start mb-8">
                    <div>
                        <h4 className="font-bold text-slate-700 dark:text-slate-200 print:text-slate-900">ICU Mobility Scale (IMS)</h4>
                        <p className="text-xs text-slate-400">Mobilidade na admissão</p>
                    </div>
                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 flex items-center justify-center font-black text-lg">
                        {data.motor.avgIMS}
                    </div>
                </div>
                <div className="space-y-4">
                    <div className="flex justify-between items-end">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Status Médio</span>
                        <span className="text-xs font-black text-emerald-500 uppercase">{parseFloat(data.motor.avgIMS) < 3 ? 'Dependente' : 'Início Atividade'}</span>
                    </div>
                    <div className="h-4 w-full bg-slate-50 dark:bg-slate-800 rounded-xl p-1 print:bg-slate-100">
                        <div className="h-full bg-gradient-to-r from-rose-400 to-emerald-500 rounded-lg" style={{ width: `${(parseFloat(data.motor.avgIMS) / 10) * 100}%` }}></div>
                    </div>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm print:border-slate-200">
                <div className="flex justify-between items-start mb-8">
                    <div>
                        <h4 className="font-bold text-slate-700 dark:text-slate-200 print:text-slate-900">MRC Score (Força)</h4>
                        <p className="text-xs text-slate-400">Força muscular global</p>
                    </div>
                    <div className="w-12 h-12 rounded-2xl bg-purple-50 dark:bg-purple-900/40 text-purple-600 flex items-center justify-center font-black text-lg">
                        {data.motor.avgMRC}
                    </div>
                </div>
                <div className="space-y-4">
                    <div className="flex justify-between items-end">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Fraqueza Muscular</span>
                        <span className="text-xs font-black text-purple-500 uppercase">{parseFloat(data.motor.avgMRC) < 48 ? 'Presente' : 'Preservada'}</span>
                    </div>
                    <div className="h-4 w-full bg-slate-50 dark:bg-slate-800 rounded-xl p-1 print:bg-slate-100">
                        <div className="h-full bg-gradient-to-r from-rose-500 to-purple-600 rounded-lg" style={{ width: `${(parseFloat(data.motor.avgMRC) / 60) * 100}%` }}></div>
                    </div>
                </div>
            </div>
        </div>
      </section>

      {/* Assinatura no PDF */}
      <div className="hidden print:block mt-20 pt-10">
          <div className="grid grid-cols-2 gap-20">
              <div className="text-center border-t border-black pt-2">
                  <p className="text-xs font-bold">Coordenação de Fisioterapia</p>
              </div>
              <div className="text-center border-t border-black pt-2">
                  <p className="text-xs font-bold">Administração Hospitalar</p>
              </div>
          </div>
      </div>
    </div>
  );
};

export default ClinicalDashboard;
