import { ResourceItem } from './types';

// Assigned 'themes' to make the grid colorful and playful
export const MAIN_TOOLS: ResourceItem[] = [
  {
    title: "Admissões",
    icon: "fas fa-baby-carriage",
    url: "https://script.google.com/macros/s/AKfycbxf1ZupkrQFfj467-w1G_lPk1WLC74yRjHPmEORClBbXQzOYCmwcqXaIitvQNd1ujUxqA/exec",
    category: "todos",
    description: "Novos pacientes",
    theme: "blue"
  },
  {
    title: "Indicadores",
    icon: "fas fa-chart-pie",
    url: "https://script.google.com/macros/s/AKfycbwV5NPKuBuVYbVfdxwcL_6dJ3phbLSxRbDEs1HDrzNp_aKL_VDfqsSHUq1CniqbEpgsHw/exec",
    category: "todos",
    description: "Dashboard clínico",
    theme: "pink"
  },
  {
    title: "Censo Diário",
    icon: "fas fa-clipboard-check",
    url: "https://docs.google.com/forms/d/e/1FAIpQLSffVPFNbkxavLnGcz7PT4IzlBSrdecHqav29a8pSRiue9aPeQ/viewform?hr_submission=ChkI68rZt7YVEhAIopbW4aoUEgcI44rsqJkREAA",
    category: "todos",
    description: "Registro de pacientes",
    theme: "yellow"
  },
  {
    title: "Monitorizações",
    icon: "fas fa-heartbeat",
    url: "https://drive.google.com/drive/folders/17ZDROMSUQMC6PqP61D_o5qrlmCgnLu9t",
    category: "todos",
    description: "Fichas de monitorização",
    theme: "green"
  },
  {
    title: "Escala",
    icon: "fas fa-calendar-day",
    url: "https://drive.google.com/drive/folders/1tWsYudNqZlTEFIaKubUHCWpl05MCKRcv",
    category: "todos",
    description: "Plantão da equipe",
    theme: "purple"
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
    url: "https://forms.gle/HeDZ4xpTUzBS9Ais6",
    category: "todos",
    description: "Relatar inconformidades",
    theme: "pink"
  },
  {
    title: "Eventos Adv.",
    icon: "fas fa-first-aid",
    url: "https://docs.google.com/forms/d/1m3wt1DLrYBlaRoyrO3dmJtVwOVsWsicBKa-A_KjQeWw/edit?authuser=0",
    category: "todos",
    description: "Segurança",
    theme: "yellow"
  },
];

export const PROTOCOLS: ResourceItem[] = [
  {
    title: "Protocolos",
    icon: "fas fa-book-medical",
    url: "https://drive.google.com/drive/folders/1JP5nqpBHzlroJehDBAAeUvIG_U1ErID5",
    category: "todos",
    description: "Diretrizes",
    theme: "purple"
  },
  {
    title: "Calc. VM",
    icon: "fas fa-calculator",
    url: "https://script.google.com/macros/s/AKfycbwxvAcYp_uMe-2bsaC7c7REtKLzi9rDVEdmd9JjqSvM-jPQ6Vb6Q_FQMRxe8VCCclx3-Q/exec",
    category: "todos",
    description: "Cálculos vent.",
    theme: "green"
  },
  {
    title: "Estudos",
    icon: "fas fa-graduation-cap",
    url: "https://drive.google.com/drive/folders/1lhWxphEMF2y9kzJimWsCT_ILAAyEBsAC",
    category: "todos",
    description: "Artigos e ref.",
    theme: "blue"
  },
  {
    title: "Bundle PAV",
    icon: "fas fa-shield-virus",
    url: "https://docs.google.com/forms/d/e/1FAIpQLSdXN4PgbH2mThlrTS7Jx4mwuyAjC8-FxN7up6l8EnhSgscIyQ/viewform?pli=1",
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
    url: "https://laudos.mobilemed.com.br/exames",
    category: "todos",
    description: "Imagens",
    theme: "green"
  },
  {
    title: "HACOR",
    icon: "fas fa-lungs",
    url: "https://www.mdcalc.com/calc/10460/hacor-score",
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
    icon: "fas fa-star",
    url: "https://script.google.com/macros/s/AKfycbw6liaLcO5V9j0_PKVx8BO6V673Uudkr1nQFHAnO48uP0NRyvIIKx7bZcVYH0XQXaxy/exec",
    category: "postoA",
    description: "Evolução Posto A",
    theme: "yellow"
  },
  {
    title: "Posto B",
    icon: "fas fa-star",
    url: "https://script.google.com/macros/s/AKfycbyR0DX6m6rNboev8SDL4nOtu7xnZvgur-6FoiPyX6DgaAZjhZzgiOPdiLAy8HXaVQa6/exec",
    category: "postoB",
    description: "Evolução Posto B",
    theme: "purple"
  },
];

export const ATTENDANCE_LINKS: ResourceItem[] = [
  {
    title: "Controle Lado A",
    icon: "fas fa-clipboard-list",
    url: "https://docs.google.com/spreadsheets/d/1hQtYudLSruP-AOJdsU9bY5ohUagogm9i/edit?gid=1791788095#gid=1791788095",
    category: "controle",
    description: "Atendimentos Lado A",
    theme: "blue"
  },
  {
    title: "Controle Lado B",
    icon: "fas fa-clipboard-list",
    url: "https://docs.google.com/spreadsheets/d/15wvx-LH-YVAY9tD2sn6nso-GNiN4eHbP/edit?gid=171597497#gid=171597497",
    category: "controle",
    description: "Atendimentos Lado B",
    theme: "pink"
  }
];

export const STATION_LINKS = [
  { name: "Posto A", url: "https://drive.google.com/drive/folders/1IHIQnfmUqNPOuRk2iATKZfNGIo7yQFxL" },
  { name: "Posto B", url: "https://drive.google.com/drive/folders/1Bj6GJTpr-buvYPqXAAw0jPQDAW2mLcqX" },
];