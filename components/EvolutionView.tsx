
import React, { useState } from 'react';

interface Props {
  posto: 'A' | 'B';
  onBack: () => void;
  userRole?: 'admin' | 'user' | 'guest';
}

const EvolutionView: React.FC<Props> = ({ posto, onBack, userRole }) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  if (userRole === 'guest') {
    return (
      <div className="flex flex-col h-full animate-fadeIn pb-20">
        <div className="flex items-center gap-4 mb-12 px-2">
          <button onClick={onBack} className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500">
            <i className="fas fa-arrow-left"></i>
          </button>
          <h2 className="text-3xl font-display font-bold text-slate-800 dark:text-white leading-none">Evolução - Posto {posto}</h2>
        </div>
        
        <div className="flex flex-col items-center justify-center py-20 bg-white dark:bg-slate-800 rounded-[2.5rem] border border-slate-200 dark:border-slate-700 shadow-sm">
          <div className="w-20 h-20 bg-amber-50 dark:bg-amber-900/20 text-amber-500 rounded-full flex items-center justify-center text-3xl mb-6">
            <i className="fas fa-lock"></i>
          </div>
          <h3 className="text-xl font-display font-bold text-slate-800 dark:text-white mb-2">Acesso Restrito</h3>
          <p className="text-slate-500 dark:text-slate-400 font-medium text-center px-8 max-w-md">
            O registro de evoluções clínicas é restrito à equipe assistencial autenticada.<br/>
            Por favor, utilize sua conta para realizar o registro do plantão.
          </p>
        </div>
      </div>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        onBack();
      }, 2000);
    }, 1500);
  };

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center h-full py-20 animate-fadeIn">
        <div className="w-24 h-24 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center text-emerald-500 text-4xl mb-6 shadow-lg">
          <i className="fas fa-check"></i>
        </div>
        <h2 className="text-3xl font-display font-bold text-slate-800 dark:text-white mb-2">Evolução Salva!</h2>
        <p className="text-slate-500 dark:text-slate-400 font-medium">Os dados do Posto {posto} foram registrados com sucesso.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full animate-fadeIn pb-20">
      {/* Header */}
      <div className="flex items-center justify-between mb-8 px-2">
        <div className="flex items-center gap-4">
          <button 
            onClick={onBack}
            className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-indigo-600 transition-all"
          >
            <i className="fas fa-arrow-left"></i>
          </button>
          <div>
            <h2 className="text-3xl font-display font-bold text-slate-800 dark:text-white leading-none">
              Evolução - Posto {posto}
            </h2>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-2">
              Registro clínico de fisioterapia pediátrica
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Identificação Rápida */}
        <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase ml-1">Leito</label>
              <input required type="text" placeholder="Ex: 05A" className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 dark:text-white font-bold" />
            </div>
            <div className="md:col-span-2 space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase ml-1">Nome do Paciente</label>
              <input required type="text" placeholder="Nome Completo" className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 dark:text-white font-medium" />
            </div>
          </div>
        </div>

        {/* Avaliação Hemodinâmica e Sensório */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
            <h3 className="font-bold text-slate-700 dark:text-slate-200 mb-6 flex items-center gap-2">
              <i className="fas fa-heartbeat text-rose-500"></i> Hemodinâmica / Neurológico
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">FC (bpm)</label>
                <input type="number" className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 dark:text-white" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">SatO2 (%)</label>
                <input type="number" className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 dark:text-white" />
              </div>
              <div className="col-span-2 space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">Nível de Consciência / Sedação</label>
                <select className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 dark:text-white text-sm">
                  <option>Alerta e Responsivo</option>
                  <option>Sedação Leve (RASS -1 a -2)</option>
                  <option>Sedação Profunda (RASS -4 a -5)</option>
                  <option>Irritado / Choroso</option>
                </select>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
            <h3 className="font-bold text-slate-700 dark:text-slate-200 mb-6 flex items-center gap-2">
              <i className="fas fa-wind text-cyan-500"></i> Suporte Respiratório
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">Interface</label>
                <select className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 dark:text-white text-sm">
                  <option>Ar Ambiente</option>
                  <option>Cateter Nasal</option>
                  <option>Máscara de Hudson / Reservatório</option>
                  <option>VNI (CPAP / BiPAP)</option>
                  <option>TET / Cânula de Traqueostomia</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">FiO2 (%)</label>
                <input type="number" className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 dark:text-white" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">PEEP / CPAP</label>
                <input type="number" className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 dark:text-white" />
              </div>
            </div>
          </div>
        </div>

        {/* Detalhes da Assistência */}
        <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
          <h3 className="font-bold text-slate-700 dark:text-slate-200 mb-6 flex items-center gap-2">
            <i className="fas fa-clipboard-list text-indigo-500"></i> Avaliação Fisioterapêutica
          </h3>
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">Ausculta Pulmonar</label>
                <input type="text" placeholder="Ex: MV presente sem ruídos adventícios" className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 dark:text-white text-sm" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">Secreção (Aspecto / Quantidade)</label>
                <input type="text" placeholder="Ex: Mucoide, rala, média quantidade" className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 dark:text-white text-sm" />
              </div>
            </div>
            
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Conduta / Plano Terapêutico</label>
              <textarea rows={4} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 dark:text-white text-sm outline-none focus:ring-2 focus:ring-indigo-500 transition-all resize-none" placeholder="Descreva os procedimentos realizados e o plano para o próximo plantão..."></textarea>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex justify-end gap-4">
          <button type="button" onClick={onBack} className="px-8 py-3 rounded-xl font-bold text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all">Descartar</button>
          <button 
            type="submit" 
            disabled={isSubmitting}
            className="px-10 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-lg shadow-indigo-200 dark:shadow-none transition-all flex items-center gap-3 disabled:opacity-50"
          >
            {isSubmitting ? <i className="fas fa-circle-notch fa-spin"></i> : <i className="fas fa-save"></i>}
            Salvar Evolução
          </button>
        </div>
      </form>
    </div>
  );
};

export default EvolutionView;
