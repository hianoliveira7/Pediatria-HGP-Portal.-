import React, { useState, useEffect } from 'react';
import { VentilationMode, PatientParameters, AlarmItem } from '../types/ventilation';
import {
  Bell,
  Volume2,
  User,
  Menu,
  Sun,
  Moon,
  Activity,
  FolderOpen,
  Maximize,
  Minimize,
  Zap,
  Pause,
  ChevronDown,
  ArrowLeft,
  Calculator,
  HeartPulse,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { audioEngine } from '../services/audioEngine';

interface TopBarProps {
  mode: VentilationMode;
  patient: PatientParameters;
  activeAlarms: AlarmItem[];
  onToggleStandby?: () => void;
  onOpenPatientConfig: () => void;
  onOpenAlarmsModal: () => void;
  onOpenAudioSettings: () => void;
  onOpenMenu?: () => void;
  onOpenClinicalCases?: () => void;
  onOpenGasometry?: () => void;
  onOpenAsynchronies?: () => void;
  onOpenCalculator?: () => void;
  onToggleHeaderCollapse?: () => void;
  onBack?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  mode,
  patient,
  activeAlarms,
  onToggleStandby,
  onOpenPatientConfig,
  onOpenAlarmsModal,
  onOpenAudioSettings,
  onOpenMenu,
  onOpenClinicalCases,
  onOpenGasometry,
  onOpenAsynchronies,
  onOpenCalculator,
  onToggleHeaderCollapse,
  onBack,
}) => {
  const { toggleTheme, isLight } = useTheme();
  const topAlarm = activeAlarms.length > 0 ? activeAlarms[0] : null;
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const toggleFullscreen = () => {
    audioEngine.playClick(1000);
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else if (document.exitFullscreen) {
      document.exitFullscreen();
    }
  };

  return (
    <header
      className={`px-3 py-1.5 flex flex-nowrap items-center justify-between gap-2 select-none shrink-0 shadow-sm border-b whitespace-nowrap relative z-30 transition-colors overflow-x-auto scrollbar-none ${
        isLight
          ? 'bg-white border-slate-200 text-slate-900'
          : 'bg-[#06070b] border-zinc-800/90 text-white'
      }`}
    >
      {/* Left: Exit Back + Brand + Mode + Active Patient */}
      <div className="flex flex-nowrap items-center gap-2 shrink-0">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-mono font-bold transition-all cursor-pointer shrink-0 ${
              isLight
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
                : 'bg-[#10121c] hover:bg-[#1a1d2c] text-zinc-200 border-zinc-700'
            }`}
            title="Voltar ao Portal UTI"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar</span>
          </button>
        )}

        <div className="flex items-center gap-1.5 px-1">
          <Activity className="w-4 h-4 text-cyan-500 shrink-0" />
          <span className={`font-display font-black tracking-wide text-xs ${isLight ? 'text-slate-900' : 'text-zinc-100'}`}>
            SIMULADOR VM
          </span>
        </div>

        <span
          className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-bold border ${
            isLight
              ? 'bg-cyan-50 text-cyan-800 border-cyan-300'
              : 'bg-cyan-950/60 text-cyan-300 border-cyan-700/60'
          }`}
        >
          {mode}
        </span>

        <button
          type="button"
          onClick={onOpenPatientConfig}
          className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-mono font-semibold transition-all cursor-pointer ${
            isLight
              ? 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
              : 'bg-[#0d0f17] hover:bg-[#151926] text-zinc-300 border-zinc-800'
          }`}
          title="Configurar Mecânica Pulmonar e Dados do Paciente"
        >
          <User className="w-3.5 h-3.5 text-cyan-500" />
          <span className="max-w-[160px] truncate">{patient.name}</span>
          <span className="opacity-60 tabular-nums">
            · C:{patient.compliance} R:{patient.resistance}
          </span>
        </button>
      </div>

      {/* Center: Live Alarm Strip */}
      <button
        type="button"
        onClick={onOpenAlarmsModal}
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-mono font-bold transition-all cursor-pointer shrink-0 ${
          topAlarm
            ? topAlarm.severity === 'high'
              ? 'bg-rose-600 text-white border-rose-400 animate-pulse'
              : 'bg-amber-500 text-slate-950 border-amber-400'
            : isLight
            ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
            : 'bg-emerald-950/30 text-emerald-300 border-emerald-800/40 hover:bg-emerald-950/50'
        }`}
        title="Gerenciar Limites e Histórico de Alarmes"
      >
        <Bell className="w-3.5 h-3.5" />
        <span className="max-w-[200px] truncate">
          {topAlarm ? topAlarm.title : 'Alarmes Normais'}
        </span>
        {activeAlarms.length > 1 && (
          <span className="tabular-nums opacity-90">({activeAlarms.length})</span>
        )}
      </button>

      {/* Right: Simulator Actions */}
      <div className="flex flex-nowrap items-center gap-1.5 shrink-0">
        {onOpenClinicalCases && (
          <button
            type="button"
            onClick={onOpenClinicalCases}
            className={`hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-mono font-bold transition-all cursor-pointer ${
              isLight
                ? 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-300'
                : 'bg-[#10121c] hover:bg-[#181b2a] text-zinc-200 border-zinc-800'
            }`}
            title="Carregar Cenários Fisiopatológicos (SDRA, DPOC, Asma, etc.)"
          >
            <FolderOpen className="w-3.5 h-3.5 text-cyan-500" />
            <span>Cenários</span>
          </button>
        )}

        {onOpenAsynchronies && (
          <button
            type="button"
            onClick={onOpenAsynchronies}
            className={`hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-mono font-bold transition-all cursor-pointer ${
              isLight
                ? 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-300'
                : 'bg-[#10121c] hover:bg-[#181b2a] text-zinc-200 border-zinc-800'
            }`}
            title="Simular Assincronias Paciente-Ventilador"
          >
            <Zap className="w-3.5 h-3.5 text-amber-400" />
            <span>Assincronias</span>
          </button>
        )}

        {onOpenGasometry && (
          <button
            type="button"
            onClick={onOpenGasometry}
            className={`hidden lg:flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-mono font-bold transition-all cursor-pointer ${
              isLight
                ? 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-300'
                : 'bg-[#10121c] hover:bg-[#181b2a] text-zinc-200 border-zinc-800'
            }`}
            title="Abrir Janela Flutuante de Gasometria"
          >
            <HeartPulse className="w-3.5 h-3.5 text-rose-400" />
            <span>Gasometria</span>
          </button>
        )}

        {onOpenCalculator && (
          <button
            type="button"
            onClick={onOpenCalculator}
            className={`hidden lg:flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-mono font-bold transition-all cursor-pointer ${
              isLight
                ? 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-300'
                : 'bg-[#10121c] hover:bg-[#181b2a] text-zinc-200 border-zinc-800'
            }`}
            title="Calculadora IBW, ARDSNet e Sobreposição de Fórmulas"
          >
            <Calculator className="w-3.5 h-3.5 text-emerald-400" />
            <span>Calc</span>
          </button>
        )}

        {onToggleStandby && (
          <button
            type="button"
            onClick={onToggleStandby}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-mono font-bold transition-all cursor-pointer ${
              isLight
                ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
                : 'bg-amber-950/30 hover:bg-amber-950/60 text-amber-300 border-amber-700/50'
            }`}
            title="Colocar Ventilador em Standby"
          >
            <Pause className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Standby</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenAudioSettings}
          className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
            isLight
              ? 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-300'
              : 'bg-[#10121c] hover:bg-[#181b2a] text-zinc-300 border-zinc-800'
          }`}
          title="Configurações de Áudio"
        >
          <Volume2 className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => {
            audioEngine.playClick(1100);
            toggleTheme();
          }}
          className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
            isLight
              ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
              : 'bg-zinc-800 hover:bg-zinc-700 text-amber-300 border-zinc-700'
          }`}
          title={isLight ? 'Modo Escuro' : 'Modo Claro'}
        >
          {isLight ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
        </button>

        <button
          type="button"
          onClick={toggleFullscreen}
          className={`hidden sm:flex p-1.5 rounded-lg border transition-all cursor-pointer ${
            isFullscreen
              ? 'bg-cyan-600 text-white border-cyan-500'
              : isLight
              ? 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-300'
              : 'bg-[#10121c] hover:bg-[#181b2a] text-zinc-300 border-zinc-800'
          }`}
          title={isFullscreen ? 'Sair da Tela Cheia' : 'Tela Cheia'}
        >
          {isFullscreen ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5" />}
        </button>

        {onToggleHeaderCollapse && (
          <button
            type="button"
            onClick={onToggleHeaderCollapse}
            className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
              isLight
                ? 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-300'
                : 'bg-[#10121c] hover:bg-[#181b2a] text-zinc-300 border-zinc-800'
            }`}
            title="Recolher Barra Superior"
          >
            <ChevronDown className="w-3.5 h-3.5 rotate-180" />
          </button>
        )}

        {onOpenMenu && (
          <button
            type="button"
            onClick={onOpenMenu}
            className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
              isLight
                ? 'bg-cyan-600 hover:bg-cyan-700 text-white border-cyan-600'
                : 'bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border-cyan-500/40'
            }`}
            title="Menu do Simulador"
          >
            <Menu className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </header>
  );
};
