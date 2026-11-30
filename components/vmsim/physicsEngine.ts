import { VentilatorSettings, PatientBiomechanics, BreathMetrics, TriggerType } from './types';

export const getPredictedWeight = (heightCm: number, gender: 'M' | 'F'): number => {
  if (!heightCm || heightCm < 130) return 60;
  const base = gender === 'M' ? 50 : 45.5;
  const weight = base + 0.91 * (heightCm - 152.4);
  return Math.max(30, parseFloat(weight.toFixed(1)));
};

export interface PhysicalState {
  time: number;
  phase: 'insp' | 'pause' | 'exp' | 'insp_hold' | 'exp_hold';
  cycleTime: number;
  currentCycleDuration: number;
  effectiveTinsp: number;
  effectiveTexp: number;
  
  // Real-time signals
  paw: number; // Airway pressure (cmH2O)
  flow: number; // Flow (L/min)
  volume: number; // Instantaneous Volume (mL)
  palv: number; // Alveolar pressure (cmH2O)
  pmus: number; // Muscle pressure (cmH2O)
  
  // Breath cycle markers
  peakFlowInsp: number;
  peakFlowExp: number;
  deliveredVt: number;
  lastPeakPressure: number;
  lastPlateauPressure: number;
  lastAutoPeep: number;
  triggerType: TriggerType;
  
  // PRVC adaptive pressure
  prvcPinsp: number;
  
  // Hold timers
  holdTimeRemaining: number;
  isHoldActive: 'none' | 'insp' | 'exp';
  
  // Breath count & stats tracking
  breathCount: number;
  isNewBreath: boolean;
  timeSinceLastSpontEffort: number;
}

export const createInitialPhysicalState = (peep: number = 5): PhysicalState => ({
  time: 0,
  phase: 'exp',
  cycleTime: 0,
  currentCycleDuration: 4.0,
  effectiveTinsp: 1.0,
  effectiveTexp: 3.0,
  paw: peep,
  flow: 0,
  volume: 0,
  palv: peep,
  pmus: 0,
  peakFlowInsp: 0,
  peakFlowExp: 0,
  deliveredVt: 0,
  lastPeakPressure: peep + 15,
  lastPlateauPressure: peep + 10,
  lastAutoPeep: 0,
  triggerType: 'C',
  prvcPinsp: 15,
  holdTimeRemaining: 0,
  isHoldActive: 'none',
  breathCount: 0,
  isNewBreath: false,
  timeSinceLastSpontEffort: 0
});

/**
 * High-fidelity differential step function for respiratory physics.
 * Integrates equation of motion with sub-step precision.
 */
export const stepSimulation = (
  state: PhysicalState,
  settings: VentilatorSettings,
  patient: PatientBiomechanics,
  dt: number,
  manualTrigger: boolean = false
): PhysicalState => {
  const next = { ...state };
  next.time += dt;
  next.timeSinceLastSpontEffort += dt;
  next.isNewBreath = false;

  const C = Math.max(5, patient.compliance); // mL/cmH2O
  const Raw = Math.max(2, patient.resistance); // cmH2O/(L/s)
  const tau = (Raw * C) / 1000; // Time constant in seconds

  // Patient Spontaneous Muscle Effort generation Pmus(t)
  let currentPmus = 0;
  const spontRate = patient.spontaneousRate;
  if (spontRate > 0 && patient.patientEffort > 0) {
    const spontPeriod = 60 / spontRate;
    const spontTinsp = Math.max(0.4, Math.min(1.2, tau * 2.2));
    const spontPhaseTime = next.time % spontPeriod;
    if (spontPhaseTime < spontTinsp) {
      // Bell-shaped muscle effort profile
      const effortSin = Math.sin((spontPhaseTime / spontTinsp) * Math.PI);
      currentPmus = patient.patientEffort * effortSin;
    }
  }
  next.pmus = currentPmus;

  // Handle Diagnostic Holds
  if (next.isHoldActive !== 'none') {
    next.holdTimeRemaining -= dt;
    if (next.holdTimeRemaining <= 0) {
      next.isHoldActive = 'none';
      next.phase = 'exp';
      next.cycleTime = 0;
    } else {
      if (next.isHoldActive === 'insp') {
        next.phase = 'insp_hold';
        next.flow = 0;
        // At zero flow, Paw equals Palv (Plateau pressure)
        next.palv = settings.peep + next.volume / C - next.pmus;
        next.paw = next.palv;
        next.lastPlateauPressure = Math.round(next.paw);
      } else if (next.isHoldActive === 'exp') {
        next.phase = 'exp_hold';
        next.flow = 0;
        // Total PEEP measurement
        next.palv = settings.peep + next.volume / C - next.pmus;
        next.paw = next.palv;
        next.lastAutoPeep = Math.max(0, Math.round(next.paw - settings.peep));
      }
      return next;
    }
  }

  // Determine Breath Timing & Cycle
  const mandatoryPeriod = 60 / Math.max(1, settings.fr);
  let shouldTriggerBreath = false;
  let detectedTrigger: TriggerType = 'C';

  // Manual Trigger
  if (manualTrigger) {
    shouldTriggerBreath = true;
    detectedTrigger = 'A';
  }

  // Patient Spontaneous Trigger Detection
  // Trigger if Pmus causes airway pressure to drop or inspiratory flow demand exceeds triggerSens
  const isSpontTrigger = (next.phase === 'exp' && next.cycleTime > 0.3) && (
    (currentPmus > 2.5 && (currentPmus * 0.4) >= (settings.triggerSens * 0.3)) ||
    (next.timeSinceLastSpontEffort > (60 / Math.max(1, spontRate)) && spontRate > 0 && patient.patientEffort >= 2)
  );

  if (isSpontTrigger && settings.mode === 'PSV') {
    shouldTriggerBreath = true;
    detectedTrigger = 'S';
    next.timeSinceLastSpontEffort = 0;
  } else if (isSpontTrigger) {
    shouldTriggerBreath = true;
    detectedTrigger = 'A';
    next.timeSinceLastSpontEffort = 0;
  } else if (next.phase === 'exp' && next.cycleTime >= (next.currentCycleDuration - next.effectiveTinsp)) {
    // Machine timer trigger (Mandatory / Controlled)
    shouldTriggerBreath = true;
    detectedTrigger = 'C';
  }

  // Start new inspiratory breath
  if (shouldTriggerBreath && next.phase === 'exp') {
    next.phase = 'insp';
    next.cycleTime = 0;
    next.isNewBreath = true;
    next.breathCount += 1;
    next.triggerType = detectedTrigger;
    next.peakFlowInsp = 0;
    next.peakFlowExp = 0;
    next.currentCycleDuration = mandatoryPeriod;

    // Calculate planned effective Tinsp for this breath
    if (settings.mode === 'VCV') {
      const flowL_s = settings.flow / 60;
      const tDelivery = settings.vt / (flowL_s * 1000);
      next.effectiveTinsp = tDelivery + Math.max(0.05, settings.tPause);
    } else if (settings.mode === 'PCV' || settings.mode === 'PRVC') {
      next.effectiveTinsp = settings.tinsp;
    } else if (settings.mode === 'PSV') {
      // PSV Tinsp will be determined dynamically by flow cycling (Esens)
      next.effectiveTinsp = Math.max(0.4, Math.min(1.8, tau * 2.8));
    }
  }

  next.cycleTime += dt;

  // INSPIRATORY PHASE
  if (next.phase === 'insp') {
    const tInInsp = next.cycleTime;

    if (settings.mode === 'VCV') {
      const flowL_s = settings.flow / 60; // L/s
      const flowRate_mL_s = flowL_s * 1000;
      const tInsuflation = settings.vt / flowRate_mL_s;

      if (tInInsp < tInsuflation) {
        // Insuflation sub-phase
        let currentFlowL_min = settings.flow;
        if (settings.flowWave === 'desacelerado') {
          // Decelerating ramp from 100% to 25% of set flow
          const progress = tInInsp / tInsuflation;
          currentFlowL_min = settings.flow * (1 - 0.75 * progress);
        }

        // Add extra flow if patient is sucking hard (Flow hunger / Asynchrony)
        if (patient.patientEffort > 6) {
          currentFlowL_min += patient.patientEffort * 1.5;
        }

        const currentFlowL_s = currentFlowL_min / 60;
        const dVol = (currentFlowL_s * 1000) * dt;
        next.volume = Math.min(settings.vt * 1.05, next.volume + dVol);
        next.flow = currentFlowL_min;
        next.peakFlowInsp = Math.max(next.peakFlowInsp, next.flow);

        // Equation of motion: Paw = PEEP + Raw * Flow + Vol/C - Pmus
        const pResist = currentFlowL_s * Raw;
        const pElast = next.volume / C;
        
        // Flow starvation scoop in Paw if patient effort > 6 cmH2O
        const patientEffortScoop = (patient.patientEffort > 5) 
          ? -currentPmus * 1.1 
          : 0;

        next.palv = settings.peep + pElast - next.pmus;
        next.paw = settings.peep + pResist + pElast + patientEffortScoop;
        next.lastPeakPressure = Math.max(next.lastPeakPressure, Math.round(next.paw));
      } else {
        // Inspiratory Pause sub-phase (Plateau)
        next.flow = 0;
        const pElast = next.volume / C;
        next.palv = settings.peep + pElast - next.pmus;
        next.paw = next.palv;
        next.lastPlateauPressure = Math.round(next.paw);
      }

      // Cycle into expiration when tInInsp reaches effective Tinsp
      if (tInInsp >= next.effectiveTinsp) {
        next.phase = 'exp';
        next.deliveredVt = Math.round(next.volume);
        next.cycleTime = 0;
      }

    } else if (settings.mode === 'PCV') {
      // Pressure Controlled: Fast pressure rise with riseTime
      const riseProgress = Math.min(1, tInInsp / Math.max(0.04, settings.riseTime));
      const targetPinsp = settings.peep + settings.pinsp;
      const targetPaw = settings.peep + settings.pinsp * riseProgress;
      
      // Patient effort alters airway and alveolar pressure
      next.paw = targetPaw - (tInInsp < 0.1 ? Math.min(3, currentPmus * 0.4) : 0);
      
      // Alveolar pressure & flow: Flow = (Paw - Palv) / Raw
      const pElast = next.volume / C;
      next.palv = settings.peep + pElast - next.pmus;
      
      const deltaP_across_airway = next.paw - next.palv;
      const currentFlowL_s = deltaP_across_airway / Raw;
      next.flow = Math.max(0, currentFlowL_s * 60);
      next.peakFlowInsp = Math.max(next.peakFlowInsp, next.flow);
      
      next.volume = Math.max(0, next.volume + (currentFlowL_s * 1000) * dt);
      next.lastPeakPressure = Math.round(targetPinsp);
      next.lastPlateauPressure = Math.round(targetPinsp);

      // Cycle on time
      if (tInInsp >= next.effectiveTinsp) {
        next.phase = 'exp';
        next.deliveredVt = Math.round(next.volume);
        next.cycleTime = 0;
      }

    } else if (settings.mode === 'PSV') {
      // Pressure Support: Spontaneous patient-driven breath with flow cycling
      const riseProgress = Math.min(1, tInInsp / Math.max(0.04, settings.riseTime));
      const targetPsup = settings.peep + settings.psup;
      next.paw = settings.peep + settings.psup * riseProgress;

      const pElast = next.volume / C;
      next.palv = settings.peep + pElast - next.pmus;

      const deltaP = next.paw - next.palv;
      const currentFlowL_s = deltaP / Raw;
      next.flow = Math.max(0, currentFlowL_s * 60);
      next.peakFlowInsp = Math.max(next.peakFlowInsp, next.flow);
      next.volume = Math.max(0, next.volume + (currentFlowL_s * 1000) * dt);
      next.lastPeakPressure = Math.round(targetPsup);
      next.lastPlateauPressure = Math.round(targetPsup * 0.9);

      // Flow cycling criteria: Cycle off when flow <= Esens% of Peak Flow
      const flowCyclingThreshold = next.peakFlowInsp * (settings.esens / 100);
      const isPastInitialPeak = tInInsp > 0.15;
      const hasFlowCycled = isPastInitialPeak && (next.flow <= flowCyclingThreshold);
      const hasExceededMaxTinsp = tInInsp >= 2.2; // Safety backup max Tinsp

      if (hasFlowCycled || hasExceededMaxTinsp) {
        next.phase = 'exp';
        next.deliveredVt = Math.round(next.volume);
        next.effectiveTinsp = tInInsp;
        next.cycleTime = 0;
      }

    } else if (settings.mode === 'PRVC') {
      // Pressure-Regulated Volume Control
      // Regulate PRVC Pinsp breath by breath
      const riseProgress = Math.min(1, tInInsp / Math.max(0.04, settings.riseTime));
      const targetPinsp = settings.peep + next.prvcPinsp;
      next.paw = settings.peep + next.prvcPinsp * riseProgress;

      const pElast = next.volume / C;
      next.palv = settings.peep + pElast - next.pmus;

      const deltaP = next.paw - next.palv;
      const currentFlowL_s = deltaP / Raw;
      next.flow = Math.max(0, currentFlowL_s * 60);
      next.peakFlowInsp = Math.max(next.peakFlowInsp, next.flow);
      next.volume = Math.max(0, next.volume + (currentFlowL_s * 1000) * dt);
      next.lastPeakPressure = Math.round(targetPinsp);
      next.lastPlateauPressure = Math.round(targetPinsp);

      if (tInInsp >= next.effectiveTinsp) {
        next.phase = 'exp';
        next.deliveredVt = Math.round(next.volume);
        next.cycleTime = 0;

        // Adaptive step: Adjust Pinsp for next cycle
        const vtError = settings.vt - next.deliveredVt;
        if (Math.abs(vtError) > 20) {
          const adjustment = Math.sign(vtError) * Math.min(2, Math.abs(vtError) / 50);
          next.prvcPinsp = Math.max(5, Math.min(35, next.prvcPinsp + adjustment));
        }
      }
    }

  } else {
    // EXPIRATORY PHASE
    // Passive elastic deflation driven by Palv - PEEP
    const tInExp = next.cycleTime;
    
    // Alveolar pressure during expiration
    const pElast = next.volume / C;
    next.palv = settings.peep + pElast - next.pmus;
    
    // Expiratory flow: Flow_exp = (Palv - PEEP) / Raw_exp
    const Raw_exp = Raw * 1.15; // Expiratory resistance is naturally ~15% higher due to bronchomotor tone
    const drivingExpPressure = next.palv - settings.peep;
    const expFlowL_s = drivingExpPressure / Raw_exp;
    
    // Negative flow convention for exhalation
    const expFlowL_min = -Math.max(0, expFlowL_s * 60);
    next.flow = expFlowL_min;
    next.peakFlowExp = Math.min(next.peakFlowExp, expFlowL_min);

    // Deflate volume
    const dVolExp = (expFlowL_s * 1000) * dt;
    next.volume = Math.max(0, next.volume - dVolExp);

    // Airway pressure decays toward PEEP
    const autoPeepRemnant = Math.max(0, next.volume / C);
    next.paw = settings.peep + autoPeepRemnant * 0.35 + (Math.sin(next.time * 25) * 0.05); // subtle micro-noise

    // Calculate Auto-PEEP if breath is interrupted before volume reaches zero
    next.lastAutoPeep = Math.round(autoPeepRemnant);
  }

  return next;
};

/**
 * Calculates physiological analytics, mechanics, and blood gas estimates.
 */
export const calculateBreathMetrics = (
  settings: VentilatorSettings,
  patient: PatientBiomechanics,
  state: PhysicalState
): BreathMetrics => {
  const predictedWeight = getPredictedWeight(patient.heightCm, patient.gender);
  const C = Math.max(5, patient.compliance);
  const Raw = Math.max(2, patient.resistance);
  const tau = (Raw * C) / 1000;

  const totalFR = Math.max(
    settings.fr,
    Math.round(settings.fr + (patient.spontaneousRate > 0 && patient.patientEffort > 2 ? patient.spontaneousRate * 0.8 : 0))
  );

  let effectiveVt = state.deliveredVt > 50 ? state.deliveredVt : settings.vt;
  if (settings.mode === 'PCV') {
    effectiveVt = Math.round(settings.pinsp * C * (1 - Math.exp(-settings.tinsp / tau)));
  } else if (settings.mode === 'PSV') {
    effectiveVt = Math.round((settings.psup + patient.patientEffort * 0.5) * C * 0.92);
  }

  const effectiveVtKg = (effectiveVt / predictedWeight).toFixed(1);
  const minuteVolume = parseFloat(((effectiveVt * totalFR) / 1000).toFixed(1));
  const alveolarVentilation = Math.max(0.5, ((effectiveVt - patient.deadSpace) * totalFR) / 1000);

  // Pressures
  let pPlat = state.lastPlateauPressure;
  let pPeak = state.lastPeakPressure;
  if (pPlat <= settings.peep) {
    pPlat = Math.round(settings.peep + (effectiveVt / C));
    pPeak = Math.round(pPlat + ((settings.flow / 60) * Raw));
  }

  const pPeep = settings.peep;
  const autoPeep = state.lastAutoPeep;
  const drivingPressure = Math.max(0, pPlat - pPeep);
  const tInsp = state.effectiveTinsp > 0 ? parseFloat(state.effectiveTinsp.toFixed(2)) : 0.9;
  const cycleDuration = 60 / totalFR;
  const tExp = parseFloat(Math.max(0.2, cycleDuration - tInsp).toFixed(2));
  const ieRatio = `1:${(tExp / Math.max(0.1, tInsp)).toFixed(1)}`;
  const pMean = Math.round(pPeep + (pPlat - pPeep) * (tInsp / cycleDuration) + autoPeep * 0.5);

  // Blood Gas Estimation (Henderson-Hasselbalch + Alveolar Gas Equation)
  const basePaCO2 = (200 * 0.863) / Math.max(1.0, alveolarVentilation);
  const paCO2 = Math.min(115, Math.max(18, Math.round(basePaCO2)));
  const ph = parseFloat((7.40 - (paCO2 - 40) * 0.008).toFixed(2));

  const pAO2 = (settings.fio2 / 100) * (760 - 47) - (paCO2 / 0.8);
  const shuntFactor = Math.max(0.04, 0.45 - (C / 160) - (pPeep * 0.015));
  const paO2 = Math.min(550, Math.max(35, Math.round(pAO2 * (1 - shuntFactor))));
  const pfRatio = Math.round(paO2 / (settings.fio2 / 100));
  const spo2 = Math.min(100, Math.max(45, Math.round(100 / (1 + Math.exp(-0.06 * (paO2 - 40))))));
  const tobinIndex = effectiveVt > 0 ? Math.round(totalFR / (effectiveVt / 1000)) : 0;

  return {
    totalFR,
    effectiveVt,
    effectiveVtKg,
    minuteVolume,
    pPeak,
    pPlat,
    pMean,
    pPeep,
    autoPeep,
    drivingPressure,
    tau: parseFloat(tau.toFixed(2)),
    tInsp,
    tExp,
    ieRatio,
    cStatMeasured: C,
    rawMeasured: Raw,
    triggerType: state.triggerType,
    paCO2,
    ph,
    paO2,
    pfRatio,
    spo2,
    tobinIndex,
    pAO2: Math.round(pAO2),
    alveolarVentilation: parseFloat(alveolarVentilation.toFixed(1))
  };
};
