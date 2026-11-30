import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Volume2,
  Play,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Activity,
  Heart,
  SlidersHorizontal,
} from 'lucide-react';
import {
  VentilatorSettings,
  PatientParameters,
  MonitoredData,
  WaveformSample,
  AlarmLimits,
  AlarmItem,
  ManeuverState,
  ClinicalCase,
  FormulaOverlayType,
} from '../types/ventilation';
import { physicsEngine, calculateIBW } from '../services/physicsEngine';
import { audioEngine } from '../services/audioEngine';
import { CLINICAL_CASES } from '../data/clinicalCases';
import { AsynchronyPreset } from '../data/asynchroniesData';
import { TopBar } from './TopBar';
import { ParameterControls } from './ParameterControls';
import { WaveformDisplay } from './WaveformDisplay';
import { LoopsDisplay } from './LoopsDisplay';
import { MonitorPanel } from './MonitorPanel';
import { ManeuverBar } from './ManeuverBar';
import { ClinicalCaseModal } from './ClinicalCaseModal';
import { AsynchronyDatabaseModal } from './AsynchronyDatabaseModal';
import { DraggableGasometryModal } from './DraggableGasometryModal';
import { PatientConfigModal } from './PatientConfigModal';
import { AlarmManagerModal } from './AlarmManagerModal';
import { ClinicalCalculatorModal } from './ClinicalCalculatorModal';
import { AudioSettingsModal } from './AudioSettingsModal';
import { CardiacArrestEmergencyModal } from './CardiacArrestEmergencyModal';
import { VentilatorAdmissionScreen } from './VentilatorAdmissionScreen';
import { MenuModal } from './MenuModal';
import { useTheme } from '../context/ThemeContext';

interface VentilatorAppViewProps {
  onBack?: () => void;
}

export default function VentilatorAppView({ onBack }: VentilatorAppViewProps) {
  const { isLight } = useTheme();

  // 1. Core Ventilator Settings (Draft / Confirm / Discard workflow)
  const [settings, setSettings] = useState<VentilatorSettings>({
    mode: 'VCV',
    fio2: 40,
    peep: 5,
    triggerType: 'flow',
    triggerSensitivity: 2.0,
    tidalVolume: 420,
    respiratoryRate: 15,
    flowWaveform: 'decelerating',
    inspiratoryFlow: 60,
    inspiratoryPausePercent: 10,
    inspiratoryPressure: 15,
    inspiratoryTimePCV: 1.0,
    pressureRiseTime: 0.1,
    pressureSupport: 10,
    expiratorySensitivity: 25,
    backupApneaTime: 20,
    pHigh: 22,
    pLow: 0,
    tHigh: 3.5,
    tLow: 0.5,
    simvRate: 12,
    simvPs: 10,
  });

  const [draftSettings, setDraftSettings] = useState<VentilatorSettings>(settings);

  const handleUpdateDraft = (
    updater: VentilatorSettings | ((prev: VentilatorSettings) => VentilatorSettings)
  ) => {
    setDraftSettings(updater);
  };

  const hasChanges = JSON.stringify(draftSettings) !== JSON.stringify(settings);

  const handleConfirmSettings = () => {
    audioEngine.playConfirmBeep();
    setSettings(draftSettings);
  };

  const handleDiscardSettings = () => {
    audioEngine.playClick(750);
    setDraftSettings(settings);
  };

  // 2. Patient Profile & Respiratory Mechanics
  const [patient, setPatient] = useState<PatientParameters>({
    name: 'Paciente 01 - UTI Pediátrica',
    age: 58,
    gender: 'male',
    heightCm: 172,
    actualWeightKg: 74,
    idealBodyWeightKg: calculateIBW(172, 'male'),
    compliance: 50,
    resistance: 6,
    pathology: 'normal',
    spontaneousDrive: false,
    spontaneousRate: 16,
    spontaneousEffortPressure: -5,
    spontaneousDutyCycle: 0.33,
    metabolicRateVCO2: 200,
    metabolicRateVO2: 250,
    deadSpaceFraction: 0.33,
    shuntFraction: 8,
    hemoglobin: 13.5,
    bodyTemperature: 37.0,
    secretionsSeverity: 'none',
    circuitLeakPercent: 0,
    baselineHeartRate: 75,
    baselineSystolicBP: 120,
    baselineDiastolicBP: 80,
    volumeStatus: 'euvolemic',
  });

  // 3. Alarm Limits
  const [alarmLimits, setAlarmLimits] = useState<AlarmLimits>({
    pHighMax: 40,
    pLowMin: 8,
    mvHighMax: 15,
    mvLowMin: 3.0,
    vteHighMax: 800,
    vteLowMin: 150,
    rateHighMax: 35,
    apneaTimeMax: 20,
    peepiHighMax: 5.0,
  });

  // 4. Diagnostic Maneuvers & State
  const [maneuverState, setManeuverState] = useState<ManeuverState>({
    inspiratoryHoldActive: false,
    expiratoryHoldActive: false,
    recruitmentManeuverActive: false,
    recruitmentTimeRemaining: 0,
    o2SuctionActive: false,
    o2SuctionTimeRemaining: 0,
    nebulizerActive: false,
    nebulizerTimeRemaining: 0,
    isFrozen: false,
  });

  // 5. Monitored Data & Waveform Samples
  const [currentSample, setCurrentSample] = useState<WaveformSample | null>(null);
  const [monitored, setMonitored] = useState<MonitoredData>({
    peakPressure: 18.5,
    plateauPressure: 14.0,
    meanPressure: 8.2,
    peep: 5.0,
    peepTotal: 5.0,
    autoPeep: 0,
    drivingPressure: 9.0,
    vte: 420,
    vti: 420,
    minuteVolume: 6.3,
    spontaneousMinuteVolume: 0,
    leakVolume: 0,
    totalRate: 15,
    spontaneousRate: 0,
    mandatoryRate: 15,
    inspiratoryTime: 0.95,
    expiratoryTime: 3.05,
    ieRatioString: '1:3.2',
    isPlateauMeasured: true,
    patientInteractionMessage: 'Ventilação estável',
    staticCompliance: 50,
    dynamicCompliance: 38,
    airwayResistance: 6.0,
    timeConstant: 0.30,
    rapidShallowBreathingIndex: 35,
    mechanicalPower: 8.5,
    vtPerKgIBW: 6.2,
    p01: 1.8,
    nif: -35,
    pmus: 5.0,
    pao2: 95,
    paco2: 40,
    ph: 7.40,
    hco3: 24.0,
    baseExcess: 0.0,
    spo2: 98,
    pfRatio: 238,
    alveolarPaO2: 235,
    aaGradient: 140,
    etco2: 36,
    heartRate: 75,
    systolicBP: 120,
    diastolicBP: 80,
    meanArterialPressure: 93,
    cardiacOutput: 5.2,
    cardiacIndex: 2.8,
    pulsePressureVariation: 8,
    strokeVolume: 70,
  });

  // 6. Alarms Engine
  const [activeAlarms, setActiveAlarms] = useState<AlarmItem[]>([]);
  const [alarmHistory, setAlarmHistory] = useState<AlarmItem[]>([]);
  const [isSilenceActive, setIsSilenceActive] = useState<boolean>(false);
  const [silenceSecondsRemaining, setSilenceSecondsRemaining] = useState<number>(0);
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(false);

  // 7. Simulator Operational State & Modals
  const [isVentilating, setIsVentilating] = useState<boolean>(true);
  const [activeClinicalCase, setActiveClinicalCase] = useState<ClinicalCase | null>(
    CLINICAL_CASES[0] || null
  );
  const [activeFormulaOverlay, setActiveFormulaOverlay] =
    useState<FormulaOverlayType>('none');

  const [viewMode, setViewMode] = useState<'waveforms' | 'loops' | 'split'>('waveforms');
  const [isClinicalCasesOpen, setIsClinicalCasesOpen] = useState<boolean>(false);
  const [isAsynchroniesOpen, setIsAsynchroniesOpen] = useState<boolean>(false);
  const [isGasometryOpen, setIsGasometryOpen] = useState<boolean>(false);
  const [isPatientConfigOpen, setIsPatientConfigOpen] = useState<boolean>(false);
  const [isAlarmsModalOpen, setIsAlarmsModalOpen] = useState<boolean>(false);
  const [isCalculatorOpen, setIsCalculatorOpen] = useState<boolean>(false);
  const [isAudioSettingsOpen, setIsAudioSettingsOpen] = useState<boolean>(false);
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const [isHeaderCollapsed, setIsHeaderCollapsed] = useState<boolean>(false);

  const [audioContextState, setAudioContextState] = useState<string>(
    audioEngine.getContextState()
  );
  const [isAudioBannerDismissed, setIsAudioBannerDismissed] = useState<boolean>(false);

  // Physiological Emergency (PCR / Refractory Shock) & Barotrauma State
  const [isCardiacArrestModalOpen, setIsCardiacArrestModalOpen] = useState<boolean>(false);
  const [isPatientDeceased, setIsPatientDeceased] = useState<boolean>(false);
  const hasTriggeredPcrRef = useRef<boolean>(false);
  const [hasDeteriorated, setHasDeteriorated] = useState<boolean>(false);
  const [deteriorationWarning, setDeteriorationWarning] = useState<string | null>(null);
  const [, setDeteriorationSecondsCounter] = useState<number>(0);

  // Refs synced for 60Hz loop
  const settingsRef = useRef(settings);
  const patientRef = useRef(patient);
  const maneuverStateRef = useRef(maneuverState);
  const alarmLimitsRef = useRef(alarmLimits);
  const monitoredRef = useRef(monitored);

  useEffect(() => {
    settingsRef.current = settings;
    patientRef.current = patient;
    maneuverStateRef.current = maneuverState;
    alarmLimitsRef.current = alarmLimits;
    monitoredRef.current = monitored;
  }, [settings, patient, maneuverState, alarmLimits, monitored]);

  // Tab visibility tracking (pauses physics cleanly when tab hidden)
  const [isDocumentVisible, setIsDocumentVisible] = useState<boolean>(
    typeof document !== 'undefined' ? document.visibilityState === 'visible' : true
  );
  useEffect(() => {
    const handleVisibilityChange = () => {
      setIsDocumentVisible(document.visibilityState === 'visible');
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  const isSimulatorActive =
    isDocumentVisible &&
    isVentilating &&
    !maneuverState.isFrozen &&
    !isPatientDeceased &&
    !isCardiacArrestModalOpen &&
    !isPatientConfigOpen &&
    !isAlarmsModalOpen &&
    !isAudioSettingsOpen &&
    !isMenuOpen;

  const isSimulatorActiveRef = useRef(isSimulatorActive);
  useEffect(() => {
    isSimulatorActiveRef.current = isSimulatorActive;
  }, [isSimulatorActive]);

  // 8a. Resizable Vertical Splitter (Waveforms <-> Parameter Controls)
  const [paramPanelHeight, setParamPanelHeight] = useState<number>(165);
  const [isDraggingParamSplitter, setIsDraggingParamSplitter] = useState<boolean>(false);
  const [isParamPanelCollapsed, setIsParamPanelCollapsed] = useState<boolean>(false);

  const handleParamSplitterPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const target = e.currentTarget;
    try {
      target.setPointerCapture(e.pointerId);
    } catch {}
    setIsDraggingParamSplitter(true);
    const startY = e.clientY;
    const startHeight = paramPanelHeight;

    const onPointerMove = (moveEvent: PointerEvent) => {
      const delta = startY - moveEvent.clientY;
      const newHeight = Math.min(360, Math.max(80, startHeight + delta));
      setParamPanelHeight(newHeight);
    };

    const onPointerUp = (upEvent: PointerEvent) => {
      setIsDraggingParamSplitter(false);
      try {
        if (target.hasPointerCapture(upEvent.pointerId)) {
          target.releasePointerCapture(upEvent.pointerId);
        }
      } catch {}
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
  };

  // Tablet & Compact Responsive Screen State
  const [windowWidth, setWindowWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1200
  );
  const [windowHeight, setWindowHeight] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerHeight : 800
  );
  const [tabletView, setTabletView] = useState<'waveforms' | 'monitor' | 'split'>('split');

  useEffect(() => {
    const handleResize = () => {
      setWindowWidth(window.innerWidth);
      setWindowHeight(window.innerHeight);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const isTabletOrCompact = windowWidth < 1200;

  // 8b. Resizable Horizontal Splitter (Workspace <-> MonitorPanel)
  const [rightPanelWidth, setRightPanelWidth] = useState<number>(330);
  const [isDraggingSplitter, setIsDraggingSplitter] = useState<boolean>(false);
  const [isRightPanelCollapsed, setIsRightPanelCollapsed] = useState<boolean>(false);

  const handleSplitterPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const target = e.currentTarget;
    try {
      target.setPointerCapture(e.pointerId);
    } catch {}
    setIsDraggingSplitter(true);
    const startX = e.clientX;
    const startWidth = rightPanelWidth;

    const onPointerMove = (moveEvent: PointerEvent) => {
      const delta = startX - moveEvent.clientX;
      const newWidth = Math.min(560, Math.max(200, startWidth + delta));
      setRightPanelWidth(newWidth);
    };

    const onPointerUp = (upEvent: PointerEvent) => {
      setIsDraggingSplitter(false);
      try {
        if (target.hasPointerCapture(upEvent.pointerId)) {
          target.releasePointerCapture(upEvent.pointerId);
        }
      } catch {}
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
  };

  // Audio state subscription
  useEffect(() => {
    const unsub = audioEngine.onStateChange((state) => {
      setAudioContextState(state);
    });
    setAudioContextState(audioEngine.getContextState());
    return () => {
      unsub();
      audioEngine.stopAll();
    };
  }, []);

  // Pulse Oximeter Beep Rhythm (proportional to live Heart Rate)
  useEffect(() => {
    const hr = Math.max(40, Math.min(180, monitored.heartRate || 75));
    const intervalMs = Math.round(60000 / hr);
    const pulseTimer = setInterval(() => {
      if (isSimulatorActiveRef.current && monitoredRef.current.spo2 > 0) {
        audioEngine.playSpO2Pulse(monitoredRef.current.spo2);
      }
    }, intervalMs);
    return () => clearInterval(pulseTimer);
  }, [monitored.heartRate]);

  // Main High-Frequency Physics Engine Loop (60 Hz curves, ~4 Hz DOM telemetry)
  useEffect(() => {
    const dt = 0.0166;
    let lastMonitoredUpdate = 0;

    const interval = setInterval(() => {
      if (!isSimulatorActiveRef.current) return;

      const { sample, monitored: newMonitored } = physicsEngine.step(
        dt,
        settingsRef.current,
        patientRef.current,
        maneuverStateRef.current
      );

      setCurrentSample(sample);

      const now = performance.now();
      if (
        now - lastMonitoredUpdate >= 240 ||
        maneuverStateRef.current.inspiratoryHoldActive ||
        maneuverStateRef.current.expiratoryHoldActive
      ) {
        lastMonitoredUpdate = now;
        setMonitored(newMonitored);
      }
    }, 16);

    return () => clearInterval(interval);
  }, []);

  // Alarm Evaluation Engine (1 Hz)
  useEffect(() => {
    const checkAlarms = () => {
      if (!isSimulatorActiveRef.current) {
        setActiveAlarms([]);
        audioEngine.stopAlarm();
        return;
      }

      const limits = alarmLimitsRef.current;
      const mon = monitoredRef.current;
      const newAlarms: AlarmItem[] = [];

      if (mon.peakPressure >= limits.pHighMax) {
        newAlarms.push({
          id: 'p-high',
          code: 'P_HIGH',
          title: 'PRESSÃO DE PICO ELEVADA',
          description: `PIP ${mon.peakPressure.toFixed(1)} cmH₂O ≥ limite ${limits.pHighMax}`,
          severity: 'high',
          active: true,
          timestamp: Date.now(),
        });
      }

      if (mon.peakPressure < limits.pLowMin) {
        newAlarms.push({
          id: 'p-low',
          code: 'P_LOW_DISCONN',
          title: 'PRESSÃO BAIXA / DESCONEXÃO',
          description: `PIP ${mon.peakPressure.toFixed(1)} cmH₂O < limite ${limits.pLowMin}`,
          severity: 'high',
          active: true,
          timestamp: Date.now(),
        });
      }

      if (mon.minuteVolume >= limits.mvHighMax) {
        newAlarms.push({
          id: 'mv-high',
          code: 'MV_HIGH',
          title: 'VENTILAÇÃO MINUTO ALTA',
          description: `VM ${mon.minuteVolume.toFixed(1)} L/min ≥ limite ${limits.mvHighMax}`,
          severity: 'medium',
          active: true,
          timestamp: Date.now(),
        });
      }

      if (mon.minuteVolume < limits.mvLowMin) {
        newAlarms.push({
          id: 'mv-low',
          code: 'MV_LOW',
          title: 'VENTILAÇÃO MINUTO BAIXA',
          description: `VM ${mon.minuteVolume.toFixed(1)} L/min < limite ${limits.mvLowMin}`,
          severity: 'high',
          active: true,
          timestamp: Date.now(),
        });
      }

      if (mon.vte >= limits.vteHighMax) {
        newAlarms.push({
          id: 'vt-high',
          code: 'VT_HIGH',
          title: 'VOLUME CORRENTE ALTO',
          description: `Vte ${mon.vte} mL ≥ limite ${limits.vteHighMax}`,
          severity: 'medium',
          active: true,
          timestamp: Date.now(),
        });
      }

      if (mon.vte < limits.vteLowMin) {
        newAlarms.push({
          id: 'vt-low',
          code: 'VT_LOW',
          title: 'VOLUME CORRENTE BAIXO',
          description: `Vte ${mon.vte} mL < limite ${limits.vteLowMin}`,
          severity: 'medium',
          active: true,
          timestamp: Date.now(),
        });
      }

      if (mon.totalRate >= limits.rateHighMax) {
        newAlarms.push({
          id: 'rr-high',
          code: 'RR_HIGH',
          title: 'TAQUIPNEIA / FR ELEVADA',
          description: `FR ${mon.totalRate} rpm ≥ limite ${limits.rateHighMax}`,
          severity: 'medium',
          active: true,
          timestamp: Date.now(),
        });
      }

      if (mon.autoPeep >= limits.peepiHighMax) {
        newAlarms.push({
          id: 'peepi-high',
          code: 'PEEPI_HIGH',
          title: 'AUTO-PEEP / APRISIONAMENTO AÉREO',
          description: `Auto-PEEP ${mon.autoPeep.toFixed(1)} cmH₂O ≥ ${limits.peepiHighMax}`,
          severity: 'medium',
          active: true,
          timestamp: Date.now(),
        });
      }

      setActiveAlarms(newAlarms);

      if (newAlarms.length > 0 && !isSilenceActive && !isAudioMuted) {
        const topSeverity = newAlarms.some((a) => a.severity === 'high') ? 'high' : 'medium';
        audioEngine.triggerAlarmPattern(topSeverity);
      } else {
        audioEngine.stopAlarm();
      }

      if (newAlarms.length > 0) {
        setAlarmHistory((prev) => {
          const uniqueNew = newAlarms.filter(
            (na) => !prev.some((p) => p.code === na.code && Date.now() - p.timestamp < 15000)
          );
          return [...prev, ...uniqueNew].slice(-30);
        });
      }
    };

    const alarmTimer = setInterval(checkAlarms, 1000);
    return () => clearInterval(alarmTimer);
  }, [isSilenceActive, isAudioMuted]);

  // Countdown timers for Maneuvers & 120s Alarm Silence (1 Hz)
  useEffect(() => {
    const timer = setInterval(() => {
      if (isSilenceActive) {
        setSilenceSecondsRemaining((prev) => {
          if (prev <= 1) {
            setIsSilenceActive(false);
            audioEngine.setMuted(false);
            return 0;
          }
          return prev - 1;
        });
      }

      setManeuverState((prev) => {
        let changed = false;
        let o2Sec = prev.o2SuctionTimeRemaining;
        let o2Active = prev.o2SuctionActive;
        let recSec = prev.recruitmentTimeRemaining;
        let recActive = prev.recruitmentManeuverActive;
        let nebSec = prev.nebulizerTimeRemaining;
        let nebActive = prev.nebulizerActive;

        if (o2Active) {
          if (o2Sec <= 1) {
            o2Active = false;
            o2Sec = 0;
            changed = true;
          } else {
            o2Sec -= 1;
            changed = true;
          }
        }

        if (recActive) {
          if (recSec <= 1) {
            recActive = false;
            recSec = 0;
            changed = true;
          } else {
            recSec -= 1;
            changed = true;
          }
        }

        if (nebActive) {
          if (nebSec <= 1) {
            nebActive = false;
            nebSec = 0;
            changed = true;
          } else {
            nebSec -= 1;
            changed = true;
          }
        }

        if (!changed) return prev;
        return {
          ...prev,
          o2SuctionActive: o2Active,
          o2SuctionTimeRemaining: o2Sec,
          recruitmentManeuverActive: recActive,
          recruitmentTimeRemaining: recSec,
          nebulizerActive: nebActive,
          nebulizerTimeRemaining: nebSec,
        };
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isSilenceActive]);

  // Physiological Barotrauma Deterioration & Critical PCR / Shock Monitor (1 Hz)
  useEffect(() => {
    const timer = setInterval(() => {
      if (!isSimulatorActiveRef.current) return;

      const curMon = monitoredRef.current;

      // Critical Cardiac Arrest (PCR) / Refractory Shock Trigger: SpO2 <= 35% OR PAM <= 38 mmHg
      const isSevereHypoxia = curMon.spo2 > 0 && curMon.spo2 <= 35;
      const isSevereShock =
        curMon.meanArterialPressure > 0 && curMon.meanArterialPressure <= 38;
      const isCriticalEmergency = isSevereHypoxia || isSevereShock;

      if (
        !isPatientDeceased &&
        isCriticalEmergency &&
        !isCardiacArrestModalOpen &&
        !hasTriggeredPcrRef.current
      ) {
        hasTriggeredPcrRef.current = true;
        setIsCardiacArrestModalOpen(true);
      } else if (curMon.spo2 > 40 && curMon.meanArterialPressure > 45) {
        hasTriggeredPcrRef.current = false;
      }

      // Sustained Barotrauma Deterioration: ΔP > 15 or Pplat > 30 sustained for 30s
      if (!hasDeteriorated) {
        const isDangerous = curMon.drivingPressure > 15 || curMon.plateauPressure > 30;
        if (isDangerous) {
          setDeteriorationSecondsCounter((prev) => {
            const next = prev + 1;
            if (next >= 30) {
              setHasDeteriorated(true);
              setDeteriorationWarning(
                'Alerta de Barotrauma: Exposição mantida a pressões hiperdistensivas (ΔP > 15 cmH₂O ou Pplat > 30 cmH₂O). Paciente desenvolveu pneumotórax com perda aguda de complacência!'
              );
              setPatient((p) => ({
                ...p,
                compliance: Math.max(12, Math.round(p.compliance * 0.55)),
                resistance: Math.min(26, Math.round(p.resistance * 1.4)),
              }));
              audioEngine.triggerAlarmPattern('high');
              return 0;
            }
            return next;
          });
        } else {
          setDeteriorationSecondsCounter(0);
        }
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [hasDeteriorated, isPatientDeceased, isCardiacArrestModalOpen]);

  // Handlers for Silence, Sound, and Diagnostic Maneuvers
  const handleToggleSilence = () => {
    if (isSilenceActive) {
      setIsSilenceActive(false);
      setSilenceSecondsRemaining(0);
      audioEngine.setMuted(false);
    } else {
      setIsSilenceActive(true);
      setSilenceSecondsRemaining(120);
      audioEngine.setMuted(true);
    }
  };

  const handleToggleAudioMute = () => {
    const nextState = !isAudioMuted;
    setIsAudioMuted(nextState);
    audioEngine.setSoundEnabled(!nextState);
  };

  const handleToggleInspHold = () => {
    setManeuverState((prev) => ({
      ...prev,
      inspiratoryHoldActive: !prev.inspiratoryHoldActive,
      expiratoryHoldActive: false,
    }));
  };

  const handleStartInspHold = () => {
    setManeuverState((prev) => ({
      ...prev,
      inspiratoryHoldActive: true,
      expiratoryHoldActive: false,
    }));
  };

  const handleEndInspHold = () => {
    setManeuverState((prev) => ({
      ...prev,
      inspiratoryHoldActive: false,
    }));
  };

  const handleToggleExpHold = () => {
    setManeuverState((prev) => ({
      ...prev,
      expiratoryHoldActive: !prev.expiratoryHoldActive,
      inspiratoryHoldActive: false,
    }));
  };

  const handleToggleO2Suction = () => {
    setManeuverState((prev) => {
      const isActivating = !prev.o2SuctionActive;
      if (isActivating) {
        audioEngine.playConfirmBeep();
        setPatient((pat) => {
          const hadSecretions = pat.secretionsSeverity && pat.secretionsSeverity !== 'none';
          const newResistance = hadSecretions
            ? Math.max(6, Math.round(pat.resistance * 0.7))
            : pat.resistance;
          return {
            ...pat,
            secretionsSeverity: 'none',
            resistance: newResistance,
          };
        });
      }
      return {
        ...prev,
        o2SuctionActive: isActivating,
        o2SuctionTimeRemaining: isActivating ? 120 : 0,
      };
    });
  };

  const handleToggleNebulizer = () => {
    setManeuverState((prev) => ({
      ...prev,
      nebulizerActive: !prev.nebulizerActive,
      nebulizerTimeRemaining: !prev.nebulizerActive ? 600 : 0,
    }));
  };

  const handleToggleRecruitment = () => {
    setManeuverState((prev) => ({
      ...prev,
      recruitmentManeuverActive: !prev.recruitmentManeuverActive,
      recruitmentTimeRemaining: !prev.recruitmentManeuverActive ? 30 : 0,
    }));
  };

  const handleToggleFreeze = () => {
    setManeuverState((prev) => ({
      ...prev,
      isFrozen: !prev.isFrozen,
    }));
  };

  const handleToggleSpontaneousDrive = () => {
    audioEngine.playClick(900);
    setPatient((prev) => ({
      ...prev,
      spontaneousDrive: !prev.spontaneousDrive,
    }));
  };

  const handleManualBreath = () => {
    physicsEngine.triggerManualBreath();
  };

  const handleLoadCase = (selectedCase: ClinicalCase) => {
    setActiveClinicalCase(selectedCase);
    setPatient(selectedCase.patientProfile);
    setSettings(selectedCase.initialSettings);
    setDraftSettings(selectedCase.initialSettings);
    setHasDeteriorated(false);
    setDeteriorationWarning(null);
    setDeteriorationSecondsCounter(0);
    setIsCardiacArrestModalOpen(false);
    hasTriggeredPcrRef.current = false;
    setIsPatientDeceased(false);
    setManeuverState((prev) => ({ ...prev, isFrozen: false }));
    setIsVentilating(true);
    physicsEngine.reset(
      selectedCase.patientProfile.compliance,
      selectedCase.patientProfile.resistance,
      selectedCase.initialSettings.peep
    );
  };

  const handleLoadAsynchronyScenario = (
    newPatient: PatientParameters,
    newSettings: VentilatorSettings,
    _title: string,
    _preset?: AsynchronyPreset
  ) => {
    physicsEngine.reset(newPatient.compliance, newPatient.resistance, newSettings.peep);
    setPatient(newPatient);
    setSettings(newSettings);
    setDraftSettings(newSettings);
    setHasDeteriorated(false);
    setDeteriorationWarning(null);
    setDeteriorationSecondsCounter(0);
    setIsPatientDeceased(false);
    setIsVentilating(true);
    audioEngine.playConfirmBeep();
  };

  const handleRestartSimulation = useCallback(() => {
    audioEngine.stopFlatlineTone();
    audioEngine.stopAlarm();
    setIsCardiacArrestModalOpen(false);
    setIsPatientDeceased(false);
    hasTriggeredPcrRef.current = false;
    setHasDeteriorated(false);
    setDeteriorationWarning(null);
    setDeteriorationSecondsCounter(0);
    setManeuverState((prev) => ({ ...prev, isFrozen: false }));
    if (activeClinicalCase) {
      setPatient(activeClinicalCase.patientProfile);
      setSettings(activeClinicalCase.initialSettings);
      setDraftSettings(activeClinicalCase.initialSettings);
      physicsEngine.reset(
        activeClinicalCase.patientProfile.compliance,
        activeClinicalCase.patientProfile.resistance,
        activeClinicalCase.initialSettings.peep
      );
    } else {
      physicsEngine.reset(patient.compliance, patient.resistance, settings.peep);
    }
    setIsVentilating(false);
  }, [activeClinicalCase, patient.compliance, patient.resistance, settings.peep]);

  return (
    <div
      className={`flex flex-col flex-1 min-h-0 w-full overflow-hidden font-sans select-none touch-manipulation transition-colors ${
        isLight ? 'bg-slate-100 text-slate-900' : 'bg-[#050505] text-zinc-100'
      }`}
    >
      {!isVentilating ? (
        <div className="flex-1 min-h-0 overflow-y-auto">
          <VentilatorAdmissionScreen
            currentCase={activeClinicalCase}
            patient={patient}
            initialSettings={settings}
            onStartVentilation={(configuredSettings) => {
              const safeSettings = { ...configuredSettings };
              if (!safeSettings.inspiratoryTimePCV || safeSettings.inspiratoryTimePCV <= 0) {
                if (safeSettings.mode === 'VCV' || safeSettings.mode === 'SIMV_VC') {
                  const calcFactor =
                    safeSettings.flowWaveform === 'decelerating' ? 0.65 : 1.0;
                  const flow = safeSettings.inspiratoryFlow || 45;
                  const vt = safeSettings.tidalVolume || 420;
                  safeSettings.inspiratoryTimePCV = Number(
                    ((vt * 0.06) / (flow * calcFactor)).toFixed(2)
                  );
                } else {
                  safeSettings.inspiratoryTimePCV = 1.0;
                }
              }
              setSettings(safeSettings);
              setDraftSettings(safeSettings);
              setIsVentilating(true);
              physicsEngine.reset(
                patient.compliance,
                patient.resistance,
                safeSettings.peep
              );
              audioEngine.playConfirmBeep();
            }}
            onOpenCasesList={() => setIsClinicalCasesOpen(true)}
            onUpdatePatient={setPatient}
            onBack={onBack}
          />
        </div>
      ) : (
        <>
          {/* 1. Header Bar */}
          {!isHeaderCollapsed ? (
            <TopBar
              mode={settings.mode}
              patient={patient}
              activeAlarms={activeAlarms}
              onToggleStandby={() => setIsVentilating(false)}
              onOpenPatientConfig={() => setIsPatientConfigOpen(true)}
              onOpenAlarmsModal={() => setIsAlarmsModalOpen(true)}
              onOpenAudioSettings={() => setIsAudioSettingsOpen(true)}
              onOpenMenu={() => setIsMenuOpen(true)}
              onOpenClinicalCases={() => setIsClinicalCasesOpen(true)}
              onOpenGasometry={() => setIsGasometryOpen(true)}
              onOpenAsynchronies={() => setIsAsynchroniesOpen(true)}
              onOpenCalculator={() => setIsCalculatorOpen(true)}
              onToggleHeaderCollapse={() => setIsHeaderCollapsed((prev) => !prev)}
              onBack={onBack}
            />
          ) : (
            <button
              type="button"
              onClick={() => setIsHeaderCollapsed(false)}
              className="fixed top-1 left-1/2 -translate-x-1/2 z-50 p-1.5 bg-blue-600 hover:bg-blue-500 active:scale-95 text-white rounded-full shadow-lg flex items-center justify-center opacity-85 hover:opacity-100 transition-all cursor-pointer border border-blue-400 animate-fadeIn"
              title="Expandir Painel Superior"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          )}

          {/* Audio Unlock Banner (Dismissible if browser suspended AudioContext) */}
          {(audioContextState !== 'running' || isAudioMuted) && !isAudioBannerDismissed && (
            <div
              id="audio-activation-banner"
              onClick={() => {
                if (isAudioMuted) {
                  handleToggleAudioMute();
                }
                audioEngine.resumeAudio();
              }}
              className={`border-b px-3 py-1 flex items-center justify-between cursor-pointer transition-all text-xs z-30 shrink-0 ${
                isLight
                  ? 'bg-cyan-50 border-cyan-300 hover:bg-cyan-100 text-cyan-950'
                  : 'bg-[#0e1626] border-cyan-500/40 hover:bg-[#131f36] text-cyan-200'
              }`}
            >
              <div className="flex items-center gap-2">
                <div
                  className={`p-1 rounded-sm border animate-pulse ${
                    isLight
                      ? 'bg-cyan-100 border-cyan-300 text-cyan-700'
                      : 'bg-cyan-950 border-cyan-700/60 text-cyan-400'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                </div>
                <span className="font-mono text-[11px]">
                  <strong className={isLight ? 'text-slate-900 font-bold' : 'text-white font-bold'}>
                    {isAudioMuted ? 'ÁUDIO MUTADO:' : 'ATIVAR ÁUDIO DO VENTILADOR:'}
                  </strong>{' '}
                  {isAudioMuted
                    ? 'Clique para reativar os alarmes e ruídos pneumáticos.'
                    : 'Clique para liberar sons pneumáticos, oxímetro e alarmes.'}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isAudioMuted) {
                      handleToggleAudioMute();
                    }
                    audioEngine.resumeAudio();
                  }}
                  className="px-2.5 py-0.5 bg-cyan-600 hover:bg-cyan-500 text-white font-mono font-bold text-[11px] rounded-sm shadow transition-all flex items-center gap-1 cursor-pointer"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>{isAudioMuted ? 'Desmutar' : 'Ligar Áudio'}</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsAudioBannerDismissed(true);
                  }}
                  className="p-1 rounded hover:bg-white/10 text-zinc-400 hover:text-zinc-200 cursor-pointer"
                  title="Dispensar aviso"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Tablet / Compact Mode View Switcher */}
          {isTabletOrCompact && (
            <div
              className={`px-2 py-1 border-b flex items-center justify-between gap-2 shrink-0 ${
                isLight ? 'bg-slate-200/80 border-slate-300' : 'bg-[#0b0d14] border-zinc-800'
              }`}
            >
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playClick(900);
                    setTabletView('waveforms');
                  }}
                  className={`px-2 py-0.5 rounded text-[10.5px] font-bold font-mono transition-all cursor-pointer flex items-center gap-1 touch-manipulation ${
                    tabletView === 'waveforms'
                      ? 'bg-cyan-500 text-black shadow-xs font-black'
                      : isLight
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Activity className="w-3 h-3" />
                  <span>Gráficos</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playClick(900);
                    setTabletView('monitor');
                  }}
                  className={`px-2 py-0.5 rounded text-[10.5px] font-bold font-mono transition-all cursor-pointer flex items-center gap-1 touch-manipulation ${
                    tabletView === 'monitor'
                      ? 'bg-cyan-500 text-black shadow-xs font-black'
                      : isLight
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Heart className="w-3 h-3 text-rose-400" />
                  <span>Painel Clínico</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playClick(900);
                    setTabletView('split');
                  }}
                  className={`px-2 py-0.5 rounded text-[10.5px] font-bold font-mono transition-all cursor-pointer flex items-center gap-1 touch-manipulation ${
                    tabletView === 'split'
                      ? 'bg-cyan-500 text-black shadow-xs font-black'
                      : isLight
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  <span>Dividido</span>
                </button>
              </div>
              <span className="text-[10px] font-mono opacity-60 hidden sm:inline">
                Modo Compacto
              </span>
            </div>
          )}

          {/* 2. Main Studio Layout (Resizable Split View) */}
          <main
            className={`flex-1 flex min-h-0 overflow-hidden p-2 gap-0 relative transition-colors ${
              isLight ? 'bg-slate-100' : 'bg-[#070709]'
            }`}
          >
            {/* Central/Left Workspace: Waveforms/Loops + Parameter Controls */}
            {(!isTabletOrCompact || tabletView !== 'monitor') && (
              <div className="flex-1 min-w-0 h-full flex flex-col gap-0 overflow-hidden">
                <div className="flex-1 min-h-0 overflow-hidden">
                  {viewMode === 'waveforms' && (
                    <div className="h-full">
                      <WaveformDisplay
                        currentSample={currentSample}
                        maneuverState={maneuverState}
                        onToggleFreeze={handleToggleFreeze}
                        peepSet={settings.peep}
                        viewMode={viewMode}
                        onSelectViewMode={setViewMode}
                        monitored={monitored}
                        formulaOverlay={activeFormulaOverlay}
                        onSelectFormulaOverlay={setActiveFormulaOverlay}
                      />
                    </div>
                  )}

                  {viewMode === 'loops' && (
                    <div className="h-full">
                      <LoopsDisplay
                        currentSample={currentSample}
                        peepSet={settings.peep}
                        viewMode={viewMode}
                        onSelectViewMode={setViewMode}
                        monitored={monitored}
                        patient={patient}
                        isFrozen={maneuverState.isFrozen}
                      />
                    </div>
                  )}

                  {viewMode === 'split' && (
                    <div className="h-full grid grid-rows-2 gap-2">
                      <div className="min-h-0">
                        <WaveformDisplay
                          currentSample={currentSample}
                          maneuverState={maneuverState}
                          onToggleFreeze={handleToggleFreeze}
                          peepSet={settings.peep}
                          viewMode={viewMode}
                          onSelectViewMode={setViewMode}
                          monitored={monitored}
                          formulaOverlay={activeFormulaOverlay}
                          onSelectFormulaOverlay={setActiveFormulaOverlay}
                        />
                      </div>
                      <div className="min-h-0">
                        <LoopsDisplay
                          currentSample={currentSample}
                          peepSet={settings.peep}
                          viewMode={viewMode}
                          onSelectViewMode={setViewMode}
                          monitored={monitored}
                          patient={patient}
                          isFrozen={maneuverState.isFrozen}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Vertical Resizable Splitter between Curves & Parameter Controls */}
                <div
                  onPointerDown={handleParamSplitterPointerDown}
                  onDoubleClick={() => setParamPanelHeight(165)}
                  title="Arraste verticalmente para ajustar o espaço entre os gráficos e os parâmetros (duplo clique para restaurar 165px)"
                  className={`group relative h-4 my-0.5 w-full cursor-row-resize flex items-center justify-center shrink-0 select-none touch-none z-20 transition-colors before:absolute before:inset-x-0 before:-inset-y-3 before:z-10 ${
                    isDraggingParamSplitter ? 'bg-cyan-500/20' : ''
                  }`}
                >
                  <div
                    className={`h-1 rounded-full transition-all duration-150 ${
                      isDraggingParamSplitter
                        ? 'w-48 bg-blue-500 scale-y-125'
                        : isLight
                        ? 'w-28 bg-slate-300 group-hover:bg-blue-600 group-hover:w-40'
                        : 'w-28 bg-zinc-700/80 group-hover:bg-blue-500 group-hover:w-40'
                    }`}
                  />

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsParamPanelCollapsed((prev) => !prev);
                    }}
                    className={`absolute right-4 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full border shadow-sm flex items-center justify-center cursor-pointer transition-all hover:scale-110 z-30 touch-manipulation ${
                      isLight
                        ? 'bg-white border-slate-300 text-slate-700 hover:text-cyan-700 hover:border-cyan-400'
                        : 'bg-[#121420] border-zinc-700 text-zinc-300 hover:text-cyan-400 hover:border-cyan-500'
                    }`}
                    title={isParamPanelCollapsed ? 'Expandir Parâmetros' : 'Recolher Parâmetros'}
                  >
                    {isParamPanelCollapsed ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>

                  {isDraggingParamSplitter && (
                    <div className="absolute top-1/2 -translate-y-7 bg-cyan-600 text-white font-mono text-[10px] font-bold px-2 py-0.5 rounded shadow-lg pointer-events-none whitespace-nowrap z-40">
                      Altura: {paramPanelHeight}px
                    </div>
                  )}
                </div>

                {/* Bottom Area: Ventilator Mode & Draft/Confirm Parameters */}
                {!isParamPanelCollapsed && (
                  <div
                    style={{
                      height: `${Math.min(
                        Math.floor(windowHeight * 0.34),
                        Math.max(145, paramPanelHeight)
                      )}px`,
                    }}
                    className="shrink-0 overflow-y-auto lg:overflow-hidden transition-all flex flex-col"
                  >
                    <div className="flex-1 min-h-[145px]">
                      <ParameterControls
                        settings={settings}
                        draftSettings={draftSettings}
                        onUpdateDraft={handleUpdateDraft}
                        hasChanges={hasChanges}
                        onConfirm={handleConfirmSettings}
                        onDiscard={handleDiscardSettings}
                        isReadOnly={false}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Horizontal Resizable Splitter between Graph Workspace and Clinical Monitor Panel */}
            {(!isTabletOrCompact || tabletView === 'split') && !isRightPanelCollapsed && (
              <div
                onPointerDown={handleSplitterPointerDown}
                onDoubleClick={() => setRightPanelWidth(330)}
                title="Arraste para ajustar a largura do painel de dados clínicos (duplo clique para restaurar 330px)"
                className={`group relative w-3.5 sm:w-4 mx-0.5 h-full cursor-col-resize flex items-center justify-center shrink-0 select-none touch-none z-20 transition-colors before:absolute before:inset-y-0 before:-inset-x-3 before:z-10 ${
                  isDraggingSplitter ? 'bg-cyan-500/20' : ''
                }`}
              >
                <div
                  className={`w-1 rounded-full transition-all duration-150 ${
                    isDraggingSplitter
                      ? 'h-32 bg-blue-500 scale-x-125'
                      : isLight
                      ? 'h-20 bg-slate-300 group-hover:bg-blue-600 group-hover:h-28'
                      : 'h-20 bg-zinc-700/80 group-hover:bg-blue-500 group-hover:h-28'
                  }`}
                />

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsRightPanelCollapsed(true);
                  }}
                  className={`absolute -left-1.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full border shadow-md flex items-center justify-center cursor-pointer transition-all hover:scale-110 z-30 touch-manipulation ${
                    isLight
                      ? 'bg-white border-slate-300 text-slate-700 hover:text-cyan-600 hover:border-cyan-400'
                      : 'bg-[#121420] border-zinc-700 text-zinc-300 hover:text-cyan-400 hover:border-cyan-500'
                  }`}
                  title="Recolher Painel Clínico"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>

                {isDraggingSplitter && (
                  <div className="absolute top-1/2 -translate-y-16 bg-cyan-600 text-white font-mono text-[10px] font-bold px-2 py-0.5 rounded shadow-lg pointer-events-none whitespace-nowrap z-40">
                    {rightPanelWidth}px
                  </div>
                )}
              </div>
            )}

            {/* Floating Re-Expand Button when Right Clinical Panel is collapsed */}
            {(!isTabletOrCompact || tabletView === 'split') && isRightPanelCollapsed && (
              <button
                type="button"
                onClick={() => setIsRightPanelCollapsed(false)}
                className={`absolute right-2 top-1/2 -translate-y-1/2 z-30 w-7 h-12 rounded-full border shadow-lg flex items-center justify-center cursor-pointer transition-all hover:scale-105 ${
                  isLight
                    ? 'bg-white border-slate-300 text-slate-700 hover:text-cyan-700 hover:border-cyan-400'
                    : 'bg-[#121420] border-zinc-700 text-zinc-300 hover:text-cyan-400 hover:border-cyan-500'
                }`}
                title="Expandir Painel Clínico"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}

            {/* Right Column: MonitorPanel (Vital, Hemodynamics & Mechanics + SpO2 + Gaso) */}
            {(!isTabletOrCompact
              ? !isRightPanelCollapsed
              : tabletView === 'monitor' || (tabletView === 'split' && !isRightPanelCollapsed)) && (
              <div
                style={{
                  width: isTabletOrCompact
                    ? tabletView === 'monitor'
                      ? '100%'
                      : `${Math.min(
                          rightPanelWidth,
                          Math.max(220, Math.floor(windowWidth * 0.32))
                        )}px`
                    : `${rightPanelWidth}px`,
                }}
                className={`h-full min-h-0 overflow-hidden ${
                  isTabletOrCompact && tabletView === 'monitor' ? 'flex-1 w-full' : 'shrink-0'
                }`}
              >
                <MonitorPanel
                  monitored={monitored}
                  mode={settings.mode}
                  patient={patient}
                  onOpenGasometry={() => setIsGasometryOpen(true)}
                  blindMechanicsMode={false}
                />
              </div>
            )}
          </main>

          {/* Dynamic Barotrauma / Physiological Warning Toast */}
          {deteriorationWarning && (
            <div className="fixed bottom-14 left-1/2 -translate-x-1/2 z-50 max-w-xl w-[90%] bg-red-950/95 border border-red-500 text-red-200 p-3 rounded-2xl shadow-2xl flex items-center justify-between gap-3 animate-bounce">
              <div className="flex items-center gap-2">
                <span className="text-xl">⚠️</span>
                <p className="text-xs font-mono font-bold leading-relaxed">
                  {deteriorationWarning}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeteriorationWarning(null)}
                className="p-1 rounded-lg bg-red-900/60 hover:bg-red-800 text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* 3. Bottom Clinical Maneuver Bar */}
          <ManeuverBar
            maneuverState={maneuverState}
            patient={patient}
            viewMode={viewMode}
            onToggleInspHold={handleToggleInspHold}
            onStartInspHold={handleStartInspHold}
            onEndInspHold={handleEndInspHold}
            onToggleExpHold={handleToggleExpHold}
            onToggleO2Suction={handleToggleO2Suction}
            onToggleNebulizer={handleToggleNebulizer}
            onToggleRecruitment={handleToggleRecruitment}
            onToggleSpontaneousDrive={handleToggleSpontaneousDrive}
            onManualBreath={handleManualBreath}
            onToggleFreeze={handleToggleFreeze}
            onChangeViewMode={setViewMode}
            onOpenPatientConfig={() => setIsPatientConfigOpen(true)}
            onOpenClinicalCases={() => setIsClinicalCasesOpen(true)}
            onOpenReport={() => setIsGasometryOpen(true)}
            onOpenSettings={() => setIsAlarmsModalOpen(true)}
            onOpenCalculator={() => setIsCalculatorOpen(true)}
            onOpenAudio={() => setIsAudioSettingsOpen(true)}
            onResetSimulation={handleRestartSimulation}
          />
        </>
      )}

      {/* Simulator Modals */}
      <MenuModal
        isOpen={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        onOpenClinicalCases={() => setIsClinicalCasesOpen(true)}
        onOpenCalculator={() => setIsCalculatorOpen(true)}
        onOpenAlarms={() => setIsAlarmsModalOpen(true)}
        onOpenAudio={() => setIsAudioSettingsOpen(true)}
        onOpenPatient={() => setIsPatientConfigOpen(true)}
        onOpenGasometry={() => setIsGasometryOpen(true)}
        onOpenAsynchronies={() => setIsAsynchroniesOpen(true)}
        onResetSimulation={handleRestartSimulation}
      />

      <ClinicalCaseModal
        isOpen={isClinicalCasesOpen}
        onClose={() => setIsClinicalCasesOpen(false)}
        onLoadCase={handleLoadCase}
        currentMonitored={monitored}
        currentSettings={settings}
        currentPatient={patient}
      />

      <AsynchronyDatabaseModal
        isOpen={isAsynchroniesOpen}
        onClose={() => setIsAsynchroniesOpen(false)}
        onLoadAsynchronyScenario={handleLoadAsynchronyScenario}
      />

      <DraggableGasometryModal
        isOpen={isGasometryOpen}
        onClose={() => setIsGasometryOpen(false)}
        monitored={monitored}
        patient={patient}
        settings={settings}
      />

      <PatientConfigModal
        isOpen={isPatientConfigOpen}
        onClose={() => setIsPatientConfigOpen(false)}
        patient={patient}
        onUpdatePatient={setPatient}
      />

      <AlarmManagerModal
        isOpen={isAlarmsModalOpen}
        onClose={() => setIsAlarmsModalOpen(false)}
        limits={alarmLimits}
        onUpdateLimits={setAlarmLimits}
        activeAlarms={activeAlarms}
        alarmHistory={alarmHistory}
        isSilenceActive={isSilenceActive}
        onToggleSilence={handleToggleSilence}
      />

      <ClinicalCalculatorModal
        isOpen={isCalculatorOpen}
        onClose={() => setIsCalculatorOpen(false)}
        onApplyVt={(targetVt) => {
          setDraftSettings((s) => ({ ...s, tidalVolume: targetVt }));
          setSettings((s) => ({ ...s, tidalVolume: targetVt }));
        }}
        onSelectFormulaOverlay={setActiveFormulaOverlay}
      />

      <AudioSettingsModal
        isOpen={isAudioSettingsOpen}
        onClose={() => setIsAudioSettingsOpen(false)}
        spo2={monitored.spo2}
      />

      <CardiacArrestEmergencyModal
        isOpen={isCardiacArrestModalOpen}
        onClose={() => {
          setIsCardiacArrestModalOpen(false);
          if (isPatientDeceased) {
            handleRestartSimulation();
          }
        }}
        monitored={monitored}
        currentSettings={settings}
        onApplyRescueSettings={(rescueSettings) => {
          setSettings(rescueSettings);
          setDraftSettings(rescueSettings);
          setIsVentilating(true);
          setIsCardiacArrestModalOpen(false);
          setPatient((p) => ({
            ...p,
            shuntFraction: Math.max(10, Math.round((p.shuntFraction ?? 20) * 0.7)),
            compliance: Math.max(35, Math.round((p.compliance ?? 30) * 1.2)),
          }));
          audioEngine.playConfirmBeep();
        }}
        onPatientDeceased={() => {
          setIsPatientDeceased(true);
          setIsVentilating(false);
        }}
        onRestartCase={handleRestartSimulation}
      />
    </div>
  );
}
