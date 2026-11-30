import React, { useState, useMemo } from 'react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const OnboardingTutorial: React.FC<Props> = ({ isOpen, onClose }) => {
  const [currentStep, setCurrentStep] = useState(0);
  
  // Estados para o Simulador de Admissão (Passo 2)
  const [demoHeight, setDemoHeight] = useState('95');
  const [demoGender, setDemoGender] = useState<'M' | 'F'>('M');
  
  // Estado para o Simulador de HACOR (Passo 4)
  const [demoHacor, setDemoHacor] = useState(4);

  const idealWeight = useMemo(() => {
    const h = parseFloat(demoHeight);
    if (isNaN(h) || h < 45) return 0;
    const table = [
      { h: 45, w: 2.5 }, { h: 50, w: 3.4 }, { h: 55, w: 4.5 }, { h: 60, w: 5.5 },
      { h: 65, w: 7.0 }, { h: 70, w: 8.5 }, { h: 75, w: 9.5 }, { h: 80, w: 10.5 },
      { h: 85, w: 12.0 }, { h: 90, w: 13.0 }, { h: 95, w: 14.5 }, { h: 100, w: 16.0 },
      { h: 105, w: 17.5 }, { h: 110, w: 19.0 }, { h: 115, w: 21.0 }, { h: 120, w: 23.5 },
      { h: 125, w: 26.0 }, { h: 130, w: 29.0 }, { h: 135, w: 32.5 }, { h: 140, w: 36.5 },
      { h: 145, w: 41.0 }, { h: 150, w: 45.0 }, { h: 155, w: 50.0 }, { h: 160, w: 55.0 }
    ];
    if (h <= 160) {
      let lower = table[0];
      let upper = table[table.length - 1];
      for (let i = 0; i < table.length - 1; i++) {
        if (h >= table[i].h && h <= table[i + 1].h) {
          lower = table[i];
          upper = table[i + 1];
          break;
        }
      }
      if (lower.h === upper.h) return lower.w;
      return Math.round((lower.w + (h - lower.h) * (upper.w - lower.w) / (upper.h - lower.h)) * 10) / 10;
    }
    const base = demoGender === 'M' ? 50 : 45.5;
    return Math.round(base + 0.91 * (h - 152.4));
  }, [demoHeight, demoGender]);

  if (!isOpen) return null;

  const STEPS = [
    {
      title: "Seja Bem-vindo!",
      description: "Este é o Portal UTI Pediátrica HGP. Desenvolvemos uma ferramenta para que sua assistência seja guiada por dados e evidências.",
      icon: "fas fa-robot",
      color: "from-brand-600 to-purple-700",
      interactive: (
        <div className="flex flex-col items-center justify-center h-full space-y-4 animate-fadeIn">
            <div className="w-24 h-24 rounded-3xl bg-white/10 flex items-center justify-center text-4xl text-white shadow-2xl animate-float">
                <i className="fas fa-stethoscope"></i>
            </div>
            <p className="text-white/60 text-[10px] font-black uppercase tracking-widest">Iniciando Sistemas...</p>
        </div>
      )
    },
    {
      title: "Cálculos de Admissão",
      description: "Ao internar um paciente, o sistema calcula o Peso Predito automaticamente. Tente mudar a altura abaixo:",
      icon: "fas fa-calculator",
      color: "from-indigo-600 to-blue-700",
      interactive: (
        <div className="bg-white/10 backdrop-blur-md p-6 rounded-3xl border border-white/20 animate-fadeIn">
            <div className="flex gap-2 mb-4">
                <button onClick={() => setDemoGender('M')} className={`flex-1 py-2 rounded-xl text-[10px] font-bold transition-all ${demoGender === 'M' ? 'bg-white text-indigo-600' : 'bg-white/10 text-white'}`}>MASC</button>
                <button onClick={() => setDemoGender('F')} className={`flex-1 py-2 rounded-xl text-[10px] font-bold transition-all ${demoGender === 'F' ? 'bg-white text-indigo-600' : 'bg-white/10 text-white'}`}>FEM</button>
            </div>
            <input 
              type="range" min="45" max="160" value={demoHeight} 
              onChange={(e) => setDemoHeight(e.target.value)}
              className="w-full h-2 bg-white/20 rounded-lg appearance-none cursor-pointer accent-white mb-4"
            />
            <div className="flex justify-between items-end">
                <div>
                    <p className="text-[8px] font-black text-white/50 uppercase">Altura: {demoHeight}cm</p>
                    <p className="text-2xl font-black text-white">{idealWeight} <span className="text-sm font-normal">kg</span></p>
                </div>
                <div className="text-right">
                    <p className="text-[8px] font-black text-white/50 uppercase">VC Ideal (6ml)</p>
                    <p className="text-xl font-black text-emerald-400">{Math.round(idealWeight * 6)} <span className="text-xs">ml</span></p>
                </div>
            </div>
        </div>
      )
    },
    {
      title: "Evolução e SBAR",
      description: "Suas notas clínicas são organizadas no padrão SBAR (Situação, Histórico, Avaliação, Recomendação).",
      icon: "fas fa-file-medical-alt",
      color: "from-indigo-600 to-purple-700",
      interactive: (
        <div className="bg-slate-900/40 p-4 rounded-2xl border border-white/10 animate-fadeIn">
            <div className="space-y-2 opacity-80">
                <div className="h-2 w-1/3 bg-emerald-400/40 rounded"></div>
                <div className="h-10 w-full bg-white/5 rounded-lg p-2 text-[8px] text-white/70 italic leading-tight">
                    "Paciente em PSV, estável hemodinamicamente, metas motoras atingidas..."
                </div>
                <div className="flex justify-end">
                    <div className="px-3 py-1 bg-emerald-500 text-white rounded-md text-[8px] font-black uppercase">Copiar SBAR</div>
                </div>
            </div>
        </div>
      )
    },
    {
      title: "Predição de Falha (HACOR)",
      description: "O Score HACOR ajuda a decidir o momento da IOT. Scores > 5 indicam alto risco de falha na VNI.",
      icon: "fas fa-lungs",
      color: "from-amber-500 to-orange-700",
      interactive: (
        <div className="flex flex-col items-center gap-4 animate-fadeIn">
            <div className="flex gap-2">
                {[3, 5, 8].map(v => (
                    <button key={v} onClick={() => setDemoHacor(v)} className={`w-10 h-10 rounded-full font-bold text-xs transition-all ${demoHacor === v ? 'bg-white text-orange-600 scale-110 shadow-lg' : 'bg-white/10 text-white'}`}>{v}</button>
                ))}
            </div>
            <div className={`px-6 py-3 rounded-2xl border-2 font-black text-[10px] uppercase tracking-widest transition-all ${demoHacor > 5 ? 'bg-rose-500 border-rose-400 text-white animate-pulse' : 'bg-emerald-500 border-emerald-400 text-white'}`}>
                {demoHacor > 5 ? 'Alto Risco de Falha' : 'Baixo Risco'}
            </div>
        </div>
      )
    },
    {
      title: "Comunicação em Tempo Real",
      description: "Envie pendências para colegas de outros turnos. Eles verão um alerta vermelho assim que entrarem.",
      icon: "fas fa-paper-plane",
      color: "from-indigo-500 to-purple-700",
      interactive: (
        <div className="relative h-24 w-full flex items-center justify-center animate-fadeIn">
            <div className="absolute top-0 right-0 animate-bounce">
                <div className="bg-rose-500 text-white text-[8px] font-black px-2 py-1 rounded-lg shadow-xl">NOVA PENDÊNCIA!</div>
            </div>
            <div className="w-full p-3 bg-white/10 rounded-xl border border-white/20">
                <p className="text-[10px] text-white font-bold">"Checar desmame do leito 04"</p>
                <p className="text-[8px] text-white/40 mt-1 uppercase">Enviado por: Dr. Silva</p>
            </div>
        </div>
      )
    }
  ];

  const next = () => {
    if (currentStep < STEPS.length - 1) setCurrentStep(currentStep + 1);
    else onClose();
  };

  const step = STEPS[currentStep];

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-slate-900/95 backdrop-blur-xl animate-fadeIn">
      <div className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-[3rem] shadow-2xl overflow-hidden border border-white/10 flex flex-col md:flex-row h-[550px] md:h-[450px]">
        
        {/* Lado Esquerdo: Interativo */}
        <div className={`md:w-1/2 bg-gradient-to-br ${step.color} p-8 flex flex-col items-center justify-center transition-all duration-700 relative overflow-hidden`}>
            <div className="absolute top-4 left-6 text-white/20 text-6xl font-black italic select-none">
                0{currentStep + 1}
            </div>
            {step.interactive}
        </div>

        {/* Lado Direito: Texto e Ações */}
        <div className="md:w-1/2 p-10 flex flex-col bg-white dark:bg-slate-900">
          <div className="flex gap-1.5 mb-8">
            {STEPS.map((_, i) => (
              <div key={i} className={`h-1.5 rounded-full transition-all duration-300 ${i === currentStep ? 'w-8 bg-brand-600' : 'w-2 bg-slate-200 dark:bg-slate-700'}`}></div>
            ))}
          </div>

          <div className="flex-1">
            <h2 className="text-2xl font-display font-black text-slate-800 dark:text-white mb-4 leading-tight">
              {step.title}
            </h2>
            <p className="text-slate-500 dark:text-slate-400 text-sm font-medium leading-relaxed">
              {step.description}
            </p>
          </div>

          <div className="mt-8 flex items-center justify-between gap-4">
            {currentStep > 0 && (
                <button 
                onClick={() => setCurrentStep(prev => prev - 1)}
                className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-slate-600 transition-all flex items-center justify-center"
                >
                    <i className="fas fa-arrow-left"></i>
                </button>
            )}
            
            <button 
              onClick={next}
              className="flex-1 py-4 bg-brand-600 hover:bg-brand-700 text-white rounded-2xl font-black text-[11px] uppercase tracking-[0.2em] shadow-xl shadow-brand-500/20 transition-all active:scale-95 flex items-center justify-center gap-3"
            >
              {currentStep === STEPS.length - 1 ? 'Concluir Tour' : 'Próximo Passo'}
              <i className="fas fa-chevron-right"></i>
            </button>
          </div>
          
          <button 
            onClick={onClose}
            className="mt-4 text-[9px] font-black text-slate-400 uppercase tracking-widest hover:text-rose-500 transition-colors mx-auto"
          >
            Pular Tutorial
          </button>
        </div>
      </div>
    </div>
  );
};

export default OnboardingTutorial;