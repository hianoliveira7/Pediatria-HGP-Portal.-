
import React, { useState } from 'react';
import { fetchLatestAdmissionByBed } from '../services/api';

interface Props {
  onBack: () => void;
}

interface HeaderData {
  paciente: string;
  di: string;
  leito: string;
  idade: string;
  altura: string;
  pesoPredito: string;
  vc6: string;
  vc7: string;
  vc8: string;
  hd: string;
  lado: string;
}

const MonitoringView: React.FC<Props> = ({ onBack }) => {
  const [selectedPosto, setSelectedPosto] = useState<'A' | 'B' | null>(null);
  const [selectedBed, setSelectedBed] = useState<string | null>(null);
  const [isEditingHeader, setIsEditingHeader] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [headerData, setHeaderData] = useState<HeaderData>({
    paciente: '', di: '', leito: '', idade: '', altura: '', pesoPredito: '', vc6: '0', vc7: '0', vc8: '0', hd: '', lado: 'A'
  });

  const bedsA = Array.from({ length: 10 }, (_, i) => (i + 1).toString().padStart(2, '0'));
  const bedsB = Array.from({ length: 10 }, (_, i) => (i + 11).toString());

  const handleBedClick = async (bed: string) => {
    setSelectedBed(bed);
    setIsLoading(true);
    try {
      const admission = await fetchLatestAdmissionByBed(selectedPosto!, bed);
      const hoje = new Date().toLocaleDateString('pt-BR');
      
      if (admission) {
        setHeaderData({
          paciente: admission.patient_name || '',
          di: admission.created_at ? new Date(admission.created_at).toLocaleDateString('pt-BR') : hoje,
          leito: bed,
          idade: admission.age || '',
          altura: (admission.height_cm || '').toString(),
          pesoPredito: (admission.peso_ideal_estimado || '').toString(),
          vc6: (admission.vc_ideal_6ml || '0').toString(),
          vc7: (admission.vc_ideal_7ml || '0').toString(),
          vc8: (admission.vc_ideal_8ml || '0').toString(),
          hd: admission.diagnostico || '',
          lado: selectedPosto || 'A'
        });
      } else {
        setHeaderData({
          paciente: '', di: hoje, leito: bed, idade: '', altura: '', pesoPredito: '', vc6: '0', vc7: '0', vc8: '0', hd: '', lado: selectedPosto || 'A'
        });
      }
      setIsEditingHeader(true);
    } catch (err) {
      console.error("Erro ao buscar dados:", err);
      alert("Erro ao conectar com o banco de dados.");
    } finally {
      setIsLoading(false);
    }
  };

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const html = `
      <html>
      <head>
        <title>Ficha de Monitorização - Leito ${headerData.leito}</title>
        <style>
          @page { size: A4 landscape; margin: 5mm; }
          body { font-family: Arial, sans-serif; margin: 0; padding: 0; font-size: 10px; color: #333; }
          .container { border: 2px solid #000; height: 190mm; position: relative; overflow: hidden; }
          
          /* Header Style */
          .header-table { width: 100%; border-collapse: collapse; }
          .header-table td { border: 1px solid #000; padding: 4px 8px; vertical-align: top; }
          .label { font-weight: bold; font-size: 9px; text-transform: uppercase; margin-right: 5px; }
          .value { font-weight: normal; font-size: 11px; }
          .predito-label { color: red; font-weight: bold; }
          .predito-value { color: red; font-weight: bold; font-size: 12px; }
          
          .logo-cell { width: 80px; text-align: center; }
          .side-cell { width: 120px; text-align: center; background: #f0f0f0; }

          /* Grid Style */
          .main-grid { width: 100%; border-collapse: collapse; margin-top: 0; }
          .main-grid td, .main-grid th { border: 1px solid #000; height: 18px; text-align: center; }
          .row-label { text-align: left !important; padding-left: 5px; font-weight: bold; width: 160px; background: #f9f9f9; font-size: 9px; }
          .section-title { background: #eee; font-weight: bold; text-align: center; font-size: 10px; letter-spacing: 1px; }
          
          .col-time { width: 40px; }
          
          @media print {
            .no-print { display: none; }
            body { -webkit-print-color-adjust: exact; }
          }
        </style>
      </head>
      <body>
        <div class="container">
          <table class="header-table">
            <tr>
              <td class="logo-cell" rowspan="2">
                <div style="font-weight: bold; font-size: 18px; color: #444;">HGP</div>
              </td>
              <td colspan="3">
                <span class="label">PACIENTE:</span>
                <span class="value">${headerData.paciente}</span>
              </td>
              <td style="width: 150px">
                <span class="label">DI:</span>
                <span class="value">${headerData.di}</span>
              </td>
              <td class="side-cell">
                <div class="label" style="font-size: 8px">LADO ${headerData.lado}</div>
                <div style="font-size: 16px; font-weight: bold">LEITO: ${headerData.leito}</div>
              </td>
              <td style="width: 60px; text-align: center; font-weight: bold; font-size: 14px">ISO 1</td>
            </tr>
            <tr>
              <td style="width: 120px">
                <span class="label">IDADE:</span>
                <span class="value">${headerData.idade}</span>
              </td>
              <td style="width: 120px">
                <span class="label">ALTURA:</span>
                <span class="value">${headerData.altura} cm</span>
              </td>
              <td>
                <span class="label predito-label">PESO PREDITO:</span>
                <span class="predito-value">${headerData.pesoPredito} kg</span>
              </td>
              <td colspan="3">
                <span class="label">VC IDEAL (ml/kg):</span>
                <span class="value" style="font-weight: bold">
                  6ml: ${headerData.vc6} | 7ml: ${headerData.vc7} | 8ml: ${headerData.vc8}
                </span>
              </td>
            </tr>
            <tr>
              <td colspan="7">
                <span class="label">HD:</span>
                <span class="value">${headerData.hd}</span>
              </td>
            </tr>
          </table>

          <table class="main-grid">
            <tr>
              <th class="row-label">DATA / HORA</th>
              ${Array.from({ length: 18 }).map(() => `<th class="col-time"></th>`).join('')}
            </tr>
            <tr><td class="section-title" colspan="19">PARÂMETROS CLÍNICOS</td></tr>
            <tr><td class="row-label">Glasgow / RASS</td>${Array.from({ length: 18 }).map(() => `<td></td>`).join('')}</tr>
            <tr><td class="row-label">FC bpm</td>${Array.from({ length: 18 }).map(() => `<td></td>`).join('')}</tr>
            <tr><td class="row-label">SpO2 %</td>${Array.from({ length: 18 }).map(() => `<td></td>`).join('')}</tr>
            <tr><td class="row-label">PA mm Hg</td>${Array.from({ length: 18 }).map(() => `<td></td>`).join('')}</tr>
            
            <tr><td class="section-title" colspan="19">SUPORTE VENTILATÓRIO</td></tr>
            <tr><td class="row-label">Modo / Modalidade</td>${Array.from({ length: 18 }).map(() => `<td></td>`).join('')}</tr>
            <tr><td class="row-label">FiO2 %</td>${Array.from({ length: 18 }).map(() => `<td></td>`).join('')}</tr>
            <tr><td class="row-label">PEEP / CPAP</td>${Array.from({ length: 18 }).map(() => `<td></td>`).join('')}</tr>
            <tr><td class="row-label">Pins / PSup</td>${Array.from({ length: 18 }).map(() => `<td></td>`).join('')}</tr>
            <tr><td class="row-label">FR ap / FR pcte</td>${Array.from({ length: 18 }).map(() => `<td></td>`).join('')}</tr>
            <tr><td class="row-label">VC insp / exp</td>${Array.from({ length: 18 }).map(() => `<td></td>`).join('')}</tr>
            <tr><td class="row-label">VE (Vol. min)</td>${Array.from({ length: 18 }).map(() => `<td></td>`).join('')}</tr>
            <tr><td class="row-label">Ppico / Pmédia</td>${Array.from({ length: 18 }).map(() => `<td></td>`).join('')}</tr>

            <tr><td class="section-title" colspan="19">GASOMETRIA ARTERIAL</td></tr>
            <tr><td class="row-label">pH / PaCO2</td>${Array.from({ length: 18 }).map(() => `<td></td>`).join('')}</tr>
            <tr><td class="row-label">PaO2 / HCO3</td>${Array.from({ length: 18 }).map(() => `<td></td>`).join('')}</tr>
            <tr><td class="row-label">SatO2 / BE</td>${Array.from({ length: 18 }).map(() => `<td></td>`).join('')}</tr>
            <tr><td class="row-label">PaO2 / FiO2 (IO)</td>${Array.from({ length: 18 }).map(() => `<td></td>`).join('')}</tr>
          </table>
          
          <div style="position: absolute; bottom: 5px; right: 10px; font-size: 8px; color: #999;">
            Gerado via Portal UTI Pediátrica HGP - ${new Date().toLocaleString()}
          </div>
        </div>
        <script>
          window.onload = function() { 
            window.print(); 
            setTimeout(() => { window.close(); }, 500);
          }
        </script>
      </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
    setIsEditingHeader(false);
  };

  return (
    <div className="flex flex-col h-full animate-fadeIn pb-20">
      <div className="flex items-center justify-between mb-8 px-2">
        <div className="flex items-center gap-4">
          <button 
            onClick={isEditingHeader ? () => setIsEditingHeader(false) : selectedPosto ? () => setSelectedPosto(null) : onBack}
            className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-indigo-600 transition-all shadow-sm"
          >
            <i className="fas fa-arrow-left"></i>
          </button>
          <div>
            <h2 className="text-3xl font-display font-bold text-slate-800 dark:text-white leading-none">
              {isEditingHeader ? 'Pré-Preenchimento' : selectedPosto ? `Leitos - Posto ${selectedPosto}` : 'Monitorizações'}
            </h2>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-2">
              {isEditingHeader ? 'Confirme o cabeçalho antes de abrir a impressão' : selectedPosto ? 'Escolha o leito para gerar a ficha clínica' : 'Selecione o posto de atendimento'}
            </p>
          </div>
        </div>
      </div>

      {isEditingHeader ? (
        <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 shadow-xl animate-fadeIn">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
            <div className="lg:col-span-2 space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">Paciente</label>
              <input value={headerData.paciente} onChange={e => setHeaderData({...headerData, paciente: e.target.value})} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 dark:text-white font-bold" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">Data Internação (DI)</label>
              <input value={headerData.di} onChange={e => setHeaderData({...headerData, di: e.target.value})} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 dark:text-white font-medium" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">Leito</label>
              <input value={headerData.leito} onChange={e => setHeaderData({...headerData, leito: e.target.value})} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 dark:text-white font-bold text-center" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">Idade</label>
              <input value={headerData.idade} onChange={e => setHeaderData({...headerData, idade: e.target.value})} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 dark:text-white font-medium" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">Altura (cm)</label>
              <input value={headerData.altura} onChange={e => setHeaderData({...headerData, altura: e.target.value})} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 dark:text-white font-medium" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-red-500 uppercase ml-1">Peso Predito (kg)</label>
              <input value={headerData.pesoPredito} onChange={e => setHeaderData({...headerData, pesoPredito: e.target.value})} className="w-full px-4 py-3 rounded-xl bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 font-bold" />
            </div>
            <div className="lg:col-span-1 space-y-1.5">
               <label className="text-[10px] font-bold text-indigo-500 uppercase ml-1">VC (6-7-8 ml)</label>
               <div className="grid grid-cols-3 gap-1">
                  <input value={headerData.vc6} onChange={e => setHeaderData({...headerData, vc6: e.target.value})} className="w-full p-2 text-xs rounded-lg border dark:bg-slate-900 dark:text-white text-center" />
                  <input value={headerData.vc7} onChange={e => setHeaderData({...headerData, vc7: e.target.value})} className="w-full p-2 text-xs rounded-lg border dark:bg-slate-900 dark:text-white text-center" />
                  <input value={headerData.vc8} onChange={e => setHeaderData({...headerData, vc8: e.target.value})} className="w-full p-2 text-xs rounded-lg border dark:bg-slate-900 dark:text-white text-center" />
               </div>
            </div>
            <div className="lg:col-span-4 space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">Hipótese Diagnóstica (HD)</label>
              <textarea value={headerData.hd} onChange={e => setHeaderData({...headerData, hd: e.target.value})} rows={2} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 dark:text-white font-medium resize-none"></textarea>
            </div>
          </div>

          <div className="flex justify-end gap-4">
            <button onClick={() => setIsEditingHeader(false)} className="px-8 py-4 rounded-2xl font-bold text-slate-400 hover:bg-slate-100 transition-all">Cancelar</button>
            <button onClick={handlePrint} className="px-12 py-4 bg-emerald-600 text-white rounded-2xl font-bold shadow-lg shadow-emerald-200 flex items-center gap-3 hover:bg-emerald-700 transition-all">
              <i className="fas fa-print"></i> Abrir Janela de Impressão
            </button>
          </div>
        </div>
      ) : !selectedPosto ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 py-10">
          <button onClick={() => setSelectedPosto('A')} className="group relative h-64 bg-white dark:bg-slate-800 rounded-[3rem] border-4 border-slate-100 dark:border-slate-700 hover:border-indigo-500 transition-all flex flex-col items-center justify-center gap-4 shadow-sm hover:shadow-2xl">
            <div className="w-24 h-24 rounded-3xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-500 flex items-center justify-center text-4xl group-hover:scale-110 transition-transform"><i className="fas fa-hospital-user"></i></div>
            <span className="text-3xl font-display font-bold text-slate-800 dark:text-white">Posto A</span>
          </button>
          <button onClick={() => setSelectedPosto('B')} className="group relative h-64 bg-white dark:bg-slate-800 rounded-[3rem] border-4 border-slate-100 dark:border-slate-700 hover:border-pink-500 transition-all flex flex-col items-center justify-center gap-4 shadow-sm hover:shadow-2xl">
            <div className="w-24 h-24 rounded-3xl bg-pink-50 dark:bg-pink-900/30 text-pink-500 flex items-center justify-center text-4xl group-hover:scale-110 transition-transform"><i className="fas fa-hospital-user"></i></div>
            <span className="text-3xl font-display font-bold text-slate-800 dark:text-white">Posto B</span>
          </button>
        </div>
      ) : (
        <div className="bg-white/50 dark:bg-slate-800/50 backdrop-blur-sm rounded-[3rem] p-8 border border-slate-200 dark:border-slate-700 shadow-inner">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-20 text-indigo-500">
              <i className="fas fa-circle-notch fa-spin text-4xl mb-4"></i>
              <p className="font-bold">Buscando dados do paciente...</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-6">
              {(selectedPosto === 'A' ? bedsA : bedsB).map((bed) => (
                <button 
                  key={bed}
                  onClick={() => handleBedClick(bed)}
                  className={`aspect-square rounded-[2rem] flex flex-col items-center justify-center gap-2 transition-all shadow-sm border-2 bg-white dark:bg-slate-800 ${selectedPosto === 'A' ? 'border-indigo-100 dark:border-indigo-900 hover:bg-indigo-600 hover:text-white hover:border-indigo-600' : 'border-pink-100 dark:border-pink-900 hover:bg-pink-600 hover:text-white hover:border-pink-600'}`}
                >
                  <i className="fas fa-bed text-2xl"></i>
                  <span className="text-xl font-display font-bold">Leito {bed}</span>
                  <span className="text-[10px] uppercase font-bold opacity-60">Abrir Ficha</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default MonitoringView;
