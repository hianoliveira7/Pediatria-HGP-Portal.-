export type VentMode = 'VCV' | 'PCV' | 'PSV' | 'PRVC';
export type FlowWaveType = 'desacelerado' | 'quadrado';
export type TriggerType = 'C' | 'A' | 'S'; // Controlled (tempo), Assisted (paciente), Spontaneous (espontâneo)

export interface PatientPreset {
  id: string;
  name: string;
  category: 'Fisiológico' | 'Restritivo' | 'Obstrutivo' | 'Neurológico' | 'Desmame' | 'Assincronia';
  badgeColor: string;
  description: string;
  clinicalGoals: string;
  compliance: number; // mL/cmH2O (Cest)
  resistance: number; // cmH2O/(L/s) (Raw)
  patientEffort: number; // cmH2O (Pmus amplitude)
  spontaneousRate: number; // rpm
  deadSpace: number; // mL (Vd)
  gender: 'M' | 'F';
  heightCm: number;
  initialMode: VentMode;
  suggestedSettings: {
    vt?: number;
    fr?: number;
    peep?: number;
    fio2?: number;
    pinsp?: number;
    tinsp?: number;
    psup?: number;
    flow?: number;
    flowWave?: FlowWaveType;
    tPause?: number;
    trigger?: number;
    esens?: number;
    riseTime?: number;
  };
}

export interface VentilatorSettings {
  mode: VentMode;
  vt: number; // mL (VCV / PRVC)
  fr: number; // rpm (FR programada)
  peep: number; // cmH2O
  fio2: number; // % (21 a 100)
  flow: number; // L/min (VCV)
  flowWave: FlowWaveType;
  tinsp: number; // s (PCV / PRVC)
  pinsp: number; // cmH2O (PCV)
  psup: number; // cmH2O (PSV)
  tPause: number; // s (VCV pausa inspiratória)
  triggerSens: number; // L/min (sensibilidade a fluxo) ou cmH2O
  esens: number; // % do pico de fluxo (PSV cycling)
  riseTime: number; // s (rampa de subida 0.05 a 0.4s)
}

export interface PatientBiomechanics {
  compliance: number; // mL/cmH2O (Cest)
  resistance: number; // cmH2O/(L/s) (Raw)
  patientEffort: number; // cmH2O (Pmus amplitude)
  spontaneousRate: number; // rpm
  deadSpace: number; // mL (Vd)
  gender: 'M' | 'F';
  heightCm: number;
}

export interface BreathMetrics {
  totalFR: number; // rpm real medida
  effectiveVt: number; // mL
  effectiveVtKg: string; // mL/kg predito
  minuteVolume: number; // L/min
  pPeak: number; // cmH2O
  pPlat: number; // cmH2O
  pMean: number; // cmH2O
  pPeep: number; // cmH2O
  autoPeep: number; // cmH2O
  drivingPressure: number; // cmH2O (Pplat - PEEP)
  tau: number; // Constante de tempo (s) = R * C / 1000
  tInsp: number; // s
  tExp: number; // s
  ieRatio: string; // "1:2.0"
  cStatMeasured: number; // mL/cmH2O
  rawMeasured: number; // cmH2O/L/s
  triggerType: TriggerType;
  
  // Gasometria Arterial Estimada
  paCO2: number; // mmHg
  ph: number;
  paO2: number; // mmHg
  pfRatio: number; // PaO2/FiO2
  spo2: number; // %
  tobinIndex: number; // RSBI = FR / (VT em L)
  pAO2: number; // mmHg (pressão alveolar O2)
  alveolarVentilation: number; // L/min
}

export interface AsynchronyPreset {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  problem: string;
  mechanism: string;
  solution: string;
  preset: PatientPreset;
}
