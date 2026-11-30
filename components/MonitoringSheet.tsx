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
  { category: 'ventilatorio', label: 'Ppico - Pplatô' },

  { category: 'desmame', label: 'DP/ P01' },
  { category: 'desmame', label: 'Pmusc e D. POCC' },
  { category: 'desmame', label: 'O2 LT' },

  { category: 'hemograma', label: 'HB/HT' },
  { category: 'hemograma', label: 'LEUCOCITOS' },
  { category: 'hemograma', label: 'PLAQUETAS' },
  { category: 'hemograma', label: 'LACTATO/PCR' },
  { category: 'hemograma', label: 'CREA/URÉIA' },
  { category: 'hemograma', label: 'K+ / Na' },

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
      return new Date(dateString).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
  };

  const renderSection = (category: string, title: string, noVerticalTitle = false) => {
    const items = sheetItems.filter(i => i.category === category);
    if (items.length === 0) return null;

    const numCols = noVerticalTitle ? 7 : 14;

    return items.map((item, index) => {
      const isGrayField = (item.label.includes('FC') || item.label.includes('PA') || item.label.includes('SpO2'));
      const bgClass = isGrayField ? 'bg-gray-dark' : '';
      
      return (
        <tr key={index} className="data-row">
          {!noVerticalTitle ? (
            <>
              {index === 0 && (
                <td rowSpan={items.length} className={`vertical-text ${category === 'sinais_vitais' ? 'bg-gray-section' : ''}`}>{title}</td>
              )}
              <td className={`label-col ${bgClass}`}>
                 {item.label}
              </td>
            </>
          ) : (
            <td colSpan={2} className={`label-col ${bgClass}`}>
               {item.label}
            </td>
          )}
          {Array.from({ length: numCols }).map((_, i) => (
            <td key={i} colSpan={noVerticalTitle ? 2 : 1} className={bgClass}></td>
          ))}
        </tr>
      );
    });
  };

  return (
    <div className="monitoring-sheet-container">
      <style>{`
        .monitoring-sheet-container {
            font-family: Arial, Helvetica, sans-serif;
            font-size: 8px;
            color: black;
            background: white;
            width: 100%; 
            margin: 0 auto;
        }
        .sheet-table {
            width: 100%;
            border-collapse: collapse;
            border: 1.2px solid black;
            table-layout: fixed;
        }
        .sheet-table th, .sheet-table td {
            border: 1px solid black;
            padding: 0.5px 2px;
            vertical-align: middle;
            line-height: 1.0;
            overflow: hidden;
            white-space: nowrap;
        }
        tr.data-row {
            height: 17.2px; 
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
            background-color: #f0f0f0;
            font-weight: bold;
            font-size: 7.2px;
        }
        .label-col {
            font-weight: bold;
            font-size: 7.8px;
            padding-left: 2px;
            white-space: normal;
        }
        .bg-gray { background-color: #e5e5e5 !important; -webkit-print-color-adjust: exact !important; }
        .bg-gray-light { background-color: #f2f2f2 !important; -webkit-print-color-adjust: exact !important; }
        .bg-gray-dark { background-color: #d4d4d8 !important; -webkit-print-color-adjust: exact !important; }
        .bg-gray-section { background-color: #d1d1d1 !important; -webkit-print-color-adjust: exact !important; }
        .text-red { color: red; }
        .uppercase { text-transform: uppercase; }
        .patient-name-header { font-size: 13px !important; }
        
        @media print {
            @page {
                size: A4 landscape;
                margin: 5mm;
            }
            .monitoring-sheet-container {
                width: 100%;
                margin: 0;
            }
            .sheet-table {
                page-break-inside: auto;
            }
            tr {
                page-break-inside: avoid;
                page-break-after: auto;
            }
        }
      `}</style>

      <table className="sheet-table">
        <colgroup>
            <col style={{width: '22px'}} />
            <col style={{width: '95px'}} />
            {Array.from({ length: 14 }).map((_, i) => <col key={i} style={{width: 'auto'}} />)}
        </colgroup>

        <tbody>
            <tr className="header-row" style={{height: '24px'}}>
                <td colSpan={12} style={{borderRight: 'none', paddingLeft: '6px'}} className="bold patient-name-header">
                    PACIENTE: <span className="uppercase" style={{marginLeft: '8px'}}>{patient.patient_name}</span>
                </td>
                <td colSpan={2} className="bold" style={{fontSize: '9px', paddingLeft: '4px'}}>
                    Adm: {formatAdmDate(patient.created_at)}
                </td>
                <td colSpan={2} className="center bg-gray bold" style={{border: '1.5px solid black', fontSize: '9px', lineHeight: '1.1'}}>
                    LADO {patient.posto} <br/> LEITO: {patient.leito}
                </td>
            </tr>

            <tr className="header-row" style={{height: '16px'}}>
                <td colSpan={2} className="bold">DN: <span style={{fontWeight: 'normal'}}>{formatDate(patient.birth_date)}</span></td>
                <td colSpan={2} className="bold">IDADE: <span style={{fontWeight: 'normal'}}>{patient.age}</span></td>
                <td colSpan={2} className="bold">Alt: <span style={{fontWeight: 'normal'}}>{patient.height_cm}cm</span></td>
                <td colSpan={2} className="bold">Peso Pr. <span className="text-red" style={{border: '1px solid blue', padding: '0 3px'}}>{patient.peso_ideal_estimado}</span></td>
                <td colSpan={4} className="bold">VC Ideal: <span style={{fontWeight: 'normal'}}>{patient.vc_ideal_6ml} | {patient.vc_ideal_7ml} | {patient.vc_ideal_8ml}</span></td>
                <td colSpan={4} className="bold">Asp. Traq __/__</td>
            </tr>

            <tr className="header-row" style={{height: '16px'}}>
                <td colSpan={16} className="bold">HD: <span style={{fontWeight: 'normal', marginLeft: '8px'}}>{patient.diagnostico}</span></td>
            </tr>

            <tr className="bg-gray header-row" style={{height: '20px'}}>
                <td colSpan={2}><span className="bold">TOT: </span>{formatDate(patient.data_intubacao)}</td>
                <td colSpan={2}><span className="bold">Nº: </span>{patient.ett_number} | {patient.has_cuff ? 'C' : 'S'}</td>
                <td colSpan={2}><span className="bold">RL: </span>{patient.rima_labial}</td>
                <td colSpan={2}><span className="bold">Ext: </span>{formatDate(patient.data_extubacao)}</td>
                <td colSpan={2}><span className="bold">Rei: </span>{formatDate(patient.data_reintubacao)}</td>
                <td colSpan={2}><span className="bold">TQT: </span>{formatDate(patient.data_tqt)}</td>
                <td colSpan={4} className="bold">Nº TQT:</td>
            </tr>

            <tr style={{borderTop: '1.5px solid black', height: '18px'}}>
                <td colSpan={2} className="center bold bg-gray">DATA</td>
                {Array.from({ length: 7 }).map((_, i) => <td key={i} colSpan={2} className="center bold" style={{fontSize: '11px'}}>/</td>)}
            </tr>

            <tr className="data-row">
                <td colSpan={2} className="label-col">TURNO</td>
                {Array.from({ length: 14 }).map((_, i) => <td key={i}></td>)}
            </tr>

            <tr className="data-row">
                <td colSpan={2} className="label-col">Glasgow/Rass</td>
                {Array.from({ length: 14 }).map((_, i) => <td key={i}></td>)}
            </tr>

            <tr className="data-row" style={{height: '34.4px'}}>
                <td colSpan={2} className="label-col">SEDOANALGESIA<br/><small style={{fontWeight: 'normal'}}>(MIDA/FNT/MORF/BLOQ)</small></td>
                {Array.from({ length: 14 }).map((_, i) => <td key={i}></td>)}
            </tr>

            <tr className="data-row" style={{height: '34.4px'}}>
                <td colSpan={2} className="label-col">HEMODINAMICA<br/><small style={{fontWeight: 'normal'}}>(NORA/VASO/DOBU/AMIO)</small></td>
                {Array.from({ length: 14 }).map((_, i) => <td key={i}></td>)}
            </tr>

            {renderSection('sinais_vitais', 'SINAIS VITAIS')}
            {renderSection('ventilatorio', 'SUPORTE VENTILATÓRIO')}
            {renderSection('desmame', 'DESMAME')}

            {renderSection('hemograma', 'HEMOGRAMA', true)}
            {renderSection('gasometria', 'GASOMETRIA ARTERIAL')}
        </tbody>
      </table>
    </div>
  );
};

export default MonitoringSheet;