import React, { useState, useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import { fetchActivePatientByBed, fetchAdmissions, fetchSheetConfig } from '../services/api';
import MonitoringSheet from './MonitoringSheet';

interface Props {
  onBack: () => void;
  userRole?: 'admin' | 'user';
}

const normalizePostoKey = (postoVal?: string | null, leitoVal?: string | number | null): 'A' | 'B' => {
  const p = String(postoVal || '').toUpperCase().trim();
  if (p.includes('B')) return 'B';
  if (p.includes('A')) return 'A';
  const bedNum = Number(leitoVal);
  return !isNaN(bedNum) && bedNum >= 11 ? 'B' : 'A';
};

const MonitoringView: React.FC<Props> = ({ onBack, userRole }) => {
  const [selectedPosto, setSelectedPosto] = useState<string | null>(null);
  const [printingPatient, setPrintingPatient] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [activeAdmissions, setActiveAdmissions] = useState<any[]>([]);

  useEffect(() => {
    let mounted = true;
    fetchAdmissions(undefined, undefined, true)
      .then((data) => {
        if (mounted) setActiveAdmissions(data || []);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const occupancyByPosto = useMemo(() => {
    const map: Record<'A' | 'B', Record<number, any>> = { A: {}, B: {} };
    activeAdmissions.forEach((adm) => {
      const pKey = normalizePostoKey(adm.posto, adm.leito);
      const bedNum = Number(adm.leito);
      if (!isNaN(bedNum)) {
        map[pKey][bedNum] = adm;
      }
    });
    return map;
  }, [activeAdmissions]);

  const handleBedClick = async (bed: number) => {
    if (!selectedPosto) return;
    setIsLoading(true);
    setPrintingPatient(null);
    
    const leitoStr = bed.toString();
    
    try {
      const patientData = await fetchActivePatientByBed(selectedPosto, leitoStr);
      
      if (patientData) {
        setPrintingPatient(patientData);
      } else {
        toast.info("Nenhum paciente ativo encontrado neste leito.");
      }
    } catch (err) {
      console.error(err);
      toast.error("Erro ao buscar dados do paciente.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleClosePreview = () => {
    setPrintingPatient(null);
  };

  const handlePrint = async () => {
    if (!printingPatient) return;
    setIsLoading(true);

    try {
      const sheetItems = await fetchSheetConfig();
      const items = sheetItems && sheetItems.length > 0 ? sheetItems : [
        { category: 'sinais_vitais', label: 'FC bpm' },
        { category: 'sinais_vitais', label: 'SpO2%' },
        { category: 'sinais_vitais', label: 'PA mm Hg' },
        { category: 'ventilatorio', label: 'Vent.Esp/VMI/Modo' },
        { category: 'ventilatorio', label: 'ΔPins/ΔPSup/Vol.' },
        { category: 'ventilatorio', label: 'FR ap / FR pcte' },
        { category: 'ventilatorio', label: 'T. insp/fluxo' },
        { category: 'ventilatorio', label: 'Relação I:E' },
        { category: 'ventilatorio', label: 'PEEP' },
        { category: 'ventilatorio', label: 'Sensibilidade' },
        { category: 'ventilatorio', label: 'FiO2 %' },
        { category: 'ventilatorio', label: 'VC insp/ exp. ml' },
        { category: 'ventilatorio', label: 'VE (Vol.min)' },
        { category: 'ventilatorio', label: 'Ppico - Pplatô' },
        { category: 'desmame', label: 'DP/ P01' },
        { category: 'desmame', label: 'Pmusc e D. POCC' },
        { category: 'desmame', label: 'O2 LT' },
        { category: 'hemograma', label: 'HB/HT' },
        { category: 'hemograma', label: 'LEUCOCITOS' },
        { category: 'hemograma', label: 'PLAQUETAS' },
        { category: 'hemograma', label: 'LACTATO/PCR' },
        { category: 'hemograma', label: 'CREA/URÉIA' },
        { category: 'hemograma', label: 'K+ / Na' },
        { category: 'gasometria', label: 'pH' },
        { category: 'gasometria', label: 'PaCO2' },
        { category: 'gasometria', label: 'PaO2' },
        { category: 'gasometria', label: 'HCO3' },
        { category: 'gasometria', label: 'BE' },
        { category: 'gasometria', label: 'SpO2' },
        { category: 'gasometria', label: 'PaO2/FiO2 (IO)' },
        { category: 'gasometria', label: 'DISTÚRBIO' }
      ];

      const formatDate = (d: string | null) => d ? new Date(d).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '';
      const formatAdmDate = (d: string | null) => d ? new Date(d).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '';

      const renderRows = (category: string, title: string, noVerticalTitle = false) => {
        const catItems = items.filter((i: any) => i.category === category);
        return catItems.map((item: any, index: number) => {
          const isGrayField = (item.label.includes('FC') || item.label.includes('PA') || item.label.includes('SpO2'));
          const bgClass = isGrayField ? 'bg-gray-dark' : '';
          
          let html = '<tr class="data-row">';
          if (!noVerticalTitle) {
            if (index === 0) {
              const sectionClass = category === 'sinais_vitais' ? 'bg-gray-section' : '';
              html += `<td rowspan="${catItems.length}" class="vertical-text ${sectionClass}">${title}</td>`;
            }
            html += `<td class="label-col ${bgClass}">${item.label}</td>`;
            for (let i = 0; i < 14; i++) html += `<td class="${bgClass}"></td>`;
          } else {
            html += `<td colspan="2" class="label-col ${bgClass}">${item.label}</td>`;
            for (let i = 0; i < 7; i++) html += `<td colspan="2" class="${bgClass}"></td>`;
          }
          html += '</tr>';
          return html;
        }).join('');
      };

      const tableHtml = `
          <table class="sheet-table">
            <colgroup>
              <col style="width: 22px" />
              <col style="width: 95px" />
              ${Array(14).fill('<col style="width: auto" />').join('')}
            </colgroup>
            <tbody>
              <tr style="height: 24px">
                <td colspan="12" class="bold" style="font-size: 13px; padding-left: 6px">PACIENTE: <span class="uppercase" style="margin-left: 8px">${printingPatient.patient_name}</span></td>
                <td colspan="2" class="bold" style="font-size: 9px">Adm: ${formatAdmDate(printingPatient.created_at)}</td>
                <td colspan="2" class="center bg-gray bold" style="border: 1.5px solid black; font-size: 9px">LADO ${printingPatient.posto} <br/> LEITO: ${printingPatient.leito}</td>
              </tr>
              <tr style="height: 16px">
                <td colspan="2" class="bold">DN: <span style="font-weight: normal">${formatDate(printingPatient.birth_date)}</span></td>
                <td colspan="2" class="bold">IDADE: <span style="font-weight: normal">${printingPatient.age}</span></td>
                <td colspan="2" class="bold">Alt: <span style="font-weight: normal">${printingPatient.height_cm}cm</span></td>
                <td colspan="2" class="bold">Peso Pr. <span class="text-red" style="border: 1px solid blue; padding: 0 3px">${printingPatient.peso_ideal_estimado}</span></td>
                <td colspan="4" class="bold">VC Ideal: <span style="font-weight: normal">${printingPatient.vc_ideal_6ml} | ${printingPatient.vc_ideal_7ml} | ${printingPatient.vc_ideal_8ml}</span></td>
                <td colspan="4" class="bold">Asp. Traq __/__</td>
              </tr>
              <tr style="height: 16px">
                <td colspan="16" class="bold">HD: <span style="font-weight: normal; margin-left: 8px">${printingPatient.diagnostico}</span></td>
              </tr>
              <tr class="bg-gray" style="height: 20px">
                <td colspan="2"><span class="bold">TOT: </span>${formatDate(printingPatient.data_intubacao)}</td>
                <td colspan="2"><span class="bold">Nº: </span>${printingPatient.ett_number} | ${printingPatient.has_cuff ? 'C' : 'S'}</td>
                <td colspan="2"><span class="bold">RL: </span>${printingPatient.rima_labial}</td>
                <td colspan="2"><span class="bold">Ext: </span>${formatDate(printingPatient.data_extubacao)}</td>
                <td colspan="2"><span class="bold">Rei: </span>${formatDate(printingPatient.data_reintubacao)}</td>
                <td colspan="2"><span class="bold">TQT: </span>${formatDate(printingPatient.data_tqt)}</td>
                <td colspan="4" class="bold">Nº TQT:</td>
              </tr>
              <tr style="border-top: 1.5px solid black; height: 18px">
                <td colspan="2" class="center bold bg-gray">DATA</td>
                ${Array(7).fill('<td colspan="2" class="center bold" style="font-size: 11px">/</td>').join('')}
              </tr>
              <tr class="data-row"><td colspan="2" class="label-col">TURNO</td>${Array(14).fill('<td></td>').join('')}</tr>
              <tr class="data-row"><td colspan="2" class="label-col">Glasgow/Rass</td>${Array(14).fill('<td></td>').join('')}</tr>
              <tr class="data-row" style="height: 34.4px"><td colspan="2" class="label-col">SEDOANALGESIA<br/><small style="font-weight: normal">(MIDA/FNT/MORF/BLOQ)</small></td>${Array(14).fill('<td></td>').join('')}</tr>
              <tr class="data-row" style="height: 34.4px"><td colspan="2" class="label-col">HEMODINAMICA<br/><small style="font-weight: normal">(NORA/VASO/DOBU/AMIO)</small></td>${Array(14).fill('<td></td>').join('')}</tr>
              ${renderRows('sinais_vitais', 'SINAIS VITAIS')}
              ${renderRows('ventilatorio', 'SUPORTE VENTILATÓRIO')}
              ${renderRows('desmame', 'DESMAME')}
              ${renderRows('hemograma', 'HEMOGRAMA', true)}
              ${renderRows('gasometria', 'GASOMETRIA ARTERIAL')}
            </tbody>
          </table>
      `;

      const css = `
        @media print { 
          @page { size: A4 landscape; margin: 0; } 
          .page-break { page-break-after: always; }
        }
        body { font-family: Arial, sans-serif; font-size: 8px; color: black; margin: 0; padding: 4mm; background: white; }
        .sheet-table { width: 100%; border-collapse: collapse; border: 1.2px solid black; table-layout: fixed; }
        .sheet-table th, .sheet-table td { border: 1px solid black; padding: 0.5px 2px; vertical-align: middle; line-height: 1.0; overflow: hidden; white-space: nowrap; }
        tr.data-row { height: 17.2px; }
        .bold { font-weight: bold; }
        .center { text-align: center; }
        .vertical-text { writing-mode: vertical-rl; transform: rotate(180deg); text-align: center; white-space: nowrap; width: 22px; padding: 2px 0; background-color: #f0f0f0; font-weight: bold; font-size: 7.2px; }
        .label-col { font-weight: bold; font-size: 7.8px; padding-left: 2px; white-space: normal; }
        .bg-gray { background-color: #e5e5e5 !important; -webkit-print-color-adjust: exact !important; }
        .bg-gray-light { background-color: #f2f2f2 !important; -webkit-print-color-adjust: exact !important; }
        .bg-gray-dark { background-color: #d4d4d8 !important; -webkit-print-color-adjust: exact !important; }
        .bg-gray-section { background-color: #d1d1d1 !important; -webkit-print-color-adjust: exact !important; }
        .text-red { color: red; }
        .uppercase { text-transform: uppercase; }
        
        @media print { 
          @page { size: A4 landscape; margin: 5mm; } 
          .page-break { page-break-after: always; }
          .sheet-table { page-break-inside: auto; }
          tr { page-break-inside: avoid; page-break-after: auto; }
        }
      `;

      const fullHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <title>Ficha de Monitorização - ${printingPatient.patient_name}</title>
          <style>${css}</style>
        </head>
        <body>
          ${tableHtml}
          <div class="page-break"></div>
          ${tableHtml}
          <script>window.onload = () => { setTimeout(() => { window.print(); }, 500); };</script>
        </body>
        </html>
      `;

      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.open();
        printWindow.document.write(fullHtml);
        printWindow.document.close();
      } else {
        toast.error("O bloqueador de pop-ups impediu a abertura da página de impressão.");
      }
    } catch (e) {
      console.error(e);
      toast.error("Erro ao gerar ficha.");
    } finally {
      setIsLoading(false);
      setPrintingPatient(null);
    }
  };

  const postos = ["A", "B"];

  const getPostoTheme = (posto: string) => {
    if (posto === 'B') {
      return {
        color: 'text-purple-600 dark:text-purple-400',
        bg: 'bg-purple-50 dark:bg-purple-900/30',
        gradient: 'from-purple-600 to-fuchsia-600',
        badge: 'bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300',
        bar: 'bg-purple-600',
        ring: 'hover:border-purple-400 dark:hover:border-purple-500 hover:shadow-purple-500/15',
        active: 'hover:bg-purple-600 hover:border-purple-600',
        borderLight: 'border-purple-100 dark:border-purple-900/60',
      };
    }
    return {
      color: 'text-indigo-600 dark:text-indigo-400',
      bg: 'bg-indigo-50 dark:bg-indigo-900/30',
      gradient: 'from-indigo-600 to-blue-600',
      badge: 'bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300',
      bar: 'bg-indigo-600',
      ring: 'hover:border-indigo-400 dark:hover:border-indigo-500 hover:shadow-indigo-500/15',
      active: 'hover:bg-indigo-600 hover:border-indigo-600',
      borderLight: 'border-indigo-100 dark:border-indigo-900/60',
    };
  };

  const getBedsForSelectedPosto = () => {
    if (!selectedPosto) return [];
    const startBed = selectedPosto === 'B' ? 11 : 1;
    return Array.from({ length: 10 }, (_, i) => startBed + i);
  };

  return (
    <div className="flex flex-col h-full animate-fadeIn relative">
      
      {/* ================= MODAL DE PRÉ-VISUALIZAÇÃO ================= */}
      {printingPatient && (
        <div className="fixed inset-0 z-[100] bg-slate-900/95 flex flex-col animate-fadeIn">
           
           {/* Barra de Ferramentas */}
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
           
           {/* Área de Visualização */}
           <div className="flex-1 overflow-auto p-8 flex flex-col items-center gap-8 bg-slate-200/50 dark:bg-black/50">
               <div className="bg-white shadow-2xl scale-[0.8] md:scale-[0.9] lg:scale-100 origin-top transition-transform duration-300">
                   <MonitoringSheet patient={printingPatient} />
               </div>
               <div className="bg-white shadow-2xl scale-[0.8] md:scale-[0.9] lg:scale-100 origin-top transition-transform duration-300">
                   <MonitoringSheet patient={printingPatient} />
               </div>
           </div>
        </div>
      )}

      {isLoading && (
        <div className="fixed inset-0 z-50 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm flex flex-col items-center justify-center no-print">
           <i className="fas fa-circle-notch fa-spin text-4xl text-indigo-600"></i>
           <p className="mt-4 font-bold text-slate-600 dark:text-white animate-pulse">Processando solicitação...</p>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 px-2 no-print">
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

        {selectedPosto && (
          <div className="inline-flex p-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-sm self-start sm:self-auto">
            {postos.map((posto) => {
              const active = selectedPosto === posto;
              return (
                <button
                  key={posto}
                  onClick={() => setSelectedPosto(posto)}
                  className={`px-5 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 ${
                    active
                      ? (posto === 'B' ? 'bg-purple-600 text-white shadow-md' : 'bg-indigo-600 text-white shadow-md')
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                  }`}
                >
                  <span>Posto {posto}</span>
                  <span className={`px-1.5 py-0.5 rounded-md text-[10px] ${active ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-700'}`}>
                    {Object.keys(occupancyByPosto[posto as 'A' | 'B']).length}/10
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {!selectedPosto ? (
        <div className="w-full max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 py-4 no-print">
          {postos.map((posto) => {
            const theme = getPostoTheme(posto);
            const start = posto === 'B' ? 11 : 1;
            const end = posto === 'B' ? 20 : 10;
            const occupiedMap = occupancyByPosto[posto as 'A' | 'B'];
            const occupiedCount = Object.keys(occupiedMap).length;
            const occupancyPct = Math.round((occupiedCount / 10) * 100);
            
            return (
              <button 
                key={posto}
                onClick={() => setSelectedPosto(posto)}
                className={`group relative w-full text-left bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border-2 border-slate-200/80 dark:border-slate-700 ${theme.ring} transition-all duration-300 shadow-lg hover:shadow-2xl hover:-translate-y-1.5 overflow-hidden`}
              >
                <div className={`absolute top-0 left-0 right-0 h-2 bg-gradient-to-r ${theme.gradient}`} />
                <div className="flex items-start justify-between gap-4 mb-6">
                  <div className="flex items-center gap-4">
                    <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${theme.gradient} text-white flex items-center justify-center text-2xl shadow-lg group-hover:scale-110 group-hover:rotate-3 transition-transform`}>
                      <i className="fas fa-hospital-user"></i>
                    </div>
                    <div>
                      <span className={`inline-block px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-widest mb-1.5 ${theme.badge}`}>
                        UTI Pediátrica
                      </span>
                      <h3 className="text-3xl font-display font-bold text-slate-800 dark:text-white leading-none">
                        Posto {posto}
                      </h3>
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 flex items-center justify-center text-slate-400 group-hover:bg-slate-900 group-hover:text-white dark:group-hover:bg-white dark:group-hover:text-slate-900 transition-colors">
                    <i className="fas fa-arrow-right text-xs"></i>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 mb-6">
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-100 dark:border-slate-700/70">
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Numeração</p>
                    <p className="text-base font-extrabold text-slate-700 dark:text-slate-200 mt-0.5">
                      Leitos {start.toString().padStart(2, '0')} a {end.toString().padStart(2, '0')}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-100 dark:border-slate-700/70">
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Ocupação Atual</p>
                    <p className={`text-base font-extrabold mt-0.5 ${theme.color}`}>
                      {occupiedCount} de 10 ativos
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    <span>Taxa de ocupação</span>
                    <span>{occupancyPct}%</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-900 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${theme.bar} transition-all duration-500`}
                      style={{ width: `${Math.max(occupiedCount > 0 ? 10 : 0, occupancyPct)}%` }}
                    />
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    Clique para abrir os leitos
                  </span>
                  <span className={`text-xs font-black uppercase tracking-wider flex items-center gap-1.5 ${theme.color}`}>
                    Gerar Fichas <i className="fas fa-chevron-right text-[10px] group-hover:translate-x-1 transition-transform"></i>
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="bg-white/50 dark:bg-slate-800/50 backdrop-blur-sm rounded-[3rem] p-8 border border-slate-200 dark:border-slate-700 shadow-inner no-print">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-6">
            {getBedsForSelectedPosto().map((bed) => {
              const theme = getPostoTheme(selectedPosto);
              const occupant = occupancyByPosto[selectedPosto as 'A' | 'B'][bed];
              return (
                <button 
                  key={bed}
                  onClick={() => handleBedClick(bed)}
                  className={`
                    aspect-square rounded-[2rem] p-3 flex flex-col items-center justify-center gap-2 transition-all shadow-sm border-2 relative
                    bg-white dark:bg-slate-800 ${theme.borderLight} ${theme.active} hover:text-white group
                  `}
                >
                  {occupant && (
                    <span className="absolute top-3 right-3 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-500/20" title="Leito ocupado"></span>
                  )}
                  <i className={`fas ${occupant ? 'fa-file-medical' : 'fa-bed'} text-2xl ${occupant ? theme.color : 'text-slate-300 dark:text-slate-600'} group-hover:text-white transition-colors`}></i>
                  <span className="text-xl font-display font-bold">Leito {bed}</span>
                  <span className="text-[10px] uppercase font-bold opacity-75 line-clamp-1 px-1">
                    {occupant ? occupant.patient_name.split(' ')[0] : 'Livre'}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-12 p-6 bg-slate-900 text-white rounded-3xl flex items-center gap-6">
            <div className="w-12 h-12 rounded-full bg-indigo-500/20 flex items-center justify-center text-indigo-400">
               <i className="fas fa-info-circle"></i>
            </div>
            <p className="text-sm font-medium">
              Ao clicar no leito ocupado, uma pré-visualização da ficha será gerada com os dados mais recentes do paciente.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default MonitoringView;