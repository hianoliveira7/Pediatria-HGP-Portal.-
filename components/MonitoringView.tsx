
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
}

const MonitoringView: React.FC<Props> = ({ onBack }) => {
  const [selectedPosto, setSelectedPosto] = useState<'A' | 'B' | null>(null);
  const [selectedBed, setSelectedBed] = useState<string | null>(null);
  const [isEditingHeader, setIsEditingHeader] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [headerData, setHeaderData] = useState<HeaderData>({
    paciente: '', di: '', leito: '', idade: '', altura: '', pesoPredito: '', vc6: '0', vc7: '0', vc8: '0', hd: ''
  });

  const bedsA = Array.from({ length: 10 }, (_, i) => (i + 1).toString().padStart(2, '0'));
  const bedsB = Array.from({ length: 10 }, (_, i) => (i + 11).toString());

  const handleBedClick = async (bed: string) => {
    setSelectedBed(bed);
    setIsLoading(true);
    try {
      const admission = await fetchLatestAdmissionByBed(selectedPosto!, bed);
      if (admission) {
        setHeaderData({
          paciente: admission.patient_name || '',
          di: new Date(admission.created_at).toLocaleDateString('pt-BR'),
          leito: bed,
          idade: admission.age || '',
          altura: (admission.height_cm || 0).toString(),
          pesoPredito: (admission.peso_ideal_estimado || 0).toString(),
          vc6: (admission.vc_ideal_6ml || 0).toString(),
          vc7: (admission.vc_ideal_7ml || 0).toString(),
          vc8: (admission.vc_ideal_8ml || 0).toString(),
          hd: admission.diagnostico || ''
        });
      } else {
        setHeaderData({
          paciente: '', di: new Date().toLocaleDateString('pt-BR'), leito: bed, idade: '', altura: '', pesoPredito: '', vc6: '0', vc7: '0', vc8: '0', hd: ''
        });
      }
      setIsEditingHeader(true);
    } catch (err) {
      console.error("Erro ao buscar dados:", err);
      alert("Erro ao buscar dados do paciente.");
    } finally {
      setIsLoading(false);
    }
  };

  const generatePDF = () => {
    const { jsPDF } = (window as any).jspdf;
    const doc = new jsPDF('l', 'mm', 'a4'); // Paisagem para caber a grade do anexo
    
    const margin = 10;
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    // Estilo de Bordas e Cabeçalho
    doc.setLineWidth(0.5);
    doc.rect(margin, margin, pageWidth - (margin * 2), pageHeight - (margin * 2));

    // Cabeçalho Principal (Mimicando as imagens)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(`PACIENTE: ${headerData.paciente}`, margin + 5, margin + 10);
    doc.text(`DI: ${headerData.di}`, pageWidth - 80, margin + 10);
    doc.text(`LEITO: ${headerData.leito}`, pageWidth - 25, margin + 10);
    
    doc.line(margin, margin + 15, pageWidth - margin, margin + 15);

    doc.setFontSize(9);
    doc.text(`IDADE: ${headerData.idade}`, margin + 5, margin + 20);
    doc.text(`ALTURA: ${headerData.altura} cm`, margin + 60, margin + 20);
    doc.setTextColor(255, 0, 0);
    doc.text(`PESO PREDITO: ${headerData.pesoPredito} kg`, margin + 100, margin + 20);
    doc.setTextColor(0, 0, 0);
    doc.text(`VC IDEAL (mL/kg):   6ml: ${headerData.vc6}   7ml: ${headerData.vc7}   8ml: ${headerData.vc8}`, margin + 160, margin + 20);

    doc.line(margin, margin + 25, pageWidth - margin, margin + 25);
    doc.text(`HD: ${headerData.hd}`, margin + 5, margin + 30);

    // Grade de Monitorização (Placeholder das sessões principais)
    const startY = margin + 35;
    const columns = 18; // 18 colunas de horário como na imagem
    const colWidth = (pageWidth - margin * 2 - 40) / columns;
    const rowHeight = 7;

    // Cabeçalho da Grade
    doc.setFontSize(8);
    doc.text("PARÂMETROS / HORÁRIO", margin + 2, startY + 5);
    for (let i = 0; i <= columns; i++) {
       doc.line(margin + 40 + (i * colWidth), startY, margin + 40 + (i * colWidth), pageHeight - margin);
    }

    // Seções (Sinais Vitais, Ventilatório, etc)
    const sections = [
      { name: "SINAIS VITAIS", rows: ["FC bpm", "SpO2%", "PA mm Hg"], color: [240, 240, 240] },
      { name: "VENTILATÓRIO", rows: ["Modo", "FiO2%", "PEEP", "Pins/PS", "FR", "VC exp.", "VE min", "Ppico"], color: [220, 240, 255] },
      { name: "GASOMETRIA", rows: ["pH", "pCO2", "pO2", "HCO3", "BE", "SatO2", "P/F"], color: [255, 240, 220] }
    ];

    let currentY = startY + rowHeight;
    sections.forEach(sec => {
      doc.setFillColor(sec.color[0], sec.color[1], sec.color[2]);
      doc.rect(margin, currentY, 40, sec.rows.length * rowHeight, 'F');
      doc.setFont('helvetica', 'bold');
      doc.text(sec.name, margin + 2, currentY + (sec.rows.length * rowHeight) / 2, { angle: 90 });
      
      doc.setFont('helvetica', 'normal');
      sec.rows.forEach((row, idx) => {
        doc.text(row, margin + 5, currentY + (idx * rowHeight) + 5);
        doc.line(margin, currentY + ((idx + 1) * rowHeight), pageWidth - margin, currentY + ((idx + 1) * rowHeight));
      });
      currentY += sec.rows.length * rowHeight;
    });

    doc.save(`Monitorizacao_Leito_${headerData.leito}_${headerData.di.replace(/\//g, '-')}.pdf`);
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
              {isEditingHeader ? 'Revisão de Cabeçalho' : selectedPosto ? `Leitos - Posto ${selectedPosto}` : 'Monitorizações'}
            </h2>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-2">
              {isEditingHeader ? 'Confirme as informações antes de gerar o PDF' : selectedPosto ? 'Selecione o leito para preencher o PDF clínico' : 'Selecione o posto de internação'}
            </p>
          </div>
        </div>
      </div>

      {isEditingHeader ? (
        /* Editor de Cabeçalho antes de Gerar PDF */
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
            <div className="lg:col-span-2 space-y-1.5">
               <label className="text-[10px] font-bold text-indigo-500 uppercase ml-1">Volume Corrente Ideal (6 - 7 - 8 mL/kg)</label>
               <div className="grid grid-cols-3 gap-2">
                  <input value={headerData.vc6} onChange={e => setHeaderData({...headerData, vc6: e.target.value})} className="w-full px-4 py-3 rounded-xl bg-indigo-50 dark:bg-slate-900 border border-indigo-100 dark:border-indigo-900 dark:text-white font-bold text-center" />
                  <input value={headerData.vc7} onChange={e => setHeaderData({...headerData, vc7: e.target.value})} className="w-full px-4 py-3 rounded-xl bg-indigo-50 dark:bg-slate-900 border border-indigo-100 dark:border-indigo-900 dark:text-white font-bold text-center" />
                  <input value={headerData.vc8} onChange={e => setHeaderData({...headerData, vc8: e.target.value})} className="w-full px-4 py-3 rounded-xl bg-indigo-50 dark:bg-slate-900 border border-indigo-100 dark:border-indigo-900 dark:text-white font-bold text-center" />
               </div>
            </div>
            <div className="lg:col-span-4 space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">Hipótese Diagnóstica (HD)</label>
              <input value={headerData.hd} onChange={e => setHeaderData({...headerData, hd: e.target.value})} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 dark:text-white font-medium" />
            </div>
          </div>

          <div className="flex justify-end gap-4">
            <button onClick={() => setIsEditingHeader(false)} className="px-8 py-3 rounded-xl font-bold text-slate-400 hover:bg-slate-100 transition-all">Cancelar</button>
            <button onClick={generatePDF} className="px-12 py-3 bg-indigo-600 text-white rounded-xl font-bold shadow-lg shadow-indigo-200 flex items-center gap-3 hover:bg-indigo-700 transition-all">
              <i className="fas fa-file-pdf"></i> Gerar e Baixar PDF
            </button>
          </div>
        </div>
      ) : !selectedPosto ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 py-10">
          <button onClick={() => setSelectedPosto('A')} className="group relative h-64 bg-white dark:bg-slate-800 rounded-[3rem] border-4 border-slate-100 dark:border-slate-700 hover:border-indigo-500 transition-all flex flex-col items-center justify-center gap-4 shadow-sm hover:shadow-2xl">
            <div className="w-24 h-24 rounded-3xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-500 flex items-center justify-center text-4xl group-hover:scale-110 transition-transform"><i className="fas fa-hospital-user"></i></div>
            <div className="text-center">
              <span className="block text-3xl font-display font-bold text-slate-800 dark:text-white">Posto A</span>
              <span className="text-sm font-bold text-slate-400 uppercase tracking-widest">Leitos 01 a 10</span>
            </div>
          </button>
          <button onClick={() => setSelectedPosto('B')} className="group relative h-64 bg-white dark:bg-slate-800 rounded-[3rem] border-4 border-slate-100 dark:border-slate-700 hover:border-pink-500 transition-all flex flex-col items-center justify-center gap-4 shadow-sm hover:shadow-2xl">
            <div className="w-24 h-24 rounded-3xl bg-pink-50 dark:bg-pink-900/30 text-pink-500 flex items-center justify-center text-4xl group-hover:scale-110 transition-transform"><i className="fas fa-hospital-user"></i></div>
            <div className="text-center">
              <span className="block text-3xl font-display font-bold text-slate-800 dark:text-white">Posto B</span>
              <span className="text-sm font-bold text-slate-400 uppercase tracking-widest">Leitos 11 a 20</span>
            </div>
          </button>
        </div>
      ) : (
        <div className="bg-white/50 dark:bg-slate-800/50 backdrop-blur-sm rounded-[3rem] p-8 border border-slate-200 dark:border-slate-700 shadow-inner">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-20 text-indigo-500">
              <i className="fas fa-circle-notch fa-spin text-4xl mb-4"></i>
              <p className="font-bold">Buscando admissão...</p>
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
                  <span className="text-[10px] uppercase font-bold opacity-60">Gerar PDF</span>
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
