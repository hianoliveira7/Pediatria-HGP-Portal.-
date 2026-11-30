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
  status?: string;
  status_updated_at?: string;
}

export interface UserTask {
  id: string;
  sender_id: string;
  sender_name: string;
  sender_role?: 'admin' | 'user';
  recipient_id: string;
  patient_name?: string;
  message: string;
  is_read: boolean;
  created_at: string;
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

export interface DutyShift {
  id: string;
  date: string;
  period: 'Manhã' | 'Tarde' | 'Noite';
  staff: string[];
}

export interface DocumentItem {
  id: string;
  title: string;
  folder_name: string;
  file_path: string;
  category: 'protocolo' | 'estudo';
  created_at?: string;
}

export interface ComparisonStats {
  current: number;
  previous: number;
  percentChange: number;
}

export interface AnalyticsData {
  timeframe: 'mes' | 'dia' | 'trimestre' | 'ano';
  periodLabel: string;
  respiratory: {
    intubations: ComparisonStats;
    extubations: ComparisonStats;
    failures: ComparisonStats;
    reintubations: ComparisonStats;
    population: {
      intubated: number;
      tqt: number;
      tqtWeaned: number;
    };
    usage: {
      vmrd: number;
      vni: number;
      o2: number;
    };
    adjustments: {
      single: number;
      sector: number;
    };
  };
  assistive: {
    totalPatients: ComparisonStats;
    totalPatientsMonth: number;
  };
  motor: {
    sedestation: {
      active: number;
      passive: number;
      bedside: number;
    };
    mobility: {
      ambulation: number;
      walks: number;
    };
    exercises: {
      resisted: number;
      mechanotherapy: number;
    };
  };
  trends: {
    label: string;
    value: number;
  }[];
}

export interface DashboardData {
  activePatients: number;
  avgAge: number;
  occupancyRate: number;
  extubations: {
    total: number;
    success: number;
    fail: number;
  };
  admissions: number[];
  mvTime: number[];
}

export interface ChatMessage {
  id: string;
  sender_id: string;
  sender_name: string;
  message: string;
  created_at: string;
  is_important?: boolean;
}

export interface PasswordResetRequest {
  id: string;
  user_id: string;
  email: string;
  full_name: string;
  new_password_plain: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
  resolved_at?: string;
}

export interface PrivateMessage {
  id: string;
  sender_id: string;
  recipient_id: string;
  message: string;
  created_at: string;
  is_read: boolean;
}
