import React from 'react';

interface Props {
  posto: string;
  data: any[];
  currentUser?: any;
}

const EvolutionPrintSheet: React.FC<Props> = ({ data, posto, currentUser }) => {
  // Extração de nomes únicos para o cabeçalho global
  const doctors = Array.from(new Set(data.map(d => d.evolution?.medico))).filter(Boolean);
  const nurses = Array.from(new Set(data.map(d => d.evolution?.enfermeiro))).filter(Boolean);
  
  // Captura o primeiro turno encontrado nas evoluções para exibir no cabeçalho
  const currentTurn = data.find(d => d.evolution?.turno)?.evolution?.turno?.toUpperCase() || '';

  // Contagem de pacientes ativos: exclui leitos vazios e pacientes com desfecho terminal (Alta, Óbito, Evasão)
  const activePatientsCount = data.filter(d => 
    d.admission.id && 
    (!d.evolution?.desfecho_plantao || ['CONTINUANTE', 'Nenhum'].includes(d.evolution.desfecho_plantao))
  ).length;

  // Agrupa os dados em pares para garantir 2 pacientes por página
  const chunkedData = [];
  for (let i = 0; i < data.length; i += 2) {
    chunkedData.push(data.slice(i, i + 2));
  }

  const stripFisio = (text: string | null | undefined) => text ? text.replace(/\n?\[FISIO: .*?\]$/, '').trim() : '--';

  return (
    <div className="evolution-print-container">
      <style>{`
        @media print {
          @page { size: A4 landscape; margin: 5mm; }
          body { background: white !important; }
          .evolution-print-container { display: block !important; visibility: visible !important; }
          .page-break { page-break-after: always; height: 100%; display: flex; flex-direction: column; justify-content: flex-start; }
          .page-break:last-child { page-break-after: auto; }
        }
        
        .evolution-print-container {
          font-family: Arial, sans-serif;
          font-size: 8px;
          color: black;
          width: 287mm;
          margin: 0 auto;
          background: white;
        }

        .excel-table {
          width: 100%;
          border-collapse: collapse;
          border: 1px solid #000;
          table-layout: fixed;
          margin-bottom: 8px;
        }

        .excel-table td {
          border: 0.5px solid #a6a6a6;
          padding: 2px 4px;
          vertical-align: middle;
          word-wrap: break-word;
          height: 14px;
        }

        .bg-header-green { background-color: #eef2ff !important; -webkit-print-color-adjust: exact !important; }
        .bg-dark-green { background-color: #3730a3 !important; color: white !important; -webkit-print-color-adjust: exact !important; }
        .bg-yellow-note { background-color: #fff2cc !important; -webkit-print-color-adjust: exact !important; }
        .bg-orange-note { background-color: #fce4d6 !important; -webkit-print-color-adjust: exact !important; }
        
        .font-bold { font-weight: bold; }
        .text-center { text-align: center; }
        .uppercase { text-transform: uppercase; }

        .top-header-grid {
          display: grid;
          grid-template-columns: 1fr 1fr 1fr;
          gap: 10px;
          margin-bottom: 12px;
        }

        .header-box {
          border: 1.5px solid #3730a3;
          padding: 8px;
          border-radius: 4px;
        }

        .patient-block {
          page-break-inside: avoid;
          height: 48%;
          margin-bottom: 1%;
          border: 1.5px solid #3730a3;
        }
        
        .patient-block-first-page {
          height: 39% !important;
        }

        .section-header-title {
          background-color: #e0e7ff;
          color: #3730a3;
          font-weight: bold;
          text-align: center;
          text-transform: uppercase;
          font-size: 8.5px;
          border-top: 1px solid #3730a3 !important;
          border-bottom: 1px solid #3730a3 !important;
        }
      `}</style>

      {chunkedData.map((chunk, pageIndex) => (
        <div key={pageIndex} className="page-break">
          {/* Cabeçalho Unificado apenas na primeira página */}
          {pageIndex === 0 && (
            <div className="top-header-grid">
              <div className="header-box">
                <div className="text-[10px] font-bold text-indigo-700 uppercase">PASSAGEM DE PLANTÃO</div>
                <div className="text-xl font-bold uppercase">POSTO {posto}</div>
                <div className="text-[9px] opacity-60 italic">Handover Assistencial de Fisioterapia</div>
              </div>
              <div className="header-box">
                <div className="font-bold text-[9px] uppercase border-b pb-1 mb-1">Equipe Responsável pelo Turno {currentTurn}</div>
                <div className="text-[8.5px]"><span className="font-bold">MÉDICO:</span> {doctors[0] || '--'}</div>
                <div className="text-[8.5px]"><span className="font-bold">FISIOTERAPEUTA:</span> {currentUser?.full_name?.toUpperCase() || '--'}</div>
                <div className="text-[8.5px]"><span className="font-bold">ENFERMEIRO:</span> {nurses.join(' / ') || '--'}</div>
              </div>
              <div className="header-box text-right">
                <div className="font-bold text-[9px] uppercase border-b pb-1 mb-1">Informações Gerais</div>
                <div className="text-[9px] font-bold">RELATÓRIO DIÁRIO</div>
                <div className="text-[8.5px]">DATA: {new Date().toLocaleDateString('pt-BR')}</div>
                <div className="text-[8.5px] font-bold text-indigo-600 uppercase">PACIENTES ATIVOS NO TURNO: {activePatientsCount} / 10</div>
              </div>
            </div>
          )}

          {/* Listagem de Pacientes do Chunk */}
          {chunk.map((item, index) => {
            const evo = item.evolution;
            const adm = item.admission;

            return (
              <div key={index} className={`patient-block ${pageIndex === 0 ? 'patient-block-first-page' : ''}`}>
                <table className="excel-table">
                  <colgroup>
                    {Array.from({ length: 18 }).map((_, i) => (
                      <col key={i} style={{ width: `${100 / 18}%` }} />
                    ))}
                  </colgroup>
                  <tbody>
                    <tr className="bg-dark-green">
                      <td colSpan={2} className="font-bold text-center uppercase">LEITO {adm.leito}</td>
                      <td colSpan={7} className="font-bold text-center uppercase" style={{fontSize: '10px'}}>{adm.patient_name}</td>
                      <td colSpan={3} className="font-bold text-center">COND. PRÉVIA:</td>
                      <td colSpan={4} className="font-bold text-center uppercase">PRESERVADA? {evo ? 'SIM' : '--'}</td>
                      <td colSpan={2} className="font-bold text-center">IMS hj: {evo?.ims_score ?? '--'}</td>
                    </tr>

                    <tr>
                      <td colSpan={2} className="bg-header-green font-bold text-center">DIAGNÓSTICOS:</td>
                      <td colSpan={16} className="uppercase font-bold">{adm.diagnostico}</td>
                    </tr>

                    <tr>
                      <td colSpan={2} className="bg-header-green font-bold text-center">COMORBIDADES:</td>
                      <td colSpan={16} className="uppercase">{adm.comorbidades || '--'}</td>
                    </tr>

                    <tr>
                      <td colSpan={2} className="bg-header-green font-bold text-center">META FISIO:</td>
                      <td colSpan={16} className="font-bold uppercase" style={{ color: '#4338ca' }}>
                        {(evo?.metas_motoras || []).join(', ') || '--'} / {(evo?.metas_resp || []).join(', ') || '--'}
                      </td>
                    </tr>

                    <tr>
                      <td colSpan={18} className="section-header-title">AVALIAÇÃO CINETICOFUNCIONAL</td>
                    </tr>

                    <tr>
                      <td colSpan={3} className="bg-header-green font-bold">HIST. MOTOR:</td>
                      <td colSpan={6} className="uppercase">{evo?.nivel_independencia || '--'}</td>
                      <td colSpan={3} className="bg-header-green font-bold">HIST. RESP:</td>
                      <td colSpan={6} className="uppercase">
                        {evo?.is_vm ? `${evo.tipo_via_aerea || 'TOT'}/${evo.modo_vm}` : `ESPONTÂNEA: ${evo?.outro_disp || '--'}`}
                      </td>
                    </tr>

                    <tr>
                      <td colSpan={3} className="bg-header-green font-bold">NEUROLOGIA:</td>
                      <td colSpan={6}>GLASGOW: {evo?.glasgow || '--'} | RASS: {evo?.rass || (evo?.is_sedated ? 'SEDADO' : '--')}</td>
                      <td colSpan={3} className="bg-header-green font-bold">CARDIOVASC:</td>
                      <td colSpan={6} className="uppercase">{evo?.ritmo_cardiaco || '--'} | {evo?.hemodinamica || '--'} | {evo?.dvas || '--'}</td>
                    </tr>

                    <tr className="bg-header-green">
                       <td colSpan={3} className="text-center font-bold">MODO/DISP</td>
                       <td colSpan={3} className="text-center font-bold">MARCADORES</td>
                       <td colSpan={2} className="text-center font-bold">PADRÃO</td>
                       <td colSpan={2} className="text-center font-bold">SpO2</td>
                       <td colSpan={3} className="text-center font-bold">ESFORÇO</td>
                       <td colSpan={5} className="text-center font-bold">AUSCULTA</td>
                    </tr>
                    <tr>
                      <td colSpan={3} className="text-center font-bold">{evo?.modo_vm || (evo?.outro_disp || '--')}</td>
                      <td colSpan={3} className="text-center uppercase">{evo?.marcadores_resp || '--'}</td>
                      <td colSpan={2} className="text-center uppercase">{evo?.padrao_resp || '--'}</td>
                      <td colSpan={2} className="text-center font-bold">{evo?.spo2 || '--'}</td>
                      <td colSpan={3} className="text-center uppercase">{evo?.esforco_resp || '--'}</td>
                      <td colSpan={5} className="text-center uppercase">{evo?.ausculta_pulmonar || '--'}</td>
                    </tr>

                    <tr>
                      <td colSpan={3} className="bg-header-green font-bold uppercase">CAP. FUNCIONAL:</td>
                      <td colSpan={6} className="font-bold">IMS: {evo?.ims_score ?? '--'}/10 | MRC: {evo?.forca_muscular ?? '--'}/60</td>
                      <td colSpan={3} className="bg-header-green font-bold uppercase">IMAGEM:</td>
                      <td colSpan={6} className="uppercase">{evo?.raio_x || '--'}</td>
                    </tr>

                    <tr>
                      <td colSpan={18} className="section-header-title">CONDUTA FISIOTERAPEUTICA E EVOLUÇÃO</td>
                    </tr>

                    <tr>
                      <td colSpan={3} className="bg-header-green font-bold text-center">COND. MOTORA:</td>
                      <td colSpan={15} className="uppercase font-bold">{(evo?.condutas_motoras || []).join(', ') || '--'}</td>
                    </tr>
                    <tr>
                      <td colSpan={3} className="bg-header-green font-bold text-center">COND. RESP:</td>
                      <td colSpan={15} className="uppercase font-bold">{(evo?.condutas_resp || []).join(', ') || '--'}</td>
                    </tr>

                    <tr>
                      <td colSpan={3} className="bg-yellow-note font-bold">RELATORIO MATUTINO:</td>
                      <td colSpan={15} className="bg-yellow-note uppercase" style={{fontSize: '7.5px'}}>{stripFisio(evo?.obs_matutino)}</td>
                    </tr>
                    <tr>
                      <td colSpan={3} className="bg-orange-note font-bold">RELATORIO VESPERTINO:</td>
                      <td colSpan={15} className="bg-orange-note uppercase" style={{fontSize: '7.5px'}}>{stripFisio(evo?.obs_vespertino)}</td>
                    </tr>
                    <tr>
                      <td colSpan={3} className="bg-yellow-note font-bold">RELATORIO NOTURNO:</td>
                      <td colSpan={15} className="bg-yellow-note uppercase" style={{fontSize: '7.5px'}}>{stripFisio(evo?.obs_noite)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            );
          })}

          {/* Rodapé apenas na última página */}
          {pageIndex === chunkedData.length - 1 && (
            <div className="text-center opacity-40 mt-auto pb-4" style={{ fontSize: '7px', fontWeight: 'bold' }}>
              PÁGINA {pageIndex + 1} • PORTAL UTI PEDIÁTRICA EM {new Date().toLocaleString('pt-BR')} • FISIOTERAPEUTA: {currentUser?.full_name?.toUpperCase()}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

export default EvolutionPrintSheet;