import { useRef, useEffect, useState, useCallback } from 'react';
import { 
  VentilatorSettings, 
  PatientBiomechanics, 
  BreathMetrics, 
  TriggerType 
} from './types';
import { 
  PhysicalState, 
  createInitialPhysicalState, 
  stepSimulation, 
  calculateBreathMetrics 
} from './physicsEngine';
import { soundEngine } from './VentilatorSound';

export const BUFFER_SIZE = 1200; // Number of points across the full monitor width
export const LOOP_BUFFER_SIZE = 280; // Points stored for P-V and F-V loops

export interface LoopPoint {
  p: number; // Pressure
  f: number; // Flow
  v: number; // Volume
}

export interface UseVentilatorEngineResult {
  isPaused: boolean;
  setIsPaused: (paused: boolean | ((p: boolean) => boolean)) => void;
  metrics: BreathMetrics;
  triggerType: TriggerType;
  isTriggerBlinking: boolean;
  holdState: {
    active: 'none' | 'insp' | 'exp';
    remainingSeconds: number;
  };
  audioEnabled: boolean;
  toggleAudio: () => void;
  
  // Direct Actions
  triggerManualBreath: () => void;
  triggerPatientEffort: (amplitude?: number) => void;
  startInspHold: (durationSeconds?: number) => void;
  startExpHold: (durationSeconds?: number) => void;
  cancelHold: () => void;
  
  // Typed Buffer Accessors for Direct Canvas Rendering (Zero GC overhead)
  getBuffers: () => {
    pressure: Float32Array;
    flow: Float32Array;
    volume: Float32Array;
    pmus: Float32Array;
    cursorIndex: number;
    bufferSize: number;
    loopPoints: LoopPoint[];
    sweepXProgress: number;
  };
}

export function useVentilatorEngine(
  settings: VentilatorSettings,
  patient: PatientBiomechanics
): UseVentilatorEngineResult {
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [audioEnabled, setAudioEnabled] = useState<boolean>(false);
  const [triggerType, setTriggerType] = useState<TriggerType>('C');
  const [isTriggerBlinking, setIsTriggerBlinking] = useState<boolean>(false);
  const [holdState, setHoldState] = useState<{ active: 'none' | 'insp' | 'exp'; remainingSeconds: number }>({
    active: 'none',
    remainingSeconds: 0
  });

  // Pre-allocated Typed Ring Buffers
  const pressureBuffer = useRef<Float32Array>(new Float32Array(BUFFER_SIZE).fill(settings.peep));
  const flowBuffer = useRef<Float32Array>(new Float32Array(BUFFER_SIZE).fill(0));
  const volumeBuffer = useRef<Float32Array>(new Float32Array(BUFFER_SIZE).fill(0));
  const pmusBuffer = useRef<Float32Array>(new Float32Array(BUFFER_SIZE).fill(0));
  
  // Real-time loop points ring buffer
  const loopPointsRef = useRef<LoopPoint[]>([]);
  const loopWriteIndex = useRef<number>(0);
  const cursorIndexRef = useRef<number>(0);

  // Engine Physics State
  const physicalStateRef = useRef<PhysicalState>(createInitialPhysicalState(settings.peep));

  // Current Parameters stored in ref to prevent stale closures inside RAF
  const settingsRef = useRef<VentilatorSettings>(settings);
  const patientRef = useRef<PatientBiomechanics>(patient);
  const isPausedRef = useRef<boolean>(isPaused);
  const manualTriggerQueue = useRef<boolean>(false);
  const patientEffortQueue = useRef<number>(0);

  // Keep refs in sync with latest props
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    patientRef.current = patient;
  }, [patient]);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  // Initial Metrics
  const [metrics, setMetrics] = useState<BreathMetrics>(() => 
    calculateBreathMetrics(settings, patient, physicalStateRef.current)
  );

  // Throttled metrics dispatcher ref
  const lastMetricsUpdateTime = useRef<number>(0);
  const triggerBlinkTimeoutRef = useRef<number | null>(null);

  // Audio Toggle
  const toggleAudio = useCallback(() => {
    const next = !audioEnabled;
    setAudioEnabled(next);
    soundEngine.setEnabled(next);
  }, [audioEnabled]);

  // Actions
  const triggerManualBreath = useCallback(() => {
    manualTriggerQueue.current = true;
  }, []);

  const triggerPatientEffort = useCallback((amplitude: number = 14) => {
    patientEffortQueue.current = amplitude;
  }, []);

  const startInspHold = useCallback((durationSeconds: number = 3) => {
    physicalStateRef.current.isHoldActive = 'insp';
    physicalStateRef.current.holdTimeRemaining = durationSeconds;
    setHoldState({ active: 'insp', remainingSeconds: durationSeconds });
  }, []);

  const startExpHold = useCallback((durationSeconds: number = 3) => {
    physicalStateRef.current.isHoldActive = 'exp';
    physicalStateRef.current.holdTimeRemaining = durationSeconds;
    setHoldState({ active: 'exp', remainingSeconds: durationSeconds });
  }, []);

  const cancelHold = useCallback(() => {
    physicalStateRef.current.isHoldActive = 'none';
    physicalStateRef.current.holdTimeRemaining = 0;
    setHoldState({ active: 'none', remainingSeconds: 0 });
  }, []);

  // Buffer accessor
  const getBuffers = useCallback(() => {
    return {
      pressure: pressureBuffer.current,
      flow: flowBuffer.current,
      volume: volumeBuffer.current,
      pmus: pmusBuffer.current,
      cursorIndex: cursorIndexRef.current,
      bufferSize: BUFFER_SIZE,
      loopPoints: loopPointsRef.current,
      sweepXProgress: cursorIndexRef.current / BUFFER_SIZE
    };
  }, []);

  // Main High-Precision Physics Animation Loop (RAF)
  useEffect(() => {
    let animationFrameId: number;
    let lastTimestamp = performance.now();
    let holdSecondCounter = 0;

    const sampleRate = 60; // 60 updates per second for simulation
    const dt = 1 / sampleRate;

    const step = (timestamp: number) => {
      const elapsedMs = timestamp - lastTimestamp;

      // Ensure stable physics step
      if (!isPausedRef.current) {
        const curSettings = settingsRef.current;
        const curPatient = { ...patientRef.current };

        // Handle one-shot extra patient effort trigger
        if (patientEffortQueue.current > 0) {
          curPatient.patientEffort = Math.max(curPatient.patientEffort, patientEffortQueue.current);
          patientEffortQueue.current = 0;
        }

        const isManual = manualTriggerQueue.current;
        manualTriggerQueue.current = false;

        // Run differential physics step
        const nextPhys = stepSimulation(
          physicalStateRef.current,
          curSettings,
          curPatient,
          dt,
          isManual
        );
        physicalStateRef.current = nextPhys;

        // Trigger detection & sound events
        if (nextPhys.isNewBreath) {
          setTriggerType(nextPhys.triggerType);
          setIsTriggerBlinking(true);

          if (triggerBlinkTimeoutRef.current) {
            window.clearTimeout(triggerBlinkTimeoutRef.current);
          }
          triggerBlinkTimeoutRef.current = window.setTimeout(() => {
            setIsTriggerBlinking(false);
          }, 350);

          soundEngine.playTriggerClick();
          soundEngine.playInspValve(nextPhys.effectiveTinsp * 0.85);
        }

        // Advance ring buffer cursor
        const idx = cursorIndexRef.current;
        pressureBuffer.current[idx] = nextPhys.paw;
        flowBuffer.current[idx] = nextPhys.flow;
        volumeBuffer.current[idx] = nextPhys.volume;
        pmusBuffer.current[idx] = nextPhys.pmus;

        // Erase zone: Blank out 18 samples ahead of cursor to produce medical erase bar
        const eraseLength = 20;
        for (let e = 1; e <= eraseLength; e++) {
          const eraseIdx = (idx + e) % BUFFER_SIZE;
          pressureBuffer.current[eraseIdx] = -999; // Flag for clear pixel
          flowBuffer.current[eraseIdx] = -999;
          volumeBuffer.current[eraseIdx] = -999;
        }

        cursorIndexRef.current = (idx + 1) % BUFFER_SIZE;

        // Store loop points ring
        if (loopPointsRef.current.length < LOOP_BUFFER_SIZE) {
          loopPointsRef.current.push({ p: nextPhys.paw, f: nextPhys.flow, v: nextPhys.volume });
        } else {
          loopPointsRef.current[loopWriteIndex.current] = {
            p: nextPhys.paw,
            f: nextPhys.flow,
            v: nextPhys.volume
          };
        }
        loopWriteIndex.current = (loopWriteIndex.current + 1) % LOOP_BUFFER_SIZE;

        // Manage hold countdown UI
        if (nextPhys.isHoldActive !== 'none') {
          holdSecondCounter += dt;
          if (holdSecondCounter >= 1.0) {
            holdSecondCounter = 0;
            setHoldState({
              active: nextPhys.isHoldActive,
              remainingSeconds: Math.ceil(nextPhys.holdTimeRemaining)
            });
          }
        } else if (holdState.active !== 'none') {
          setHoldState({ active: 'none', remainingSeconds: 0 });
        }

        // Throttled UI Metrics Dispatch (updates React state every 250ms or at new breath)
        const now = timestamp;
        if (nextPhys.isNewBreath || (now - lastMetricsUpdateTime.current > 250)) {
          lastMetricsUpdateTime.current = now;
          const calculated = calculateBreathMetrics(curSettings, curPatient, nextPhys);
          setMetrics(calculated);
        }
      }

      lastTimestamp = timestamp;
      animationFrameId = requestAnimationFrame(step);
    };

    animationFrameId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(animationFrameId);
      if (triggerBlinkTimeoutRef.current) {
        clearTimeout(triggerBlinkTimeoutRef.current);
      }
    };
  }, []);

  return {
    isPaused,
    setIsPaused,
    metrics,
    triggerType,
    isTriggerBlinking,
    holdState,
    audioEnabled,
    toggleAudio,
    triggerManualBreath,
    triggerPatientEffort,
    startInspHold,
    startExpHold,
    cancelHold,
    getBuffers
  };
}
