import React, { useState } from 'react';
import { ClinicalCase, MonitoredData, VentilatorSettings, PatientParameters } from '../types/ventilation';
import { CLINICAL_CASES } from '../data/clinicalCases';
import { audioEngine } from '../services/audioEngine';
import { useTheme } from '../context/ThemeContext';
import {
  FolderOpen,
  Play,
  Stethoscope,
  Activity,
  X,
} from 'lucide-react';

interface ClinicalCaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoadCase: (selectedCase: ClinicalCase) => void;
  currentMonitored?: MonitoredData;
  currentSettings?: VentilatorSettings;
  currentPatient?: PatientParameters;
}

export const ClinicalCaseModal: React.FC<ClinicalCaseModalProps> = ({
  isOpen,
  onClose,
  onLoadCase,
}) => {
  const { isLight } = useTheme();
  const [selectedCaseId, setSelectedCaseId] = useState<string>(CLINICAL_CASES[0]?.id || '');

  if (!isOpen || CLINICAL_CASES.length === 0) return null;

  const currentCase = CLINICAL_CASES.find((c) => c.id === selectedCaseId) || CLINICAL_CASES[0];

  const handleStartCase = () => {
    audioEngine.playConfirmBeep();
    onLoadCase(currentCase);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 animate-fade-in">
      <div
        className={`border rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden transition-colors ${
          isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#0a0a0e] border-zinc-800 text-zinc-100'
        }`}
      >
        {/* Header */}
        <div
          className={`p-4 border-b flex items-center justify-between ${
            isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0e0f14] border-zinc-800'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div
              className={`p-2 rounded-xl border ${
                isLight ? 'bg-cyan-50 border-cyan-200 text-cyan-700' : 'bg-[#0e1626] border-cyan-800/80 text-cyan-400'
              }`}
            >
              <FolderOpen className="w-5 h-5" />
            </div>
            <div>
              <h2
                className={`text-base font-display font-bold flex items-center gap-2 ${
                  isLight ? 'text-slate-900' : 'text-zinc-100'
                }`}
              >
                Cenários Fisiopatológicos de UTI
                <span
                  className={`text-xs px-2 py-0.5 rounded-md font-mono border ${
                    isLight ? 'bg-cyan-100 border-cyan-300 text-cyan-800' : 'bg-[#0e1626] text-cyan-300 border-cyan-800'
                  }`}
                >
                  {CLINICAL_CASES.length} Perfis
                </span>
              </h2>
              <p className={`text-xs font-mono ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                Selecione um perfil clínico para carregar a mecânica pulmonar, gasometria basal e ajustes iniciais.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className={`p-1.5 rounded-xl transition-all cursor-pointer border ${
              isLight
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-200'
                : 'bg-[#161720] hover:bg-[#222432] text-zinc-400 hover:text-white border-zinc-800'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Body */}
        <div
          className={`flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x ${
            isLight ? 'divide-slate-200' : 'divide-zinc-800'
          }`}
        >
          {/* Left Cases List */}
          <div className="p-3 overflow-y-auto space-y-2 max-h-[75vh]">
            <span
              className={`text-[11px] font-display font-bold uppercase tracking-wider block px-1 ${
                isLight ? 'text-slate-500' : 'text-zinc-400'
              }`}
            >
              Perfis Disponíveis
            </span>

            {CLINICAL_CASES.map((c) => {
              const isSelected = c.id === selectedCaseId;
              return (
                <div
                  key={c.id}
                  onClick={() => {
                    audioEngine.playClick(950);
                    setSelectedCaseId(c.id);
                  }}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${
                    isSelected
                      ? isLight
                        ? 'bg-cyan-50 border-cyan-500 shadow-sm text-cyan-950 font-bold'
                        : 'bg-[#0e1626] border-cyan-500 shadow-md text-white'
                      : isLight
                      ? 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'
                      : 'bg-[#0e0f14] border-zinc-800/80 hover:bg-[#151620] text-zinc-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md border font-bold ${
                        isLight ? 'bg-white border-slate-300 text-cyan-800' : 'bg-[#070709] border-zinc-800 text-cyan-400'
                      }`}
                    >
                      {c.category}
                    </span>
                    <span className="text-[10px] font-mono opacity-70">
                      C: {c.patientProfile.compliance} • R: {c.patientProfile.resistance}
                    </span>
                  </div>
                  <h3 className="text-xs font-display leading-snug">{c.title}</h3>
                </div>
              );
            })}
          </div>

          {/* Right Case Details */}
          <div className="p-4 md:col-span-2 overflow-y-auto space-y-4 max-h-[75vh]">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <span className={`text-xs font-mono font-bold uppercase ${isLight ? 'text-cyan-700' : 'text-cyan-400'}`}>
                  {currentCase.category} • {currentCase.patientProfile.name}
                </span>
                <h3 className={`text-lg font-display font-black mt-0.5 ${isLight ? 'text-slate-900' : 'text-zinc-100'}`}>
                  {currentCase.title}
                </h3>
              </div>

              <button
                onClick={handleStartCase}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-display font-bold text-xs shadow-md cursor-pointer transition-all"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Carregar no Simulador</span>
              </button>
            </div>

            <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-zinc-300'}`}>
              {currentCase.description}
            </p>

            {/* Clinical History & Physical Exam */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div
                className={`p-3 rounded-xl border space-y-1.5 ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0e0f14] border-zinc-800/80'
                }`}
              >
                <div className={`flex items-center gap-1 font-display font-bold ${isLight ? 'text-slate-700' : 'text-zinc-400'}`}>
                  <Stethoscope className="w-3.5 h-3.5 text-cyan-500" />
                  <span>História Clínica</span>
                </div>
                <p className={`leading-relaxed font-sans ${isLight ? 'text-slate-800' : 'text-zinc-300'}`}>
                  {currentCase.clinicalHistory}
                </p>
              </div>

              <div
                className={`p-3 rounded-xl border space-y-1.5 ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0e0f14] border-zinc-800/80'
                }`}
              >
                <div className={`flex items-center gap-1 font-display font-bold ${isLight ? 'text-slate-700' : 'text-zinc-400'}`}>
                  <Activity className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Exame Físico & Dados</span>
                </div>
                <p className={`leading-relaxed font-sans ${isLight ? 'text-slate-800' : 'text-zinc-300'}`}>
                  {currentCase.physicalExam}
                </p>
              </div>
            </div>

            {/* Mechanics Baseline */}
            <div
              className={`p-3 rounded-xl border space-y-2 ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0e0f14] border-zinc-800/80'
              }`}
            >
              <span className={`text-xs font-display font-bold uppercase block ${isLight ? 'text-slate-600' : 'text-zinc-400'}`}>
                Parâmetros Fisiológicos do Paciente
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs font-mono">
                <div className={`p-2 rounded-lg border ${isLight ? 'bg-white border-slate-200' : 'bg-[#070709] border-zinc-800'}`}>
                  <span className="text-[10px] text-zinc-500 block">Complacência</span>
                  <span className="font-bold text-cyan-500">{currentCase.patientProfile.compliance} mL/cmH₂O</span>
                </div>
                <div className={`p-2 rounded-lg border ${isLight ? 'bg-white border-slate-200' : 'bg-[#070709] border-zinc-800'}`}>
                  <span className="text-[10px] text-zinc-500 block">Resistência</span>
                  <span className="font-bold text-amber-500">{currentCase.patientProfile.resistance} cmH₂O/L/s</span>
                </div>
                <div className={`p-2 rounded-lg border ${isLight ? 'bg-white border-slate-200' : 'bg-[#070709] border-zinc-800'}`}>
                  <span className="text-[10px] text-zinc-500 block">Shunt (Qs/Qt)</span>
                  <span className="font-bold text-rose-500">{currentCase.patientProfile.shuntFraction}%</span>
                </div>
                <div className={`p-2 rounded-lg border ${isLight ? 'bg-white border-slate-200' : 'bg-[#070709] border-zinc-800'}`}>
                  <span className="text-[10px] text-zinc-500 block">Peso Predito (IBW)</span>
                  <span className="font-bold text-emerald-500">{currentCase.patientProfile.idealBodyWeightKg} kg</span>
                </div>
              </div>
            </div>

            {/* Initial Blood Gas Report */}
            {currentCase.initialABG && (
              <div
                className={`p-3 rounded-xl border space-y-2 ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0e0f14] border-zinc-800/80'
                }`}
              >
                <span className={`text-xs font-display font-bold uppercase block ${isLight ? 'text-slate-600' : 'text-zinc-400'}`}>
                  Gasometria Arterial Basal
                </span>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center text-xs font-mono">
                  <div className={`p-1.5 rounded-lg border ${isLight ? 'bg-white border-slate-200' : 'bg-[#070709] border-zinc-800'}`}>
                    <span className="text-[10px] text-zinc-500 block">pH</span>
                    <span className="font-bold text-rose-500">{currentCase.initialABG.ph}</span>
                  </div>
                  <div className={`p-1.5 rounded-lg border ${isLight ? 'bg-white border-slate-200' : 'bg-[#070709] border-zinc-800'}`}>
                    <span className="text-[10px] text-zinc-500 block">PaCO₂</span>
                    <span className="font-bold text-cyan-600">{currentCase.initialABG.paco2}</span>
                  </div>
                  <div className={`p-1.5 rounded-lg border ${isLight ? 'bg-white border-slate-200' : 'bg-[#070709] border-zinc-800'}`}>
                    <span className="text-[10px] text-zinc-500 block">PaO₂</span>
                    <span className="font-bold text-amber-600">{currentCase.initialABG.pao2}</span>
                  </div>
                  <div className={`p-1.5 rounded-lg border ${isLight ? 'bg-white border-slate-200' : 'bg-[#070709] border-zinc-800'}`}>
                    <span className="text-[10px] text-zinc-500 block">HCO₃⁻</span>
                    <span className="font-bold text-emerald-600">{currentCase.initialABG.hco3}</span>
                  </div>
                  <div className={`p-1.5 rounded-lg border ${isLight ? 'bg-white border-slate-200' : 'bg-[#070709] border-zinc-800'}`}>
                    <span className="text-[10px] text-zinc-500 block">SpO₂</span>
                    <span className="font-bold text-indigo-600">{currentCase.initialABG.spo2}%</span>
                  </div>
                  <div className={`p-1.5 rounded-lg border ${isLight ? 'bg-white border-slate-200' : 'bg-[#070709] border-zinc-800'}`}>
                    <span className="text-[10px] text-zinc-500 block">FiO₂</span>
                    <span className="font-bold text-zinc-400">{currentCase.initialABG.fio2}%</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
