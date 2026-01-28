
import { ResourceItem } from './types';

export const METAS_MOTORAS = [
  'Manter ADM funcional',
  'Estimular sedestação ativa',
  'Fortalecimento muscular global',
  'Treino de Ortostatismo',
  'Marcha estacionária/assistida',
  'Transferência leito/poltrona',
  'Minimizar perdas de massa magra'
];

export const METAS_RESPIRATORIAS = [
  'Higiene brônquica/Clearance',
  'Otimizar reexpansão pulmonar',
  'Progressão de desmame ventilatório',
  'Manutenção de vias aéreas',
  'Sucesso no TRE',
  'Proteção alveolar (Vent. Gentil)',
  'Prevenção de PAV'
];

export const CONDUTAS_MOTORAS = [
  'Alongamento passivo/ativo',
  'Exercícios metabólicos',
  'Cinesioterapia motora',
  'Uso de cicloergômetro',
  'Posicionamento terapêutico',
  'Treino de equilíbrio de tronco'
];

export const CONDUTAS_RESPIRATORIAS = [
  'Manobra de higiene brônquica',
  'Ajuste de parâmetros em VM',
  'VNI (CPAP/BiPAP)',
  'Cough Assist / In-Exsufflator',
  'Aspirado Traqueal',
  'Manejo de TQT'
];

export const MAIN_TOOLS: ResourceItem[] = [
  {
    title: "Admissões",
    icon: "fas fa-baby-carriage",
    url: "#",
    category: "todos",
    description: "Novos pacientes",
    theme: "blue"
  },
  {
    title: "Indicadores",
    icon: "fas fa-chart-pie",
    url: "#",
    category: "todos",
    description: "Dashboard clínico",
    theme: "pink"
  },
  {
    title: "Censo Diário",
    icon: "fas fa-clipboard-check",
    url: "#",
    category: "todos",
    description: "Registro de pacientes",
    theme: "yellow"
  },
  {
    title: "Monitorizações",
    icon: "fas fa-heartbeat",
    url: "#",
    category: "todos",
    description: "Fichas de monitorização",
    theme: "green"
  },
  {
    title: "Escala",
    icon: "fas fa-calendar-day",
    url: "#",
    category: "todos",
    description: "Plantão da equipe",
    theme: "purple"
  },
  {
    title: "Drive Equipe",
    icon: "fab fa-google-drive",
    url: "#",
    category: "todos",
    description: "Arquivos na nuvem",
    theme: "blue"
  },
  {
    title: "Notificações",
    icon: "fas fa-bell",
    url: "#",
    category: "todos",
    description: "Relatar inconformidades",
    theme: "pink"
  },
  {
    title: "Eventos Adv.",
    icon: "fas fa-first-aid",
    url: "#",
    category: "todos",
    description: "Segurança",
    theme: "yellow"
  },
];

export const PROTOCOLS: ResourceItem[] = [
  {
    title: "Protocolos",
    icon: "fas fa-book-medical",
    url: "#",
    category: "todos",
    description: "Diretrizes",
    theme: "purple"
  },
  {
    title: "Calc. VM",
    icon: "fas fa-calculator",
    url: "#",
    category: "todos",
    description: "Cálculos vent.",
    theme: "green"
  },
  {
    title: "Estudos",
    icon: "fas fa-graduation-cap",
    url: "#",
    category: "todos",
    description: "Artigos e ref.",
    theme: "blue"
  },
  {
    title: "Bundle PAV",
    icon: "fas fa-shield-virus",
    url: "#",
    category: "todos",
    description: "Prevenção",
    theme: "pink"
  },
];

export const QUICK_LINKS: ResourceItem[] = [
  {
    title: "Sistema IS",
    icon: "fas fa-laptop-medical",
    url: "#",
    category: "todos",
    description: "Prontuário",
    theme: "yellow"
  },
  {
    title: "Radiologia",
    icon: "fas fa-x-ray",
    url: "#",
    category: "todos",
    description: "Imagens",
    theme: "green"
  },
  {
    title: "HACOR",
    icon: "fas fa-lungs",
    url: "#",
    category: "todos",
    description: "Calculadora",
    theme: "purple"
  },
  {
    title: "Laboratório",
    icon: "fas fa-flask",
    url: "#",
    category: "todos",
    description: "Resultados",
    theme: "blue"
  },
];

export const EVOLUTION_LINKS: ResourceItem[] = [
  {
    title: "Posto A",
    icon: "fas fa-star",
    url: "#",
    category: "postoA",
    description: "Evolução Posto A",
    theme: "yellow"
  },
  {
    title: "Posto B",
    icon: "fas fa-star",
    url: "#",
    category: "postoB",
    description: "Evolução Posto B",
    theme: "purple"
  },
];

export const ATTENDANCE_LINKS: ResourceItem[] = [
  {
    title: "Controle Lado A",
    icon: "fas fa-clipboard-list",
    url: "#",
    category: "controle",
    description: "Atendimentos Lado A",
    theme: "blue"
  },
  {
    title: "Controle Lado B",
    icon: "fas fa-clipboard-list",
    url: "#",
    category: "controle",
    description: "Atendimentos Lado B",
    theme: "pink"
  }
];

export const STATION_LINKS = [
  { name: "Posto A", url: "#" },
  { name: "Posto B", url: "#" },
];
