
import React from 'react';

interface Props {
  patient: any;
}

const MonitoringSheet: React.FC<Props> = ({ patient }) => {
  if (!patient) return null;

  // Cálculos de Data e Idade
  const today = new Date();
  const admissionDate = new Date(patient.created_at);
  const diffTime = Math.abs(today.getTime() - admissionDate.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '';
    return new Date(dateString).toLocaleDateString('pt-BR');
  };

  // Número de colunas de horário (baseado nos "slashes" / / / do documento original)
  // O documento mostra aprox 14-15 espaços. Vamos usar 14 para cobrir um turno padrão.
  const timeCols = Array.from({ length: 14 });

  return (
    <div className="monitoring-sheet">
      <style>{`
        @media print {
            @page { size: A4 landscape; margin: 5mm; }
            body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .no-print { display: none; }
        }
        
        .monitoring-sheet {
            font-family: Arial, sans-serif;
            font-size: 10px;
            color: black;
            background: white;
            width: 100%;
            max-width: 297mm; /* A4 Landscape width */
            margin: 0 auto;
        }

        .sheet-table {
            width: 100%;
            border-collapse: collapse;
            border: 2px solid black;
        }

        .sheet-table th, .sheet-table td {
            border: 1px solid black;
            padding: 2px 4px;
            vertical-align: middle;
            line-height: 1.1;
        }

        /* Header Styles */
        .header-row td {
            background-color: #fff;
        }
        
        .bg-gray {
            background-color: #e0e0e0;
            font-weight: bold;
        }
        
        .section-header {
            background-color: #d1d5db; /* Grey 300 equivalent */
            font-weight: bold;
            text-align: center;
            text-transform: uppercase;
        }

        .vertical-header {
            writing-mode: vertical-rl;
            transform: rotate(180deg);
            text-align: center;
            vertical-align: middle;
            font-weight: bold;
            background-color: #e0e0e0;
            width: 20px;
            white-space: nowrap;
            padding: 5px 2px;
            font-size: 9px;
        }

        .label-cell {
            font-weight: bold;
            font-size: 9px;
            width: 180px;
        }

        .input-cell {
            text-align: center;
        }

        .text-red {
            color: red;
            font-weight: bold;
        }
        
        .text-center { text-align: center; }
        .text-left { text-align: left; }
        .font-bold { font-weight: bold; }
        .uppercase { text-transform: uppercase; }
        
        /* Specific borders */
        .border-thick-bottom { border-bottom: 2px solid black; }
        .border-thick-top { border-top: 2px solid black; }
      `}</style>

      <table className="sheet-table">
        {/* ================= CABEÇALHO ================= */}
        <tbody>
            {/* Linha 1 */}
            <tr>
                <td colSpan={2} style={{width: '60px'}} className="text-center font-bold text-green-600 text-lg">
                    {/* Placeholder para Logo se houver, ou apenas texto */}
                    <span style={{color: '#8dc63f'}}>∞</span> 
                </td>
                <td colSpan={10} className="font-bold text-lg border-thick-bottom">
                    PACIENTE: <span className="uppercase ml-2">{patient.patient_name}</span>
                </td>
                <td colSpan={2} className="font-bold border-thick-bottom text-right px-4">
                    DI: {diffDays}
                </td>
                <td colSpan={3} className="font-bold border-thick-bottom bg-gray text-center">
                    LADO {patient.posto} <br/> LEITO: {patient.leito}
                </td>
            </tr>

            {/* Linha 2 */}
            <tr>
                <td colSpan={3}><strong>DN:</strong> </td>
                <td colSpan={2}><strong>IDADE:</strong> {patient.age}</td>
                <td colSpan={2}><strong>Altura:</strong> {patient.height_cm}</td>
                <td colSpan={3}><strong>Peso Predito F:</strong> <span className="text-red">{patient.peso_ideal_estimado}</span></td>
                <td colSpan={5}>
                    <strong>VC Ideal(ml/kg):</strong> 
                    <span className="mx-2"><strong>{patient.vc_ideal_6ml}</strong></span>
                    <span className="mx-2"><strong>{patient.vc_ideal_7ml}</strong></span>
                    <span className="mx-2"><strong>{patient.vc_ideal_8ml}</strong></span>
                </td>
                <td colSpan={2}><strong>Asp. Traqueal:</strong> </td>
            </tr>

            {/* Linha 3 */}
            <tr>
                <td colSpan={17}><strong>HD:</strong> {patient.diagnostico}</td>
            </tr>

            {/* Linha 4 */}
            <tr>
                <td colSpan={2} className="small">Data TOT: <br/>{formatDate(patient.data_intubacao)}</td>
                <td colSpan={2} className="small">Nº TOT: <br/>&nbsp;</td>
                <td colSpan={2} className="small">Nº RL: <br/>{patient.rima_labial}</td>
                <td colSpan={2} className="small">Data Extubação: <br/>{formatDate(patient.data_extubacao)}</td>
                <td colSpan={3} className="small">Data Reintubação: <br/>{formatDate(patient.data_reintubacao)}</td>
                <td colSpan={3} className="small">Data TQT: <br/>{formatDate(patient.data_tqt)}</td>
                <td colSpan={3} className="small">Nº TQT: <br/>&nbsp;</td>
            </tr>

            {/* ================= GRADE DE DADOS ================= */}
            
            {/* Linha DATA */}
            <tr>
                <td colSpan={2} className="label-cell border-thick-top bg-gray text-center">DATA</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell border-thick-top">/</td>)}
            </tr>

            {/* Glasgow/Rass */}
            <tr>
                <td colSpan={2} className="label-cell">Glasgow/Rass</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>

            {/* Sedoanalgesia */}
            <tr>
                <td colSpan={2} className="label-cell">
                    SEDOANALGESIA<br/>
                    <span style={{fontSize: '8px', fontWeight: 'normal'}}>(DORM/MIDA; FNT/PRECE; MORFL, Neurobloqueador)</span>
                </td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>

            {/* Hemodinamica */}
            <tr>
                <td colSpan={2} className="label-cell">
                    HEMODINAMICA<br/>
                    <span style={{fontSize: '8px', fontWeight: 'normal'}}>(NORA/VASO, TRIDIL/NIPRID, DOBUTA, AMIOD)</span>
                </td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>

            {/* Antibioticoterapia */}
            <tr>
                <td colSpan={2} className="label-cell">Antibioticoterapia</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>

            {/* ================= SINAIS VITAIS (VERTICAL) ================= */}
            <tr>
                <td rowSpan={3} className="vertical-header">SINAIS VITAIS</td>
                <td className="label-cell">FC bpm</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>
            <tr>
                <td className="label-cell">SpO2%</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>
            <tr>
                <td className="label-cell">PA mm Hg</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>

            {/* ================= SUPORTE VENTILATÓRIO (VERTICAL) ================= */}
            <tr>
                <td rowSpan={11} className="vertical-header">NÍVEL DE SUPORTE VENTILATÓRIO</td>
                <td className="label-cell">
                    Vent.Esp/VMI/<br/>Modo/Modal.
                </td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>
            <tr>
                <td className="label-cell">ΔPins/ΔPSup/Vol.</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>
            <tr>
                <td className="label-cell">FR ap / FR pcte</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>
            <tr>
                <td className="label-cell">T. insp/fluxo</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>
            <tr>
                <td className="label-cell">Relação I:E</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>
            <tr>
                <td className="label-cell">PEEP</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>
            <tr>
                <td className="label-cell">Sensibilidade</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>
            <tr>
                <td className="label-cell">FiO2 %</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>
            <tr>
                <td className="label-cell">VC insp/ exp. ml</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>
            <tr>
                <td className="label-cell">VE (Vol.min)</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>
            <tr>
                <td className="label-cell">Ppico - Pmédia</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>

            {/* ================= DESMAME (VERTICAL) ================= */}
            <tr>
                <td rowSpan={3} className="vertical-header">DESMAME</td>
                <td className="label-cell">VNI</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>
            <tr>
                <td className="label-cell">PCV → PSV</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>
            <tr>
                <td className="label-cell">PSV → TQT O2/AA</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>

            {/* Jarra (Fora do bloco vertical) */}
            <tr>
                <td colSpan={2} className="label-cell">Jarra abast./Calefator lig</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>

            {/* ================= HEMOGRAMA (VERTICAL) ================= */}
            <tr>
                <td rowSpan={5} className="vertical-header">HEMOGRAMA</td>
                <td className="label-cell">HB/HT</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>
            <tr>
                <td className="label-cell">LEUCOCITOS</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>
            <tr>
                <td className="label-cell">PLAQUETAS</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>
            <tr>
                <td className="label-cell">LACTATO/PCR</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>
            <tr>
                <td className="label-cell">CREA/URÉIA</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>

            {/* ================= GASOMETRIA (VERTICAL) ================= */}
            <tr>
                <td rowSpan={8} className="vertical-header">GASOMETRIA ARTERIAL</td>
                <td className="label-cell">pH</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>
            <tr>
                <td className="label-cell">PaCO2</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>
            <tr>
                <td className="label-cell">PaO2</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>
            <tr>
                <td className="label-cell">HCO3</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>
            <tr>
                <td className="label-cell">BE</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>
            <tr>
                <td className="label-cell">SpO2</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>
            <tr>
                <td className="label-cell">PaO2/FiO2 (IO)</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>
            <tr>
                <td className="label-cell">DISTÚRBIO</td>
                {timeCols.map((_, i) => <td key={i} className="input-cell"></td>)}
            </tr>
        </tbody>
      </table>
    </div>
  );
};

export default MonitoringSheet;
