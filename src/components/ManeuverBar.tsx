import React from 'react';
import { ManeuverState, PatientParameters } from '../types/ventilation';
import { audioEngine } from '../services/audioEngine';
import {
  Pause,
  Play,
  Flame,
  Wind,
  Heart,
  Zap,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface ManeuverBarProps {
  maneuverState: ManeuverState;
  patient: PatientParameters;
  viewMode?: 'waveforms' | 'loops' | 'split';
  onToggleInspHold?: () => void;
  onStartInspHold?: () => void;
  onEndInspHold?: () => void;
  onToggleExpHold: () => void;
  onToggleO2Suction: () => void;
  onToggleNebulizer?: () => void;
  onToggleRecruitment: () => void;
  onToggleSpontaneousDrive: () => void;
  onManualBreath: () => void;
  onToggleFreeze: () => void;
  onChangeViewMode?: (mode: 'waveforms' | 'loops' | 'split') => void;
  onOpenPatientConfig?: () => void;
  onOpenSettings?: () => void;
  onOpenReport?: () => void;
  onOpenHelp?: () => void;
  onOpenClinicalCases?: () => void;
  onOpenCalculator?: () => void;
  onOpenAudio?: () => void;
  onResetSimulation?: () => void;
}

export const ManeuverBar: React.FC<ManeuverBarProps> = ({
  maneuverState,
  patient,
  onToggleInspHold,
  onStartInspHold,
  onEndInspHold,
  onToggleExpHold,
  onToggleO2Suction,
  onToggleNebulizer,
  onToggleRecruitment,
  onToggleSpontaneousDrive,
  onManualBreath,
  onToggleFreeze,
}) => {
  const { isLight } = useTheme();

  const handleInspHoldDown = (e: React.PointerEvent) => {
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    audioEngine.playClick(1000);
    if (onStartInspHold) {
      onStartInspHold();
    } else if (onToggleInspHold) {
      onToggleInspHold();
    }
  };

  const handleInspHoldUp = (e: React.PointerEvent) => {
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {}
    if (onEndInspHold) {
      onEndInspHold();
    } else if (onToggleInspHold && maneuverState.inspiratoryHoldActive) {
      onToggleInspHold();
    }
  };

  return (
    <div
      id="tour-maneuvers"
      className={`border-t px-2 py-1 flex flex-nowrap items-center justify-between gap-2 select-none shadow-2xl relative z-40 transition-colors shrink-0 overflow-x-auto scrollbar-none whitespace-nowrap ${
        isLight
          ? 'bg-white border-slate-200 text-slate-900'
          : 'bg-[#07080d] border-zinc-800/90 text-zinc-100'
      }`}
    >
      {/* Left / Center: Clinical Diagnostic Maneuvers (Strict Single Line) */}
      <div className="flex flex-nowrap items-center gap-1.5 shrink-0 overflow-x-auto scrollbar-none">
        <span className={`text-[10px] font-mono font-bold uppercase tracking-wider shrink-0 hidden sm:inline ${isLight ? 'text-slate-500' : 'text-zinc-500'}`}>
          MANOBRAS:
        </span>

          {/* Inspiratory Pause */}
          <button
            id="insp-hold-btn"
            type="button"
            onPointerDown={handleInspHoldDown}
            onPointerUp={handleInspHoldUp}
            onPointerLeave={handleInspHoldUp}
            onPointerCancel={handleInspHoldUp}
            onContextMenu={(e) => e.preventDefault()}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-mono font-bold text-[11px] sm:text-xs transition-all cursor-pointer shadow-xs shrink-0 whitespace-nowrap active:scale-95 touch-none select-none border ${
              maneuverState.inspiratoryHoldActive
                ? 'bg-blue-600 text-white border-blue-400 shadow-md ring-2 ring-blue-300 animate-pulse'
                : isLight
                ? 'bg-blue-50 hover:bg-blue-100 text-blue-800 border-blue-300'
                : 'bg-[#0f1426] hover:bg-[#1a2340] text-blue-300 border-blue-900/50'
            }`}
            title="Mantenha pressionado durante a inspiração para pausar e medir Pplat e Cst"
          >
            <Pause className="w-3.5 h-3.5" />
            <span>
              {maneuverState.inspiratoryHoldActive ? '⏸️ Pausa Insp.' : 'Pausa Insp.'}
            </span>
          </button>

          {/* Expiratory Pause */}
          <button
            id="exp-hold-btn"
            onClick={() => {
              audioEngine.playClick(900);
              onToggleExpHold();
            }}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-mono font-bold text-[11px] sm:text-xs transition-all cursor-pointer shadow-xs shrink-0 whitespace-nowrap border ${
              maneuverState.expiratoryHoldActive
                ? 'bg-blue-600 text-white border-blue-400 shadow-md ring-2 ring-blue-300 animate-pulse'
                : isLight
                ? 'bg-blue-50 hover:bg-blue-100 text-blue-800 border-blue-300'
                : 'bg-[#0f1426] hover:bg-[#1a2340] text-blue-300 border-blue-900/50'
            }`}
            title="Manter para medir Auto-PEEP"
          >
            <Pause className="w-3.5 h-3.5" />
            <span>Pausa Exp.</span>
          </button>

          {/* O2 100% */}
          <button
            onClick={() => {
              audioEngine.playClick(850);
              onToggleO2Suction();
            }}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-mono font-bold text-[11px] sm:text-xs transition-all cursor-pointer shadow-xs shrink-0 whitespace-nowrap border ${
              maneuverState.o2SuctionActive
                ? 'bg-blue-600 text-white border-blue-400 shadow-md ring-2 ring-blue-300'
                : isLight
                ? 'bg-blue-50 hover:bg-blue-100 text-blue-800 border-blue-300'
                : 'bg-[#0f1426] hover:bg-[#1a2340] text-blue-300 border-blue-900/50'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>{maneuverState.o2SuctionActive ? `O₂ 100% (${maneuverState.o2SuctionTimeRemaining}s)` : 'O₂ 100%'}</span>
          </button>

          {/* Recruitment Maneuver */}
          <button
            onClick={() => {
              audioEngine.playClick(950);
              onToggleRecruitment();
            }}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-mono font-bold text-[11px] sm:text-xs transition-all cursor-pointer shadow-xs shrink-0 whitespace-nowrap border ${
              maneuverState.recruitmentManeuverActive
                ? 'bg-blue-600 text-white border-blue-400 shadow-md ring-2 ring-blue-300 animate-pulse'
                : isLight
                ? 'bg-blue-50 hover:bg-blue-100 text-blue-800 border-blue-300'
                : 'bg-[#0f1426] hover:bg-[#1a2340] text-blue-300 border-blue-900/50'
            }`}
          >
            <Wind className="w-3.5 h-3.5" />
            <span>{maneuverState.recruitmentManeuverActive ? `Recrut. (${maneuverState.recruitmentTimeRemaining}s)` : 'Recrutamento'}</span>
          </button>

          {/* Manual Breath */}
          <button
            onClick={() => {
              audioEngine.playClick(1100);
              onManualBreath();
            }}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-mono font-bold text-[11px] sm:text-xs cursor-pointer transition-all shadow-xs shrink-0 whitespace-nowrap border ${
              isLight
                ? 'bg-blue-50 hover:bg-blue-100 text-blue-800 border-blue-300'
                : 'bg-[#0f1426] hover:bg-[#1a2340] text-blue-300 border-blue-900/50'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Insp. Manual</span>
          </button>

        {/* Aspiração Traqueal */}
        <button
          onClick={() => {
            audioEngine.playClick(850);
            onToggleO2Suction();
          }}
          className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-mono font-bold text-[11px] sm:text-xs transition-all cursor-pointer shadow-xs shrink-0 whitespace-nowrap ${
            maneuverState.o2SuctionActive
              ? 'bg-rose-600 text-white shadow-md shadow-rose-950 ring-1 ring-rose-300'
              : isLight
              ? 'bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-300'
              : 'bg-[#12141e] hover:bg-[#1a1d2d] text-rose-300 border border-rose-900/50'
          }`}
          title="Realizar aspiração traqueal (elimina secreções e aplica O₂ 100%)"
        >
          <Flame className="w-3.5 h-3.5" />
          <span>{maneuverState.o2SuctionActive ? `Aspiração (${maneuverState.o2SuctionTimeRemaining}s)` : 'Aspiração Traqueal'}</span>
        </button>

        {/* Spontaneous Drive Toggle */}
        <button
          onClick={() => {
            audioEngine.playClick(900);
            onToggleSpontaneousDrive();
          }}
          className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-mono font-bold text-[11px] sm:text-xs transition-all cursor-pointer shadow-xs shrink-0 whitespace-nowrap ${
            patient.spontaneousDrive
              ? isLight
                ? 'bg-emerald-100 border border-emerald-400 text-emerald-800 font-bold'
                : 'bg-emerald-950 border border-emerald-500/60 text-emerald-300'
              : isLight
              ? 'bg-slate-100 text-slate-600 border border-slate-300 hover:bg-slate-200'
              : 'bg-[#12141e] text-zinc-400 border border-zinc-800'
          }`}
          title="Ativar/Desativar esforço do paciente"
        >
          <Heart className={`w-3.5 h-3.5 ${patient.spontaneousDrive ? 'text-emerald-500 animate-pulse' : 'text-zinc-400'}`} />
          <span>Drive Esp.: {patient.spontaneousDrive ? 'ON' : 'OFF'}</span>
        </button>
      </div>

      {/* Right: Simulation Control (Pause / Resume Button Only) */}
      <div className="flex items-center gap-1.5 shrink-0 ml-auto">
        <button
          onClick={() => {
            audioEngine.playClick(800);
            onToggleFreeze();
          }}
          className={`flex items-center gap-1 px-3 py-1 rounded-lg font-mono font-bold text-[11px] sm:text-xs transition-all cursor-pointer shadow-sm shrink-0 whitespace-nowrap ${
            maneuverState.isFrozen
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white ring-2 ring-emerald-300'
              : isLight
              ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300'
              : 'bg-[#181a26] hover:bg-[#222536] text-zinc-200 border border-zinc-700/70'
          }`}
        >
          {maneuverState.isFrozen ? (
            <>
              <Play className="w-3.5 h-3.5 fill-current" /> RETOMAR
            </>
          ) : (
            <>
              <Pause className="w-3.5 h-3.5 fill-current" /> PAUSAR
            </>
          )}
        </button>
      </div>
    </div>
  );
};
