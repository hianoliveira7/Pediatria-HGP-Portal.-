
import { differenceInDays, startOfDay, endOfDay, isWithinInterval, min, max, eachDayOfInterval, format } from 'date-fns';

/**
 * Centralized logic for clinical indicators to ensure consistency across the app.
 */

export interface PatientDay {
  date: Date;
  admissionId: string;
  patientName: string;
  bed: string;
  isVm: boolean;
  isTqt: boolean;
  isO2: boolean;
  isVni: boolean;
  isArAmbiente?: boolean;
  o2Interface?: string;
  posto: string;
  fraction: number; // Fraction of the day the patient was present (0 to 1)
}

export interface MonthlyMetrics {
  patientDays: number;
  vmDays: number;
  o2Days: number;
  tqtDays: number;
  tqtOutsideVmDays: number;
  arAmbienteDays?: number;
  totalArAmbienteDays?: number;
  occupancyRate: number; // Based on a fixed capacity or just average
  avgOccupancy: number;
  avgVmPatients: number;
  avgO2Patients: number;
  vmUtilizationRate: number;
  o2UtilizationRate: number;
  tqtIncidence: number;
  avgVm: number;
  avgO2: number;
  avgVni: number;
  totalPatientDays: number;
  totalVmDays: number;
  totalO2Days: number;
  totalVniDays: number;
  totalTqtOutsideVmDays: number;
  vniUtilizationRate: number;
  tqtOutsideVmIncidence: number;
  avgTqtOutsideVm: number;
}

/**
 * Calculates patient-days and support-days by analyzing the timeline of each admission.
 * This is more accurate than midnight snapshots as it accounts for duration.
 */
export const calculatePatientDays = (
  admissions: any[],
  evolutions: any[],
  startDate: Date,
  endDate: Date
): PatientDay[] => {
  const allPatientDays: PatientDay[] = [];
  const periodStart = startDate;
  const periodEnd = endDate;

  // Pré-indexar evoluções por admission_id com timestamps numéricos pré-calculados
  const evosByAdmission = new Map<string, any[]>();
  evolutions.forEach(e => {
    const timeMs = e._timeMs ?? new Date(e.created_at).getTime();
    const evoWithTime = e._timeMs ? e : { ...e, _timeMs: timeMs };
    let list = evosByAdmission.get(e.admission_id);
    if (!list) {
      list = [];
      evosByAdmission.set(e.admission_id, list);
    }
    list.push(evoWithTime);
  });

  // Ordena a lista de cada paciente por data uma única vez
  evosByAdmission.forEach(list => {
    list.sort((a, b) => a._timeMs - b._timeMs);
  });

  admissions.forEach(adm => {
    const admitDate = new Date(adm.created_at);
    const outcomeDate = adm.outcome_date ? new Date(adm.outcome_date) : new Date(); // Use now if still active
    
    // Intersection of admission interval and report interval
    const start = max([admitDate, periodStart]);
    const end = min([outcomeDate, periodEnd]);

    if (start > end) return; // Admission outside period

    const days = eachDayOfInterval({ start: startOfDay(start), end: startOfDay(end) });
    const pEvos = evosByAdmission.get(adm.id) || [];

    days.forEach((day: Date) => {
      const dayEnd = endOfDay(day);
      const dayStart = startOfDay(day);
      const dayStartMs = dayStart.getTime();
      const dayEndMs = dayEnd.getTime();

      // Encontra a última evolução ANTES ou NESTE dia sem criar novos objetos Date
      let lastEvoBeforeDay: any = null;
      for (let i = pEvos.length - 1; i >= 0; i--) {
        if (pEvos[i]._timeMs <= dayEndMs) {
          lastEvoBeforeDay = pEvos[i];
          break;
        }
      }
      
      // Baseline state
      const baselineState = lastEvoBeforeDay || adm;

      // Avalia evoluções ocorridas no próprio dia
      let hasVmOnDay = false;
      let hasTqtOnDay = false;
      let hasVniOnDay = false;
      let hasO2OnDay = false;
      let dayO2Disp: string | undefined = undefined;

      for (let i = 0; i < pEvos.length; i++) {
        const evo = pEvos[i];
        if (evo._timeMs >= dayStartMs && evo._timeMs <= dayEndMs) {
          if (evo.is_vm) hasVmOnDay = true;
          if (evo.tipo_via_aerea === 'TQT' || evo.tqt_ar_ambiente) hasTqtOnDay = true;
          if (evo.is_vni || (evo.outro_disp && evo.outro_disp.includes('VNI'))) hasVniOnDay = true;
          if (evo.outro_disp && evo.outro_disp !== 'Ar Ambiente' && !evo.is_vni && !evo.is_vm) {
            hasO2OnDay = true;
            dayO2Disp = evo.outro_disp;
          }
        }
      }

      let isVm = !!baselineState.is_vm || hasVmOnDay;
      let isTqt = baselineState.tipo_via_aerea === 'TQT' || !!baselineState.tqt_ar_ambiente || hasTqtOnDay;
      let isVni = !!baselineState.is_vni || (baselineState.outro_disp && baselineState.outro_disp.includes('VNI')) || hasVniOnDay;
      let isO2 = (baselineState.outro_disp && baselineState.outro_disp !== 'Ar Ambiente' && !isVni && !isVm) || hasO2OnDay;
      let isArAmbiente = !isVm && !isTqt && !isO2 && !isVni;

      let o2Interface = isO2 ? (dayO2Disp || baselineState.outro_disp) : undefined;

      // Calculate fraction of the day present
      const overlapStart = Math.max(start.getTime(), dayStartMs);
      const overlapEnd = Math.min(end.getTime(), dayEndMs);
      const fraction = Math.max(0, (overlapEnd - overlapStart) / (24 * 60 * 60 * 1000));

      allPatientDays.push({
        date: day,
        admissionId: adm.id,
        patientName: adm.patient_name,
        bed: baselineState.leito || adm.leito,
        isVm,
        isTqt,
        isO2,
        isVni,
        isArAmbiente,
        o2Interface,
        posto: baselineState.posto || adm.posto,
        fraction
      });
    });
  });

  return allPatientDays;
};

/**
 * Aggregates patient days into monthly metrics.
 */
export const aggregateMonthlyMetrics = (patientDays: PatientDay[]): MonthlyMetrics => {
  const totalDays = patientDays.length;
  const vmDays = patientDays.filter(d => d.isVm).length;
  const o2Days = patientDays.filter(d => d.isO2).length;
  const vniDays = patientDays.filter(d => d.isVni).length;
  const tqtDays = patientDays.filter(d => d.isTqt).length;
  const tqtOutsideVmDays = patientDays.filter(d => d.isTqt && !d.isVm).length;
  const arAmbienteDays = patientDays.filter(d => d.isArAmbiente ?? (!d.isVm && !d.isTqt && !d.isO2 && !d.isVni)).length;

  // Unique days in the sample to calculate averages
  const uniqueDays = new Set(patientDays.map(d => format(d.date, 'yyyy-MM-dd'))).size || 1;

  // Use fractions for averages to avoid exceeding capacity due to turnover
  const sumFractions = patientDays.reduce((acc, d) => acc + d.fraction, 0);
  const sumVmFractions = patientDays.filter(d => d.isVm).reduce((acc, d) => acc + d.fraction, 0);
  const sumO2Fractions = patientDays.filter(d => d.isO2).reduce((acc, d) => acc + d.fraction, 0);
  const sumVniFractions = patientDays.filter(d => d.isVni).reduce((acc, d) => acc + d.fraction, 0);

  return {
    patientDays: totalDays,
    vmDays,
    o2Days,
    tqtDays,
    tqtOutsideVmDays,
    arAmbienteDays,
    totalArAmbienteDays: arAmbienteDays,
    avgOccupancy: sumFractions / uniqueDays,
    avgVmPatients: sumVmFractions / uniqueDays,
    avgO2Patients: sumO2Fractions / uniqueDays,
    vmUtilizationRate: totalDays > 0 ? (vmDays / totalDays) * 100 : 0,
    o2UtilizationRate: totalDays > 0 ? (o2Days / totalDays) * 100 : 0,
    tqtIncidence: totalDays > 0 ? (tqtOutsideVmDays / totalDays) * 100 : 0,
    occupancyRate: 0, // Needs capacity context
    avgVm: sumVmFractions / uniqueDays,
    avgO2: sumO2Fractions / uniqueDays,
    avgVni: sumVniFractions / uniqueDays,
    totalPatientDays: totalDays,
    totalVmDays: vmDays,
    totalO2Days: o2Days,
    totalVniDays: vniDays,
    totalTqtOutsideVmDays: tqtOutsideVmDays,
    vniUtilizationRate: totalDays > 0 ? (vniDays / totalDays) * 100 : 0,
    tqtOutsideVmIncidence: totalDays > 0 ? (tqtOutsideVmDays / totalDays) * 100 : 0,
    avgTqtOutsideVm: uniqueDays > 0 ? tqtOutsideVmDays / uniqueDays : 0,
  };
};

/**
 * Calculates extubation success rate with better linking.
 */
export const calculateExtubationSuccess = (
  extubations: any[],
  reintubations: any[]
) => {
  const totalPlanned = extubations.filter(e => 
    ['Extubação a critério médico', 'Extubação', 'Fim de desmame ventilatório'].includes(e.motivo_fim_vm)
  ).length;
  
  // Reintubations are considered failures if they happen within 48h of a planned extubation.
  // For simplicity in the dashboard, we use the count of reintubations in the period.
  const totalFailures = reintubations.length;
  
  const successRate = totalPlanned > 0 
    ? Math.max(0, ((totalPlanned - totalFailures) / totalPlanned) * 100)
    : 0;
    
  return {
    totalPlanned,
    totalFailures,
    successRate: successRate.toFixed(1)
  };
};
