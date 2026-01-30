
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
        if (data && data.length > 0) setSheetItems(data);
      } catch (err) { console.error(err); }
    };
    loadConfig();
  }, []);

  if (!patient) return null;

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '';
    return new Date(dateString).toLocaleDateString('pt-BR');
  };

  const timeCols = Array.from({ length: 18 });

  const renderSection = (category: string, title: string) => {
    const items = sheetItems.filter(i => i.category === category);
    if (items.length === 0) return null;
    return items.map((item, index) => (
      <tr key={index} className="data-row">
        {index === 0 && <td rowSpan={items.length} className="vertical-text">{title}</td>}
        <td className={`label-col ${item.label.includes('SpO2') ? 'bg-gray' : ''}`}>{item.label}</td>
        {timeCols.map((_, i) => <td key={i} className={item.label.includes('SpO2') ? 'bg-gray' : ''}></td>)}
      </tr>
    ));
  };

  return (
    <div className="monitoring-sheet-container">
      <style>{`
        @media print {
            @page { size: A4 landscape; margin: 3mm; }
            html, body { background: white !important; overflow: visible !important; }
            body * { visibility: hidden; }
            .monitoring-sheet-container, .monitoring-sheet-container * { visibility: visible; }
            .monitoring-sheet-container { position: fixed !important; top: 0; left: 0; width: 291mm !important; }
            .sheet-table { width: 100% !important; border-collapse: collapse; }
            .sheet-table th, .sheet-table td { padding: 1px !important; border: 1px solid #000 !important; }
            tr.data-row { height: 5.2mm !important; }
        }
        .monitoring-sheet-container { font-family: Arial, sans-serif; font-size: 8.5px; color: black; background: white; width: 100%; }
        .sheet-table { width: 100%; border-collapse: collapse; border: 2px solid black; table-layout: fixed; }
        .sheet-table td { border: 1px solid black; padding: 1px 2px; vertical-align: middle; }
        .vertical-text { writing-mode: vertical-rl; transform: rotate(180deg); text-align: center; width: 25px; background: #f0f0f0; font-weight: bold; }
        .label-col { font-weight: bold; font-size: 8px; }
        .bg-gray { background-color: #e0e0e0; }
        .bold { font-weight: bold; }
        .center { text-align: center; }
        .uppercase { text-transform: uppercase; }
      `}</style>

      <table className="sheet-table">
        <colgroup>
            <col style={{width: '25px'}} />
            <col style={{width: '95px'}} />
            {timeCols.map((_, i) => <col key={i} style={{width: 'auto'}} />)}
        </colgroup>
        <tbody>
            {/* CABEÇALHO OTIMIZADO */}
            <tr style={{height: '24px'}}>
                <td colSpan={14} className="bold" style={{fontSize: '11px'}}>
                    PACIENTE: <span className="uppercase">{patient.patient_name}</span>
                </td>
                <td colSpan={4} className="bold">Data Adm: {formatDate(patient.created_at)}</td>
                <td colSpan={2} className="center bg-gray bold">Posto {patient.posto} / Leito {patient.leito}</td>
            </tr>

            <tr style={{height: '16px'}}>
                <td colSpan={3} className="bold">DN: <span style={{fontWeight: 'normal'}}>{formatDate(patient.birth_date)}</span></td>
                <td colSpan={3} className="bold">IDADE: <span style={{fontWeight: 'normal'}}>{patient.age}</span></td>
                <td colSpan={2} className="bold">Altura: <span style={{fontWeight: 'normal'}}>{patient.height_cm}cm</span></td>
                <td colSpan={3} className="bold">Peso Predito: <span style={{color: 'red'}}>{patient.weight_kg}kg</span></td>
                <td colSpan={9} className="bold">
                    VC Ideal(mL): 
                    <span style={{fontWeight: 'normal', margin: '0 8px'}}>6ml: {patient.vc_ideal_6ml}</span>
                    <span style={{fontWeight: 'normal', margin: '0 8px'}}>7ml: {patient.vc_ideal_7ml}</span>
                    <span style={{fontWeight: 'normal', margin: '0 8px'}}>8ml: {patient.vc_ideal_8ml}</span>
                </td>
            </tr>

            <tr style={{height: '18px'}} className="bg-gray">
                <td colSpan={3} className="bold">TOT nº: {patient.tube_size || '—'} {patient.has_cuff ? '(c/ cuff)' : '(s/ cuff)'}</td>
                <td colSpan={3} className="bold">Rima TOT: {patient.rima_labial || '—'}cm</td>
                <td colSpan={14} className="bold">HD: <span style={{fontWeight: 'normal'}}>{patient.diagnostico}</span></td>
            </tr>

            {/* GRADE DE DADOS */}
            <tr><td colSpan={2} className="center bold bg-gray">DATA</td>{timeCols.map((_, i) => <td key={i} className="center bold">/</td>)}</tr>
            <tr className="data-row"><td colSpan={2} className="label-col">Glasgow/Rass</td>{timeCols.map((_, i) => <td key={i}></td>)}</tr>
            <tr className="data-row"><td colSpan={2} className="label-col">Sedoanalgesia/BNM</td>{timeCols.map((_, i) => <td key={i}></td>)}</tr>
            <tr className="data-row"><td colSpan={2} className="label-col">Hemodinâmica/DVA</td>{timeCols.map((_, i) => <td key={i}></td>)}</tr>
            
            {renderSection('sinais_vitais', 'SINAIS VITAIS')}
            {renderSection('ventilatorio', 'SUPORTE VENTILATÓRIO')}
            {renderSection('desmame', 'DESMAME')}
            {renderSection('hemograma', 'EXAMES')}
            {renderSection('gasometria', 'GASOMETRIA')}
        </tbody>
      </table>
    </div>
  );
};

export default MonitoringSheet;
