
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

  // 18 colunas de horário para cobrir o plantão (conforme contagem visual aproximada do documento)
  // Estrutura da Tabela: 
  // Col 1: Vertical Header (Width ~20px)
  // Col 2: Label (Width ~150px)
  // Cols 3-20: Dados (Width auto)
  const timeCols = Array.from({ length: 18 });
  const totalCols = 2 + timeCols.length; // 20 colunas totais

  return (
    <div className="monitoring-sheet">
      <style>{`
        @media print {
            @page { size: A4 landscape; margin: 3mm; }
            body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .no-print { display: none; }
        }
        
        .monitoring-sheet {
            font-family: Arial, Helvetica, sans-serif;
            font-size: 9px;
            color: black;
            background: white;
            width: 100%;
            max-width: 290mm;
            margin: 0 auto;
        }

        .sheet-table {
            width: 100%;
            border-collapse: collapse;
            border: 2px solid black;
            table-layout: fixed;
        }

        .sheet-table th, .sheet-table td {
            border: 1px solid black;
            padding: 1px 2px;
            vertical-align: middle;
            line-height: 1;
            overflow: hidden;
            white-space: nowrap;
        }

        .header-section {
            border-bottom: 2px solid #000;
        }
        
        .bold { font-weight: bold; }
        .center { text-align: center; }
        .right { text-align: right; }
        .uppercase { text-transform: uppercase; }
        
        .vertical-text {
            writing-mode: vertical-rl;
            transform: rotate(180deg);
            text-align: center;
            white-space: nowrap;
            width: 15px;
            padding: 2px 0;
            background-color: #f0f0f0;
            font-weight: bold;
            font-size: 8px;
        }

        .label-col {
            font-weight: bold;
            font-size: 8.5px;
            padding-left: 4px;
            white-space: normal; /* Permite quebra de linha em labels longos */
        }

        .bg-gray { background-color: #e0e0e0; }
        .text-red { color: red; }
        
        /* Ajuste fino para input fields falsos */
        .input-line { 
            border-bottom: 1px solid #ccc; 
            display: inline-block; 
            width: 100%; 
            min-height: 10px;
        }

        .logo-placeholder {
            font-size: 20px;
            color: #8dc63f;
            display: flex;
            align-items: center;
            justify-content: center;
            font-weight: bold;
        }
      `}</style>

      <table className="sheet-table">
        <colgroup>
            <col style={{width: '20px'}} /> {/* Vertical Header */}
            <col style={{width: '160px'}} /> {/* Labels */}
            {timeCols.map((_, i) => <col key={i} style={{width: 'auto'}} />)} {/* Data Columns */}
        </colgroup>

        <tbody>
            {/* ================= CABEÇALHO ================= */}
            
            {/* Linha 1: Logo | Paciente | DI | Box Lado/Leito */}
            <tr style={{height: '35px'}}>
                <td colSpan={2} style={{borderRight: 'none'}}>
                    <div className="logo-placeholder">∞</div>
                </td>
                <td colSpan={timeCols.length - 4} style={{borderLeft: 'none', fontSize: '14px'}} className="bold">
                    PACIENTE: <span className="uppercase">{patient.patient_name}</span>
                </td>
                <td colSpan={2} className="right bold" style={{fontSize: '12px', paddingRight: '10px'}}>
                    DI: {diffDays}
                </td>
                <td colSpan={2} className="center bg-gray bold" style={{border: '2px solid black', fontSize: '12px'}}>
                    LADO {patient.posto} <br/> LEITO: {patient.leito}
                </td>
            </tr>

            {/* Linha 2: DN | Idade | Altura | Peso Predito | VC Ideal | Asp */}
            <tr style={{height: '20px'}}>
                <td colSpan={3} className="bold">
                    DN: <span style={{fontWeight: 'normal', marginLeft: '5px'}}>__/__/____</span>
                </td>
                <td colSpan={2} className="bold">
                    IDADE: <span style={{fontWeight: 'normal'}}>{patient.age}</span>
                </td>
                <td colSpan={3} className="bold">
                    Altura: <span style={{fontWeight: 'normal'}}>{patient.height_cm}</span>
                </td>
                <td colSpan={4} className="bold">
                    Peso Predito F <span className="text-red" style={{border: '1px solid blue', padding: '0 5px', marginLeft: '5px', color: 'red'}}>{patient.peso_ideal_estimado}</span>
                </td>
                <td colSpan={6} className="bold">
                    VC Ideal(ml/kg): 
                    <span style={{fontWeight: 'normal', margin: '0 10px'}}>{patient.vc_ideal_6ml}</span>
                    <span style={{fontWeight: 'normal', margin: '0 10px'}}>{patient.vc_ideal_7ml}</span>
                    <span style={{fontWeight: 'normal', margin: '0 10px'}}>{patient.vc_ideal_8ml}</span>
                </td>
                <td colSpan={2} className="bold">
                    Asp. Traqueal:
                </td>
            </tr>

            {/* Linha 3: HD */}
            <tr style={{height: '20px'}}>
                <td colSpan={totalCols} className="bold">
                    HD: <span style={{fontWeight: 'normal', marginLeft: '5px'}}>{patient.diagnostico}</span>
                </td>
            </tr>

            {/* Linha 4: Datas e Números (Tot, Tqt, etc) */}
            <tr className="bg-gray" style={{height: '25px', fontSize: '8px'}}>
                <td colSpan={2}>
                    <span className="bold">Data TOT:</span><br/>{formatDate(patient.data_intubacao)}
                </td>
                <td colSpan={2}>
                    <span className="bold">Nº TOT:</span>
                </td>
                <td colSpan={2}>
                    <span className="bold">Nº RL:</span><br/>{patient.rima_labial}
                </td>
                <td colSpan={3}>
                    <span className="bold">Data Extubação:</span><br/>{formatDate(patient.data_extubacao)}
                </td>
                <td colSpan={3}>
                    <span className="bold">Data Reintubação:</span><br/>{formatDate(patient.data_reintubacao)}
                </td>
                <td colSpan={3}>
                    <span className="bold">Data TQT:</span><br/>{formatDate(patient.data_tqt)}
                </td>
                <td colSpan={3}>
                    <span className="bold">Nº TQT:</span>
                </td>
            </tr>

            {/* ================= GRADE DE DADOS ================= */}

            {/* DATA */}
            <tr style={{borderTop: '2px solid black'}}>
                <td colSpan={2} className="center bold bg-gray">DATA</td>
                {timeCols.map((_, i) => <td key={i} className="center bold">/</td>)}
            </tr>

            {/* Glasgow/Rass */}
            <tr>
                <td colSpan={2} className="label-col">Glasgow/Rass</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>

            {/* SEDOANALGESIA */}
            <tr>
                <td colSpan={2} className="label-col" style={{height: '35px'}}>
                    SEDOANALGESIA<br/>
                    <span style={{fontSize: '7px', fontWeight: 'normal'}}>(DORM/MIDA; FNT/PRECE;<br/>MORFL, Neurobloqueador)</span>
                </td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>

            {/* HEMODINAMICA */}
            <tr>
                <td colSpan={2} className="label-col" style={{height: '35px'}}>
                    HEMODINAMICA<br/>
                    <span style={{fontSize: '7px', fontWeight: 'normal'}}>(NORA/VASO, TRIDIL/NIPRID,<br/>DOBUTA, AMIOD)</span>
                </td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>

            {/* Antibioticoterapia */}
            <tr>
                <td colSpan={2} className="label-col">Antibioticoterapia</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>

            {/* SINAIS VITAIS */}
            <tr>
                <td rowSpan={3} className="vertical-text">SINAIS VITAIS</td>
                <td className="label-col bold">FC bpm</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col bold bg-gray">SpO2%</td>
                {timeCols.map((_, i) => <td key={i} className="bg-gray"></td>)}
            </tr>
            <tr>
                <td className="label-col bold">PA mm Hg</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>

            {/* SUPORTE VENTILATÓRIO */}
            <tr>
                <td rowSpan={11} className="vertical-text">NÍVEL DE SUPORTE VENTILATÓRIO</td>
                <td className="label-col">Vent.Esp/VMI/<br/>Modo/Modal.</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">ΔPins/ΔPSup/Vol.</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">FR ap / FR pcte</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">T. insp/fluxo</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">Relação I:E</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">PEEP</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">Sensibilidade</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">FiO2 %</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">VC insp/ exp. ml</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">VE (Vol.min)</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">Ppico - Pmédia</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>

            {/* DESMAME */}
            <tr>
                <td rowSpan={3} className="vertical-text">DESMAME</td>
                <td className="label-col">VNI</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">PCV → PSV</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">PSV → TQT O2/AA</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>

            {/* Jarra */}
            <tr>
                <td colSpan={2} className="label-col">Jarra abast./Calefator lig</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>

            {/* HEMOGRAMA */}
            <tr>
                <td rowSpan={5} className="vertical-text">HEMOGRAMA</td>
                <td className="label-col">HB/HT</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">LEUCOCITOS</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">PLAQUETAS</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">LACTATO/PCR</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">CREA/URÉIA</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>

            {/* GASOMETRIA */}
            <tr>
                <td rowSpan={8} className="vertical-text">GASOMETRIA ARTERIAL</td>
                <td className="label-col">pH</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">PaCO2</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">PaO2</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">HCO3</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">BE</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">SpO2</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">PaO2/FiO2 (IO)</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">DISTÚRBIO</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>

        </tbody>
      </table>
    </div>
  );
};

export default MonitoringSheet;
