
import React, { useState, useEffect } from 'react';
import { fetchSheetConfig } from '../services/api';

interface Props {
  patient: any;
}

// Fallback caso o banco esteja vazio
const DEFAULT_SHEET = [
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
  { category: 'ventilatorio', label: 'Ppico - Pmédia' },

  { category: 'desmame', label: 'VNI' },
  { category: 'desmame', label: 'PCV → PSV' },
  { category: 'desmame', label: 'PSV → TQT O2/AA' },

  { category: 'hemograma', label: 'HB/HT' },
  { category: 'hemograma', label: 'LEUCOCITOS' },
  { category: 'hemograma', label: 'PLAQUETAS' },
  { category: 'hemograma', label: 'LACTATO/PCR' },
  { category: 'hemograma', label: 'CREA/URÉIA' },

  { category: 'gasometria', label: 'pH' },
  { category: 'gasometria', label: 'PaCO2' },
  { category: 'gasometria', label: 'PaO2' },
  { category: 'gasometria', label: 'HCO3' },
  { category: 'gasometria', label: 'BE' },
  { category: 'gasometria', label: 'SpO2' },
  { category: 'gasometria', label: 'PaO2/FiO2 (IO)' },
  { category: 'gasometria', label: 'DISTÚRBIO' }
];

const MonitoringSheet: React.FC<Props> = ({ patient }) => {
  const [sheetItems, setSheetItems] = useState<any[]>(DEFAULT_SHEET);

  useEffect(() => {
    const loadConfig = async () => {
      try {
        const data = await fetchSheetConfig();
        if (data && data.length > 0) {
          setSheetItems(data);
        }
      } catch (err) {
        console.error("Erro ao carregar config da ficha, usando padrão.", err);
      }
    };
    loadConfig();
  }, []);

  if (!patient) return null;

  // Cálculos de Data e Idade
  const today = new Date();
  const admissionDate = new Date(patient.created_at);
  const diffTime = Math.abs(today.getTime() - admissionDate.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    // Ajuste para fuso horário se necessário, ou apenas UTC string
    return date.toLocaleDateString('pt-BR', { timeZone: 'UTC' }); 
  };
  
  // Formatação segura para a data de admissão (created_at geralmente vem com hora)
  const formatAdmDate = (dateString: string | null) => {
      if (!dateString) return '';
      return new Date(dateString).toLocaleDateString('pt-BR');
  };

  const timeCols = Array.from({ length: 18 });
  
  // Total de colunas na tabela principal: 2 (Headers) + 18 (Horários) = 20
  // Distribuição Header: Paciente (14) | Data Adm (4) | Leito (2) = 20
  // Distribuição Row 2: DN(2)+Idade(2)+Alt(2)+Peso(3)+VC(7)+Asp(4) = 20 (Otimizado)
  // Distribuição Row 4: DataTOT(3)+NoTOT(2)+NoRL(2)+Extub(3)+Reint(4)+DataTQT(3)+NoTQT(3) = 20

  const renderSection = (category: string, title: string) => {
    const items = sheetItems.filter(i => i.category === category);
    if (items.length === 0) return null;

    return items.map((item, index) => (
      <tr key={index}>
        {index === 0 && (
          <td rowSpan={items.length} className="vertical-text">{title}</td>
        )}
        <td className={`label-col ${item.label.includes('SpO2') ? 'bg-gray' : ''}`}>
           {item.label}
        </td>
        {timeCols.map((_, i) => <td key={i} className={item.label.includes('SpO2') ? 'bg-gray' : ''}></td>)}
      </tr>
    ));
  };

  return (
    <div className="monitoring-sheet">
      <style>{`
        @media print {
            @page { 
                size: A4 landscape; 
                margin: 2mm; /* Margens mínimas para aproveitar a folha */
            }
            body { 
                -webkit-print-color-adjust: exact; 
                print-color-adjust: exact;
                font-size: 8px; /* Fonte base reduzida para impressão */
            }
            .no-print { display: none; }
            .monitoring-sheet {
                width: 100%;
                max-width: 293mm; /* Largura total A4 paisagem aprox */
            }
            .sheet-table th, .sheet-table td {
                padding: 0px 1px !important; /* Padding mínimo */
                line-height: 1.1; /* Linhas mais compactas */
            }
        }
        
        .monitoring-sheet {
            font-family: Arial, Helvetica, sans-serif;
            font-size: 9px;
            color: black;
            background: white;
            width: 100%;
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
            line-height: 1.2;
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
            width: 25px; /* Largura ajustada conforme solicitado */
            padding: 2px 0;
            background-color: #f0f0f0;
            font-weight: bold;
            font-size: 8px;
        }

        .label-col {
            font-weight: bold;
            font-size: 8.5px; /* Levemente menor que o padrão */
            padding-left: 2px;
            white-space: normal;
        }

        .bg-gray { background-color: #e0e0e0; }
        .text-red { color: red; }
        
        .input-line { 
            border-bottom: 1px solid #ccc; 
            display: inline-block; 
            width: 100%; 
            min-height: 10px;
        }
      `}</style>

      <table className="sheet-table">
        <colgroup>
            <col style={{width: '25px'}} /> {/* Vertical Header - Estreito */}
            <col style={{width: '90px'}} /> {/* Labels - Largura reduzida */}
            {timeCols.map((_, i) => <col key={i} style={{width: 'auto'}} />)} {/* Data Columns */}
        </colgroup>

        <tbody>
            {/* ================= CABEÇALHO ================= */}
            
            <tr style={{height: '28px'}}> {/* Altura reduzida */}
                {/* Fonte Reduzida para 11px */}
                <td colSpan={14} style={{borderRight: 'none', fontSize: '11px', paddingLeft: '4px'}} className="bold">
                    PACIENTE: <span className="uppercase" style={{marginLeft: '5px'}}>{patient.patient_name}</span>
                </td>
                {/* Ajustado para Esquerda */}
                <td colSpan={4} className="bold" style={{fontSize: '9px', paddingLeft: '2px'}}>
                    Data Adm: {formatAdmDate(patient.created_at)}
                </td>
                {/* Fonte Reduzida para 9px */}
                <td colSpan={2} className="center bg-gray bold" style={{border: '2px solid black', fontSize: '9px', lineHeight: '1'}}>
                    LADO {patient.posto} <br/> LEITO: {patient.leito}
                </td>
            </tr>

            <tr style={{height: '18px'}}> {/* Altura reduzida */}
                {/* DN (2) */}
                <td colSpan={2} className="bold">
                    DN: <span style={{fontWeight: 'normal', marginLeft: '2px'}}>__/__/____</span>
                </td>
                {/* IDADE (2) */}
                <td colSpan={2} className="bold">
                    IDADE: <span style={{fontWeight: 'normal', marginLeft: '2px'}}>{patient.age}</span>
                </td>
                {/* Altura (2) */}
                <td colSpan={2} className="bold">
                    Altura: <span style={{fontWeight: 'normal', marginLeft: '2px'}}>{patient.height_cm}</span>
                </td>
                {/* Peso (3) */}
                <td colSpan={3} className="bold">
                    Peso Predito <span className="text-red" style={{border: '1px solid blue', padding: '0 2px', marginLeft: '2px', color: 'red'}}>{patient.peso_ideal_estimado}</span>
                </td>
                {/* VC (7) - Alinhado à direita para colar no Asp */}
                <td colSpan={7} className="bold right" style={{paddingRight: '4px'}}>
                    VC Ideal(ml/kg): 
                    <span style={{fontWeight: 'normal', margin: '0 6px'}}>{patient.vc_ideal_6ml}</span>
                    <span style={{fontWeight: 'normal', margin: '0 6px'}}>{patient.vc_ideal_7ml}</span>
                    <span style={{fontWeight: 'normal', margin: '0 0 0 6px'}}>{patient.vc_ideal_8ml}</span>
                </td>
                {/* Asp (4) */}
                <td colSpan={4} className="bold">
                    Asp. Traqueal <span style={{fontWeight: 'normal', marginLeft: '2px'}}>__/__/____</span>
                </td>
            </tr>

            <tr style={{height: '18px'}}>
                <td colSpan={20} className="bold">
                    HD: <span style={{fontWeight: 'normal', marginLeft: '5px'}}>{patient.diagnostico}</span>
                </td>
            </tr>

            <tr className="bg-gray" style={{height: '22px', fontSize: '8.5px'}}>
                <td colSpan={3}>
                    <span className="bold">Data TOT: </span>{formatDate(patient.data_intubacao)}
                </td>
                <td colSpan={2}>
                    <span className="bold">Nº TOT: </span>
                </td>
                <td colSpan={2}>
                    <span className="bold">Nº RL: </span>{patient.rima_labial}
                </td>
                <td colSpan={3}>
                    <span className="bold">Data Extubação: </span>{formatDate(patient.data_extubacao)}
                </td>
                <td colSpan={4}>
                    <span className="bold">Data Reintubação: </span>{formatDate(patient.data_reintubacao)}
                </td>
                <td colSpan={3}>
                    <span className="bold">Data TQT: </span>{formatDate(patient.data_tqt)}
                </td>
                <td colSpan={3}>
                    <span className="bold">Nº TQT: </span>
                </td>
            </tr>

            {/* ================= GRADE DE DADOS ================= */}

            <tr style={{borderTop: '2px solid black'}}>
                <td colSpan={2} className="center bold bg-gray">DATA</td>
                {timeCols.map((_, i) => <td key={i} className="center bold">/</td>)}
            </tr>

            <tr>
                <td colSpan={2} className="label-col">Glasgow/Rass</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>

            <tr>
                <td colSpan={2} className="label-col" style={{height: '30px'}}>
                    SEDOANALGESIA<br/>
                    <span style={{fontSize: '7px', fontWeight: 'normal'}}>(DORM/MIDA; FNT/PRECE;<br/>MORFL, Neurobloqueador)</span>
                </td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>

            <tr>
                <td colSpan={2} className="label-col" style={{height: '30px'}}>
                    HEMODINAMICA<br/>
                    <span style={{fontSize: '7px', fontWeight: 'normal'}}>(NORA/VASO, TRIDIL/NIPRID,<br/>DOBUTA, AMIOD)</span>
                </td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>

            <tr>
                <td colSpan={2} className="label-col">Antibioticoterapia</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>

            {/* Seções Dinâmicas */}
            {renderSection('sinais_vitais', 'SINAIS VITAIS')}
            {renderSection('ventilatorio', 'NÍVEL DE SUPORTE VENTILATÓRIO')}
            {renderSection('desmame', 'DESMAME')}

            {/* Jarra - Item Fixo fora das categorias dinâmicas principais */}
            <tr>
                <td colSpan={2} className="label-col">Jarra abast./Calefator lig</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>

            {renderSection('hemograma', 'HEMOGRAMA')}
            {renderSection('gasometria', 'GASOMETRIA ARTERIAL')}

        </tbody>
      </table>
    </div>
  );
};

export default MonitoringSheet;
