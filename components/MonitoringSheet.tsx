
import React from 'react';

interface Props {
  patient: any;
}

const MonitoringSheet: React.FC<Props> = ({ patient }) => {
  if (!patient) return null;

  const today = new Date();
  const admissionDate = new Date(patient.created_at);
  const diffTime = Math.abs(today.getTime() - admissionDate.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
  const currentYear = today.getFullYear();

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '___/___/___';
    return new Date(dateString).toLocaleDateString('pt-BR');
  };

  // Grid columns for the timeline (standardizing on 14 slots for a shift/day + 1 label column)
  const cols = Array.from({ length: 14 });

  return (
    <div className="monitoring-sheet w-full h-full bg-white text-black font-sans text-xs print:block hidden">
      <style>{`
        @page { size: A4 landscape; margin: 5mm; }
        .monitoring-sheet {
          font-family: Arial, Helvetica, sans-serif;
          font-size: 10px; /* Reduced slightly to fit everything */
          color: #000;
          width: 100%;
        }
        .monitoring-sheet h1 {
          text-align: center;
          font-size: 16px;
          margin-bottom: 5px;
          text-transform: uppercase;
          font-weight: bold;
        }
        .monitoring-sheet table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 4px;
          table-layout: fixed; /* Ensures equal column widths */
        }
        .monitoring-sheet th, .monitoring-sheet td {
          border: 1px solid #000;
          padding: 2px 4px;
          vertical-align: middle;
          height: 18px;
          overflow: hidden;
          white-space: nowrap;
        }
        .monitoring-sheet th {
          background-color: #f2f2f2;
          font-weight: bold;
          text-align: center;
          font-size: 9px;
        }
        .monitoring-sheet .section-title {
          font-weight: bold;
          background: #e6e6e6;
          text-align: center;
          font-size: 10px;
          text-transform: uppercase;
        }
        .monitoring-sheet .label-col {
          width: 180px; /* Fixed width for labels */
          font-weight: bold;
          text-align: left;
          background-color: #fafafa;
        }
        .monitoring-sheet .small {
          font-size: 8px;
          font-weight: normal;
        }
        .monitoring-sheet .checkbox {
          display: inline-block;
          width: 10px;
          height: 10px;
          border: 1px solid #000;
          margin-left: 3px;
          margin-right: 8px;
        }
        .monitoring-sheet .header-info td {
            border: 1px solid #000;
            text-align: left;
        }
      `}</style>

      <h1>MONITORIZAÇÃO {currentYear} – LADO {patient.posto}</h1>

      {/* CABEÇALHO EDITÁVEL */}
      <table className="header-info">
        <tbody>
            <tr>
                <td colSpan={2}><strong>PACIENTE:</strong> <span className="uppercase">{patient.patient_name}</span></td>
                <td><strong>DI:</strong> {diffDays}</td>
                <td><strong>LADO:</strong> {patient.posto}</td>
                <td><strong>LEITO:</strong> {patient.leito}</td>
            </tr>
            <tr>
                <td><strong>DN:</strong> ___/___/___</td>
                <td><strong>IDADE:</strong> {patient.age}</td>
                <td><strong>ALTURA:</strong> {patient.height_cm} cm</td>
                <td colSpan={2}><strong>PESO PREDITO:</strong> <span className="text-red-600 font-bold">{patient.peso_ideal_estimado} kg</span></td>
            </tr>
            <tr>
                <td colSpan={2}><strong>VC IDEAL (ml/kg):</strong> 6ml: <strong>{patient.vc_ideal_6ml}</strong> | 7ml: <strong>{patient.vc_ideal_7ml}</strong> | 8ml: <strong>{patient.vc_ideal_8ml}</strong></td>
                <td colSpan={3}><strong>Aspiração Traqueal:</strong> {patient.rima_labial ? 'Sim' : 'Não'}</td>
            </tr>
            <tr>
                <td colSpan={5}><strong>HD:</strong> {patient.diagnostico}</td>
            </tr>
            <tr>
                <td><strong>Data TOT:</strong> {formatDate(patient.data_intubacao)}</td>
                <td><strong>Nº TOT:</strong> ____</td>
                <td><strong>Nº RL:</strong> ____</td>
                <td colSpan={2}></td>
            </tr>
            <tr>
                <td><strong>Extubação:</strong> {formatDate(patient.data_extubacao)}</td>
                <td><strong>Reintubação:</strong> {formatDate(patient.data_reintubacao)}</td>
                <td><strong>TQT:</strong> {formatDate(patient.data_tqt)}</td>
                <td colSpan={2}><strong>Nº TQT:</strong> ____</td>
            </tr>
        </tbody>
      </table>

      {/* DATAS (TIMELINE) */}
      <table>
        <thead>
            <tr>
                <th className="section-title label-col">DATA</th>
                {cols.map((_, i) => <th key={i}>/</th>)}
            </tr>
        </thead>
      </table>

      {/* GLASGOW / RASS */}
      <table>
        <tbody>
            <tr>
                <td className="label-col">Glasgow / RASS</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
        </tbody>
      </table>

      {/* SEDOANALGESIA */}
      <table>
        <tbody>
            <tr>
                <td className="label-col">
                    SEDOANALGESIA
                    <div className="small">(DORM/MIDA; FNT/PRECE; MORFL)</div>
                </td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
        </tbody>
      </table>

      {/* HEMODINAMICA */}
      <table>
        <tbody>
            <tr>
                <td className="label-col">
                    HEMODINÂMICA
                    <div className="small">(NORA/VASO, TRIDIL, DOBUTA)</div>
                </td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
        </tbody>
      </table>

      {/* ANTIBIOTICO */}
      <table>
        <tbody>
            <tr>
                <td className="label-col">ANTIBIOTICOTERAPIA</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
        </tbody>
      </table>

      {/* SINAIS VITAIS */}
      <table>
        <thead>
            <tr><th className="section-title" colSpan={cols.length + 1}>SINAIS VITAIS</th></tr>
        </thead>
        <tbody>
            <tr>
                <td className="label-col">FC (bpm)</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">SpO₂ (%)</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">PA (mmHg)</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
        </tbody>
      </table>

      {/* SUPORTE VENTILATORIO */}
      <table>
        <thead>
            <tr><th className="section-title" colSpan={cols.length + 1}>SUPORTE VENTILATÓRIO</th></tr>
        </thead>
        <tbody>
            <tr>
                <td className="label-col">Vent. Esp / VMI / Modo</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">ΔPins / ΔPSup / Vol.</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">FR ap / FR pcte</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">T. insp / Fluxo</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">Relação I:E</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">PEEP</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">Sensibilidade</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">FiO₂ (%)</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">VC insp / exp (ml)</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">VE (Vol.min)</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">Ppico - Pmédia</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
        </tbody>
      </table>

      {/* DESMAME */}
      <table>
        <thead>
            <tr><th className="section-title" colSpan={cols.length + 1}>DESMAME VENTILATÓRIO</th></tr>
        </thead>
        <tbody>
            <tr>
                <td className="label-col">VNI</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">PCV → PSV</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">PSV → TQT (O2/AA)</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col small">Jarra abast. / Calefator lig</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
        </tbody>
      </table>

      {/* HEMOGRAMA */}
      <table>
        <thead>
            <tr><th className="section-title" colSpan={cols.length + 1}>HEMOGRAMA</th></tr>
        </thead>
        <tbody>
            <tr>
                <td className="label-col">Hb / Ht</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">Leucócitos</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">Plaquetas</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">Lactato / PCR</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">Creatinina / Ureia</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
        </tbody>
      </table>

      {/* GASOMETRIA */}
      <table>
        <thead>
            <tr><th className="section-title" colSpan={cols.length + 1}>GASOMETRIA ARTERIAL</th></tr>
        </thead>
        <tbody>
            <tr>
                <td className="label-col">pH</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">PaCO₂</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">PaO₂</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">HCO₃</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">BE</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">SpO₂</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">PaO₂ / FiO₂</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
            <tr>
                <td className="label-col">Distúrbio</td>
                {cols.map((_, i) => <td key={i}></td>)}
            </tr>
        </tbody>
      </table>
    </div>
  );
};

export default MonitoringSheet;
