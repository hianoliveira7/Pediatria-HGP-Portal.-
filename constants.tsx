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
    title: "Censo Diário",
    icon: "fas fa-clipboard-check",
    url: "https://docs.google.com/forms/d/e/1FAIpQLSeQlqZqFsLoksYc_xE9Zaa0s2eMVyf6axR8UTuiz6ssbFRw1g/viewform?hr_submission=ChkIj7SU9f0TEhAIzPDO8rAYEgcIxOiR8t0SEAE",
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
    title: "Controle de UTI",
    icon: "fas fa-list-ol",
    url: "#",
    category: "todos",
    description: "Indicadores de UTI e controle diário",
    theme: "blue"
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
    title: "Pendências",
    icon: "fas fa-hand-holding-medical",
    url: "#",
    category: "todos",
    description: "Enviar tarefas para a equipe",
    theme: "pink"
  },
  {
    title: "Drive Equipe",
    icon: "fab fa-google-drive",
    url: "https://drive.google.com/drive/my-drive",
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
    title: "Simulador de VM",
    icon: "fas fa-lungs",
    url: "#",
    category: "todos",
    description: "Simulador Gráfico de VM",
    theme: "blue"
  },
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
    url: "https://app.redeis.com.br/neo/IS/#/",
    category: "todos",
    description: "Prontuário",
    theme: "yellow"
  },
  {
    title: "Radiologia",
    icon: "fas fa-x-ray",
    url: "https://laudos.mobilemed.com.br/login",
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
    url: "https://neolabdiagnostico.com.br/",
    category: "todos",
    description: "Resultados",
    theme: "blue"
  },
];

export const EVOLUTION_LINKS: ResourceItem[] = [
  {
    title: "Posto A",
    icon: "fas fa-notes-medical",
    url: "#",
    category: "postoA",
    description: "Evolução Posto A",
    theme: "yellow"
  },
  {
    title: "Posto B",
    icon: "fas fa-notes-medical",
    url: "#",
    category: "postoB",
    description: "Evolução Posto B",
    theme: "purple"
  },
  {
    title: "Passagem de Plantão",
    icon: "fas fa-print",
    url: "#",
    category: "rotina",
    description: "Impressão em lote Postos A e B",
    theme: "green"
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
