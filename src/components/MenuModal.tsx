import React from 'react';
import {
  X,
  FolderOpen,
  Calculator,
  User,
  Bell,
  Volume2,
  Zap,
  HeartPulse,
  RotateCcw,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface MenuModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenClinicalCases: () => void;
  onOpenCalculator: () => void;
  onOpenAlarms: () => void;
  onOpenAudio: () => void;
  onOpenPatient: () => void;
  onOpenGasometry: () => void;
  onOpenAsynchronies: () => void;
  onResetSimulation?: () => void;
}

export const MenuModal: React.FC<MenuModalProps> = ({
  isOpen,
  onClose,
  onOpenClinicalCases,
  onOpenCalculator,
  onOpenAlarms,
  onOpenAudio,
  onOpenPatient,
  onOpenGasometry,
  onOpenAsynchronies,
  onResetSimulation,
}) => {
  const { isLight } = useTheme();
  if (!isOpen) return null;

  const items = [
    {
      label: 'Cenários Fisiopatológicos',
      desc: 'Carregar perfis de SDRA, DPOC, Asma, Sepse e Desmame',
      icon: FolderOpen,
      onClick: onOpenClinicalCases,
    },
    {
      label: 'Simular Assincronias',
      desc: 'Carregar padrões de esforço ineficaz, duplo disparo, fome de fluxo e ciclagem',
      icon: Zap,
      onClick: onOpenAsynchronies,
    },
    {
      label: 'Mecânica Pulmonar & Paciente',
      desc: 'Ajustar complacência, resistência, shunt, espaço morto, secreção e hemodinâmica',
      icon: User,
      onClick: onOpenPatient,
    },
    {
      label: 'Gasometria Arterial',
      desc: 'Janela flutuante de pH, PaCO₂, PaO₂, HCO₃⁻ e relação P/F',
      icon: HeartPulse,
      onClick: onOpenGasometry,
    },
    {
      label: 'Calculadora IBW & Fórmulas',
      desc: 'Peso predito, tabela PEEP/FiO₂ e sobreposição de fórmulas nas curvas',
      icon: Calculator,
      onClick: onOpenCalculator,
    },
    {
      label: 'Limites de Alarmes',
      desc: 'Configurar alarmes de pressão, volume minuto, Vte e Auto-PEEP',
      icon: Bell,
      onClick: onOpenAlarms,
    },
    {
      label: 'Áudio Pneumático & Oxímetro',
      desc: 'Volumes de fluxo inspiratório, oxímetro de pulso e alarmes',
      icon: Volume2,
      onClick: onOpenAudio,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 animate-fade-in">
      <div
        className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] ${
          isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#0a0c12] border-zinc-800 text-zinc-100'
        }`}
      >
        <div
          className={`px-4 py-3 border-b flex items-center justify-between ${
            isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0f121b] border-zinc-800'
          }`}
        >
          <span className="font-display font-bold text-sm">Ferramentas do Simulador</span>
          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-lg border cursor-pointer transition-colors ${
              isLight
                ? 'bg-white border-slate-200 hover:bg-slate-100 text-slate-600'
                : 'bg-zinc-900 border-zinc-700 hover:bg-zinc-800 text-zinc-300'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 overflow-y-auto space-y-2">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  onClose();
                  item.onClick();
                }}
                className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  isLight
                    ? 'bg-slate-50 hover:bg-cyan-50 border-slate-200 text-slate-900'
                    : 'bg-[#10131e] hover:bg-[#161c2e] border-zinc-800 text-zinc-100'
                }`}
              >
                <div
                  className={`p-2 rounded-lg shrink-0 ${
                    isLight ? 'bg-cyan-600 text-white' : 'bg-cyan-950 text-cyan-400 border border-cyan-800/60'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <span className="block text-xs font-display font-bold">{item.label}</span>
                  <span className={`text-[11px] ${isLight ? 'text-slate-600' : 'text-zinc-400'}`}>{item.desc}</span>
                </div>
              </button>
            );
          })}

          {onResetSimulation && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onResetSimulation();
              }}
              className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                isLight
                  ? 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-900'
                  : 'bg-rose-950/20 hover:bg-rose-950/40 border-rose-900/50 text-rose-200'
              }`}
            >
              <div className="p-2 rounded-lg bg-rose-600 text-white shrink-0">
                <RotateCcw className="w-4 h-4" />
              </div>
              <div>
                <span className="block text-xs font-display font-bold">Reiniciar Simulação</span>
                <span className="text-[11px] opacity-80">Resetar curvas e colocar ventilador em Standby</span>
              </div>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
