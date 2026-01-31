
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
  // Distribuição Row 4: DataTOT(3)+NoTOT(3)+NoRL(2)+Extub(3)+Reint(3)+DataTQT(3)+NoTQT(0) -> Ajustado para 20

  const renderSection = (category: string, title: string) => {
    const items = sheetItems.filter(i => i.category === category);
    if (items.length === 0) return null;

    return items.map((item, index) => (
      <tr key={index} className="data-row">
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
    <div className="monitoring-sheet-container">
      <style>{`
        @media print {
            @page { 
                size: A4 landscape; 
                margin: 3mm; /* Margem mínima para maximizar área */
            }
            
            /* RESET NUCLEAR: Garante que nada corte o conteúdo */
            html, body, #root, #root > div, main {
                height: auto !important;
                width: auto !important;
                margin: 0 !important;
                padding: 0 !important;
                overflow: visible !important;
                background: white !important;
            }

            /* Esconde toda a interface da aplicação */
            body * {
                visibility: hidden;
            }

            /* Mostra apenas o container da ficha e seus filhos */
            .monitoring-sheet-container, 
            .monitoring-sheet-container * {
                visibility: visible;
            }

            /* Posiciona a ficha para ocupar toda a folha */
            .monitoring-sheet-container {
                position: fixed !important;
                top: 0;
                left: 0;
                width: 291mm !important; /* Largura total A4 paisagem */
                min-height: 204mm !important;
                background: white;
                z-index: 99999;
                margin: 0 !important;
            }

            .sheet-table {
                width: 100% !important;
                border-collapse: collapse;
            }

            .sheet-table th, .sheet-table td {
                padding: 0px 1px !important;
                border: 1px solid #000 !important;
                line-height: 0.9 !important; /* Linha bem compacta para o texto caber */
            }

            /* Altura otimizada para escrita manual (Aprox 5.2mm) */
            tr.data-row {
                height: 5.2mm !important;
            }
            
            /* Compacta o cabeçalho ao máximo para sobrar espaço */
            tr.header-row {
                height: auto !important;
            }
            
            .no-print { display: none !important; }
        }
        
        /* Estilos de Tela (Preview) */
        .monitoring-sheet-container {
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
            line-height: 1;
            overflow: hidden;
            white-space: nowrap;
        }

        /* Altura visual na tela */
        tr.data-row {
            height: 24px; 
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
            width: 25px; 
            padding: 2px 0;
            background-color: #f0f0f0;
            font-weight: bold;
            font-size: 8px;
        }

        .label-col {
            font-weight: bold;
            font-size: 8.5px;
            padding-left: 2px;
            white-space: normal;
        }

        .bg-gray { background-color: #e0e0e0; }
        .text-red { color: red; }
      `}</style>

      <table className="sheet-table">
        <colgroup>
            <col style={{width: '25px'}} /> {/* Vertical Header - Estreito */}
            <col style={{width: '90px'}} /> {/* Labels - Largura reduzida */}
            {timeCols.map((_, i) => <col key={i} style={{width: 'auto'}} />)} {/* Data Columns */}
        </colgroup>

        <tbody>
            {/* ================= CABEÇALHO ================= */}
            
            <tr className="header-row" style={{height: '24px'}}>
                <td colSpan={14} style={{borderRight: 'none', fontSize: '11px', paddingLeft: '4px'}} className="bold">
                    PACIENTE: <span className="uppercase" style={{marginLeft: '5px'}}>{patient.patient_name}</span>
                </td>
                <td colSpan={4} className="bold" style={{fontSize: '9px', paddingLeft: '2px'}}>
                    Data Adm: {formatAdmDate(patient.created_at)}
                </td>
                <td colSpan={2} className="center bg-gray bold" style={{border: '2px solid black', fontSize: '9px', lineHeight: '1'}}>
                    LADO {patient.posto} <br/> LEITO: {patient.leito}
                </td>
            </tr>

            <tr className="header-row" style={{height: '14px'}}>
                <td colSpan={2} className="bold">
                    DN: <span style={{fontWeight: 'normal', marginLeft: '2px'}}>__/__/____</span>
                </td>
                <td colSpan={2} className="bold">
                    IDADE: <span style={{fontWeight: 'normal', marginLeft: '2px'}}>{patient.age}</span>
                </td>
                <td colSpan={2} className="bold">
                    Altura: <span style={{fontWeight: 'normal', marginLeft: '2px'}}>{patient.height_cm}</span>
                </td>
                <td colSpan={3} className="bold">
                    Peso Predito <span className="text-red" style={{border: '1px solid blue', padding: '0 2px', marginLeft: '2px', color: 'red'}}>{patient.peso_ideal_estimado}</span>
                </td>
                <td colSpan={7} className="bold">
                    VC Ideal(ml/kg): 
                    <span style={{fontWeight: 'normal', margin: '0 6px'}}>{patient.vc_ideal_6ml}</span>
                    <span style={{fontWeight: 'normal', margin: '0 6px'}}>{patient.vc_ideal_7ml}</span>
                    <span style={{fontWeight: 'normal', margin: '0 0 0 6px'}}>{patient.vc_ideal_8ml}</span>
                </td>
                <td colSpan={4} className="bold">
                    Asp. Traqueal <span style={{fontWeight: 'normal', marginLeft: '2px'}}>__/__/____</span>
                </td>
            </tr>

            <tr className="header-row" style={{height: '14px'}}>
                <td colSpan={20} className="bold">
                    HD: <span style={{fontWeight: 'normal', marginLeft: '5px'}}>{patient.diagnostico}</span>
                </td>
            </tr>

            <tr className="bg-gray header-row" style={{height: '18px', fontSize: '8.5px'}}>
                <td colSpan={3}>
                    <span className="bold">Data TOT: </span>{formatDate(patient.data_intubacao)}
                </td>
                <td colSpan={3}>
                    <span className="bold">Nº TOT: </span>{patient.ett_number} | <span className="bold">CUFF: </span>{patient.has_cuff === true ? 'SIM' : patient.has_cuff === false ? 'NÃO' : ''}
                </td>
                <td colSpan={2}>
                    <span className="bold">Nº RL: </span>{patient.rima_labial}
                </td>
                <td colSpan={3}>
                    <span className="bold">Data Extub: </span>{formatDate(patient.data_extubacao)}
                </td>
                <td colSpan={3}>
                    <span className="bold">Data Reintub: </span>{formatDate(patient.data_reintubacao)}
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

            <tr className="data-row">
                <td colSpan={2} className="label-col">Glasgow/Rass</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>

            <tr className="data-row">
                <td colSpan={2} className="label-col" style={{lineHeight: '1.1'}}>
                    SEDOANALGESIA<br/>
                    <span style={{fontSize: '7px', fontWeight: 'normal'}}>(DORM/MIDA; FNT/PRECE;<br/>MORFL, Neurobloqueador)</span>
                </td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>

            <tr className="data-row">
                <td colSpan={2} className="label-col" style={{lineHeight: '1.1'}}>
                    HEMODINAMICA<br/>
                    <span style={{fontSize: '7px', fontWeight: 'normal'}}>(NORA/VASO, TRIDIL/NIPRID,<br/>DOBUTA, AMIOD)</span>
                </td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>

            <tr className="data-row">
                <td colSpan={2} className="label-col">Antibioticoterapia</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>

            {/* Seções Dinâmicas */}
            {renderSection('sinais_vitais', 'SINAIS VITAIS')}
            {renderSection('ventilatorio', 'NÍVEL DE SUPORTE VENTILATÓRIO')}
            {renderSection('desmame', 'DESMAME')}

            {/* Jarra - Item Fixo */}
            <tr className="data-row">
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
