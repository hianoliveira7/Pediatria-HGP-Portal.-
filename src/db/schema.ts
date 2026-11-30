import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

export const profiles = pgTable('profiles', {
  id: text('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  full_name: text('full_name').notNull(),
  role: text('role').notNull().default('user'),
  is_approved: boolean('is_approved').notNull().default(false),
  avatar_url: text('avatar_url'),
  phone: text('phone'),
  professional_register: text('professional_register'),
  birth_date: text('birth_date'),
  specialty: text('specialty'),
  emergency_contact: text('emergency_contact'),
  status: text('status').default('Disponível'),
  status_updated_at: timestamp('status_updated_at', { withTimezone: true }).defaultNow(),
  last_seen_at: timestamp('last_seen_at', { withTimezone: true }).defaultNow(),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const admissions = pgTable('admissions', {
  id: uuid('id').defaultRandom().primaryKey(),
  patient_name: text('patient_name').notNull(),
  posto: text('posto').notNull(),
  leito: text('leito').notNull(),
  birth_date: text('birth_date'),
  age: text('age'),
  height_cm: doublePrecision('height_cm'),
  gender: text('gender'),
  ims_score: integer('ims_score').default(0),
  mrc_score: integer('mrc_score').default(0),
  is_vm: boolean('is_vm').default(false),
  modo_ventilatorio: text('modo_ventilatorio'),
  data_intubacao: text('data_intubacao'),
  rima_labial: doublePrecision('rima_labial'),
  ett_number: doublePrecision('ett_number'),
  has_cuff: boolean('has_cuff'),
  other_device: text('other_device'),
  diagnostico: text('diagnostico'),
  comorbidades: text('comorbidades'),
  peso_ideal_estimado: doublePrecision('peso_ideal_estimado'),
  vc_ideal_6ml: doublePrecision('vc_ideal_6ml'),
  vc_ideal_7ml: doublePrecision('vc_ideal_7ml'),
  vc_ideal_8ml: doublePrecision('vc_ideal_8ml'),
  created_by: text('created_by').references(() => profiles.id, { onDelete: 'set null' }),
  creator_name: text('creator_name'),
  is_active: boolean('is_active').notNull().default(true),
  outcome_date: timestamp('outcome_date', { withTimezone: true }),
  data_extubacao: timestamp('data_extubacao', { withTimezone: true }),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const evolutions = pgTable('evolutions', {
  id: uuid('id').defaultRandom().primaryKey(),
  admission_id: uuid('admission_id')
    .notNull()
    .references(() => admissions.id, { onDelete: 'cascade' }),
  posto: text('posto'),
  leito: text('leito'),
  turno: text('turno'),
  medico: text('medico'),
  enfermeiro: text('enfermeiro'),
  is_sedated: boolean('is_sedated').default(false),
  rass: text('rass'),
  glasgow: integer('glasgow'),
  nivel_independencia: text('nivel_independencia'),
  ritmo_cardiaco: text('ritmo_cardiaco'),
  hemodinamica: text('hemodinamica'),
  dvas: text('dvas'),
  is_vm: boolean('is_vm').default(false),
  modo_vm: text('modo_vm'),
  parametros_vm: text('parametros_vm'),
  tipo_via_aerea: text('tipo_via_aerea'),
  outro_disp: text('outro_disp'),
  tqt_ar_ambiente: boolean('tqt_ar_ambiente').default(false),
  marcadores_resp: text('marcadores_resp'),
  padrao_resp: text('padrao_resp'),
  spo2: text('spo2'),
  esforco_resp: text('esforco_resp'),
  ausculta_pulmonar: text('ausculta_pulmonar'),
  exames_imagem: text('exames_imagem'),
  raio_x: text('raio_x'),
  fss_score: integer('fss_score').default(0),
  ims_score: integer('ims_score').default(0),
  forca_muscular: integer('forca_muscular').default(0),
  metas_motoras: jsonb('metas_motoras').$type<string[]>().default([]),
  metas_resp: jsonb('metas_resp').$type<string[]>().default([]),
  obs_matutino: text('obs_matutino'),
  obs_vespertino: text('obs_vespertino'),
  obs_noite: text('obs_noite'),
  tre_elegivel: boolean('tre_elegivel'),
  data_tre: text('data_tre'),
  motivo_nao_tre: text('motivo_nao_tre'),
  fim_vm: boolean('fim_vm').default(false),
  motivo_fim_vm: text('motivo_fim_vm'),
  falha_extubacao: boolean('falha_extubacao').default(false),
  data_falha_ext: text('data_falha_ext'),
  motivo_falha_ext: text('motivo_falha_ext'),
  houve_aspiracao: boolean('houve_aspiracao').default(false),
  data_aspiracao: text('data_aspiracao'),
  desfecho_plantao: text('desfecho_plantao'),
  data_desfecho: text('data_desfecho'),
  condutas_motoras: jsonb('condutas_motoras').$type<string[]>().default([]),
  condutas_resp: jsonb('condutas_resp').$type<string[]>().default([]),
  nova_intubacao: boolean('nova_intubacao').default(false),
  motivo_nova_intubacao: text('motivo_nova_intubacao'),
  is_reintubacao: boolean('is_reintubacao').default(false),
  motivo_reintubacao: text('motivo_reintubacao'),
  is_falha_extubacao_reint: boolean('is_falha_extubacao_reint').default(false),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const announcements = pgTable('announcements', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  priority: text('priority').notNull().default('media'),
  active: boolean('active').notNull().default(true),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const roster = pgTable('roster', {
  id: uuid('id').defaultRandom().primaryKey(),
  month_year: text('month_year').notNull(),
  date: text('date').notNull(),
  period: text('period').notNull(),
  staff: jsonb('staff').$type<string[]>().notNull().default([]),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const documents = pgTable('documents', {
  id: uuid('id').defaultRandom().primaryKey(),
  title: text('title').notNull(),
  folder_name: text('folder_name').notNull().default('Geral'),
  file_path: text('file_path').notNull(),
  category: text('category').notNull(),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const userTasks = pgTable('user_tasks', {
  id: uuid('id').defaultRandom().primaryKey(),
  sender_id: text('sender_id').references(() => profiles.id, { onDelete: 'set null' }),
  sender_name: text('sender_name').notNull(),
  sender_role: text('sender_role').default('user'),
  recipient_id: text('recipient_id').references(() => profiles.id, { onDelete: 'set null' }),
  patient_name: text('patient_name'),
  message: text('message').notNull(),
  is_read: boolean('is_read').notNull().default(false),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const chatMessages = pgTable('chat_messages', {
  id: uuid('id').defaultRandom().primaryKey(),
  sender_id: text('sender_id').notNull(),
  sender_name: text('sender_name').notNull(),
  message: text('message').notNull(),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const privateMessages = pgTable('private_messages', {
  id: uuid('id').defaultRandom().primaryKey(),
  sender_id: text('sender_id').notNull(),
  recipient_id: text('recipient_id').notNull(),
  message: text('message').notNull(),
  is_read: boolean('is_read').notNull().default(false),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const staffCatalog = pgTable('staff_catalog', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  type: text('type').notNull(),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const conducts = pgTable('conducts', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  type: text('type').notNull(),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const goals = pgTable('goals', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  type: text('type').notNull(),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const sheetConfig = pgTable('sheet_config', {
  id: serial('id').primaryKey(),
  category: text('category').notNull(),
  label: text('label').notNull(),
});

export const passwordResetRequests = pgTable('password_reset_requests', {
  id: uuid('id').defaultRandom().primaryKey(),
  user_id: text('user_id'),
  email: text('email').notNull(),
  full_name: text('full_name').notNull(),
  new_password_plain: text('new_password_plain').notNull(),
  status: text('status').notNull().default('pending'),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  resolved_at: timestamp('resolved_at', { withTimezone: true }),
});

export const icuCareUnits = pgTable('icu_care_units', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  bed_range: text('bed_range'),
  bed_count: integer('bed_count').notNull().default(10),
  census_reference_shift: text('census_reference_shift').notNull().default('Manhã'),
  census_reference_hour: text('census_reference_hour').default('08:00'),
  census_consolidation_mode: text('census_consolidation_mode').default('daily_mean'),
  is_active: boolean('is_active').notNull().default(true),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const icuIndicatorPermissions = pgTable('icu_indicator_permissions', {
  user_id: text('user_id').primaryKey(),
  indicator_role: text('indicator_role').notNull(),
  updated_by_id: text('updated_by_id'),
  updated_by_name: text('updated_by_name'),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const icuIndicatorShifts = pgTable('icu_indicator_shifts', {
  id: uuid('id').defaultRandom().primaryKey(),
  professional_id: text('professional_id').notNull(),
  professional_name: text('professional_name').notNull(),
  unit_id: text('unit_id')
    .notNull()
    .references(() => icuCareUnits.id, { onDelete: 'restrict' }),
  unit_name: text('unit_name').notNull(),
  shift_date: text('shift_date').notNull(),
  shift_type: text('shift_type').notNull(),
  status: text('status').notNull(),
  patients_hospitalized: integer('patients_hospitalized'),
  patients_on_mv: integer('patients_on_mv'),
  patients_intubated_tot: integer('patients_intubated_tot'),
  patients_tracheostomized: integer('patients_tracheostomized'),
  respiratory_conducts: integer('respiratory_conducts'),
  patients_tqt_off_mv: integer('patients_tqt_off_mv'),
  patients_oxygen_therapy: integer('patients_oxygen_therapy'),
  patients_niv: integer('patients_niv'),
  patients_weaning_eligible: integer('patients_weaning_eligible'),
  patients_sbt_performed: integer('patients_sbt_performed'),
  patients_sbt_failed: integer('patients_sbt_failed'),
  extubations_planned: integer('extubations_planned'),
  extubations_medical_decision: integer('extubations_medical_decision'),
  extubations_unplanned: integer('extubations_unplanned'),
  reintubations_under_48h: integer('reintubations_under_48h'),
  eligible_extubations_48h_completed: integer('eligible_extubations_48h_completed'),
  extubations_48h_pending_followup: integer('extubations_48h_pending_followup'),
  tqt_returned_mv_under_72h: integer('tqt_returned_mv_under_72h'),
  tqt_weanings_72h_completed: integer('tqt_weanings_72h_completed'),
  tqt_weanings_72h_pending_followup: integer('tqt_weanings_72h_pending_followup'),
  mobilization_indicated: integer('mobilization_indicated'),
  mobilized_out_of_bed: integer('mobilized_out_of_bed'),
  sat_in_bed_above_45: integer('sat_in_bed_above_45'),
  sat_in_armchair: integer('sat_in_armchair'),
  ambulated: integer('ambulated'),
  therapeutic_walk: integer('therapeutic_walk'),
  resistance_or_cycle_exercises: integer('resistance_or_cycle_exercises'),
  submitted_at: text('submitted_at'),
  validated_at: text('validated_at'),
  validated_by_id: text('validated_by_id'),
  validated_by_name: text('validated_by_name'),
  return_justification: text('return_justification'),
  correction_requested_at: text('correction_requested_at'),
  correction_requested_reason: text('correction_requested_reason'),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const icuIndicatorAuditLogs = pgTable('icu_indicator_audit_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  shift_id: uuid('shift_id'),
  action: text('action').notNull(),
  actor_id: text('actor_id').notNull(),
  actor_name: text('actor_name').notNull(),
  actor_role: text('actor_role').notNull(),
  previous_status: text('previous_status'),
  new_status: text('new_status'),
  details: text('details').notNull(),
  justification: text('justification'),
  snapshot_json: jsonb('snapshot_json').$type<Record<string, any> | null>(),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const uploadedFiles = pgTable('uploaded_files', {
  id: uuid('id').defaultRandom().primaryKey(),
  bucket: text('bucket').notNull(),
  path: text('path').notNull(),
  content_type: text('content_type').notNull(),
  data_base64: text('data_base64').notNull(),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const profilesRelations = relations(profiles, ({ many }) => ({
  admissions: many(admissions),
}));

export const admissionsRelations = relations(admissions, ({ one, many }) => ({
  creator: one(profiles, {
    fields: [admissions.created_by],
    references: [profiles.id],
  }),
  evolutions: many(evolutions),
}));

export const evolutionsRelations = relations(evolutions, ({ one }) => ({
  admission: one(admissions, {
    fields: [evolutions.admission_id],
    references: [admissions.id],
  }),
}));

export const icuCareUnitsRelations = relations(icuCareUnits, ({ many }) => ({
  shifts: many(icuIndicatorShifts),
}));

export const icuIndicatorShiftsRelations = relations(icuIndicatorShifts, ({ one }) => ({
  unit: one(icuCareUnits, {
    fields: [icuIndicatorShifts.unit_id],
    references: [icuCareUnits.id],
  }),
}));
