export type CardTheme = 'blue' | 'pink' | 'yellow' | 'green' | 'purple';

export interface ResourceItem {
  title: string;
  icon: string;
  url: string;
  category: string;
  description: string;
  theme?: CardTheme; // New property for the childish theme color
}

export interface Announcement {
  id: number;
  titulo: string;
  data: string;
  mensagem: string;
  prioridade: 'alta' | 'media' | 'baixa' | string;
}

export interface CheckUpdateResponse {
  success: boolean;
  hasUpdates: boolean;
  data: Announcement[];
  lastCheck: string;
  forceShow: boolean;
  error?: string;
}