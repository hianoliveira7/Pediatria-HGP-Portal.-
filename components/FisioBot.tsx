
import React, { useState, useEffect, useRef, useCallback } from 'react';

interface Props {
  greeting?: string;
  inHero?: boolean;
  bubblePosition?: 'left' | 'top';
  shortMode?: boolean; // Propriedade para usar frases reduzidas
  showBubble?: boolean; // Propriedade para mostrar/ocultar o balão
}

type EyeExpression = 'normal' | 'happy' | 'wink' | 'surprised';

const FUN_PHRASES = [
  "Olá! Sou o Pulmi, seu parceiro de plantão! 🤖",
  "Bip bip! Vamos ajudar esses pequenos pulmões hoje? 🎈",
  "Já checou a pressão do cuff? Segurança em primeiro lugar! 🩺",
  "Lavar as mãos protege nossos pequenos heróis! 🧼",
  "Movimento é vida! Já pensou na mobilização precoce hoje? ⚡",
  "Atenção redobrada para evitar extubações acidentais! ⚠️",
  "Você faz a diferença na vida de cada criança aqui! 💙",
  "Modo Pulmi ativado: Focado na mecânica respiratória! 💨",
  "Precisa de uma mãozinha com os cálculos de ventilação? 🧮",
  "Desmame ventilatório: paciência e técnica salvam vidas! ✨",
  "Hidrate-se, colega! Cuidar de você também é prioridade. 💧",
  "Gasometria na mão? Vamos interpretar esses resultados! 📄",
  "O posicionamento no leito faz toda a diferença na ventilação! 🛌",
  "Tudo pronto para o Round multiprofissional de hoje? 📋",
  "Sorria! Sua energia positiva também ajuda na recuperação. 😊",
  "Ventilação gentil: protegendo os pulmões do futuro! 👶"
];

const SHORT_PHRASES = [
  "Olá!",
  "Bip Bip!",
  "Pronto?",
  "Tudo bem?",
  "Vamos lá!",
  "Bons estudos!",
  "FisioPED",
  "Oi, colega!"
];

const FisioBot: React.FC<Props> = ({ 
  greeting, 
  inHero = false, 
  bubblePosition = 'left', 
  shortMode = false,
  showBubble = true 
}) => {
  const phraseList = shortMode ? SHORT_PHRASES : FUN_PHRASES;

  const [targetMessage, setTargetMessage] = useState<string>(() => {
    return greeting && greeting.length > 0 ? greeting : phraseList[0];
  });
  
  const [displayedText, setDisplayedText] = useState('');
  const [eyeState, setEyeState] = useState<EyeExpression>('normal');
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rotationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Efeito de Digitação
  useEffect(() => {
    if (typingTimerRef.current) clearInterval(typingTimerRef.current);
    setDisplayedText('');
    
    const msg = String(targetMessage || "");
    if (!msg) return;

    let idx = 0;
    typingTimerRef.current = setInterval(() => {
      if (idx < msg.length) {
        const char = msg[idx];
        if (char !== undefined) {
          setDisplayedText(prev => prev + char);
          idx++;
        } else {
          clearInterval(typingTimerRef.current!);
        }
      } else {
        clearInterval(typingTimerRef.current!);
      }
    }, 50);

    return () => { if (typingTimerRef.current) clearInterval(typingTimerRef.current); };
  }, [targetMessage]);

  const rotatePhrase = useCallback(() => {
    setTargetMessage(prev => {
      const others = phraseList.filter(p => p !== prev);
      return others[Math.floor(Math.random() * others.length)];
    });
  }, [phraseList]);

  useEffect(() => {
    rotationTimerRef.current = setInterval(rotatePhrase, shortMode ? 10000 : 22000);
    return () => { if (rotationTimerRef.current) clearInterval(rotationTimerRef.current); };
  }, [rotatePhrase, shortMode]);

  const handleAction = (type: 'hover' | 'click') => {
    if (type === 'hover') {
      setEyeState(['happy', 'surprised'][Math.floor(Math.random() * 2)] as EyeExpression);
    } else {
      setEyeState('wink');
      rotatePhrase();
    }
  };

  const renderEyes = () => {
    const baseClass = "bg-cyan-400 rounded-full shadow-[0_0_20px_rgba(34,211,238,0.8)] transition-all duration-300";
    if (eyeState === 'happy') return (
      <><div className="w-8 h-4 border-t-4 border-cyan-400 rounded-full mt-4"></div><div className="w-8 h-4 border-t-4 border-cyan-400 rounded-full mt-4"></div></>
    );
    if (eyeState === 'wink') return (
      <><div className={`w-6 h-10 ${baseClass}`}></div><div className="w-8 h-2 bg-cyan-400 mt-6 rounded-full"></div></>
    );
    if (eyeState === 'surprised') return (
      <><div className={`w-10 h-10 ${baseClass} scale-110`}></div><div className={`w-10 h-10 ${baseClass} scale-110`}></div></>
    );
    return (
      <><div className={`w-6 h-10 ${baseClass} animate-blink bot-eye`}></div><div className={`w-6 h-10 ${baseClass} animate-blink bot-eye`} style={{animationDelay: '0.1s'}}></div></>
    );
  };

  return (
    <div 
      className={`relative group cursor-pointer select-none transition-transform duration-500 flex ${bubblePosition === 'top' ? 'flex-col items-center' : 'items-center'} ${inHero ? 'scale-110' : ''}`}
      onClick={() => handleAction('click')}
      onMouseEnter={() => handleAction('hover')}
      onMouseLeave={() => setEyeState('normal')}
    >
      {/* Speech Bubble - Renderizado condicionalmente */}
      {showBubble && (
        <div className={`
          absolute z-50 transition-all duration-500 bg-white dark:bg-slate-800 px-6 py-4 rounded-[1.5rem] shadow-2xl border-2 border-indigo-50 dark:border-slate-700 min-w-[120px] max-w-[200px]
          ${bubblePosition === 'top' 
            ? 'bottom-full mb-6 left-1/2 -translate-x-1/2' 
            : 'right-full mr-8 top-1/2 -translate-y-1/2'}
        `}>
          <p className="font-bold text-indigo-600 dark:text-indigo-400 font-sans text-center leading-relaxed text-[14px]">
            {displayedText || "..."}
            <span className="inline-block w-1.5 h-3 bg-indigo-400 ml-1 animate-pulse"></span>
          </p>
          <div className={`absolute w-4 h-4 bg-white dark:bg-slate-800 rotate-45 border-indigo-50 dark:border-slate-700 
            ${bubblePosition === 'top' ? '-bottom-2 left-1/2 -translate-x-1/2 border-b-2 border-r-2' : '-right-2 top-1/2 -translate-y-1/2 border-t-2 border-r-2'}`}>
          </div>
        </div>
      )}

      {/* Robot Body */}
      <div className={`relative ${inHero ? 'w-32 h-32' : 'w-28 h-28'} animate-float transition-transform duration-500 group-hover:scale-105 z-20`}>
        <div className="absolute -top-5 left-1/2 transform -translate-x-1/2 w-1.5 h-6 bg-slate-300 dark:bg-slate-600"></div>
        <div className={`absolute -top-7 left-1/2 transform -translate-x-1/2 w-4 h-4 rounded-full border-2 border-white dark:border-slate-800 transition-colors duration-500 ${eyeState !== 'normal' ? 'bg-cyan-400 shadow-[0_0_15px_#22d3ee]' : 'bg-red-400 shadow-[0_0_10px_#f87171]'}`}></div>
        <div className="absolute inset-0 bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-xl border-4 border-white dark:border-slate-700 overflow-hidden">
          <div className="absolute inset-2.5 bg-slate-900 rounded-[2rem] flex flex-col items-center justify-center overflow-hidden">
            <div className="flex gap-4 items-center justify-center w-full h-10">{renderEyes()}</div>
            <div className={`absolute bottom-4 w-7 h-3 border-b-4 border-cyan-400 rounded-full opacity-50 transition-all duration-300 ${eyeState === 'surprised' ? 'w-5 h-5 border-4 mb-0.5' : ''}`}></div>
          </div>
        </div>
        <div className="absolute top-10 -left-2.5 w-3 h-10 bg-indigo-100 dark:bg-slate-700 rounded-l-xl border-l-2 border-white/10"></div>
        <div className="absolute top-10 -right-2.5 w-3 h-10 bg-indigo-100 dark:bg-slate-700 rounded-r-xl border-r-2 border-white/10"></div>
      </div>
    </div>
  );
};

export default FisioBot;
