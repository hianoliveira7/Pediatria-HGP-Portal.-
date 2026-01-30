
import React from 'react';

interface Props {
  patient: any;
}

const MonitoringSheet: React.FC<Props> = ({ patient }) => {
  if (!patient) return null;

  const today = new Date();
  const currentYear = today.getFullYear();
  const admissionDate = new Date(patient.created_at);
  const diffTime = Math.abs(today.getTime() - admissionDate.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '';
    return new Date(dateString).toLocaleDateString('pt-BR');
  };

  const vcIdealText = patient.peso_ideal_estimado 
    ? `${patient.vc_ideal_6ml} | ${patient.vc_ideal_7ml} | ${patient.vc_ideal_8ml}`
    : '';

  return (
    <div className="monitoring-sheet">
      <style>{`
        @media print {
            @page { size: A4 landscape; margin: 1cm; }
            body { margin: 0; padding: 0; }
            .monitoring-sheet { width: 100%; margin: 0; }
        }
        
        .monitoring-sheet {
            font-family: Arial, Helvetica, sans-serif;
            font-size: 12px;
            color: #000;
            background: white;
            /* Approximate width for visual check on screen */
            min-width: 280mm; 
            padding: 10px;
            margin: 0 auto;
        }

        .monitoring-sheet h1 {
            text-align: center;
            font-size: 18px;
            margin-bottom: 10px;
            text-transform: uppercase;
        }

        .monitoring-sheet table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 8px;
        }

        .monitoring-sheet th, .monitoring-sheet td {
            border: 1px solid #000;
            padding: 4px;
            vertical-align: middle;
        }

        .monitoring-sheet th {
            background-color: #f2f2f2;
            font-weight: bold;
            text-align: center;
        }

        .monitoring-sheet .small {
            font-size: 10px;
        }

        .monitoring-sheet .center {
            text-align: center;
        }

        .monitoring-sheet .section-title {
            font-weight: bold;
            background: #e6e6e6;
            text-align: center;
        }

        .monitoring-sheet .checkbox {
            width: 12px;
            height: 12px;
            border: 1px solid #000;
            display: inline-block;
            margin-left: 5px;
            vertical-align: middle;
        }
      `}</style>

      <h1>MONITORIZAÇÃO {currentYear} – {patient.posto ? `LADO ${patient.posto}` : ''}</h1>

      {/* CABEÇALHO EDITÁVEL */}
      <table>
        <tbody>
            <tr>
                <td>PACIENTE: <strong>{patient.patient_name}</strong></td>
                <td>DI: {diffDays}</td>
                <td>LADO: {patient.posto}</td>
                <td>LEITO: {patient.leito}</td>
            </tr>
            <tr>
                <td>DN: </td>
                <td>IDADE: {patient.age}</td>
                <td>ALTURA: {patient.height_cm}</td>
                <td>PESO PREDITO: {patient.peso_ideal_estimado}</td>
            </tr>
            <tr>
                <td>VC IDEAL (ml/kg): {vcIdealText}</td>
                <td colSpan={3}>Aspiração Traqueal: </td>
            </tr>
            <tr>
                <td colSpan={4}>HD: {patient.diagnostico}</td>
            </tr>
            <tr>
                <td>TOT: {formatDate(patient.data_intubacao)}</td>
                <td>Nº TOT: </td>
                <td>Nº RL: {patient.rima_labial}</td>
                <td></td>
            </tr>
            <tr>
                <td>Extubação: {formatDate(patient.data_extubacao)}</td>
                <td>Reintubação: {formatDate(patient.data_reintubacao)}</td>
                <td>TQT: {formatDate(patient.data_tqt)}</td>
                <td>Nº TQT: </td>
            </tr>
        </tbody>
      </table>

      {/* DATAS */}
      <table>
        <tbody>
            <tr>
                <th className="section-title" colSpan={18}>DATA</th>
            </tr>
            <tr>
                {/* 18 empty cells for days */}
                {Array.from({length: 18}).map((_, i) => <td key={i}></td>)}
            </tr>
        </tbody>
      </table>

      {/* GLASGOW / RASS */}
      <table>
        <tbody>
            <tr>
                <th className="section-title">Glasgow / RASS</th>
            </tr>
            <tr>
                <td style={{height: '30px'}}></td>
            </tr>
        </tbody>
      </table>

      {/* SEDOANALGESIA */}
      <table>
        <tbody>
            <tr>
                <th className="section-title">SEDOANALGESIA</th>
            </tr>
            <tr>
                <td className="small">(DORM/MIDA; FNT/PRECE; MORFL, Neurobloqueador)</td>
            </tr>
        </tbody>
      </table>

      {/* HEMODINAMICA */}
      <table>
        <tbody>
            <tr>
                <th className="section-title">HEMODINÂMICA</th>
            </tr>
            <tr>
                <td className="small">(NORA/VASO, TRIDIL/NIPRID, DOBUTA, AMIOD)</td>
            </tr>
        </tbody>
      </table>

      {/* ANTIBIOTICO */}
      <table>
        <tbody>
            <tr>
                <th className="section-title">ANTIBIOTICOTERAPIA</th>
            </tr>
            <tr>
                <td>
                    SIM <span className="checkbox"></span>
                    NÃO <span className="checkbox"></span>
                </td>
            </tr>
        </tbody>
      </table>

      {/* SINAIS VITAIS */}
      <table>
        <tbody>
            <tr>
                <th colSpan={3} className="section-title">SINAIS VITAIS</th>
            </tr>
            <tr>
                <td>FC (bpm)</td>
                <td>SpO₂ (%)</td>
                <td>PA (mmHg)</td>
            </tr>
            <tr>
                <td style={{height: '30px'}}></td>
                <td></td>
                <td></td>
            </tr>
        </tbody>
      </table>

      {/* SUPORTE VENTILATORIO */}
      <table>
        <tbody>
            <tr>
                <th className="section-title">SUPORTE VENTILATÓRIO</th>
            </tr>
            {[
                'Vent. Espontânea / VMI',
                'Modo / Modalidade',
                'ΔP / ΔPS / Volume',
                'FR Aparelho / FR Paciente',
                'Tempo Inspiratório / Fluxo',
                'Relação I:E',
                'PEEP',
                'Sensibilidade',
                'FiO₂ (%)',
                'VC Insp / Exp',
                'Volume Minuto',
                'Ppico / Pmédia'
            ].map(row => (
                <tr key={row}><td>{row}</td></tr>
            ))}
        </tbody>
      </table>

      {/* DESMAME */}
      <table>
        <tbody>
            <tr>
                <th className="section-title">DESMAME VENTILATÓRIO</th>
            </tr>
            <tr>
                <td>
                    PCV → PSV <span className="checkbox"></span> &nbsp;&nbsp;
                    PSV → TQT <span className="checkbox"></span>
                    O₂ <span className="checkbox"></span>
                    AA <span className="checkbox"></span>
                </td>
            </tr>
            <tr>
                <td>
                    Jarra Abastecida <span className="checkbox"></span>
                    Calefator Ligado <span className="checkbox"></span>
                </td>
            </tr>
        </tbody>
      </table>

      {/* HEMOGRAMA */}
      <table>
        <tbody>
            <tr>
                <th className="section-title">HEMOGRAMA</th>
            </tr>
            {[
                'Hb / Ht',
                'Leucócitos',
                'Plaquetas',
                'Lactato / PCR',
                'Creatinina / Ureia'
            ].map(row => (
                <tr key={row}><td>{row}</td></tr>
            ))}
        </tbody>
      </table>

      {/* GASOMETRIA */}
      <table>
        <tbody>
            <tr>
                <th className="section-title">GASOMETRIA ARTERIAL</th>
            </tr>
            {[
                'pH', 'PaCO₂', 'PaO₂', 'HCO₃', 'BE', 'SpO₂', 'PaO₂ / FiO₂', 'Distúrbio'
            ].map(row => (
                <tr key={row}><td>{row}</td></tr>
            ))}
        </tbody>
      </table>
    </div>
  );
};

export default MonitoringSheet;
