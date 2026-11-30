import React, { useState, useMemo, useEffect } from 'react';
import { fetchAdmissions } from '../services/api';

const HEIGHT_TO_WEIGHT_DATA = [
  { h: 45, w: 2.5 }, { h: 50, w: 3.4 }, { h: 55, w: 4.5 }, { h: 60, w: 5.5 },
  { h: 65, w: 7.0 }, { h: 70, w: 8.5 }, { h: 75, w: 9.5 }, { h: 80, w: 10.5 },
  { h: 85, w: 12.0 }, { h: 90, w: 13.0 }, { h: 95, w: 14.5 }, { h: 100, w: 16.0 },
  { h: 105, w: 17.5 }, { h: 110, w: 19.0 }, { h: 115, w: 21.0 }, { h: 120, w: 23.5 },
  { h: 125, w: 26.0 }, { h: 130, w: 29.0 }, { h: 135, w: 32.5 }, { h: 140, w: 36.5 },
  { h: 145, w: 41.0 }, { h: 150, w: 45.0 }, { h: 155, w: 50.0 }, { h: 160, w: 55.0 }
];

const getIdealWeight = (heightCm: number, gender: 'M' | 'F'): number | null => {
  if (!heightCm || heightCm < 45) return null;
  if (heightCm <= 160) {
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
  }
  const baseWeight = gender === 'M' ? 50 : 45.5;
  const weight = baseWeight + 0.91 * (heightCm - 152.4);
  return parseFloat(weight.toFixed(1));
};

const getAgeYears = (birthDateStr: string | null, ageStr?: string): number => {
  if (birthDateStr) {
    const birth = new Date(birthDateStr);
    const today = new Date();
    let years = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
      years--;
    }
    return years >= 0 ? years : 5;
  }
  if (ageStr) {
    const match = ageStr.match(/^(\d+)a/);
    if (match) return parseInt(match[1]);
  }
  return 5;
};

const CalculatorsView: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [activeTab, setActiveTab] = useState<'gas' | 'mec' | 'des'>('gas');

  // Gasometria
  const [ph, setPh] = useState('');
  const [paco2, setPaco2] = useState('');
  const [hco3, setHco3] = useState('');
  const [pao2, setPao2] = useState('');
  const [fio2, setFio2] = useState('');
  const [paco2Desejado, setPaco2Desejado] = useState('40');
  const [veAtual, setVeAtual] = useState('');
  const [frAtualGas, setFrAtualGas] = useState('');
  const [vcAtualGas, setVcAtualGas] = useState('');

  const handleFrGasChange = (val: string) => {
    setFrAtualGas(val);
    const fr = parseFloat(val);
    const vc = parseFloat(vcAtualGas);
    if (!isNaN(fr) && !isNaN(vc)) {
      setVeAtual(((fr * vc) / 1000).toFixed(1));
    }
  };

  const handleVcGasChange = (val: string) => {
    setVcAtualGas(val);
    const fr = parseFloat(frAtualGas);
    const vc = parseFloat(val);
    if (!isNaN(fr) && !isNaN(vc)) {
      setVeAtual(((fr * vc) / 1000).toFixed(1));
    }
  };

  // Mecânica
  const [pPlato, setPPlato] = useState('');
  const [pPico, setPPico] = useState('');
  const [vCorrente, setVCorrente] = useState('');
  const [peep, setPeep] = useState('5');
  const [fluxo, setFluxo] = useState('60');
  const [frMec, setFrMec] = useState('20');
  const [tInsp, setTInsp] = useState('0.8');
  const [altura, setAltura] = useState('');
  const [genero, setGenero] = useState<'M' | 'F'>('M');

  // Desmame
  const [frEsp, setFrEsp] = useState('');
  const [vtEsp, setVtEsp] = useState('');
  const [pimax, setPimax] = useState('');
  const [p01, setP01] = useState('');
  const [cv, setCv] = useState('');

  // Busca e Integração de Paciente
  const [selectedPatient, setSelectedPatient] = useState<any | null>(null);
  const [patients, setPatients] = useState<any[]>([]);
  const [isLoadingPatients, setIsLoadingPatients] = useState(false);
  const [searchQueryPatients, setSearchQueryPatients] = useState('');
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);

  useEffect(() => {
    const loadPatients = async () => {
      try {
        setIsLoadingPatients(true);
        const data = await fetchAdmissions(undefined, undefined, true);
        setPatients(data || []);
      } catch (err) {
        console.error('Error fetching patients for calculator:', err);
      } finally {
        setIsLoadingPatients(false);
      }
    };
    loadPatients();
  }, []);

  const filteredPatients = useMemo(() => {
    if (!searchQueryPatients.trim()) return patients;
    const query = searchQueryPatients.toLowerCase();
    return patients.filter(p =>
      p.patient_name?.toLowerCase().includes(query) ||
      p.posto?.toLowerCase().includes(query) ||
      String(p.leito || '').toLowerCase().includes(query)
    );
  }, [patients, searchQueryPatients]);

  const handleSelectPatient = (patient: any) => {
    setSelectedPatient(patient);

    if (patient.height_cm) {
      setAltura(String(patient.height_cm));
    }
    if (patient.gender) {
      setGenero(patient.gender === 'F' ? 'F' : 'M');
    }
    if (patient.vc_ideal_6ml) {
      setVCorrente(String(patient.vc_ideal_6ml));
    }

    setIsSearchModalOpen(false);
  };

  const handleClearPatient = () => {
    setSelectedPatient(null);
  };

  const gasResults = useMemo(() => {
    const p = parseFloat(ph);
    const co2 = parseFloat(paco2);
    const h = parseFloat(hco3);
    const fi = parseFloat(fio2) / 100;
    const po2 = parseFloat(pao2);
    const ve = parseFloat(veAtual);
    const target = parseFloat(paco2Desejado);
    const frGas = parseFloat(frAtualGas);
    const vcGas = parseFloat(vcAtualGas);

    if (isNaN(p) || isNaN(co2)) return null;

    let disturbio = 'Normal';
    let analise = '';

    const isPhAcid = p < 7.35;
    const isPhAlkaline = p > 7.45;
    const isCo2Acid = !isNaN(co2) && co2 > 45;
    const isCo2Alkaline = !isNaN(co2) && co2 < 35;
    const isCo2Normal = !isNaN(co2) && !isCo2Acid && !isCo2Alkaline;
    const isHco3Acid = !isNaN(h) && h < 22;
    const isHco3Alkaline = !isNaN(h) && h > 26;
    const isHco3Normal = !isNaN(h) && !isHco3Acid && !isHco3Alkaline;

    if (isPhAcid) {
      if (isCo2Acid && isHco3Acid) {
        disturbio = 'Acidose Mista';
        analise = 'Acidose com componentes respiratório (PaCO₂ elevado) e metabólico (HCO₃⁻ baixo) associados. Indica gravidade e necessidade de suporte clínico imediato.';
      } else if (isCo2Acid) {
        disturbio = 'Acidose Respiratória';
        if (isNaN(h)) {
          analise = 'Acúmulo de PaCO₂ indicando hipoventilação alveolar. Insira o valor do HCO₃⁻ para avaliar cronicidade e compensação renal.';
        } else {
          const hAgudo = 24 + ((co2 - 40) / 10);
          const hCronico = 24 + (3.5 * (co2 - 40) / 10);
          if (Math.abs(h - hAgudo) <= 2) {
            analise = 'Provável Acidose Respiratória Aguda. Bicarbonato condizente com compensação aguda imediata.';
          } else if (Math.abs(h - hCronico) <= 2) {
            analise = 'Provável Acidose Respiratória Crônica. Elevação de bicarbonato por retenção renal compensatória estabelecida.';
          } else if (h > hCronico + 2) {
            analise = 'Acidose Respiratória associada a Alcalose Metabólica (bicarbonato acima da compensação esperada).';
          } else if (h < hAgudo - 2) {
            analise = 'Acidose Respiratória associada a Acidose Metabólica (bicarbonato abaixo da compensação esperada).';
          } else {
            analise = 'Acidose Respiratória em fase de compensação metabólica renal progressiva.';
          }
        }
      } else if (isHco3Acid || isNaN(h)) {
        disturbio = 'Acidose Metabólica';
        if (isNaN(h)) {
          analise = 'Acidemia com PaCO₂ normal ou baixo. Insira HCO₃⁻ para quantificar a compensação pela fórmula de Winter.';
        } else {
          const pco2Esp = (1.5 * h) + 8;
          if (co2 > pco2Esp + 2) {
            analise = 'Acidose Metabólica associada a Acidose Respiratória (compensação respiratória inadequada com retenção secundária de CO₂).';
          } else if (co2 < pco2Esp - 2) {
            analise = 'Acidose Metabólica associada a Alcalose Respiratória (hiperventilação alveolar excessiva com PaCO₂ abaixo do esperado).';
          } else {
            analise = `Acidose Metabólica Pura com compensação respiratória adequada (PaCO₂ condizente com o esperado de ${pco2Esp.toFixed(1)} mmHg).`;
          }
        }
      } else {
        disturbio = 'Acidemia Leve / Limítrofe';
        analise = 'pH arterial reduzido com variáveis gasométricas discretas. Avaliar eletrólitos e quadro clínico completo.';
      }
    } else if (isPhAlkaline) {
      if (isCo2Alkaline && isHco3Alkaline) {
        disturbio = 'Alcalose Mista';
        analise = 'Alcalose com componentes respiratório (PaCO₂ reduzido) e metabólico (HCO₃⁻ elevado) associados.';
      } else if (isCo2Alkaline) {
        disturbio = 'Alcalose Respiratória';
        if (isNaN(h)) {
          analise = 'Hiperventilação alveolar expressiva. Insira o valor de HCO₃⁻ para avaliar cronicidade e compensação renal.';
        } else {
          const hAgudo = 24 - (2 * (40 - co2) / 10);
          const hCronico = 24 - (5 * (40 - co2) / 10);
          if (Math.abs(h - hAgudo) <= 2) {
            analise = 'Provável Alcalose Respiratória Aguda. Queda discreta imediata do bicarbonato tamponante.';
          } else if (Math.abs(h - hCronico) <= 2) {
            analise = 'Provável Alcalose Respiratória Crônica. Redução do bicarbonato estabelecida por excreção renal compensatória.';
          } else if (h < hCronico - 2) {
            analise = 'Alcalose Respiratória associada a Acidose Metabólica (queda de bicarbonato maior que o esperado).';
          } else if (h > hAgudo + 2) {
            analise = 'Alcalose Respiratória associada a Alcalose Metabólica (bicarbonato acima do esperado).';
          } else {
            analise = 'Alcalose Respiratória em fase de compensação renal metabólica progressiva.';
          }
        }
      } else if (isHco3Alkaline || isNaN(h)) {
        disturbio = 'Alcalose Metabólica';
        if (isNaN(h)) {
          analise = 'Alcalemia com PaCO₂ normal ou elevado. Insira HCO₃⁻ para quantificar o excesso metabólico.';
        } else {
          const pco2Esp = (0.7 * h) + 20;
          if (co2 > pco2Esp + 5) {
            analise = 'Alcalose Metabólica associada a Acidose Respiratória (hipoventilação alveolar concomitante).';
          } else if (co2 < pco2Esp - 5) {
            analise = 'Alcalose Metabólica associada a Alcalose Respiratória (hiperventilação alveolar concorrente).';
          } else {
            analise = `Alcalose Metabólica Pura com compensação respiratória adequada (PaCO₂ esperado entre ${(pco2Esp - 5).toFixed(0)} e ${(pco2Esp + 5).toFixed(0)} mmHg).`;
          }
        }
      } else {
        disturbio = 'Alcalemia Leve / Limítrofe';
        analise = 'pH arterial ligeiramente elevado com variáveis gasométricas discretas.';
      }
    } else {
      if (isNaN(h)) {
        if (isCo2Acid) {
          disturbio = 'Acidose Respiratória (pH Compensado)';
          analise = 'Elevação de PaCO₂ com pH dentro da faixa normal. Insira HCO₃⁻ para confirmar compensação metabólica completa.';
        } else if (isCo2Alkaline) {
          disturbio = 'Alcalose Respiratória (pH Compensado)';
          analise = 'Redução de PaCO₂ com pH dentro da faixa normal. Insira HCO₃⁻ para confirmar compensação renal completa.';
        } else {
          disturbio = 'Gasometria Normal (pH e PaCO₂)';
          analise = 'pH e PaCO₂ dentro dos padrões normais basais. Insira o valor de HCO₃⁻ para confirmar equilíbrio ácido-base completo.';
        }
      } else {
        if (isCo2Normal && isHco3Normal) {
          disturbio = 'Gasometria Normal';
          analise = 'Equilíbrio ácido-base normal. Parâmetros basais (pH, PaCO₂ e HCO₃⁻) dentro da faixa fisiológica.';
        } else if (isCo2Acid && isHco3Alkaline) {
          if (p < 7.40) {
            disturbio = 'Acidose Respiratória Compensada';
            analise = 'Retenção crônica de PaCO₂ compensada por retenção renal de HCO₃⁻, mantendo o pH normal.';
          } else {
            disturbio = 'Alcalose Metabólica Compensada';
            analise = 'Alcalose metabólica primária compensada por retenção respiratória secundária de CO₂.';
          }
        } else if (isCo2Alkaline && isHco3Acid) {
          if (p < 7.40) {
            disturbio = 'Acidose Metabólica Compensada';
            analise = 'Acidose metabólica primária equilibrada por hiperventilação compensatória alveolar.';
          } else {
            disturbio = 'Alcalose Respiratória Compensada';
            analise = 'Alcalose respiratória compensada por eliminação renal metabólica de bicarbonato.';
          }
        } else if (isCo2Acid && isHco3Normal) {
          disturbio = 'Acidose Respiratória Leve';
          analise = 'Acúmulo discreto de PaCO₂ sem desviar o pH do intervalo normal.';
        } else if (isCo2Alkaline && isHco3Normal) {
          disturbio = 'Alcalose Respiratória Leve';
          analise = 'Hiperventilação sutil sem desviar o pH do intervalo normal.';
        } else if (isHco3Acid && isCo2Normal) {
          disturbio = 'Acidose Metabólica Leve';
          analise = 'Queda sutil de HCO₃⁻ sem desviar o pH do intervalo normal.';
        } else if (isHco3Alkaline && isCo2Normal) {
          disturbio = 'Alcalose Metabólica Leve';
          analise = 'Excesso leve de bicarbonato sem desviar o pH do intervalo normal.';
        } else {
          disturbio = 'Distúrbio Misto / Parcial';
          analise = 'Variações gasométricas combinadas presentes, mantendo o pH na faixa normal ou compensada.';
        }
      }
    }

    const winterVal = !isNaN(h) ? (1.5 * h) + 8 : null;
    const winterMin = winterVal ? (winterVal - 2).toFixed(1) : null;
    const winterMax = winterVal ? (winterVal + 2).toFixed(1) : null;
    const winterMid = winterVal ? winterVal.toFixed(1) : null;

    let winterInterpretacao = '';
    if (winterVal && !isNaN(co2)) {
      if (co2 > winterVal + 2) {
        winterInterpretacao = 'Acidose respiratória associada / compensação inadequada (PaCO₂ acima do esperado).';
      } else if (co2 < winterVal - 2) {
        winterInterpretacao = 'Alcalose respiratória associada (PaCO₂ abaixo do esperado).';
      } else {
        winterInterpretacao = 'Compensação respiratória adequada.';
      }
    }

    const frDesejada = (frGas > 0 && co2 > 0 && target > 0) ? Math.round((frGas * co2) / target) : null;
    const vcDesejado = (vcGas > 0 && co2 > 0 && target > 0) ? Math.round((vcGas * co2) / target) : null;

    let pao2EsperadaStr = null;
    if (selectedPatient) {
      const years = getAgeYears(selectedPatient.birth_date, selectedPatient.age);
      pao2EsperadaStr = (100 - 0.3 * years).toFixed(1);
    }

    return {
      disturbio,
      analise,
      pf: fi > 0 && !isNaN(po2) ? Math.round(po2 / fi) : null,
      veDesejado: (ve > 0 && target > 0) ? (ve * co2 / target).toFixed(1) : null,
      gap: fi > 0 && !isNaN(po2) ? Math.round((fi * 713) - co2 - po2) : null,
      winterMin,
      winterMax,
      winterMid,
      winterInterpretacao,
      frDesejada,
      vcDesejado,
      pao2EsperadaStr
    };
  }, [ph, paco2, hco3, pao2, fio2, veAtual, paco2Desejado, frAtualGas, vcAtualGas, selectedPatient]);

  const mecResults = useMemo(() => {
    const plato = parseFloat(pPlato);
    const pico = parseFloat(pPico);
    const vt = parseFloat(vCorrente);
    const p = parseFloat(peep);
    const fl = parseFloat(fluxo) / 60;
    const rr = parseFloat(frMec);
    const h = parseFloat(altura);
    const weight = getIdealWeight(h, genero);

    const res: any = { weight, isPediatricRange: h > 0 && h <= 160 };

    if (!isNaN(plato) && !isNaN(vt) && (plato - p) !== 0) {
      res.compl = (vt / (plato - p)).toFixed(1);
      res.dp = plato - p;
    }

    if (!isNaN(pico) && !isNaN(plato) && fl > 0) {
      res.resist = ((pico - plato) / fl).toFixed(1);
    }

    if (res.compl && res.resist) {
      res.tau = ((parseFloat(res.compl) / 1000) * parseFloat(res.resist)).toFixed(2);
      res.tExpMin = (3 * parseFloat(res.tau)).toFixed(2);
    }

    if (!isNaN(plato) && !isNaN(vt) && !isNaN(rr) && !isNaN(p)) {
      res.power = (0.098 * (vt / 1000) * rr * (plato - (p / 2))).toFixed(1);
    }

    if (weight) {
      res.ml6 = Math.round(weight * 6);
      res.ml8 = Math.round(weight * 8);
      res.atualMlKg = vt > 0 ? (vt / weight).toFixed(1) : null;
    }
    return res;
  }, [pPlato, pPico, vCorrente, peep, fluxo, frMec, altura, genero]);

  const desResults = useMemo(() => {
    const fr = parseFloat(frEsp);
    const vt = parseFloat(vtEsp) / 1000;
    const pi = parseFloat(pimax);
    const p0 = parseFloat(p01);
    const cVital = parseFloat(cv);

    return {
      tobin: (fr > 0 && vt > 0) ? Math.round(fr / vt) : null,
      pimax: !isNaN(pi) ? pi : null,
      p01: !isNaN(p0) ? p0 : null,
      cv: !isNaN(cVital) ? cVital : null
    };
  }, [frEsp, vtEsp, pimax, p01, cv]);

  return (
    <div className="flex flex-col h-full animate-fadeIn pb-20 font-sans">
      <div className="flex items-center gap-4 mb-8">
        <button onClick={onBack} className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-indigo-600 transition-all shadow-sm">
          <i className="fas fa-arrow-left"></i>
        </button>
        <div>
          <h2 className="text-3xl font-display font-bold text-slate-800 dark:text-white leading-none uppercase">Calculadora Clínica</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-widest mt-2">Suporte à decisão • Fisioterapia Pediátrica</p>
        </div>
      </div>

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

      {/* Seletor de Paciente para a Calculadora */}
      <div className="max-w-6xl mx-auto w-full mb-8 bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800/80 rounded-[2rem] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-4">
          <span className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-2xl shadow-sm border border-indigo-100/50 dark:border-indigo-900/30">
            <i className="fas fa-child"></i>
          </span>
          {selectedPatient ? (
            <div>
              <p className="text-[9px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest leading-none mb-1">Paciente Vinculado</p>
              <h4 className="text-base font-black text-slate-800 dark:text-slate-100 leading-tight">
                {selectedPatient.patient_name} <span className="text-xs font-bold text-slate-400 dark:text-slate-500">({selectedPatient.posto} • Leito {selectedPatient.leito})</span>
              </h4>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold mt-1 uppercase">
                Idade: {selectedPatient.age || 'Não Informada'} • Estatura: {selectedPatient.height_cm || '--'} cm • Gênero: {selectedPatient.gender === 'F' ? 'Fem' : 'Masc'}
              </p>
              {selectedPatient.vc_ideal_6ml && (
                <p className="text-[9px] text-indigo-600 dark:text-indigo-400 font-extrabold mt-0.5 uppercase tracking-wide">
                  VC Ideal (P50 / Protetor): {selectedPatient.vc_ideal_6ml} mL (6mL/kg) a {selectedPatient.vc_ideal_8ml} mL (8mL/kg)
                </p>
              )}
            </div>
          ) : (
            <div>
              <p className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none mb-1">Cálculo Manual</p>
              <h4 className="text-sm font-bold text-slate-700 dark:text-slate-200 leading-tight">Vincular Paciente Cadastrado</h4>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">Busque dados de idade, estatura e volume corrente ideal da admissão do leito.</p>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          {selectedPatient && (
            <button
              type="button"
              onClick={handleClearPatient}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all"
            >
              Desvincular
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsSearchModalOpen(true)}
            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[10px] font-black uppercase tracking-wider shadow-md hover:shadow-lg transition-all flex items-center gap-2"
          >
            <i className="fas fa-search text-[10px]"></i>
            {selectedPatient ? 'Trocar Paciente' : 'Buscar Paciente'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-6xl mx-auto w-full">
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
                <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">HCO₃⁻ (mEq/L)</label>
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
                <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">FR Atual (irpm)</label>
                <input type="number" value={frAtualGas} onChange={e => handleFrGasChange(e.target.value)} placeholder="24" className="w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl font-bold border-none outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100" />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between items-center ml-1">
                  <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase">VC Atual (mL)</label>
                  {selectedPatient && selectedPatient.vc_ideal_6ml && (
                    <button
                      type="button"
                      onClick={() => handleVcGasChange(String(selectedPatient.vc_ideal_6ml))}
                      className="text-[8px] text-indigo-600 dark:text-indigo-400 font-extrabold hover:underline"
                    >
                      Usar Ideal ({selectedPatient.vc_ideal_6ml}mL)
                    </button>
                  )}
                </div>
                <input type="number" value={vcAtualGas} onChange={e => handleVcGasChange(e.target.value)} placeholder="150" className="w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl font-bold border-none outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100" />
              </div>
              <div className="space-y-1 col-span-2">
                <div className="flex justify-between items-center ml-1">
                  <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase">V. Minuto Atual (L/min)</label>
                  {frAtualGas && vcAtualGas && (
                    <span className="text-[8px] text-emerald-600 dark:text-emerald-400 font-extrabold uppercase animate-pulse">Calculado de FR × VC</span>
                  )}
                </div>
                <input type="number" value={veAtual} onChange={e => setVeAtual(e.target.value)} placeholder="3.6" className="w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl font-bold border-none outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100" />
              </div>
              <div className="col-span-2 space-y-1">
                <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">PaCO₂ Alvo (mmHg)</label>
                <input type="number" value={paco2Desejado} onChange={e => setPaco2Desejado(e.target.value)} className="w-full p-4 bg-indigo-50 dark:bg-indigo-900/40 rounded-2xl font-black text-indigo-600 dark:text-indigo-300 outline-none border-none" />
              </div>
            </div>
          )}

          {activeTab === 'mec' && (
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 flex gap-2 mb-2">
                <button type="button" onClick={() => setGenero('M')} className={`flex-1 py-3 rounded-xl font-bold text-xs border-2 transition-all ${genero === 'M' ? 'bg-indigo-600 border-indigo-600 text-white shadow-md' : 'bg-slate-50 dark:bg-slate-900 text-slate-400 border-transparent'}`}>Masculino</button>
                <button type="button" onClick={() => setGenero('F')} className={`flex-1 py-3 rounded-xl font-bold text-xs border-2 transition-all ${genero === 'F' ? 'bg-indigo-600 border-indigo-600 text-white shadow-md' : 'bg-slate-50 dark:bg-slate-900 text-slate-400 border-transparent'}`}>Feminino</button>
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">P. Platô (cmH₂O)</label>
                <input type="number" value={pPlato} onChange={e => setPPlato(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl font-bold border-none outline-none text-slate-800 dark:text-slate-100" />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">P. Pico (cmH₂O)</label>
                <input type="number" value={pPico} onChange={e => setPPico(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl font-bold border-none outline-none text-slate-800 dark:text-slate-100" />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between items-center ml-1">
                  <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase">V. Corrente (mL)</label>
                  {selectedPatient && selectedPatient.vc_ideal_6ml && (
                    <button
                      type="button"
                      onClick={() => setVCorrente(String(selectedPatient.vc_ideal_6ml))}
                      className="text-[8px] text-indigo-600 dark:text-indigo-400 font-extrabold hover:underline"
                    >
                      Usar Ideal ({selectedPatient.vc_ideal_6ml}mL)
                    </button>
                  )}
                </div>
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
                <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">FR Mecânica (irpm)</label>
                <input type="number" value={frMec} onChange={e => setFrMec(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl font-bold border-none outline-none text-slate-800 dark:text-slate-100" />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">T. Insp (s)</label>
                <input type="number" step="0.1" value={tInsp} onChange={e => setTInsp(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl font-bold border-none outline-none text-slate-800 dark:text-slate-100" />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-indigo-600 dark:text-indigo-400 uppercase ml-1">Estatura (cm)</label>
                <input type="number" value={altura} onChange={e => setAltura(e.target.value)} placeholder="Ex: 95" className="w-full p-4 bg-indigo-50 dark:bg-indigo-900/40 rounded-2xl font-black text-indigo-600 dark:text-indigo-300 outline-none" />
              </div>
            </div>
          )}

          {activeTab === 'des' && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">FR Espontânea</label>
                <input type="number" value={frEsp} onChange={e => setFrEsp(e.target.value)} placeholder="Ex: 25" className="w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl font-bold border-none outline-none text-slate-800 dark:text-slate-100" />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between items-center ml-1">
                  <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase">VT Espontâneo (mL)</label>
                  {selectedPatient && selectedPatient.vc_ideal_6ml && (
                    <button
                      type="button"
                      onClick={() => setVtEsp(String(selectedPatient.vc_ideal_6ml))}
                      className="text-[8px] text-indigo-600 dark:text-indigo-400 font-extrabold hover:underline"
                    >
                      Usar Ideal ({selectedPatient.vc_ideal_6ml}mL)
                    </button>
                  )}
                </div>
                <input type="number" value={vtEsp} onChange={e => setVtEsp(e.target.value)} placeholder="Ex: 180" className="w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl font-bold border-none outline-none text-slate-800 dark:text-slate-100" />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">PImáx (cmH₂O)</label>
                <input type="number" value={pimax} onChange={e => setPimax(e.target.value)} placeholder="Ex: -30" className="w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl font-bold border-none outline-none text-slate-800 dark:text-slate-100" />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">P0.1 (cmH₂O)</label>
                <input type="number" value={p01} onChange={e => setP01(e.target.value)} placeholder="Ex: 2.0" className="w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl font-bold border-none outline-none text-slate-800 dark:text-slate-100" />
              </div>
              <div className="space-y-1 col-span-2">
                <label className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">Cap. Vital (mL)</label>
                <input type="number" value={cv} onChange={e => setCv(e.target.value)} placeholder="Ex: 800" className="w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl font-bold border-none outline-none text-slate-800 dark:text-slate-100" />
              </div>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="bg-indigo-600 dark:bg-indigo-700 rounded-[2.5rem] p-10 text-white shadow-xl shadow-indigo-200 dark:shadow-none relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:scale-110 transition-transform"><i className="fas fa-microscope text-7xl"></i></div>
            <h3 className="text-xl font-display font-bold mb-8 text-white">Análise Clínica</h3>

            {activeTab === 'gas' && (gasResults ? (
               <div className="space-y-6 animate-fadeIn">
                  <div className="flex justify-between items-center border-b border-white/20 pb-4">
                    <span className="text-xs font-bold uppercase opacity-70 text-white">Distúrbio:</span>
                    <span className="text-xl font-black text-white">{gasResults.disturbio}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                     <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl">
                        <p className="text-[10px] font-bold uppercase opacity-70 mb-1 text-white">Relação P/F</p>
                        <p className={`text-2xl font-black ${gasResults.pf && gasResults.pf < 200 ? 'text-amber-300' : 'text-white'}`}>{gasResults.pf || '--'}</p>
                     </div>
                     {gasResults.gap !== null && (
                        <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl">
                           <p className="text-[10px] font-bold uppercase opacity-70 mb-1 text-white">Gradiente Alvéolo-Arterial</p>
                           <p className="text-2xl font-black text-white">{gasResults.gap} <small className="text-[10px] font-normal">mmHg</small></p>
                        </div>
                     )}
                     {gasResults.pao2EsperadaStr && (
                        <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl col-span-1 sm:col-span-2">
                           <p className="text-[10px] font-bold uppercase opacity-70 mb-1 text-white">PaO₂ Esperada para a Idade</p>
                           <p className="text-2xl font-black text-white">{gasResults.pao2EsperadaStr} <small className="text-[10px] font-normal">mmHg</small></p>
                           <p className="text-[9px] opacity-75 mt-0.5">Estimado para {selectedPatient ? getAgeYears(selectedPatient.birth_date, selectedPatient.age) : '--'} anos (100 - 0.3 × idade)</p>
                        </div>
                     )}
                  </div>
                  <div className="p-4 bg-white/10 backdrop-blur-md rounded-2xl">
                     <p className="text-[10px] font-bold uppercase opacity-70 mb-1 text-white">Análise Clínica</p>
                     <p className="text-sm font-medium text-white">{gasResults.analise || 'Equilíbrio ácido-base dentro da normalidade ou compensado.'}</p>
                  </div>

                  {gasResults.winterMid && (
                    <div className="p-5 bg-white/10 backdrop-blur-sm rounded-3xl border border-white/15 space-y-2">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <p className="text-[10px] font-black uppercase text-indigo-200 tracking-wider">Fórmula de Winter</p>
                          <p className="text-xs opacity-75 text-slate-100">Compensação em Acidose Metabólica</p>
                        </div>
                        <span className="text-[9px] bg-indigo-500/30 text-indigo-200 px-2.5 py-1 rounded-full font-bold">PaCO₂ = (1.5 × HCO₃) + 8 ± 2</span>
                      </div>
                      <div className="flex items-baseline gap-2 py-1">
                        <span className="text-xs opacity-85 text-slate-200">PaCO₂ Esperada:</span>
                        <span className="text-2xl font-black text-sky-200">{gasResults.winterMin} a {gasResults.winterMax} <small className="text-xs font-normal">mmHg</small></span>
                      </div>
                      {paco2 && (
                        <div className="text-[11px] font-bold text-indigo-100 bg-white/5 p-2.5 rounded-xl border border-white/5">
                          <span className="opacity-95">PaCO₂ Real: {paco2} mmHg • </span>
                          <span className="text-emerald-300 font-extrabold">{gasResults.winterInterpretacao}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {gasResults.veDesejado && (
                    <div className="p-5 bg-white text-indigo-950 rounded-3xl border-l-[10px] border-emerald-400 shadow-xl space-y-2">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <p className="text-[10px] font-black uppercase text-indigo-600 tracking-wider">Volume Minuto Corrigido (VMC)</p>
                          <p className="text-xs text-indigo-500 leading-tight">Ajuste de VM por alvo de PaCO₂</p>
                        </div>
                        <span className="text-[9px] bg-indigo-100 text-indigo-600 px-2 py-0.5 rounded-full font-bold">VMC = (VE × PaCO₂) / Alvo</span>
                      </div>
                      <div className="flex items-baseline gap-2 py-1">
                        <span className="text-sm font-medium text-slate-600">Volume Minuto Corrigido:</span>
                        <span className="text-3xl font-black text-indigo-800">{gasResults.veDesejado} <small className="text-sm font-normal">L/min</small></span>
                      </div>
                      <div className="p-3 bg-indigo-50/50 rounded-2xl text-[11px] text-indigo-700 leading-tight font-medium">
                        Para atingir <span className="font-bold">{paco2Desejado} mmHg</span> de PaCO₂, ajuste o Volume Minuto para <span className="font-bold">{gasResults.veDesejado} L/min</span>.
                      </div>
                    </div>
                  )}

                  <div className="p-5 bg-white text-indigo-950 rounded-3xl border-l-[10px] border-sky-400 shadow-xl space-y-3">
                    <div>
                      <p className="text-[10px] font-black uppercase text-indigo-600 tracking-wider">Regra de Três da Ventilação</p>
                      <p className="text-xs text-indigo-500 leading-tight">Ajuste fino de FR ou VC para alcançar o PaCO₂ Alvo</p>
                    </div>
                    <div className="grid grid-cols-2 gap-3 mt-2">
                      {gasResults.frDesejada ? (
                        <div className="bg-sky-50 p-3 rounded-2xl border border-sky-100">
                          <p className="text-[9px] font-black uppercase text-sky-700">Nova FR Ideal</p>
                          <p className="text-2xl font-black text-indigo-900 mt-1">{gasResults.frDesejada} <small className="text-xs font-normal">irpm</small></p>
                          <p className="text-[8px] text-slate-500 mt-1">Mantendo VC em: {vcAtualGas} mL</p>
                          <div className="text-[8px] bg-sky-100 text-sky-800 font-bold px-1.5 py-0.5 rounded mt-2 text-center">(FR × PaCO₂) / Alvo</div>
                        </div>
                      ) : (
                        <div className="bg-slate-50/50 p-3 rounded-2xl border border-dashed border-slate-200 flex flex-col justify-center items-center text-center">
                          <p className="text-[8px] font-bold text-slate-400 uppercase">Ajuste de FR</p>
                          <p className="text-[9px] text-slate-400 mt-1 leading-tight">Informe FR Atual na esquerda</p>
                        </div>
                      )}

                      {gasResults.vcDesejado ? (
                        <div className="bg-emerald-50 p-3 rounded-2xl border border-emerald-100">
                          <p className="text-[9px] font-black uppercase text-emerald-800">Novo VC Ideal</p>
                          <p className="text-2xl font-black text-indigo-900 mt-1">{gasResults.vcDesejado} <small className="text-xs font-normal">mL</small></p>
                          <p className="text-[8px] text-slate-500 mt-1">Mantendo FR em: {frAtualGas} irpm</p>
                          <div className="text-[8px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.5 rounded mt-2 text-center">(VC × PaCO₂) / Alvo</div>
                        </div>
                      ) : (
                        <div className="bg-slate-50/50 p-3 rounded-2xl border border-dashed border-slate-200 flex flex-col justify-center items-center text-center">
                          <p className="text-[8px] font-bold text-slate-400 uppercase">Ajuste de VC</p>
                          <p className="text-[9px] text-slate-400 mt-1 leading-tight">Informe VC Atual na esquerda</p>
                        </div>
                      )}
                    </div>
                  </div>
               </div>
            ) : <p className="opacity-60 italic font-bold text-white">Informe pH e PaCO₂ para análise...</p>)}

            {activeTab === 'mec' && (mecResults.compl || mecResults.resist || mecResults.weight ? (
               <div className="space-y-6 animate-fadeIn">
                  <div className="grid grid-cols-2 gap-4">
                     <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl">
                        <p className="text-[10px] font-bold uppercase opacity-70 mb-1 text-white">Complacência Estática</p>
                        <p className="text-2xl font-black text-white">{mecResults.compl || '--'} <small className="text-[10px]">mL/cmH₂O</small></p>
                     </div>
                     <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl">
                        <p className="text-[10px] font-bold uppercase opacity-70 mb-1 text-white">Drive Pressure</p>
                        <p className={`text-2xl font-black ${mecResults.dp > 15 ? 'text-rose-300' : 'text-emerald-300'}`}>{mecResults.dp ?? '--'} <small className="text-[10px]">cmH₂O</small></p>
                     </div>
                     <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl">
                        <p className="text-[10px] font-bold uppercase opacity-70 mb-1 text-white">Resistência (Raw)</p>
                        <p className="text-2xl font-black text-white">{mecResults.resist || '--'} <small className="text-[10px]">cmH₂O/L/s</small></p>
                     </div>
                     <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl">
                        <p className="text-[10px] font-bold uppercase opacity-70 mb-1 text-white">Mechanical Power</p>
                        <p className={`text-2xl font-black ${parseFloat(mecResults.power) > 17 ? 'text-amber-300' : 'text-white'}`}>{mecResults.power || '--'} <small className="text-[10px]">J/min</small></p>
                     </div>
                     {mecResults.tau && (
                       <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl col-span-2 flex items-center justify-between">
                          <div>
                            <p className="text-[10px] font-bold uppercase opacity-70 mb-1 text-white">Constante de Tempo (τ)</p>
                            <p className="text-xl font-black text-white">{mecResults.tau} <small className="text-[10px]">s</small></p>
                          </div>
                          <div className="text-right">
                            <p className="text-[10px] font-bold uppercase opacity-70 mb-1 text-white">T. Exp. Mínimo (3τ)</p>
                            <p className="text-xl font-black text-sky-200">{mecResults.tExpMin} <small className="text-[10px]">s</small></p>
                          </div>
                       </div>
                     )}
                  </div>
                  {mecResults.weight && (
                    <div className="p-6 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-[2rem] shadow-lg border-l-8 border-cyan-400">
                        <p className="text-[10px] font-black text-indigo-700 dark:text-indigo-400 uppercase tracking-widest mb-1">
                          Alvos Protetores ({mecResults.isPediatricRange ? 'P50 Pediátrico' : 'Devine'})
                        </p>
                        <p className="text-[11px] font-bold text-slate-400 mb-4">Peso Predito: {mecResults.weight} kg</p>
                        <div className="grid grid-cols-3 gap-4 text-center">
                           <div><p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">6 mL/kg</p><p className="text-lg font-black text-indigo-600 dark:text-indigo-300">{mecResults.ml6} mL</p></div>
                           <div className="border-x border-slate-100 dark:border-slate-800"><p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">8 mL/kg</p><p className="text-lg font-black text-indigo-600 dark:text-indigo-300">{mecResults.ml8} mL</p></div>
                           <div><p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">Atual</p><p className={`text-lg font-black ${parseFloat(mecResults.atualMlKg) > 8 ? 'text-rose-600' : 'text-emerald-600'}`}>{mecResults.atualMlKg || '--'} <small className="text-[8px]">ml/kg</small></p></div>
                        </div>
                    </div>
                  )}
               </div>
            ) : <p className="opacity-60 italic font-bold text-white">Informe os parâmetros ou estatura para cálculos mecânicos...</p>)}

            {activeTab === 'des' && (desResults.tobin ? (
               <div className="space-y-6 animate-fadeIn">
                  <div className="text-center p-6 bg-white/10 rounded-[2.5rem] border-2 border-white/20">
                     <p className="text-[10px] font-black uppercase tracking-widest opacity-70 mb-2 text-white">Índice de Tobin (f/VT)</p>
                     <h4 className="text-6xl font-display font-bold text-white">{desResults.tobin}</h4>
                     <p className="mt-2 text-sm font-bold text-white">
                        {desResults.tobin < 105 ? '✅ Preditor de Sucesso' : '❌ Alto Risco de Falha'}
                     </p>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                     <div className="bg-white/10 p-3 rounded-xl text-center">
                        <p className="text-[8px] font-bold uppercase opacity-70 text-white">PImáx</p>
                        <p className={`text-lg font-black ${desResults.pimax !== null && desResults.pimax <= -20 ? 'text-emerald-300' : 'text-rose-300'}`}>{desResults.pimax ?? '--'}</p>
                     </div>
                     <div className="bg-white/10 p-3 rounded-xl text-center">
                        <p className="text-[8px] font-bold uppercase opacity-70 text-white">P0.1</p>
                        <p className={`text-lg font-black ${desResults.p01 !== null && desResults.p01 <= 4 ? 'text-emerald-300' : 'text-amber-300'}`}>{desResults.p01 ?? '--'}</p>
                     </div>
                     <div className="bg-white/10 p-3 rounded-xl text-center">
                        <p className="text-[8px] font-bold uppercase opacity-70 text-white">CV (mL)</p>
                        <p className={`text-lg font-black ${desResults.cv !== null && desResults.cv >= 1000 ? 'text-emerald-300' : 'text-white'}`}>{desResults.cv ?? '--'}</p>
                     </div>
                  </div>
                  <div className="p-4 bg-white/10 backdrop-blur-md rounded-2xl">
                     <p className="text-[10px] font-bold uppercase opacity-70 mb-1 text-white">Análise Clínica</p>
                     <p className="text-sm font-medium text-white">
                        {desResults.tobin < 105 ? 'Índice de Tobin favorável.' : 'Frequência respiratória alta para o volume gerado.'}
                        {desResults.pimax !== null && desResults.pimax > -20 ? ' Fraqueza muscular inspiratória sugerida (PImáx > -20).' : ''}
                        {desResults.p01 !== null && desResults.p01 > 4 ? ' Drive respiratório elevado (P0.1 > 4).' : ''}
                     </p>
                  </div>
                  <div className="space-y-4 pt-4 border-t border-white/10">
                    <h4 className="text-[10px] font-black uppercase tracking-widest text-indigo-300">Checklist Pré-TRE</h4>
                    <div className="space-y-2">
                      {[
                        'Causa da IR resolvida',
                        'Estabilidade Hemodinâmica',
                        'Nível de consciência adequado',
                        'Secreções controladas'
                      ].map((item, i) => (
                        <div key={i} className="flex items-center gap-2 text-[10px] text-white/80">
                          <i className="fas fa-check-circle text-indigo-300"></i>
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>
               </div>
            ) : <p className="opacity-60 italic font-bold text-white">Calcule o f/VT informando FR e Volume...</p>)}
          </div>

          <div className="bg-slate-900 text-white p-8 rounded-[2.5rem] shadow-sm">
             <div className="flex items-center gap-4 mb-4">
                <i className="fas fa-info-circle text-indigo-400"></i>
                <h4 className="text-xs font-black uppercase tracking-widest text-indigo-300">Referência Bibliográfica</h4>
             </div>
             <p className="text-[11px] text-slate-400 leading-relaxed italic opacity-80">
               {activeTab === 'gas' ? '"Acid-base balance: traditional approaches and Winter\'s formula for metabolic compensation."' :
                activeTab === 'mec' ? '"PALICC / ARDS Network: Protective ventilation strategies in pediatric patients using Ideal Body Weight (P50). Driving Pressure < 15 cmH2O."' :
                '"Yang & Tobin (1991) & Pediatric Weaning Guidelines: RSBI, PImáx <= -20 cmH2O, P0.1: 0.5-1.5 cmH2O."'}
             </p>
          </div>
        </div>
      </div>

      {/* Patient Search Modal */}
      {isSearchModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white dark:bg-slate-800 rounded-3xl w-full max-w-lg p-6 shadow-2xl border border-slate-100 dark:border-slate-700 space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100 dark:border-slate-700">
              <h3 className="text-lg font-display font-bold text-slate-800 dark:text-white uppercase leading-none">Buscar Paciente Cadastrado</h3>
              <button
                type="button"
                onClick={() => setIsSearchModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500 hover:text-rose-500 flex items-center justify-center transition-all"
              >
                <i className="fas fa-times"></i>
              </button>
            </div>

            <div className="relative">
              <input
                type="text"
                placeholder="Filtrar por nome, posto ou leito..."
                value={searchQueryPatients}
                onChange={e => setSearchQueryPatients(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl font-medium outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 text-sm"
              />
              <i className="fas fa-search absolute left-3.5 top-3.5 text-slate-400 text-sm"></i>
            </div>

            <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
              {isLoadingPatients ? (
                <div className="py-8 text-center text-slate-500 dark:text-slate-400 text-xs font-bold animate-pulse uppercase leading-none">
                  Carregando pacientes...
                </div>
              ) : filteredPatients.length === 0 ? (
                <div className="py-8 text-center text-slate-500 dark:text-slate-400 text-xs font-bold uppercase opacity-85 leading-none">
                  Nenhum paciente cadastrado ativo encontrado.
                </div>
              ) : (
                filteredPatients.map((patient) => (
                  <button
                    key={patient.id}
                    type="button"
                    onClick={() => handleSelectPatient(patient)}
                    className="w-full p-4 bg-slate-50 hover:bg-indigo-50 dark:bg-slate-900/60 dark:hover:bg-indigo-950/40 border border-slate-100 dark:border-slate-800 hover:border-indigo-200 rounded-2xl text-left transition-all flex flex-col gap-1.5 focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100"
                  >
                    <div className="flex justify-between items-start w-full">
                      <span className="font-bold text-slate-800 dark:text-slate-100 text-sm leading-snug">
                        {patient.patient_name}
                      </span>
                      <span className="text-[9px] uppercase font-black bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 px-2.5 py-1 rounded-full">
                        {patient.posto} • Leito {patient.leito}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 font-bold leading-none">
                      <span>Idade: <strong className="text-slate-700 dark:text-slate-300">{patient.age || 'Não inf.'}</strong></span>
                      <span className="text-slate-300 dark:text-slate-700">|</span>
                      <span>Estatura: <strong className="text-slate-700 dark:text-slate-300">{patient.height_cm || '--'} cm</strong></span>
                      <span className="text-slate-300 dark:text-slate-700">|</span>
                      <span>Gênero: <strong className="text-slate-700 dark:text-slate-300">{patient.gender === 'F' ? 'Fem' : 'Masc'}</strong></span>
                    </div>
                    {patient.vc_ideal_6ml && (
                      <div className="text-[10px] text-indigo-600 dark:text-indigo-400 font-extrabold mt-0.5">
                        VC Protetor: {patient.vc_ideal_6ml}mL (6mL/kg) a {patient.vc_ideal_8ml}mL (8mL/kg)
                      </div>
                    )}
                  </button>
                ))
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setIsSearchModalOpen(false)}
                className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold uppercase tracking-wider transition-all"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CalculatorsView;