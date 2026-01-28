
export type CardTheme = 'blue' | 'pink' | 'yellow' | 'green' | 'purple';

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
  avgVmTime: number; // dias
  avgTimeFirstTre: number; // horas
  totalExtubations: number;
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
}