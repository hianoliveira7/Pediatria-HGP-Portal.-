
import React, { useState, useMemo } from 'react';

const HEIGHT_TO_WEIGHT_DATA = [
  { h: 45, w: 2.5 }, { h: 50, w: 3.4 }, { h: 55, w: 4.5 }, { h: 60, w: 5.5 },
  { h: 65, w: 7.0 }, { h: 70, w: 8.5 }, { h: 75, w: 9.5 }, { h: 80, w: 10.5 },
  { h: 85, w: 12.0 }, { h: 90, w: 13.0 }, { h: 95, w: 14.5 }, { h: 100, w: 16.0 },
  { h: 105, w: 17.5 }, { h: 110, w: 19.0 }, { h: 115, w: 21.0 }, { h: 120, w: 23.5 },
  { h: 125, w: 26.0 }, { h: 130, w: 29.0 }, { h: 135, w: 32.5 }, { h: 140, w: 36.5 },
  { h: 145, w: 41.0 }, { h: 150, w: 45.0 }, { h: 155, w: 50.0 }, { h: 160, w: 55.0 }
];

const getIdealWeight = (heightCm: number): number | null => {
  if (!heightCm || heightCm < 45 || heightCm > 180) return null;
  const sorted = [...HEIGHT_TO_WEIGHT_DATA].sort((a, b) => a.h - b.h);
  let lower = sorted[0];
  let upper = sorted[sorted.length - 1];
  for (let i = 0; i < sorted.length - 1; i++) {
    if (heightCm >= sorted[i].h && heightCm <= sorted[i + 1].h) {
      lower = sorted[i];
      upper = sorted[i + 1];
      break;
    }
  }
  if (lower.h === upper.h) return lower.w;
  const weight = lower.w + (heightCm - lower.h) * (upper.w - lower.w) / (upper.h - lower.h);
  return parseFloat(weight.toFixed(1));
};

const CalculatorsView: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [activeTab, setActiveTab] = useState<'gas' | 'mec' | 'des'>('gas');

  // Form States - Gasometria
  const [ph, setPh] = useState('');
  const [paco2, setPaco2] = useState('');
  const [hco3, setHco3] = useState('');
  const [pao2, setPao2] = useState('');
  const [fio2, setFio2] = useState('');
  const [paco2Desejado, setPaco2Desejado] = useState('40');
  const [veAtual, setVeAtual] = useState('');

  // Form States - Mecânica
  const [pPlato, setPPlato] = useState('');
  const [pPico, setPPico] = useState('');
  const [vCorrente, setVCorrente] = useState('');
  const [peep, setPeep] = useState('5');
  const [fluxo, setFluxo] = useState('60');
  const [frMec, setFrMec] = useState('');
  const [altura, setAltura] = useState('');

  // Form States - Desmame
  const [pimax, setPimax] = useState('');
  const [cvital, setCvital] = useState('');
  const [frEsp, setFrEsp] = useState('');
  const [vtEsp, setVtEsp] = useState('');
  
  // Checklists Desmame
  const [checks, setChecks] = useState<Record<string, boolean>>({});

  const toggleCheck = (id: string) => setChecks(prev => ({ ...prev, [id]: !prev[id] }));

  // Cálculos de Gasometria
  const gasResults = useMemo(() => {
    const p = parseFloat(ph);
    const co2 = parseFloat(paco2);
    const fi = parseFloat(fio2) / 100;
    const po2 = parseFloat(pao2);
    const ve = parseFloat(veAtual);
    const target = parseFloat(paco2Desejado);

    if (isNaN(p) || isNaN(co2)) return null;

    let disturbio = "Normal";
    if (p < 7.35) disturbio = co2 > 45 ? "Acidose Respiratória" : "Acidose Metabólica";
    else if (p > 7.45) disturbio = co2 < 35 ? "Alcalose Respiratória" : "Alcalose Metabólica";

    return {
      disturbio,
      pf: fi > 0 ? Math.round(po2 / fi) : null,
      veDesejado: (ve > 0 && target > 0) ? (ve * co2 / target).toFixed(1) : null,
      gap: fi > 0 ? Math.round((fi * 713) - co2 - po2) : null 
    };
  }, [ph, paco2, pao2, fio2, veAtual, paco2Desejado]);

  // Cálculos de Mecânica
  const mecResults = useMemo(() => {
    const plato = parseFloat(pPlato);
    const pico = parseFloat(pPico);
    const vt = parseFloat(vCorrente);
    const p = parseFloat(peep);
    const fl = parseFloat(fluxo) / 60; 
    const h = parseFloat(altura);

    const weight = getIdealWeight(h);
    
    const res: any = { weight };

    if (!isNaN(plato) && !isNaN(vt)) {
      res.compl = (vt / (plato - p)).toFixed(1);
      res.dp = plato - p;
    }
    if (!isNaN(pico) && !isNaN(plato) && fl > 0) {
      res.resist = ((pico - plato) / fl).toFixed(1);
    }
    if (weight) {
      res.ml6 = Math.round(weight * 6);
      res.ml8 = Math.round(weight * 8);
      res.atualMlKg = vt > 0 ? (vt / weight).toFixed(1) : null;
    }

    return res;
  }, [pPlato, pPico, vCorrente, peep, fluxo, altura]);

  // Cálculos de Desmame
  const desResults = useMemo(() => {
    const fr = parseFloat(frEsp);
    const vt = parseFloat(vtEsp) / 1000; 
    
    return {
      tobin: (fr > 0 && vt > 0) ? Math.round(fr / vt) : null
    };
  }, [frEsp, vtEsp]);

  return (
    <div className="flex flex-col h-full animate-fadeIn pb-20 font-sans">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <button onClick={onBack} className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-indigo-600 transition-all shadow-sm">
          <i className="fas fa-arrow-left"></i>
        </button>
        <div>
          <h2 className="text-3xl font-display font-bold text-slate-800 dark:text-white leading-none uppercase">Calculadora Clínica</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-widest mt-2">Suporte à decisão • Fisioterapia Pediátrica</p>
        </div>
      </div>

      {/* Tab Selector */}
      <div className="flex bg-slate-200 dark:bg-slate-800 p-1.5 rounded-3xl mb-8 w-fit mx-auto shadow-inner">
        {[
          { id: 'gas', label: 'Gasometria', icon: '🧪' },
          { id: 'mec', label: 'Mecânica', icon: '💨' },
          { id: 'des', label: 'Desmame', icon: '🔄' }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-8 py-3 rounded-2xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 ${activeTab === tab.id ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'}`}
          >
            <span>{tab.icon}</span> {tab.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-6xl mx-auto w-full">
        
        {/* INPUTS PANEL */}
        <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 shadow-sm space-y-6">
          <h3 className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-[0.2em] mb-4">Parâmetros de Entrada</h3>
          
          {activeTab === 'gas' && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">pH</label>
                <input type="number" step="0.01" value={ph} onChange={e => setPh(e.target.value)} placeholder="7.40" className="w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl font-bold border-none outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100" />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">PaCO₂ (mmHg)</label>
                <input type="number" value={paco2} onChange={e => setPaco2(e.target.value)} placeholder="40" className="w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl font-bold border-none outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100" />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">HCO₃ (mEq/L)</label>
                <input type="number" value={hco3} onChange={e => setHco3(e.target.value)} placeholder="24" className="w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl font-bold border-none outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100" />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">PaO₂ (mmHg)</label>
                <input type="number" value={pao2} onChange={e => setPao2(e.target.value)} placeholder="90" className="w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl font-bold border-none outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100" />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">FiO₂ (%)</label>
                <input type="number" value={fio2} onChange={e => setFio2(e.target.value)} placeholder="40" className="w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl font-bold border-none outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100" />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">V. Minuto Atual (L/min)</label>
                <input type="number" value={veAtual} onChange={e => setVeAtual(e.target.value)} placeholder="6.0" className="w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl font-bold border-none outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100" />
              </div>
              <div className="col-span-2 space-y-1">
                <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">PaCO₂ Alvo (mmHg)</label>
                <input type="number" value={paco2Desejado} onChange={e => setPaco2Desejado(e.target.value)} className="w-full p-4 bg-indigo-50 dark:bg-indigo-900/40 rounded-2xl font-black text-indigo-600 dark:text-indigo-400 outline-none border-none" />
              </div>
            </div>
          )}

          {activeTab === 'mec' && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">P. Platô (cmH₂O)</label>
                <input type="number" value={pPlato} onChange={e => setPPlato(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl font-bold border-none outline-none text-slate-800 dark:text-slate-100" />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">P. Pico (cmH₂O)</label>
                <input type="number" value={pPico} onChange={e => setPPico(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl font-bold border-none outline-none text-slate-800 dark:text-slate-100" />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">V. Corrente (mL)</label>
                <input type="number" value={vCorrente} onChange={e => setVCorrente(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl font-bold border-none outline-none text-slate-800 dark:text-slate-100" />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">PEEP (cmH₂O)</label>
                <input type="number" value={peep} onChange={e => setPeep(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl font-bold border-none outline-none text-slate-800 dark:text-slate-100" />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">Fluxo (L/min)</label>
                <input type="number" value={fluxo} onChange={e => setFluxo(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl font-bold border-none outline-none text-slate-800 dark:text-slate-100" />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-indigo-600 dark:text-indigo-400 uppercase ml-1">Estatura (cm)</label>
                <input type="number" value={altura} onChange={e => setAltura(e.target.value)} className="w-full p-4 bg-indigo-50 dark:bg-indigo-900/40 rounded-2xl font-black text-indigo-600 dark:text-indigo-400 outline-none" />
              </div>
            </div>
          )}

          {activeTab === 'des' && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">PIMáx (cmH₂O)</label>
                <input type="number" value={pimax} onChange={e => setPimax(e.target.value)} placeholder="Ex: -30" className="w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl font-bold border-none outline-none text-slate-800 dark:text-slate-100" />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">C. Vital (mL)</label>
                <input type="number" value={cvital} onChange={e => setCvital(e.target.value)} placeholder="Ex: 1500" className="w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl font-bold border-none outline-none text-slate-800 dark:text-slate-100" />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">FR Espontânea</label>
                <input type="number" value={frEsp} onChange={e => setFrEsp(e.target.value)} placeholder="Ex: 25" className="w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl font-bold border-none outline-none text-slate-800 dark:text-slate-100" />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">VT Espontâneo (mL)</label>
                <input type="number" value={vtEsp} onChange={e => setVtEsp(e.target.value)} placeholder="Ex: 300" className="w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl font-bold border-none outline-none text-slate-800 dark:text-slate-100" />
              </div>
              <div className="col-span-2 pt-4">
                 <h4 className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-4">Checklist Pré-Extubação</h4>
                 <div className="space-y-2">
                    {[
                      'Causa da IR resolvida',
                      'Hemodinâmica estável',
                      'Consciência adequada (RASS -1 a 0)',
                      'Reflexo de tosse e deglutição',
                      'Secreção controlada'
                    ].map(item => (
                      <button 
                        key={item}
                        onClick={() => toggleCheck(item)}
                        className={`w-full p-3 rounded-xl border text-[10px] font-bold uppercase transition-all flex items-center gap-3 ${checks[item] ? 'bg-emerald-50 dark:bg-emerald-900/40 border-emerald-500 text-emerald-700 dark:text-emerald-300' : 'bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-transparent'}`}
                      >
                         <i className={`fas ${checks[item] ? 'fa-check-circle' : 'fa-circle'}`}></i>
                         {item}
                      </button>
                    ))}
                 </div>
              </div>
            </div>
          )}
        </div>

        {/* RESULTS PANEL */}
        <div className="space-y-6">
          <div className="bg-indigo-600 dark:bg-indigo-700 rounded-[2.5rem] p-10 text-white shadow-xl shadow-indigo-200 dark:shadow-none relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:scale-110 transition-transform"><i className="fas fa-microscope text-7xl"></i></div>
            <h3 className="text-xl font-display font-bold mb-8">Análise Clínica</h3>
            
            {activeTab === 'gas' && (gasResults ? (
               <div className="space-y-6 animate-fadeIn">
                  <div className="flex justify-between items-center border-b border-white/20 pb-4">
                    <span className="text-xs font-bold uppercase opacity-70">Distúrbio:</span>
                    <span className="text-xl font-black">{gasResults.disturbio}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-6">
                     <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl">
                        <p className="text-[10px] font-bold uppercase opacity-70 mb-1">Relação P/F</p>
                        <p className={`text-2xl font-black ${gasResults.pf && gasResults.pf < 200 ? 'text-amber-300' : 'text-white'}`}>{gasResults.pf || '--'}</p>
                     </div>
                     <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl">
                        <p className="text-[10px] font-bold uppercase opacity-70 mb-1">Gap Alvéolo-Arterial</p>
                        <p className="text-2xl font-black">{gasResults.gap || '--'}</p>
                     </div>
                  </div>
                  {gasResults.veDesejado && (
                    <div className="p-5 bg-white text-indigo-700 rounded-3xl border-l-8 border-indigo-400 shadow-lg">
                       <p className="text-[10px] font-black uppercase tracking-widest mb-1">Ajuste de Ventilação</p>
                       <p className="text-sm font-bold">Para PaCO₂ de {paco2Desejado}mmHg, ajuste o Volume Minuto para <span className="text-2xl font-black">{gasResults.veDesejado}</span> L/min.</p>
                    </div>
                  )}
               </div>
            ) : <p className="opacity-60 italic font-bold">Informe pH e PaCO₂ para análise...</p>)}

            {activeTab === 'mec' && (mecResults.compl || mecResults.resist ? (
               <div className="space-y-6 animate-fadeIn">
                  <div className="grid grid-cols-2 gap-6">
                     <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl">
                        <p className="text-[10px] font-bold uppercase opacity-70 mb-1">Complacência Estática</p>
                        <p className="text-2xl font-black">{mecResults.compl || '--'} <small className="text-[10px]">mL/cmH₂O</small></p>
                     </div>
                     <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl">
                        <p className="text-[10px] font-bold uppercase opacity-70 mb-1">Drive Pressure</p>
                        <p className={`text-2xl font-black ${mecResults.dp > 15 ? 'text-rose-300' : 'text-emerald-300'}`}>{mecResults.dp || '--'} <small className="text-[10px]">cmH₂O</small></p>
                     </div>
                     <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl col-span-2">
                        <p className="text-[10px] font-bold uppercase opacity-70 mb-1">Resistência Vias Aéreas</p>
                        <p className="text-2xl font-black">{mecResults.resist || '--'} <small className="text-[10px]">cmH₂O/L/s</small></p>
                     </div>
                  </div>
                  
                  {mecResults.weight && (
                    <div className="p-6 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-[2rem] shadow-lg border-l-8 border-cyan-400">
                        <div className="flex justify-between items-center mb-4">
                           <p className="text-[10px] font-black text-indigo-700 dark:text-indigo-400 uppercase tracking-widest">Alvos Protetores (P50)</p>
                           <span className="px-3 py-1 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 rounded-lg font-black text-[10px] uppercase">Predito: {mecResults.weight}kg</span>
                        </div>
                        <div className="grid grid-cols-3 gap-4 text-center">
                           <div><p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">6 mL/kg</p><p className="text-lg font-black text-indigo-600 dark:text-indigo-400">{mecResults.ml6}mL</p></div>
                           <div className="border-x border-slate-100 dark:border-slate-800"><p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">8 mL/kg</p><p className="text-lg font-black text-indigo-600 dark:text-indigo-400">{mecResults.ml8}mL</p></div>
                           <div><p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">Atual</p><p className={`text-lg font-black ${mecResults.atualMlKg > 8 ? 'text-rose-600' : 'text-emerald-600'}`}>{mecResults.atualMlKg || '--'} <small className="text-[8px]">ml/kg</small></p></div>
                        </div>
                    </div>
                  )}
               </div>
            ) : <p className="opacity-60 italic font-bold">Informe os parâmetros para cálculos mecânicos...</p>)}

            {activeTab === 'des' && (desResults.tobin ? (
               <div className="space-y-8 animate-fadeIn">
                  <div className="text-center p-8 bg-white/10 rounded-[2.5rem] border-2 border-white/20">
                     <p className="text-[10px] font-black uppercase tracking-widest opacity-70 mb-2">Índice de Tobin (f/VT)</p>
                     <h4 className="text-7xl font-display font-bold">{desResults.tobin}</h4>
                     <p className="mt-4 text-sm font-bold">
                        {desResults.tobin < 105 ? '✅ Preditor de Sucesso' : '❌ Alto Risco de Falha'}
                     </p>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                     <div className="p-4 bg-white/10 rounded-2xl">
                        <p className="text-[10px] font-bold uppercase opacity-70">PIMáx</p>
                        <p className="text-xl font-black">{pimax || '--'} cmH₂O</p>
                     </div>
                     <div className="p-4 bg-white/10 rounded-2xl">
                        <p className="text-[10px] font-bold uppercase opacity-70">C. Vital</p>
                        <p className="text-xl font-black">{cvital || '--'} mL</p>
                     </div>
                  </div>
               </div>
            ) : <p className="opacity-60 italic font-bold">Calcule o f/VT informando FR e Volume...</p>)}
          </div>

          <div className="bg-slate-900 text-white p-8 rounded-[2.5rem] shadow-sm">
             <div className="flex items-center gap-4 mb-4">
                <i className="fas fa-info-circle text-indigo-400"></i>
                <h4 className="text-xs font-black uppercase tracking-widest">Referência Bibliográfica</h4>
             </div>
             <p className="text-[11px] text-slate-400 leading-relaxed italic">
               {activeTab === 'gas' ? '"Acid-base balance: traditional approaches and Winter\'s formula for metabolic compensation."' : 
                activeTab === 'mec' ? '"ARDS Network (2000): Protective ventilation strategies in pediatric patients using Ideal Body Weight (P50)."' : 
                '"Yang & Tobin (1991): A prospective study of indexes predicting the outcome of trials of weaning from mechanical ventilation."'}
             </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CalculatorsView;
