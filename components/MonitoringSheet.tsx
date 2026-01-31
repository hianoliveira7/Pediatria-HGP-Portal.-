
import React, { useState, useEffect } from 'react';
import { fetchSheetConfig } from '../services/api';

interface Props {
  patient: any;
}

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

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('pt-BR', { timeZone: 'UTC' }); 
  };
  
  const formatAdmDate = (dateString: string | null) => {
      if (!dateString) return '';
      return new Date(dateString).toLocaleDateString('pt-BR');
  };

  const timeCols = Array.from({ length: 14 });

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
                margin: 2mm;
            }
            body {
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
            }
            .monitoring-sheet-container {
                width: 293mm !important;
                height: 206mm !important;
                margin: 0 !important;
                padding: 0 !important;
                background: white;
            }
            .sheet-table {
                width: 100% !important;
                height: 100% !important;
            }
            tr.data-row {
                height: 5.4mm !important;
            }
        }
        
        .monitoring-sheet-container {
            font-family: Arial, Helvetica, sans-serif;
            font-size: 8.5px;
            color: black;
            background: white;
            width: 1000px; /* Largura base para preview */
        }
        .sheet-table {
            width: 100%;
            border-collapse: collapse;
            border: 1.5px solid black;
            table-layout: fixed;
        }
        .sheet-table th, .sheet-table td {
            border: 1px solid black;
            padding: 1px 2px;
            vertical-align: middle;
            line-height: 1.1;
            overflow: hidden;
            white-space: nowrap;
        }
        tr.data-row {
            height: 22px; 
        }
        .bold { font-weight: bold; }
        .center { text-align: center; }
        .vertical-text {
            writing-mode: vertical-rl;
            transform: rotate(180deg);
            text-align: center;
            white-space: nowrap;
            width: 22px; 
            padding: 2px 0;
            background-color: #f0f0f0 !important;
            font-weight: bold;
            font-size: 7.5px;
        }
        .label-col {
            font-weight: bold;
            font-size: 8px;
            padding-left: 2px;
            white-space: normal;
        }
        .bg-gray { background-color: #e5e5e5 !important; }
        .text-red { color: red; }
        .uppercase { text-transform: uppercase; }
      `}</style>

      <table className="sheet-table">
        <colgroup>
            <col style={{width: '22px'}} />
            <col style={{width: '95px'}} />
            {timeCols.map((_, i) => <col key={i} style={{width: 'auto'}} />)}
        </colgroup>

        <tbody>
            {/* LINHA 1: PACIENTE / DATA ADM / LEITO */}
            <tr className="header-row" style={{height: '22px'}}>
                <td colSpan={10} style={{borderRight: 'none', fontSize: '10.5px', paddingLeft: '4px'}} className="bold">
                    PACIENTE: <span className="uppercase" style={{marginLeft: '5px'}}>{patient.patient_name}</span>
                </td>
                <td colSpan={3} className="bold" style={{fontSize: '8.5px', paddingLeft: '2px'}}>
                    Data Adm: {formatAdmDate(patient.created_at)}
                </td>
                <td colSpan={3} className="center bg-gray bold" style={{border: '1.5px solid black', fontSize: '8.5px', lineHeight: '1'}}>
                    LADO {patient.posto} <br/> LEITO: {patient.leito}
                </td>
            </tr>

            {/* LINHA 2: DN / IDADE / ALTURA / PESO / VC / ASP */}
            <tr className="header-row" style={{height: '14px'}}>
                <td colSpan={2} className="bold">
                    DN: <span style={{fontWeight: 'normal', marginLeft: '2px'}}>{formatDate(patient.birth_date)}</span>
                </td>
                <td colSpan={2} className="bold">
                    IDADE: <span style={{fontWeight: 'normal', marginLeft: '2px'}}>{patient.age}</span>
                </td>
                <td colSpan={2} className="bold">
                    Alt: <span style={{fontWeight: 'normal', marginLeft: '2px'}}>{patient.height_cm}cm</span>
                </td>
                <td colSpan={2} className="bold">
                    Peso Pred <span className="text-red" style={{border: '1px solid blue', padding: '0 2px', marginLeft: '2px', color: 'red'}}>{patient.peso_ideal_estimado}</span>
                </td>
                <td colSpan={5} className="bold">
                    VC Ideal(ml/kg): 
                    <span style={{fontWeight: 'normal', margin: '0 4px'}}>{patient.vc_ideal_6ml}</span>
                    <span style={{fontWeight: 'normal', margin: '0 4px'}}>{patient.vc_ideal_7ml}</span>
                    <span style={{fontWeight: 'normal', margin: '0 0 0 4px'}}>{patient.vc_ideal_8ml}</span>
                </td>
                <td colSpan={3} className="bold">
                    Asp. Traq <span style={{fontWeight: 'normal', marginLeft: '2px'}}>__/__/____</span>
                </td>
            </tr>

            {/* LINHA 3: HD */}
            <tr className="header-row" style={{height: '14px'}}>
                <td colSpan={16} className="bold">
                    HD: <span style={{fontWeight: 'normal', marginLeft: '5px'}}>{patient.diagnostico}</span>
                </td>
            </tr>

            {/* LINHA 4: TUBOS E DATAS */}
            <tr className="bg-gray header-row" style={{height: '18px', fontSize: '8px'}}>
                <td colSpan={2}>
                    <span className="bold">Data TOT: </span>{formatDate(patient.data_intubacao)}
                </td>
                <td colSpan={3}>
                    <span className="bold">Nº TOT: </span>{patient.ett_number} | <span className="bold">Cuff: </span>{patient.has_cuff === true ? 'S' : patient.has_cuff === false ? 'N' : ''}
                </td>
                <td colSpan={2}>
                    <span className="bold">Nº RL: </span>{patient.rima_labial}
                </td>
                <td colSpan={2}>
                    <span className="bold">Extub: </span>{formatDate(patient.data_extubacao)}
                </td>
                <td colSpan={2}>
                    <span className="bold">Reint: </span>{formatDate(patient.data_reintubacao)}
                </td>
                <td colSpan={2}>
                    <span className="bold">TQT: </span>{formatDate(patient.data_tqt)}
                </td>
                <td colSpan={3}>
                    <span className="bold">Nº TQT: </span>
                </td>
            </tr>

            {/* LINHAS DE MONITORIZAÇÃO */}
            <tr style={{borderTop: '1.5px solid black'}}>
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
                    <span style={{fontSize: '6.5px', fontWeight: 'normal'}}>(MIDA/FNT/MORF/BLOQ)</span>
                </td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>

            <tr className="data-row">
                <td colSpan={2} className="label-col" style={{lineHeight: '1.1'}}>
                    HEMODINAMICA<br/>
                    <span style={{fontSize: '6.5px', fontWeight: 'normal'}}>(NORA/VASO/DOBU/AMIO)</span>
                </td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>

            <tr className="data-row">
                <td colSpan={2} className="label-col">Antibioticoterapia</td>
                {timeCols.map((_, i) => <td key={i}></td>)}
            </tr>

            {renderSection('sinais_vitais', 'SINAIS VITAIS')}
            {renderSection('ventilatorio', 'SUPORTE VENTILATÓRIO')}
            {renderSection('desmame', 'DESMAME')}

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
