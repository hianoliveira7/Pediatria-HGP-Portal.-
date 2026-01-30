
export type CardTheme = 'blue' | 'pink' | 'yellow' | 'green' | 'purple';

export interface UserProfile {
  id: string;
  email?: string;
  full_name: string;
  role: 'admin' | 'user';
  is_approved: boolean;
  avatar_url?: string;
  phone?: string;
  professional_register?: string; // CREFITO
  birth_date?: string;
  specialty?: string;
  emergency_contact?: string;
  created_at?: string;
}

export interface ResourceItem {
  title: string;
  icon: string;
  url: string;
  category: string;
  description: string;
  theme?: CardTheme;
}

export interface Announcement {
  id: number;
  titulo: string;
  data: string;
  mensagem: string;
  prioridade: 'alta' | 'media' | 'baixa' | string;
  ativo: boolean;
}

export interface UserActivity {
  id: string;
  name: string;
  role: string;
  lastLogin: string;
  status: 'online' | 'offline';
}

export interface DutyShift {
  id: string;
  date: string;
  period: 'Manhã' | 'Tarde' | 'Noite';
  staff: string[];
}

export interface Ventilator {
  id: string;
  model: string;
  serial: string;
  status: 'Disponível' | 'Em Uso' | 'Manutenção';
  lastCalibration: string;
  nextCalibration: string;
}

export interface ProtocolDocument {
  id: string;
  title: string;
  category: string;
  isMandatory: boolean;
  readCount: number;
  totalUsers: number;
  version: string;
}

export interface ClinicalMetrics {
  admissionsVM: { month: string; value: number }[];
  avgTimeFirstTRE: number;
  totalExtubations: number;
  weaningSuccess: number;
  deaths: number;
  autoExtubations: number;
  reintubations: number;
  genderDist: { male: number; female: number };
  avgAge: number;
  avgVMTime: { month: string; value: number }[];
  traqueostomies: { month: string; value: number }[];
  successRate: number;
  reintubationRate: number;
  extubationsHistory: {
    patient: string;
    date: string;
    result: 'sucesso' | 'falha';
    reason?: string;
  }[];
}

export interface DashboardData {
  activePatients: number;
  occupancyRate: number;
  extubations: {
    total: number;
    success: number;
    fail: number;
  };
  avgAge: string;
  mvTime: number[];
  admissions: number[];
  userStats: {
    total: number;
    activeToday: number;
    byRole: { role: string; count: number }[];
    recentActivity: UserActivity[];
  };
  clinical: ClinicalMetrics;
  inventory: Ventilator[];
  roster: DutyShift[];
  protocols: ProtocolDocument[];
  mobilizationLighthouse: {
    green: number;
    yellow: number;
    red: number;
  };
  avgTimeEarlyMobility: string;
  extubationRiskMatrix: {
    mrc: number;
    daysVM: number;
    status: 'sucesso' | 'falha';
  }[];
}

export interface DetailedPatientMetric {
  id: string;
  name: string;
  type: 'admissao' | 'remanescente';
  age: string;
  gender: string;
  diagnosis: string;
  daysInHospital: number;
  daysInVM: number;
  daysToMob: number;
  admissionMRC: number;
  lastMRC: number;
  // FSS (Pediatric Functional Status Scale) replaced IMS
  admissionFSS: number;
  lastFSS: number;
  independence: string;
  hemodynamics: string;
  failedExtubation: boolean;
  accidentalExtubation: boolean;
  daysToFirstTRE: number | null;
  alerts: {
    longestStay: boolean;
    longestVM: boolean;
    slowestMob: boolean;
  };
}
