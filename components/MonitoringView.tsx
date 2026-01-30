
import React, { useState } from 'react';
import { fetchActivePatientByBed } from '../services/api';
import MonitoringSheet from './MonitoringSheet';

interface Props {
  onBack: () => void;
  userRole?: 'admin' | 'user' | 'guest';
}

const MonitoringView: React.FC<Props> = ({ onBack, userRole }) => {
  const [selectedPosto, setSelectedPosto] = useState<'A' | 'B' | null>(null);
  const [printingPatient, setPrintingPatient] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  if (userRole === 'guest') {
    return (
      <div className="flex flex-col h-full animate-fadeIn pb-20">
        <div className="flex items-center gap-4 mb-12 px-2">
          <button onClick={onBack} className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500">
            <i className="fas fa-arrow-left"></i>
          </button>
          <h2 className="text-3xl font-display font-bold text-slate-800 dark:text-white leading-none">Monitorizações</h2>
        </div>
        
        <div className="flex flex-col items-center justify-center py-20 bg-white dark:bg-slate-800 rounded-[2.5rem] border border-slate-200 dark:border-slate-700 shadow-sm">
          <div className="w-20 h-20 bg-amber-50 dark:bg-amber-900/20 text-amber-500 rounded-full flex items-center justify-center text-3xl mb-6">
            <i className="fas fa-lock"></i>
          </div>
          <h3 className="text-xl font-display font-bold text-slate-800 dark:text-white mb-2">Acesso Restrito</h3>
          <p className="text-slate-500 dark:text-slate-400 font-medium text-center px-8 max-w-md">
            As fichas de monitorização contêm dados sensíveis dos pacientes e são restritas à equipe assistencial autenticada.
          </p>
        </div>
      </div>
    );
  }

  const handleBedClick = async (bed: number) => {
    if (!selectedPosto) return;
    setIsLoading(true);
    setPrintingPatient(null);
    
    // Leito formatado como string "01", "02", etc (ou "1", "2")
    const leitoStr = bed.toString();
    
    try {
      const patientData = await fetchActivePatientByBed(selectedPosto, leitoStr);
      
      if (patientData) {
        setPrintingPatient(patientData);
        // Removido o window.print() automático. O usuário agora vê o preview.
      } else {
        alert("Nenhum paciente ativo encontrado neste leito.");
      }
    } catch (err) {
      console.error(err);
      alert("Erro ao buscar dados do paciente.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleClosePreview = () => {
    setPrintingPatient(null);
  };

  const handlePrint = () => {
    window.print();
  };

  const bedsA = Array.from({ length: 10 }, (_, i) => i + 1);
  const bedsB = Array.from({ length: 10 }, (_, i) => i + 11);

  return (
    <div className="flex flex-col h-full animate-fadeIn relative">
      
      {/* ================= MODAL DE PRÉ-VISUALIZAÇÃO ================= */}
      {printingPatient && (
        <div className="fixed inset-0 z-[100] bg-slate-900/95 flex flex-col animate-fadeIn">
           
           {/* Barra de Ferramentas (Não sai na impressão) */}
           <div className="flex justify-between items-center px-6 py-4 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 shadow-md no-print">
              <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 flex items-center justify-center">
                      <i className="fas fa-print"></i>
                  </div>
                  <div>
                      <h3 className="font-bold text-lg text-slate-800 dark:text-white leading-none">Pré-visualização</h3>
                      <p className="text-xs text-slate-500 mt-1">Verifique os dados antes de imprimir</p>
                  </div>
              </div>
              <div className="flex gap-4">
                 <button 
                    onClick={handleClosePreview}
                    className="px-6 py-3 rounded-xl border border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 font-bold text-sm uppercase hover:bg-slate-100 dark:hover:bg-slate-700 transition-all"
                 >
                    Cancelar
                 </button>
                 <button 
                    onClick={handlePrint} 
                    className="px-8 py-3 rounded-xl bg-indigo-600 text-white font-bold text-sm uppercase shadow-lg hover:bg-indigo-700 hover:scale-105 transition-all flex items-center gap-2"
                 >
                    <i className="fas fa-print"></i> Imprimir Ficha
                 </button>
              </div>
           </div>
           
           {/* Área de Visualização (Scrollável) */}
           <div className="flex-1 overflow-auto p-8 flex justify-center items-start bg-slate-200/50 dark:bg-black/50">
               <div className="bg-white shadow-2xl scale-[0.8] md:scale-[0.9] lg:scale-100 origin-top transition-transform duration-300">
                   <MonitoringSheet patient={printingPatient} />
               </div>
           </div>
        </div>
      )}

      {isLoading && (
        <div className="fixed inset-0 z-50 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm flex flex-col items-center justify-center no-print">
           <i className="fas fa-circle-notch fa-spin text-4xl text-indigo-600"></i>
           <p className="mt-4 font-bold text-slate-600 dark:text-white animate-pulse">Carregando dados do paciente...</p>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-8 px-2 no-print">
        <div className="flex items-center gap-4">
          <button 
            onClick={selectedPosto ? () => setSelectedPosto(null) : onBack}
            className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:shadow-xl transition-all"
          >
            <i className="fas fa-arrow-left"></i>
          </button>
          <div>
            <h2 className="text-3xl font-display font-bold text-slate-800 dark:text-white leading-none">
              {selectedPosto ? `Leitos - Posto ${selectedPosto}` : 'Monitorizações'}
            </h2>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-2">
              {selectedPosto ? 'Selecione o leito para gerar a ficha' : 'Selecione o posto de internação'}
            </p>
          </div>
        </div>
      </div>

      {!selectedPosto ? (
        /* Seleção de Posto */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 py-10 no-print">
          <button 
            onClick={() => setSelectedPosto('A')}
            className="group relative h-64 bg-white dark:bg-slate-800 rounded-[3rem] border-4 border-slate-100 dark:border-slate-700 hover:border-indigo-500 transition-all flex flex-col items-center justify-center gap-4 shadow-sm hover:shadow-2xl"
          >
            <div className="w-24 h-24 rounded-3xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-500 flex items-center justify-center text-4xl group-hover:scale-110 transition-transform">
              <i className="fas fa-hospital-user"></i>
            </div>
            <div className="text-center">
              <span className="block text-3xl font-display font-bold text-slate-800 dark:text-white">Posto A</span>
              <span className="text-sm font-bold text-slate-400 uppercase tracking-widest">Leitos 01 a 10</span>
            </div>
            <div className="absolute top-4 right-4 w-12 h-12 rounded-full bg-slate-50 dark:bg-slate-900 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <i className="fas fa-chevron-right text-indigo-500"></i>
            </div>
          </button>

          <button 
            onClick={() => setSelectedPosto('B')}
            className="group relative h-64 bg-white dark:bg-slate-800 rounded-[3rem] border-4 border-slate-100 dark:border-slate-700 hover:border-pink-500 transition-all flex flex-col items-center justify-center gap-4 shadow-sm hover:shadow-2xl"
          >
            <div className="w-24 h-24 rounded-3xl bg-pink-50 dark:bg-pink-900/30 text-pink-500 flex items-center justify-center text-4xl group-hover:scale-110 transition-transform">
              <i className="fas fa-hospital-user"></i>
            </div>
            <div className="text-center">
              <span className="block text-3xl font-display font-bold text-slate-800 dark:text-white">Posto B</span>
              <span className="text-sm font-bold text-slate-400 uppercase tracking-widest">Leitos 11 a 20</span>
            </div>
            <div className="absolute top-4 right-4 w-12 h-12 rounded-full bg-slate-50 dark:bg-slate-900 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <i className="fas fa-chevron-right text-pink-500"></i>
            </div>
          </button>
        </div>
      ) : (
        /* Grade de Leitos */
        <div className="bg-white/50 dark:bg-slate-800/50 backdrop-blur-sm rounded-[3rem] p-8 border border-slate-200 dark:border-slate-700 shadow-inner no-print">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-6">
            {(selectedPosto === 'A' ? bedsA : bedsB).map((bed) => (
              <button 
                key={bed}
                onClick={() => handleBedClick(bed)}
                className={`
                  aspect-square rounded-[2rem] flex flex-col items-center justify-center gap-2 transition-all shadow-sm border-2
                  ${selectedPosto === 'A' 
                    ? 'bg-white dark:bg-slate-800 border-indigo-100 dark:border-indigo-900 hover:bg-indigo-600 hover:text-white hover:border-indigo-600' 
                    : 'bg-white dark:bg-slate-800 border-pink-100 dark:border-pink-900 hover:bg-pink-600 hover:text-white hover:border-pink-600'
                  }
                `}
              >
                <i className="fas fa-file-invoice text-2xl"></i>
                <span className="text-xl font-display font-bold">Leito {bed}</span>
                <span className="text-[10px] uppercase font-bold opacity-60">Gerar Ficha</span>
              </button>
            ))}
          </div>

          <div className="mt-12 p-6 bg-slate-900 text-white rounded-3xl flex items-center gap-6">
            <div className="w-12 h-12 rounded-full bg-indigo-500/20 flex items-center justify-center text-indigo-400">
               <i className="fas fa-info-circle"></i>
            </div>
            <p className="text-sm font-medium">
              Ao clicar no leito, uma pré-visualização da ficha será gerada com os dados mais recentes do paciente.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default MonitoringView;
