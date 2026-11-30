export type IndicatorRole = 'FISIOTERAPEUTA' | 'COORDENADOR' | 'ADMINISTRADOR';

export type IndicatorShiftType = 'Manhã' | 'Noite';

export type IndicatorShiftStatus =
  | 'RASCUNHO'
  | 'AGUARDANDO_VALIDACAO'
  | 'APROVADO'
  | 'DEVOLVIDO_CORRECAO';

export type CensusConsolidationMode = 'daily_mean' | 'reference_shift';

export interface CareUnitConfig {
  id: string;
  name: string;
  bed_range?: string; // Ex: "Leitos 01 a 10"
  bed_count: number; // Leitos operacionais do Posto
  census_reference_shift: IndicatorShiftType;
  census_reference_hour?: string; // Ex: "08:00"
  census_consolidation_mode?: CensusConsolidationMode;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export const DEFAULT_POSTOS: CareUnitConfig[] = [
  { id: 'posto-a', name: 'Posto A', bed_range: 'Leitos 01 a 10', bed_count: 10, census_reference_shift: 'Manhã', census_reference_hour: '08:00', census_consolidation_mode: 'daily_mean', is_active: true },
  { id: 'posto-b', name: 'Posto B', bed_range: 'Leitos 11 a 20', bed_count: 10, census_reference_shift: 'Manhã', census_reference_hour: '08:00', census_consolidation_mode: 'daily_mean', is_active: true },
];

export interface IndicatorPermissionEntry {
  user_id: string;
  indicator_role: IndicatorRole;
  updated_by_id?: string | null;
  updated_by_name?: string | null;
  updated_at?: string;
}

export interface IndicatorNumericMetrics {
  // Etapa 2 — Censo Assistencial
  patients_hospitalized: number | null;
  patients_on_mv: number | null;
  patients_intubated_tot: number | null;
  patients_tracheostomized: number | null;
  respiratory_conducts: number | null;
  patients_tqt_off_mv: number | null;
  patients_oxygen_therapy: number | null;
  patients_niv: number | null;
  // Etapa 3 — Ventilação Mecânica e Desmame (Acompanhamento)
  patients_weaning_eligible: number | null;
  patients_sbt_performed: number | null;
  patients_sbt_failed: number | null;
  // Etapa 3 — Ventilação Mecânica e Desmame (Eventos Ventilatórios + Acompanhamento Concluído)
  extubations_planned: number | null;
  extubations_medical_decision: number | null;
  extubations_unplanned: number | null;
  reintubations_under_48h: number | null;
  eligible_extubations_48h_completed: number | null;
  extubations_48h_pending_followup: number | null;
  tqt_returned_mv_under_72h: number | null;
  tqt_weanings_72h_completed: number | null;
  tqt_weanings_72h_pending_followup: number | null;
  // Etapa 4 — Mobilização e Funcionalidade
  mobilization_indicated: number | null;
  mobilized_out_of_bed: number | null;
  sat_in_bed_above_45: number | null;
  sat_in_armchair: number | null;
  ambulated: number | null;
  therapeutic_walk: number | null;
  resistance_or_cycle_exercises: number | null;
}

export interface CareIndicatorShift extends IndicatorNumericMetrics {
  id: string;
  professional_id: string;
  professional_name: string;
  unit_id: string;
  unit_name: string;
  shift_date: string; // YYYY-MM-DD
  shift_type: IndicatorShiftType;
  status: IndicatorShiftStatus;
  submitted_at?: string | null;
  validated_at?: string | null;
  validated_by_id?: string | null;
  validated_by_name?: string | null;
  return_justification?: string | null;
  correction_requested_at?: string | null;
  correction_requested_reason?: string | null;
  created_at: string;
  updated_at: string;
}

export type AuditActionType =
  | 'RASCUNHO_CRIADO'
  | 'RASCUNHO_ATUALIZADO'
  | 'ENVIADO_PARA_VALIDACAO'
  | 'APROVADO'
  | 'DEVOLVIDO_PARA_CORRECAO'
  | 'CORRECAO_REENVIADA'
  | 'SOLICITACAO_CORRECAO'
  | 'UNIDADE_ATUALIZADA'
  | 'PERMISSAO_ATUALIZADA'
  | 'REGISTRO_EXCLUIDO';

export interface CareIndicatorAuditLog {
  id: string;
  shift_id: string | null;
  action: AuditActionType | string;
  actor_id: string;
  actor_name: string;
  actor_role: string;
  previous_status?: string | null;
  new_status?: string | null;
  details: string;
  justification?: string | null;
  snapshot_json?: Record<string, any> | null;
  created_at: string;
}

export type MetricCategoryGroup =
  | 'CENSO'
  | 'DESMAME'
  | 'EVENTOS_VM'
  | 'MOBILIZACAO';

export type MetricAggregationNature =
  | 'CENSUS_DAY'
  | 'PATIENT_SHIFT'
  | 'PROCEDURE'
  | 'EVENT';

export interface IndicatorFieldDefinition {
  key: keyof IndicatorNumericMetrics;
  label: string;
  shortLabel: string;
  description?: string;
  category: MetricCategoryGroup;
  nature: MetricAggregationNature;
  optional?: boolean;
}

export const NATURE_BADGE_LABELS: Record<MetricAggregationNature, string> = {
  CENSUS_DAY: 'Pacientes-dia (Censo Único)',
  PATIENT_SHIFT: 'Pacientes por plantão',
  PROCEDURE: 'Procedimentos',
  EVENT: 'Eventos',
};

export const INDICATOR_FIELDS: IndicatorFieldDefinition[] = [
  // Etapa 2 — Censo Assistencial
  {
    key: 'patients_hospitalized',
    label: 'Número de pacientes internados',
    shortLabel: 'Pacientes internados',
    description: 'Total de pacientes ocupando leitos da unidade neste plantão (censo diário).',
    category: 'CENSO',
    nature: 'CENSUS_DAY',
  },
  {
    key: 'patients_on_mv',
    label: 'Número de pacientes em ventilação mecânica',
    shortLabel: 'Em ventilação mecânica',
    description: 'Pacientes sob suporte ventilatório invasivo durante o plantão (censo diário).',
    category: 'CENSO',
    nature: 'CENSUS_DAY',
  },
  {
    key: 'patients_intubated_tot',
    label: 'Número de pacientes intubados (TOT)',
    shortLabel: 'Intubados (TOT)',
    description: 'Pacientes com tubo orotraqueal em assistência ventilatória (censo diário).',
    category: 'CENSO',
    nature: 'CENSUS_DAY',
  },
  {
    key: 'patients_tracheostomized',
    label: 'Número de pacientes traqueostomizados (TQT)',
    shortLabel: 'Traqueostomizados (TQT)',
    description: 'Total de pacientes com cânula de traqueostomia (em VM ou fora da VM).',
    category: 'CENSO',
    nature: 'CENSUS_DAY',
  },
  {
    key: 'respiratory_conducts',
    label: 'Número de condutas respiratórias',
    shortLabel: 'Condutas respiratórias',
    description: 'Manobras de reexpansão, higiene brônquica ou treinamento muscular respiratório.',
    category: 'CENSO',
    nature: 'PROCEDURE',
  },
  {
    key: 'patients_tqt_off_mv',
    label: 'Número de pacientes em TQT fora da VM',
    shortLabel: 'TQT fora da VM',
    description: 'Pacientes traqueostomizados em respiração espontânea (censo diário).',
    category: 'CENSO',
    nature: 'CENSUS_DAY',
  },
  {
    key: 'patients_oxygen_therapy',
    label: 'Número de pacientes em oxigenoterapia',
    shortLabel: 'Oxigenoterapia',
    description: 'Pacientes utilizando cateter nasal, máscara ou macronebulização (censo diário).',
    category: 'CENSO',
    nature: 'CENSUS_DAY',
  },
  {
    key: 'patients_niv',
    label: 'Número de pacientes que realizaram VNI',
    shortLabel: 'Realizaram VNI',
    description: 'Pacientes submetidos à ventilação não invasiva no turno (pacientes por plantão).',
    category: 'CENSO',
    nature: 'PATIENT_SHIFT',
  },
  // Etapa 3A — Acompanhamento do Desmame
  {
    key: 'patients_weaning_eligible',
    label: 'Número de pacientes com critérios para desmame da VM',
    shortLabel: 'Critérios p/ desmame',
    description: 'Pacientes em VM elegíveis conforme critérios clínicos de desmame.',
    category: 'DESMAME',
    nature: 'PATIENT_SHIFT',
  },
  {
    key: 'patients_sbt_performed',
    label: 'Número de pacientes que realizaram TRE',
    shortLabel: 'Realizaram TRE',
    description: 'Pacientes submetidos ao Teste de Respiração Espontânea no plantão.',
    category: 'DESMAME',
    nature: 'EVENT',
  },
  {
    key: 'patients_sbt_failed',
    label: 'Número de pacientes que falharam no TRE',
    shortLabel: 'Falharam no TRE',
    description: 'Pacientes que apresentaram intolerância ou falha durante o TRE.',
    category: 'DESMAME',
    nature: 'EVENT',
  },
  // Etapa 3B — Eventos Ventilatórios + Campos Complementares dos Denominadores
  {
    key: 'extubations_planned',
    label: 'Número de extubações programadas',
    shortLabel: 'Extubações programadas',
    description: 'Retiradas de TOT planejadas após sucesso no protocolo de desmame.',
    category: 'EVENTOS_VM',
    nature: 'EVENT',
  },
  {
    key: 'extubations_medical_decision',
    label: 'Número de extubações a critério médico',
    shortLabel: 'Extubações critério médico',
    description: 'Extubações realizadas por decisão clínica da equipe médica.',
    category: 'EVENTOS_VM',
    nature: 'EVENT',
  },
  {
    key: 'extubations_unplanned',
    label: 'Número de extubações não planejadas (acidentais)',
    shortLabel: 'Extubações não planejadas',
    description: 'Saída acidental ou autoextubação registrada durante o turno.',
    category: 'EVENTOS_VM',
    nature: 'EVENT',
  },
  {
    key: 'reintubations_under_48h',
    label: 'Número de pacientes reintubados em menos de 48 horas após extubação',
    shortLabel: 'Reintubados < 48h',
    description: 'Retorno à intubação orotraqueal em janela inferior a 48 horas.',
    category: 'EVENTOS_VM',
    nature: 'EVENT',
  },
  {
    key: 'eligible_extubations_48h_completed',
    label: 'Extubações elegíveis com acompanhamento de 48h concluído (denominador)',
    shortLabel: 'Extubações elegíveis 48h concluídas',
    description: 'Denominador oficial da taxa de reintubação: extubações elegíveis cuja janela de 48h já encerrou.',
    category: 'EVENTOS_VM',
    nature: 'EVENT',
  },
  {
    key: 'extubations_48h_pending_followup',
    label: 'Extubações ainda em acompanhamento (< 48h não concluído)',
    shortLabel: 'Extubações em acomp. (<48h)',
    description: 'Eventos recentes cuja janela de 48h ainda não terminou (não entram no denominador definitivo).',
    category: 'EVENTOS_VM',
    nature: 'EVENT',
    optional: true,
  },
  {
    key: 'tqt_returned_mv_under_72h',
    label: 'Número de pacientes traqueostomizados que retornaram à VM em menos de 72 horas após retirada da VM',
    shortLabel: 'TQT retorno à VM < 72h',
    description: 'Pacientes em TQT que necessitaram reconexão à VM antes de completar 72h.',
    category: 'EVENTOS_VM',
    nature: 'EVENT',
  },
  {
    key: 'tqt_weanings_72h_completed',
    label: 'Retiradas da VM em TQT elegíveis com acompanhamento de 72h concluído (denominador)',
    shortLabel: 'Retiradas TQT 72h concluídas',
    description: 'Denominador oficial da taxa de retorno à VM em TQT: retiradas cuja janela de 72h já encerrou.',
    category: 'EVENTOS_VM',
    nature: 'EVENT',
  },
  {
    key: 'tqt_weanings_72h_pending_followup',
    label: 'Retiradas da VM em TQT ainda em acompanhamento (< 72h não concluído)',
    shortLabel: 'Retiradas TQT em acomp. (<72h)',
    description: 'Retiradas recentes cuja janela de 72h ainda não terminou (não entram no denominador definitivo).',
    category: 'EVENTOS_VM',
    nature: 'EVENT',
    optional: true,
  },
  // Etapa 4 — Mobilização e Funcionalidade
  {
    key: 'mobilization_indicated',
    label: 'Número de pacientes com indicação de mobilização fora do leito',
    shortLabel: 'Indicação mobilização',
    description: 'Pacientes clinicamente aptos e com indicação de saída do leito (denominador da cobertura).',
    category: 'MOBILIZACAO',
    nature: 'PATIENT_SHIFT',
  },
  {
    key: 'mobilized_out_of_bed',
    label: 'Número de pacientes que mobilizaram fora do leito',
    shortLabel: 'Mobilizaram fora do leito',
    description: 'Pacientes únicos efetivamente mobilizados fora do leito durante o plantão.',
    category: 'MOBILIZACAO',
    nature: 'PATIENT_SHIFT',
  },
  {
    key: 'sat_in_bed_above_45',
    label: 'Número de pacientes que sedestaram no leito (cabeceira acima de 45°)',
    shortLabel: 'Sedestação leito > 45°',
    description: 'Pacientes posicionados em sedestação no leito com elevação > 45° (pode haver sobreposição).',
    category: 'MOBILIZACAO',
    nature: 'PROCEDURE',
  },
  {
    key: 'sat_in_armchair',
    label: 'Número de pacientes que sedestaram na poltrona',
    shortLabel: 'Sedestação na poltrona',
    description: 'Pacientes transferidos e mantidos em sedestação na poltrona (pode haver sobreposição).',
    category: 'MOBILIZACAO',
    nature: 'PROCEDURE',
  },
  {
    key: 'ambulated',
    label: 'Número de pacientes que deambularam, com ou sem auxílio',
    shortLabel: 'Deambularam',
    description: 'Pacientes que realizaram treino de marcha ou deambulação (pode haver sobreposição).',
    category: 'MOBILIZACAO',
    nature: 'PROCEDURE',
  },
  {
    key: 'therapeutic_walk',
    label: 'Número de pacientes que realizaram passeio terapêutico',
    shortLabel: 'Passeio terapêutico',
    description: 'Pacientes que realizaram saída externa/passeio terapêutico assistido (pode haver sobreposição).',
    category: 'MOBILIZACAO',
    nature: 'PROCEDURE',
  },
  {
    key: 'resistance_or_cycle_exercises',
    label: 'Número de pacientes que realizaram exercícios com halteres, caneleiras e cicloergômetro',
    shortLabel: 'Halteres / Caneleiras / Ciclo',
    description: 'Total de exercícios terapêuticos resistidos ou cicloergometria registrados no turno.',
    category: 'MOBILIZACAO',
    nature: 'PROCEDURE',
  },
];

export const EMPTY_METRICS: IndicatorNumericMetrics = {
  patients_hospitalized: null,
  patients_on_mv: null,
  patients_intubated_tot: null,
  patients_tracheostomized: null,
  respiratory_conducts: null,
  patients_tqt_off_mv: null,
  patients_oxygen_therapy: null,
  patients_niv: null,
  patients_weaning_eligible: null,
  patients_sbt_performed: null,
  patients_sbt_failed: null,
  extubations_planned: null,
  extubations_medical_decision: null,
  extubations_unplanned: null,
  reintubations_under_48h: null,
  eligible_extubations_48h_completed: null,
  extubations_48h_pending_followup: null,
  tqt_returned_mv_under_72h: null,
  tqt_weanings_72h_completed: null,
  tqt_weanings_72h_pending_followup: null,
  mobilization_indicated: null,
  mobilized_out_of_bed: null,
  sat_in_bed_above_45: null,
  sat_in_armchair: null,
  ambulated: null,
  therapeutic_walk: null,
  resistance_or_cycle_exercises: null,
};

export interface ValidationRuleIssue {
  id: string;
  severity: 'error' | 'warning';
  step: 2 | 3 | 4;
  fields: (keyof IndicatorNumericMetrics)[];
  message: string;
}

export interface DashboardFilters {
  startDate: string;
  endDate: string;
  month: number | 'ALL';
  year: number;
  unitId: string | 'ALL';
  shiftType: IndicatorShiftType | 'ALL';
  professionalId: string | 'ALL';
  status: IndicatorShiftStatus | 'ALL' | 'ENVIADOS';
}

export interface DailyShiftSnapshotView {
  patients_hospitalized: number | null;
  patients_on_mv: number | null;
  respiratory_conducts: number | null;
  sbt_performed: number | null;
  mobilized_out_of_bed: number | null;
  professional_name: string;
}

export interface DailyConsolidationRow {
  date: string;
  label: string;
  unitName: string;
  morning: DailyShiftSnapshotView | null;
  night: DailyShiftSnapshotView | null;
  consolidatedHospitalized: number | null;
  consolidatedMv: number | null;
  consolidatedTot: number | null;
  consolidatedTqt: number | null;
  consolidatedTqtOffVm: number | null;
  consolidatedO2: number | null;
  dayRespiratoryConducts: number;
  dayExtubationsTotal: number;
  dayMobilizedOutOfBed: number;
}

export interface QualityControlReport {
  officialOnlyEnforced: boolean;
  excludedPendingOrReturnedCount: number;
  excludedDraftCount: number;
  duplicateRecordsIgnoredCount: number;
  incompleteRecordsCount: number;
  missingShiftSlotsCount: number;
  missingShiftExamples: string[];
  zeroDenominatorRates: string[];
  inconsistentRecordsCount: number;
  extubationsPendingFollowupTotal: number;
  tqtPendingFollowupTotal: number;
}

export interface PostoComparisonItem {
  unitId: string;
  unitName: string;
  bedRange?: string;
  bedCount: number;
  shiftsRecorded: number;
  expectedShifts: number;
  censusDaysCount: number;
  avgDailyHospitalized: number | null;
  avgDailyMv: number | null;
  occupancyRate: number | null;
  mvUtilizationRate: number | null;
  totalRespiratoryConducts: number;
  sbtPerformed: number;
  sbtSuccessRate: number | null;
  reintubationRate: number | null;
  tqtReturnMvRate: number | null;
  mobilizationIndicated: number;
  mobilizedOutOfBed: number;
  mobilizationCoverageRate: number | null;
}

export interface ComputedIndicatorSummary {
  totalShiftsRecorded: number;
  expectedShifts: number;
  awaitingValidationCount: number;
  returnedForCorrectionCount: number;
  approvedCount: number;
  draftCount: number;
  censusDaysCount: number;
  patientDays: number;
  mvPatientDays: number;
  availableBedDays: number;
  avgDailyHospitalized: number | null;
  avgDailyMv: number | null;
  avgDailyIntubatedTot: number | null;
  avgDailyTracheostomized: number | null;
  avgDailyTqtOffVm: number | null;
  avgDailyOxygenTherapy: number | null;
  totalRespiratoryConducts: number;
  totalNivPatientsByShift: number;
  totalShiftAttendances: number;
  sbtSuccessfulCount: number;
  totalExtubations: number;
  totalMobilizedOutOfBed: number;
  mobilizationIndicatedNotMobilized: number;
  totalTherapeuticExercises: number;
  totals: Record<keyof IndicatorNumericMetrics, number>;
  occupancyRate: number | null;
  mvUtilizationRate: number | null;
  sbtSuccessRate: number | null;
  sbtFailureRate: number | null;
  reintubationRate: number | null;
  tqtReturnMvRate: number | null;
  mobilizationCoverageRate: number | null;
  armchairRate: number | null;
  ambulationRate: number | null;
  therapeuticWalkRate: number | null;
  denominators: {
    occupancy: { num: number; den: number; formula: string };
    mvUtilization: { num: number; den: number; formula: string };
    sbtSuccess: { num: number; den: number; formula: string };
    sbtFailure: { num: number; den: number; formula: string };
    reintubation: { num: number; den: number; formula: string };
    tqtReturnMv: { num: number; den: number; formula: string };
    mobilizationCoverage: { num: number; den: number; formula: string };
    armchair: { num: number; den: number; formula: string };
    ambulation: { num: number; den: number; formula: string };
    therapeuticWalk: { num: number; den: number; formula: string };
  };
  dailyConsolidation: DailyConsolidationRow[];
  dailySeries: {
    date: string;
    label: string;
    hospitalized: number;
    mv: number;
    respiratoryConducts: number;
    mobilizedOutOfBed: number;
    sbtPerformed: number;
    extubationsTotal: number;
  }[];
  shiftComparison: {
    morningCount: number;
    nightCount: number;
    morningAvgHospitalized: number | null;
    nightAvgHospitalized: number | null;
    morningAvgMv: number | null;
    nightAvgMv: number | null;
    morningConducts: number;
    nightConducts: number;
    morningMobilized: number;
    nightMobilized: number;
    morningSbt: number;
    nightSbt: number;
  };
  monthlySeries: {
    monthIndex: number;
    monthLabel: string;
    shiftsCount: number;
    avgHospitalized: number | null;
    avgMv: number | null;
    respiratoryConducts: number;
    mobilizedOutOfBed: number;
    sbtSuccessRate: number | null;
    mobilizationCoverageRate: number | null;
    occupancyRate: number | null;
  }[];
  postoComparison: PostoComparisonItem[];
  qualityControl: QualityControlReport;
}
