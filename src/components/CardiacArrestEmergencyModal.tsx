import React, { useState, useEffect, useRef } from 'react';
import { VentilatorSettings, MonitoredData } from '../types/ventilation';
import { audioEngine } from '../services/audioEngine';
import {
  AlertOctagon,
  Clock,
  HeartCrack,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Activity,
  Wind,
} from 'lucide-react';

interface CardiacArrestEmergencyModalProps {
  isOpen: boolean;
  onClose: () => void;
  monitored: MonitoredData;
  currentSettings: VentilatorSettings;
  onApplyRescueSettings: (newSettings: VentilatorSettings) => void;
  onRestartCase: () => void;
  onPatientDeceased?: () => void;
}

export const CardiacArrestEmergencyModal: React.FC<CardiacArrestEmergencyModalProps> = ({
  isOpen,
  onClose,
  monitored,
  currentSettings,
  onApplyRescueSettings,
  onRestartCase,
  onPatientDeceased,
}) => {
  const [secondsRemaining, setSecondsRemaining] = useState<number>(20);
  const [hasDied, setHasDied] = useState<boolean>(false);
  const [hasSucceeded, setHasSucceeded] = useState<boolean>(false);
  const [attemptError, setAttemptError] = useState<string | null>(null);

  const [fio2, setFio2] = useState<number>(currentSettings.fio2 || 60);
  const [peep, setPeep] = useState<number>(currentSettings.peep || 8);
  const [respiratoryRate, setRespiratoryRate] = useState<number>(currentSettings.respiratoryRate || 18);
  const [tidalVolume, setTidalVolume] = useState<number>(currentSettings.tidalVolume || 420);
  const [mode, setMode] = useState<'VCV' | 'PCV'>(currentSettings.mode === 'PCV' ? 'PCV' : 'VCV');

  const timerRef = useRef<number | null>(null);
  const prevIsOpenRef = useRef<boolean>(false);

  useEffect(() => {
    if (!isOpen) {
      prevIsOpenRef.current = false;
      if (timerRef.current) clearInterval(timerRef.current);
      audioEngine.stopFlatlineTone();
      return;
    }

    if (!prevIsOpenRef.current) {
      prevIsOpenRef.current = true;
      setSecondsRemaining(20);
      setHasDied(false);
      setHasSucceeded(false);
      setAttemptError(null);
      setFio2(currentSettings.fio2 || 60);
      setPeep(currentSettings.peep || 8);
      setRespiratoryRate(currentSettings.respiratoryRate || 18);
      setTidalVolume(currentSettings.tidalVolume || 420);
      setMode(currentSettings.mode === 'PCV' ? 'PCV' : 'VCV');

      audioEngine.triggerAlarmPattern('high');

      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = window.setInterval(() => {
        setSecondsRemaining((prev) => {
          if (prev <= 1) return 0;
          if (prev <= 6) {
            audioEngine.playErrorBeep();
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      audioEngine.stopFlatlineTone();
    };
  }, [isOpen, currentSettings]);

  useEffect(() => {
    if (isOpen && secondsRemaining === 0 && !hasDied && !hasSucceeded) {
      if (timerRef.current) clearInterval(timerRef.current);
      setHasDied(true);
      audioEngine.stopAlarm();
      audioEngine.playFlatlineTone();
      onPatientDeceased?.();
    }
  }, [isOpen, secondsRemaining, hasDied, hasSucceeded, onPatientDeceased]);

  if (!isOpen) return null;

  const validatePcrSettings = (): { valid: boolean; reason?: string } => {
    if (fio2 < 99) {
      return { valid: false, reason: 'FiO₂ deve ser ajustada para 100% na emergência de PCR.' };
    }
    if (respiratoryRate < 8 || respiratoryRate > 12) {
      return { valid: false, reason: 'Frequência respiratória deve estar entre 8 e 12 rpm.' };
    }
    if (peep > 5) {
      return { valid: false, reason: 'PEEP deve ser reduzida para ≤ 5 cmH₂O para preservar o retorno venoso.' };
    }
    return { valid: true };
  };

  const handleConfirmRescue = () => {
    const validation = validatePcrSettings();
    if (!validation.valid) {
      audioEngine.playErrorBeep();
      setAttemptError(validation.reason || 'Ajuste os parâmetros de resgate.');
      return;
    }

    if (timerRef.current) clearInterval(timerRef.current);
    audioEngine.stopAlarm();
    audioEngine.playConfirmBeep();
    setAttemptError(null);
    setHasSucceeded(true);

    onApplyRescueSettings({
      ...currentSettings,
      mode,
      fio2,
      peep,
      respiratoryRate,
      tidalVolume,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-4 select-none">
      <div className="w-full max-w-2xl bg-[#090b10] border-2 border-rose-600 rounded-3xl shadow-2xl shadow-rose-950/80 overflow-hidden flex flex-col max-h-[92vh]">
        <div className="bg-gradient-to-r from-rose-900 via-rose-700 to-red-800 p-4 sm:p-5 text-white flex items-center justify-between shadow-lg">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-black/30 border border-white/20 animate-pulse text-amber-300">
              <AlertOctagon className="w-7 h-7" />
            </div>
            <div>
              <span className="font-display font-black text-sm sm:text-base tracking-wider uppercase block">
                {monitored.meanArterialPressure > 0 && monitored.meanArterialPressure <= 40
                  ? 'EMERGÊNCIA: COLAPSO CIRCULATÓRIO / CHOQUE REFRATÁRIO'
                  : 'EMERGÊNCIA: HIPOXEMIA CRÍTICA / PCR'}
              </span>
              <p className="text-xs text-rose-100 font-medium">
                {monitored.meanArterialPressure > 0 && monitored.meanArterialPressure <= 40
                  ? `PAM criticamente baixa (${monitored.meanArterialPressure} mmHg) e colapso de retorno venoso.`
                  : `Saturação crítica (SpO₂ ${monitored.spo2}%). Reajuste imediatamente o ventilador para estabilização.`}
              </p>
            </div>
          </div>

          {!hasDied && !hasSucceeded && (
            <div className="flex flex-col items-center justify-center bg-black/40 border border-white/20 px-3.5 py-1.5 rounded-2xl shrink-0">
              <div className="flex items-center gap-1 text-amber-300">
                <Clock className="w-4 h-4 animate-spin" />
                <span className="text-[10px] font-mono font-bold uppercase">Tempo</span>
              </div>
              <span className={`font-mono font-black text-2xl tabular-nums ${secondsRemaining <= 7 ? 'text-red-400 animate-ping' : 'text-white'}`}>
                {secondsRemaining}s
              </span>
            </div>
          )}
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1 text-zinc-100 font-sans">
          {hasDied ? (
            <div className="p-6 rounded-2xl bg-rose-950/40 border-2 border-rose-700 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-rose-900/60 border border-rose-500 mx-auto flex items-center justify-center text-rose-300 animate-pulse">
                <HeartCrack className="w-9 h-9" />
              </div>

              <div className="space-y-1">
                <h3 className="text-xl font-display font-black text-rose-400 uppercase tracking-wide">
                  COLAPSO IRREVERSÍVEL (ASSISTOLIA)
                </h3>
                <p className="text-xs text-rose-200/90 max-w-lg mx-auto leading-relaxed">
                  O tempo limite de estabilização expirou sem reversão da hipóxia ou do colapso hemodinâmico.
                </p>
              </div>

              <div className="p-3 bg-black/60 rounded-xl border border-zinc-800 text-left space-y-1 text-xs font-mono text-zinc-300">
                <div className="flex justify-between pt-1">
                  <span>PAM / PAS Terminal:</span>
                  <span className="text-rose-400 font-bold tabular-nums">{monitored.meanArterialPressure} mmHg / {monitored.systolicBP} mmHg</span>
                </div>
                <div className="flex justify-between pt-0.5">
                  <span>SpO₂ Terminal:</span>
                  <span className="text-rose-400 font-bold tabular-nums">{monitored.spo2}%</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.stopFlatlineTone();
                    onClose();
                    onRestartCase();
                  }}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-mono font-bold text-xs flex items-center gap-2 cursor-pointer shadow-lg"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Reiniciar Simulação</span>
                </button>
              </div>
            </div>
          ) : hasSucceeded ? (
            <div className="p-6 rounded-2xl bg-emerald-950/40 border-2 border-emerald-600 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-900/60 border border-emerald-400 mx-auto flex items-center justify-center text-emerald-300">
                <CheckCircle2 className="w-9 h-9" />
              </div>

              <div className="space-y-1">
                <h3 className="text-xl font-display font-black text-emerald-400 uppercase tracking-wide">
                  ESTABILIZAÇÃO VENTILATÓRIA APLICADA
                </h3>
                <p className="text-xs text-emerald-200/90 max-w-lg mx-auto leading-relaxed">
                  Parâmetros de resgate aplicados ao ventilador. Monitorize a recuperação da SpO₂ e da PAM.
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-mono font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-lg mx-auto"
              >
                <Activity className="w-4 h-4" />
                <span>Continuar Simulação</span>
              </button>
            </div>
          ) : (
            <>
              {attemptError && (
                <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-600 text-rose-200 text-xs font-mono flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{attemptError}</span>
                </div>
              )}

              <div className="p-4 rounded-2xl bg-cyan-950/30 border border-cyan-900/60 space-y-3 text-xs">
                <div className="flex items-center justify-between border-b border-cyan-900/50 pb-2">
                  <span className="font-mono font-bold text-cyan-300 flex items-center gap-1.5">
                    <Wind className="w-4 h-4" />
                    <span>Parâmetros Ventilatórios de Resgate</span>
                  </span>
                  <span className="text-[10px] font-mono text-zinc-400 tabular-nums">
                    SpO₂ {monitored.spo2}% • PAM {monitored.meanArterialPressure} mmHg
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono">
                  <div className="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800 space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-zinc-400 font-bold">FiO₂ (%):</span>
                      <span className="font-bold text-cyan-400 tabular-nums">{fio2}% (Alvo: 100%)</span>
                    </div>
                    <input
                      type="range"
                      min={21}
                      max={100}
                      step={1}
                      value={fio2}
                      onChange={(e) => setFio2(Number(e.target.value))}
                      className="w-full accent-cyan-500 cursor-pointer"
                    />
                  </div>

                  <div className="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800 space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-zinc-400 font-bold">FR (rpm):</span>
                      <span className="font-bold text-cyan-400 tabular-nums">{respiratoryRate} rpm (Alvo: 8-12)</span>
                    </div>
                    <input
                      type="range"
                      min={6}
                      max={35}
                      step={1}
                      value={respiratoryRate}
                      onChange={(e) => setRespiratoryRate(Number(e.target.value))}
                      className="w-full accent-cyan-500 cursor-pointer"
                    />
                  </div>

                  <div className="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800 space-y-1 sm:col-span-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-zinc-400 font-bold">PEEP (cmH₂O):</span>
                      <span className="font-bold text-cyan-400 tabular-nums">{peep} cmH₂O (Alvo: ≤ 5)</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={20}
                      step={1}
                      value={peep}
                      onChange={(e) => setPeep(Number(e.target.value))}
                      className="w-full accent-cyan-500 cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={handleConfirmRescue}
                  className="flex-1 py-3.5 rounded-xl bg-gradient-to-r from-rose-600 via-red-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white font-mono font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-lg transition-transform active:scale-95"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>APLICAR AJUSTES DE RESGATE</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.stopFlatlineTone();
                    onClose();
                    onRestartCase();
                  }}
                  className="px-4 py-3.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-mono font-bold text-xs flex items-center justify-center gap-2 cursor-pointer border border-zinc-700"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Reiniciar</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
