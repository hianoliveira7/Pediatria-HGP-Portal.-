
import React, { useState } from 'react';

interface Props {
  onBack: () => void;
  // Fixing the type error: url is being passed from App.tsx but was missing in the interface
  url?: string;
}

const AdmissionsView: React.FC<Props> = ({ onBack, url }) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [supportType, setSupportType] = useState('espontanea');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    // Simulação de envio para o Google Sheets/Script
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
        <div className="w-24 h-24 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center text-emerald-500 text-4xl mb-6 shadow-lg shadow-emerald-200 dark:shadow-none">
          <i className="fas fa-check"></i>
        </div>
        <h2 className="text-3xl font-display font-bold text-slate-800 dark:text-white mb-2">Admissão Concluída!</h2>
        <p className="text-slate-500 dark:text-slate-400 font-medium">Os dados foram registrados no censo da UTI.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full animate-fadeIn">
      {/* Header */}
      <div className="flex items-center justify-between mb-8 px-2">
        <div className="flex items-center gap-4">
          <button 
            onClick={onBack}
            className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:shadow-xl transition-all"
          >
            <i className="fas fa-arrow-left"></i>
          </button>
          <div>
            <h2 className="text-3xl font-display font-bold text-slate-800 dark:text-white leading-none">
              Nova Admissão
            </h2>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-2">
              Entrada de paciente no sistema HGP
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8 pb-20">
        
        {/* Seção 1: Identificação */}
        <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-900/20 text-indigo-500 flex items-center justify-center">
              <i className="fas fa-id-card text-sm"></i>
            </div>
            <h3 className="font-display font-bold text-lg text-slate-700 dark:text-slate-200">Identificação do Paciente</h3>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase ml-1">Nome Completo</label>
              <input required type="text" className="w-full px-4 py-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none dark:text-white font-medium" placeholder="Ex: João Silva" />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase ml-1">Nº Prontuário (Registro)</label>
              <input required type="text" className="w-full px-4 py-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none dark:text-white font-medium" placeholder="000000" />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase ml-1">Data de Nascimento</label>
              <input required type="date" className="w-full px-4 py-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none dark:text-white font-medium" />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase ml-1">Sexo</label>
              <select className="w-full px-4 py-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none dark:text-white font-medium">
                <option value="M">Masculino</option>
                <option value="F">Feminino</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase ml-1">Peso (kg)</label>
              <input type="number" step="0.1" className="w-full px-4 py-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none dark:text-white font-medium" placeholder="0.0" />
            </div>
          </div>
        </div>

        {/* Seção 2: Dados Clínicos */}
        <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-8 h-8 rounded-lg bg-rose-50 dark:bg-rose-900/20 text-rose-500 flex items-center justify-center">
              <i className="fas fa-stethoscope text-sm"></i>
            </div>
            <h3 className="font-display font-bold text-lg text-slate-700 dark:text-slate-200">Dados Clínicos</h3>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase ml-1">Procedência</label>
              <select className="w-full px-4 py-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none dark:text-white font-medium">
                <option>Pronto Socorro</option>
                <option>Enfermaria</option>
                <option>Centro Cirúrgico</option>
                <option>Outra Unidade</option>
              </select>
            </div>
            <div className="space-y-2 md:col-span-2">
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase ml-1">Diagnóstico Principal</label>
              <textarea rows={3} className="w-full px-4 py-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none dark:text-white font-medium resize-none" placeholder="Descreva o motivo da internação e HDA..."></textarea>
            </div>
          </div>
        </div>

        {/* Seção 3: Suporte Respiratório */}
        <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-8 h-8 rounded-lg bg-cyan-50 dark:bg-cyan-900/20 text-cyan-500 flex items-center justify-center">
              <i className="fas fa-lungs text-sm"></i>
            </div>
            <h3 className="font-display font-bold text-lg text-slate-700 dark:text-slate-200">Suporte Respiratório</h3>
          </div>
          
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
               {['espontanea', 'cateter', 'vni', 'vmi'].map((type) => (
                 <button 
                  key={type}
                  type="button"
                  onClick={() => setSupportType(type)}
                  className={`px-4 py-4 rounded-2xl font-bold text-xs uppercase transition-all border ${supportType === type ? 'bg-indigo-600 text-white border-indigo-600 shadow-lg' : 'bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-indigo-300'}`}
                 >
                   {type === 'espontanea' ? 'Espontânea' : type === 'cateter' ? 'Cateter/Másc' : type === 'vni' ? 'VNI' : 'VM (Invasiva)'}
                 </button>
               ))}
            </div>

            {supportType === 'vmi' && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 animate-fadeIn">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Modo</label>
                  <input type="text" className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 dark:text-white font-bold" placeholder="PCV / VCV" />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">FiO2 (%)</label>
                  <input type="number" className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 dark:text-white font-bold" placeholder="21" />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">PEEP</label>
                  <input type="number" className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 dark:text-white font-bold" placeholder="5" />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">FR</label>
                  <input type="number" className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 dark:text-white font-bold" placeholder="20" />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Seção 4: Alocação */}
        <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase ml-1">Posto</label>
              <div className="flex gap-4">
                {['A', 'B'].map(p => (
                  <label key={p} className="flex-1">
                    <input type="radio" name="posto" value={p} className="hidden peer" defaultChecked={p === 'A'} />
                    <div className="w-full py-4 text-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 peer-checked:bg-indigo-600 peer-checked:text-white peer-checked:border-indigo-600 cursor-pointer font-bold transition-all">
                      Posto {p}
                    </div>
                  </label>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase ml-1">Leito</label>
              <input required type="text" className="w-full px-4 py-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none dark:text-white font-bold" placeholder="Ex: 12A" />
            </div>
          </div>
        </div>

        {/* Submit */}
        <div className="flex justify-end gap-4 pt-4">
           <button 
            type="button" 
            onClick={onBack}
            className="px-8 py-4 rounded-2xl font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all"
           >
            Cancelar
           </button>
           <button 
            type="submit"
            disabled={isSubmitting}
            className="px-12 py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-bold shadow-xl shadow-indigo-200 dark:shadow-none flex items-center gap-3 transition-all disabled:opacity-50"
           >
            {isSubmitting ? (
              <><i className="fas fa-circle-notch fa-spin"></i> Gravando...</>
            ) : (
              <><i className="fas fa-save"></i> Finalizar Admissão</>
            )}
           </button>
        </div>
      </form>
    </div>
  );
};

export default AdmissionsView;
