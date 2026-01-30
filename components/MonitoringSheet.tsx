
import React from 'react';

interface Props {
  patient: any;
}

const MonitoringSheet: React.FC<Props> = ({ patient }) => {
  if (!patient) return null;

  // Dados da Admissão
  const admissionDate = new Date(patient.created_at);
  const today = new Date();
  const diffTime = Math.abs(today.getTime() - admissionDate.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  const formatDate = (dateString: string | null) => {
    if (!dateString) return '';
    return new Date(dateString).toLocaleDateString('pt-BR');
  };

  // Dados da Evolução (lastEvolution vem do fetchActivePatientByBed atualizado)
  const evo = patient.lastEvolution || {};

  // Mapeamento de Placeholders
  const nomePaciente = patient.patient_name || '';
  const idade = patient.age || '';
  const altura = patient.height_cm ? `${patient.height_cm} cm` : '';
  const leito = `Posto ${patient.posto} - ${patient.leito}`;
  // DN não está explícito no banco, deixamos em branco ou calculamos se houver
  const dn = ''; 
  const hd = patient.diagnostico || '';
  const dataTot = formatDate(patient.data_intubacao);
  const numeroTot = ''; // Dado não presente no banco atual

  // Sedoanalgesia
  const glasgowRass = evo.is_sedated 
    ? `RASS: ${evo.rass || ''}` 
    : `GLASGOW: ${evo.glasgow || ''}`;

  // Hemodinâmica
  const drogas = [
      evo.hemodinamica === 'INSTÁVEL' ? 'INSTÁVEL' : null,
      evo.dvas !== 'SEM USO DE DVA' ? evo.dvas : null
  ].filter(Boolean).join(' / ');
  const hemodinamicaText = drogas || 'SEM DVA / ESTÁVEL';

  const antibiotico = ''; // Não rastreado atualmente

  // Sinais Vitais (Evolution tem SpO2, outros não estruturados no saveEvolution payload padrão, usar placeholder ou dados se existirem)
  const fc = ''; // Não estruturado
  const spo2 = evo.spo2 || '';
  const pa = ''; // Não estruturado
  const temperatura = ''; // Não estruturado

  // Suporte Ventilatório
  const modoVentilatorio = evo.is_vm ? evo.modo_vm : (evo.outro_disp || 'Ar Ambiente');
  const parametrosPressao = evo.parametros_vm || '';
  const fr = ''; // Não estruturado
  const tiFluxo = ''; // Não estruturado

  // Rodapé
  const aspiracao = evo.houve_aspiracao ? 'SIM' : 'NÃO'; // Usando campo de aspiração/evento adverso como proxy ou deixar branco
  const di = `${diffDays} dias`;
  const fisioterapeuta = ''; // Será preenchido manualmente ou pelo usuário logado se passado via props

  return (
    <div className="monitoring-sheet">
      <style>{`
        @page {
            size: A4 landscape;
            margin: 0; /* Margem controlada pelo body */
        }
        @media print {
            body { 
                margin: 0; 
                -webkit-print-color-adjust: exact; 
                print-color-adjust: exact; 
                background: white;
            }
            .monitoring-sheet {
                padding: 1.5cm; /* Margem solicitada no CSS original */
                width: 100vw;
                height: 100vh;
                box-sizing: border-box;
            }
        }

        .monitoring-sheet {
            font-family: Arial, Helvetica, sans-serif;
            font-size: 10px;
            color: #000;
            background: white;
            width: 297mm; /* A4 Landscape Viewport */
            margin: 0 auto;
            padding: 20px;
        }

        .monitoring-sheet table {
            width: 100%;
            border-collapse: collapse;
            table-layout: fixed;
        }

        .monitoring-sheet td, .monitoring-sheet th {
            border: 1px solid #000;
            padding: 3px;
            vertical-align: middle;
            word-wrap: break-word;
        }

        .monitoring-sheet .bold { font-weight: bold; }
        .monitoring-sheet .center { text-align: center; }

        .monitoring-sheet .section {
            background: #d9d9d9;
            font-weight: bold;
            text-align: center;
            font-size: 11px;
        }

        .monitoring-sheet .h20 { height: 20px; }
        .monitoring-sheet .h28 { height: 28px; }
        .monitoring-sheet .h40 { height: 40px; }

        .monitoring-sheet .borda-forte {
            border: 2px solid #000;
        }
      `}</style>

        {/* ================= CABEÇALHO ================= */}
        <table className="borda-forte">
        <tbody>
            <tr className="h28">
                <td className="bold" style={{width: '12%'}}>PACIENTE</td>
                <td style={{width: '28%'}}>{nomePaciente}</td>

                <td className="bold" style={{width: '8%'}}>IDADE</td>
                <td style={{width: '7%'}}>{idade}</td>

                <td className="bold" style={{width: '8%'}}>ALTURA</td>
                <td style={{width: '7%'}}>{altura}</td>

                <td className="bold" style={{width: '10%'}}>LEITO</td>
                <td style={{width: '10%'}}>{leito}</td>
            </tr>

            <tr className="h28">
                <td className="bold">DN</td>
                <td>{dn}</td>

                <td className="bold">HD</td>
                <td>{hd}</td>

                <td className="bold">DATA TOT</td>
                <td>{dataTot}</td>

                <td className="bold">Nº TOT</td>
                <td>{numeroTot}</td>
            </tr>
        </tbody>
        </table>

        <br />

        {/* ================= SEDOANALGESIA ================= */}
        <table>
        <tbody>
            <tr>
                <td colSpan={8} className="section borda-forte">
                SEDOANALGESIA (DORM / MIDA / FNT / PRECEDEX / KETAMINA)
                </td>
            </tr>
            <tr className="h28">
                <td className="bold" style={{width: '20%'}}>GLASGOW / RASS</td>
                <td colSpan={7}>{glasgowRass}</td>
            </tr>
        </tbody>
        </table>

        <br />

        {/* ================= HEMODINÂMICA ================= */}
        <table>
        <tbody>
            <tr>
                <td colSpan={8} className="section borda-forte">
                HEMODINÂMICA (NORA / VASO / TRIDIL / NIPRID)
                </td>
            </tr>
            <tr className="h28">
                <td className="bold">DROGA</td>
                <td colSpan={7}>{hemodinamicaText}</td>
            </tr>
        </tbody>
        </table>

        <br />

        {/* ================= ANTIBIOTICOTERAPIA ================= */}
        <table>
        <tbody>
            <tr>
                <td colSpan={8} className="section borda-forte">ANTIBIOTICOTERAPIA</td>
            </tr>
            <tr className="h40">
                <td colSpan={8}>{antibiotico}</td>
            </tr>
        </tbody>
        </table>

        <br />

        {/* ================= SINAIS VITAIS ================= */}
        <table>
        <tbody>
            <tr>
                <td colSpan={8} className="section borda-forte">SINAIS VITAIS</td>
            </tr>

            <tr className="h28">
                <td className="bold">FC</td>
                <td>{fc}</td>

                <td className="bold">SpO₂</td>
                <td>{spo2}</td>

                <td className="bold">PA</td>
                <td>{pa}</td>

                <td className="bold">TEMP</td>
                <td>{temperatura}</td>
            </tr>
        </tbody>
        </table>

        <br />

        {/* ================= SUPORTE VENTILATÓRIO ================= */}
        <table>
        <tbody>
            <tr>
                <td colSpan={8} className="section borda-forte">
                NÍVEL DE SUPORTE VENTILATÓRIO
                </td>
            </tr>

            <tr className="h28">
                <td className="bold">VENT / MODO</td>
                <td colSpan={3}>{modoVentilatorio}</td>

                <td className="bold">ΔP / PS / VC</td>
                <td colSpan={3}>{parametrosPressao}</td>
            </tr>

            <tr className="h28">
                <td className="bold">FR</td>
                <td colSpan={3}>{fr}</td>

                <td className="bold">Ti / Fluxo</td>
                <td colSpan={3}>{tiFluxo}</td>
            </tr>
        </tbody>
        </table>

        <br />

        {/* ================= RODAPÉ ================= */}
        <table className="borda-forte">
        <tbody>
            <tr className="h28">
                <td className="bold">ASPIRAÇÃO</td>
                <td>{aspiracao}</td>

                <td className="bold">DI</td>
                <td>{di}</td>

                <td className="bold">FISIOTERAPEUTA</td>
                <td>{fisioterapeuta}</td>
            </tr>
        </tbody>
        </table>
    </div>
  );
};

export default MonitoringSheet;
