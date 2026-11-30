import { PatientPreset, AsynchronyPreset } from './types';

export const PATIENT_PRESETS: PatientPreset[] = [
  {
    id: 'normal',
    name: '1. Pulmão Normal (Pós-Op)',
    category: 'Fisiológico',
    badgeColor: 'emerald',
    description: 'Pós-operatório imediato, paciente sedado, mecânica pulmonar preservada e sem esforço.',
    clinicalGoals: 'Ventilação protetora padrão (6-8 mL/kg PBW), PEEP fisiológica 5 cmH2O, driving pressure < 15.',
    compliance: 55,
    resistance: 8,
    patientEffort: 0,
    spontaneousRate: 0,
    deadSpace: 140,
    gender: 'M',
    heightCm: 175,
    initialMode: 'VCV',
    suggestedSettings: {
      vt: 420,
      fr: 16,
      peep: 5,
      fio2: 30,
      flow: 50,
      flowWave: 'desacelerado',
      tinsp: 0.9,
      trigger: 2.0,
      esens: 25,
      riseTime: 0.15
    }
  },
  {
    id: 'sdra_grave',
    name: '2. SDRA Grave (Pulmão Rígido)',
    category: 'Restritivo',
    badgeColor: 'rose',
    description: 'Complacência muito reduzida (20 mL/cmH2O). Risco crítico de barotrauma, volutrauma e ergotrauma.',
    clinicalGoals: 'Alvo: VT 6 mL/kg PBW, Driving Pressure < 15 cmH2O, Pplatô < 30 cmH2O, PEEP titulada.',
    compliance: 20,
    resistance: 10,
    patientEffort: 1,
    spontaneousRate: 0,
    deadSpace: 180,
    gender: 'M',
    heightCm: 170,
    initialMode: 'VCV',
    suggestedSettings: {
      vt: 360,
      fr: 26,
      peep: 14,
      fio2: 70,
      flow: 50,
      flowWave: 'desacelerado',
      tinsp: 0.75,
      trigger: 2.0,
      esens: 25,
      riseTime: 0.15
    }
  },
  {
    id: 'dpoc_asma',
    name: '3. DPOC / Broncoespasmo (Auto-PEEP)',
    category: 'Obstrutivo',
    badgeColor: 'amber',
    description: 'Resistência de vias aéreas severa (26 cmH2O/L/s), tempo expiratório insuficiente com aprisionamento aéreo.',
    clinicalGoals: 'Prolongar Te (I:E 1:3 a 1:4), fluxo inspiratório alto (65 L/min), FR baixa (10-12 rpm) para esvaziamento.',
    compliance: 65,
    resistance: 26,
    patientEffort: 3,
    spontaneousRate: 0,
    deadSpace: 210,
    gender: 'M',
    heightCm: 168,
    initialMode: 'VCV',
    suggestedSettings: {
      vt: 380,
      fr: 12,
      peep: 5,
      fio2: 35,
      flow: 65,
      flowWave: 'desacelerado',
      tinsp: 0.75,
      trigger: 2.5,
      esens: 35,
      riseTime: 0.15
    }
  },
  {
    id: 'desmame_tre',
    name: '4. Desmame / Teste TRE (PSV)',
    category: 'Desmame',
    badgeColor: 'cyan',
    description: 'Paciente acordado em Teste de Respiração Espontânea com Pressão de Suporte (PSV). Monitorização de Tobin.',
    clinicalGoals: 'Manter Tobin (RSBI) < 105 rpm/L, FR < 30, sem sinais de fadiga muscular ou dessaturação.',
    compliance: 50,
    resistance: 9,
    patientEffort: 9,
    spontaneousRate: 20,
    deadSpace: 140,
    gender: 'F',
    heightCm: 162,
    initialMode: 'PSV',
    suggestedSettings: {
      psup: 8,
      peep: 5,
      fio2: 30,
      tinsp: 0.8,
      trigger: 2.0,
      esens: 25,
      riseTime: 0.12
    }
  }
];

export const ASYNCHRONY_PRESETS: AsynchronyPreset[] = [
  {
    id: 'fome_fluxo',
    title: 'Fome de Fluxo (Flow Starvation)',
    subtitle: 'Assincronia de Fluxo em VCV',
    icon: 'fa-tachometer-alt',
    problem: 'O fluxo fornecido pelo ventilador em VCV é inferior à demanda inspiratória do paciente.',
    mechanism: 'O paciente realiza forte esforço muscular (Pmus negativo), causando uma concavidade/depressão evidente na curva de pressão Paw.',
    solution: 'Aumente o fluxo inspiratório para 60-70 L/min, mude para onda desacelerada ou migre para modo pressórico (PCV ou PSV).',
    preset: {
      id: 'asyn_fome_fluxo',
      name: 'Assincronia: Fome de Fluxo',
      category: 'Assincronia',
      badgeColor: 'purple',
      description: 'Fluxo em VCV muito baixo (28 L/min) para o alto drive inspiratório do paciente.',
      clinicalGoals: 'Aumentar o fluxo ou alternar para PCV/PSV para aliviar o trabalho respiratório.',
      compliance: 48,
      resistance: 9,
      patientEffort: 16,
      spontaneousRate: 24,
      deadSpace: 150,
      gender: 'M',
      heightCm: 172,
      initialMode: 'VCV',
      suggestedSettings: {
        vt: 420,
        fr: 16,
        peep: 5,
        fio2: 40,
        flow: 28, // Propositalmente baixo para demonstrar assincronia
        flowWave: 'quadrado',
        tinsp: 0.9,
        trigger: 2.0,
        esens: 25,
        riseTime: 0.15
      }
    }
  },
  {
    id: 'duplo_disparo',
    title: 'Duplo Disparo (Double Triggering)',
    subtitle: 'Assincronia de Disparo / Ciclagem',
    icon: 'fa-bolt',
    problem: 'O tempo inspiratório mecânico do ventilador é muito menor que o tempo inspiratório neural do paciente.',
    mechanism: 'Ao término do ciclo mecânico, o paciente ainda mantém contração diafragmática ativa, disparando imediatamente um segundo ciclo consecutivo.',
    solution: 'Aumente o Tinsp mecânico, ajuste o volume corrente ou aumente a sedação/analgesia se o drive for desproporcional.',
    preset: {
      id: 'asyn_duplo_disparo',
      name: 'Assincronia: Duplo Disparo',
      category: 'Assincronia',
      badgeColor: 'purple',
      description: 'Tinsp mecânico excessivamente curto (0.45s) com alto drive neural.',
      clinicalGoals: 'Aumentar o Tinsp mecânico para cobrir o tempo neural do paciente e evitar empilhamento.',
      compliance: 32,
      resistance: 10,
      patientEffort: 15,
      spontaneousRate: 26,
      deadSpace: 160,
      gender: 'F',
      heightCm: 160,
      initialMode: 'PCV',
      suggestedSettings: {
        pinsp: 13,
        tinsp: 0.45, // Propositalmente muito curto
        fr: 18,
        peep: 8,
        fio2: 45,
        trigger: 1.5,
        esens: 25,
        riseTime: 0.1
      }
    }
  },
  {
    id: 'auto_peep_grave',
    title: 'Auto-PEEP e Aprisionamento Aéreo',
    subtitle: 'Assincronia Expiratória',
    icon: 'fa-lungs',
    problem: 'O tempo expiratório é insuficiente para o esvaziamento alveolar completo em paciente obstrutivo.',
    mechanism: 'O fluxo expiratório não atinge a linha zero antes do próximo ciclo inspiratório, gerando pressão positiva ao final da expiração intrínseca.',
    solution: 'Diminua a frequência respiratória, aumente o fluxo inspiratório para reduzir o Tinsp, ou realize pausa expiratória para quantificar.',
    preset: {
      id: 'asyn_autopeep',
      name: 'Assincronia: Auto-PEEP',
      category: 'Assincronia',
      badgeColor: 'amber',
      description: 'Alta resistência e FR elevada impedindo esvaziamento passivo.',
      clinicalGoals: 'Garantir Te > 3.5 constantes de tempo (tau) para zerar fluxo expiratório.',
      compliance: 65,
      resistance: 28,
      patientEffort: 2,
      spontaneousRate: 0,
      deadSpace: 200,
      gender: 'M',
      heightCm: 170,
      initialMode: 'VCV',
      suggestedSettings: {
        vt: 450,
        fr: 24, // Propositalmente alto para forçar aprisionamento
        peep: 5,
        fio2: 40,
        flow: 40,
        flowWave: 'desacelerado',
        tinsp: 0.9,
        trigger: 2.0,
        esens: 25,
        riseTime: 0.15
      }
    }
  },
  {
    id: 'ciclagem_prematura',
    title: 'Ciclagem Prematura em PSV',
    subtitle: 'Assincronia de Ciclagem (E-Sens alto)',
    icon: 'fa-hourglass-start',
    problem: 'O critério de porcentagem de ciclagem a fluxo (E-Sens) está muito alto (ex: 60-70%).',
    mechanism: 'O ventilador encerra o suporte pressórico antes que o paciente termine seu esforço inspiratório, reduzindo o volume corrente.',
    solution: 'Reduza a porcentagem de E-Sens (ex: para 20-25%) para permitir maior tempo de insuflação.',
    preset: {
      id: 'asyn_ciclagem_prem',
      name: 'Assincronia: Ciclagem Prematura',
      category: 'Assincronia',
      badgeColor: 'purple',
      description: 'E-Sens em 65% causando encerramento precoce da inspiração.',
      clinicalGoals: 'Ajustar E-Sens para 20-30% em PSV.',
      compliance: 45,
      resistance: 10,
      patientEffort: 10,
      spontaneousRate: 22,
      deadSpace: 140,
      gender: 'M',
      heightCm: 172,
      initialMode: 'PSV',
      suggestedSettings: {
        psup: 10,
        peep: 5,
        fio2: 35,
        trigger: 2.0,
        esens: 65, // Propositalmente alto
        riseTime: 0.12
      }
    }
  }
];
