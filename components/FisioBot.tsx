import React, { useState, useEffect, useRef, useCallback } from 'react';

interface Props {
  greeting?: string;
}

type EyeExpression = 'normal' | 'happy' | 'wink' | 'surprised';

const FUN_PHRASES = [
  "Oi! Eu sou o Pulmi, seu assistente! 🤖",
  "Bip bip! Pulmi na área! 💙",
  "Já checou a pressão do cuff hoje?",
  "Pode me chamar de Pulmi!",
  "Ventilação mecânica é minha paixão!",
  "Não esqueça de lavar as mãos! 🧼",
  "Pulmi recomenda: Movimento é vida! ⚡",
  "Cuidado com a extubação acidental!",
  "Você está fazendo um ótimo trabalho! 💙",
  "Modo CPAP ativado... Bzzzz...",
  "Precisa de ajuda com a gasometria?",
  "O paciente do leito 5 está evoluindo bem?",
  "Hidrate-se, guerreiro(a)! 💧",
  "Protocolo de desmame em andamento...",
  "Sou o Pulmi, e estou de olho nos parâmetros!",
  "Opa! Tudo sob controle na UTI?"
];

const FisioBot: React.FC<Props> = ({ greeting }) => {
  const [message, setMessage] = useState(greeting || '');
  const [eyeState, setEyeState] = useState<EyeExpression>('normal');
  const [isAnimating, setIsAnimating] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Atualiza a mensagem inicial se o greeting mudar (mudança de turno)
  useEffect(() => {
    if (!isAnimating && greeting) {
      setMessage(greeting);
    }
  }, [greeting, isAnimating]);

  const triggerInteraction = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);

    // 1. Escolher frase aleatória (diferente da atual)
    let newPhrase = message;
    // Tenta encontrar uma frase nova (limite de tentativas para evitar loop infinito teórico)
    let attempts = 0;
    while ((newPhrase === message || newPhrase === greeting) && attempts < 10) {
      const randomIndex = Math.floor(Math.random() * FUN_PHRASES.length);
      newPhrase = FUN_PHRASES[randomIndex];
      attempts++;
    }
    
    // 2. Escolher expressão aleatória
    const expressions: EyeExpression[] = ['happy', 'wink', 'surprised'];
    const randomExpression = expressions[Math.floor(Math.random() * expressions.length)];

    setMessage(newPhrase);
    setEyeState(randomExpression);
    setIsAnimating(true);

    // 3. Resetar para o estado normal após 5 segundos (aumentado levemente para leitura)
    timeoutRef.current = setTimeout(() => {
      setEyeState('normal');
      setIsAnimating(false);
      if (greeting) setMessage(greeting); // Volta para a saudação padrão
    }, 5000);
  }, [greeting, message]);

  // Efeito para acionar o mascote automaticamente a cada 12 segundos
  useEffect(() => {
    const interval = setInterval(() => {
      triggerInteraction();
    }, 12000); // Ciclo de 12 segundos

    return () => clearInterval(interval);
  }, [triggerInteraction]);

  // Renderização condicional dos olhos baseada no estado
  const renderEyes = () => {
    const baseEyeClass = "bg-cyan-400 rounded-full shadow-[0_0_20px_rgba(34,211,238,0.8)] transition-all duration-300";

    switch (eyeState) {
      case 'happy': // Olhos fechados em sorriso ^ ^
        return (
          <>
            <div className="w-6 h-3 border-t-4 border-cyan-400 rounded-full mt-2"></div>
            <div className="w-6 h-3 border-t-4 border-cyan-400 rounded-full mt-2"></div>
          </>
        );
      case 'wink': // Um aberto, um fechado
        return (
          <>
            <div className={`w-6 h-10 ${baseEyeClass}`}></div>
            <div className="w-6 h-2 bg-cyan-400 mt-4 rounded-full"></div>
          </>
        );
      case 'surprised': // Olhos grandes e arregalados
        return (
          <>
            <div className={`w-8 h-12 ${baseEyeClass}`}></div>
            <div className={`w-8 h-12 ${baseEyeClass}`}></div>
          </>
        );
      case 'normal':
      default: // Normal, com animação de piscar CSS
        return (
          <>
            {/* Olhos normais mudam para happy no hover do grupo pai */}
            <div className={`w-6 h-10 ${baseEyeClass} group-hover:h-3 group-hover:mt-4 group-hover:rounded-none group-hover:border-t-4 group-hover:border-cyan-400 group-hover:bg-transparent group-hover:shadow-none animate-blink bot-eye`}></div>
            <div className={`w-6 h-10 ${baseEyeClass} group-hover:h-3 group-hover:mt-4 group-hover:rounded-none group-hover:border-t-4 group-hover:border-cyan-400 group-hover:bg-transparent group-hover:shadow-none animate-blink bot-eye`} style={{animationDelay: '0.1s'}}></div>
          </>
        );
    }
  };

  return (
    <div 
      className="relative group cursor-pointer mt-4 select-none" 
      onClick={triggerInteraction}
      title="Clique no Pulmi!"
    >
      {/* Speech Bubble */}
      <div className={`
        absolute -top-28 left-1/2 transform -translate-x-1/2 
        bg-white dark:bg-slate-800 
        px-5 py-3 rounded-2xl shadow-xl 
        border-2 border-indigo-100 dark:border-slate-600 
        whitespace-nowrap z-50 
        transition-all duration-300
        ${message ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 translate-y-2'}
      `}>
        <p className="text-base font-bold text-indigo-600 dark:text-indigo-400 font-display flex items-center gap-2">
          {message}
          {eyeState === 'happy' && <span className="animate-bounce">😄</span>}
          {eyeState === 'wink' && <span className="animate-pulse">😉</span>}
          {eyeState === 'surprised' && <span className="animate-ping text-xs">❗</span>}
          {eyeState === 'normal' && <span className="animate-wiggle">👋</span>}
        </p>
        {/* Bubble Tail */}
        <div className="absolute -bottom-2 left-1/2 transform -translate-x-1/2 w-4 h-4 bg-white dark:bg-slate-800 rotate-45 border-b-2 border-r-2 border-indigo-100 dark:border-slate-600"></div>
      </div>

      {/* Robot Container */}
      <div className={`relative w-28 h-28 animate-float ${isAnimating ? 'scale-110' : 'group-hover:scale-105'} transition-transform duration-300`}>
        
        {/* Antenna */}
        <div className="absolute -top-4 left-1/2 transform -translate-x-1/2 w-1.5 h-6 bg-slate-300 dark:bg-slate-600 transition-colors"></div>
        <div className={`
          absolute -top-6 left-1/2 transform -translate-x-1/2 w-4 h-4 rounded-full border-2 border-white dark:border-slate-800
          transition-colors duration-300
          ${isAnimating ? 'bg-green-400 shadow-[0_0_15px_rgba(74,222,128,0.8)]' : 'bg-red-400 animate-pulse-glow shadow-[0_0_10px_rgba(248,113,113,0.8)]'}
        `}></div>

        {/* Head */}
        <div className="absolute inset-0 bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl border-4 border-white dark:border-slate-600 overflow-hidden transition-colors">
          {/* Face Screen */}
          <div className="absolute top-3 left-3 right-3 bottom-3 bg-indigo-900 rounded-[2rem] flex items-center justify-center overflow-hidden">
            
            {/* Eyes Container */}
            <div className="flex gap-5 items-center justify-center w-full relative z-10 h-12">
              {renderEyes()}
            </div>

            {/* Mouth (Smile) */}
            <div className={`
              absolute bottom-5 w-8 h-4 border-b-4 border-cyan-400 rounded-full opacity-80 transition-all duration-300
              ${eyeState === 'surprised' ? 'w-4 h-4 rounded-full border-4 mb-1' : ''}
              ${eyeState === 'happy' ? 'mb-1 scale-110' : ''}
            `}></div>
            
            {/* Reflection/Gloss */}
            <div className="absolute top-0 right-0 w-full h-2/3 bg-gradient-to-b from-white/10 to-transparent skew-y-12 pointer-events-none"></div>
          </div>
        </div>

        {/* Headphones/Ears */}
        <div className="absolute top-10 -left-3 w-4 h-12 bg-indigo-200 dark:bg-slate-600 rounded-l-xl border-l-2 border-white/50 transition-colors"></div>
        <div className="absolute top-10 -right-3 w-4 h-12 bg-indigo-200 dark:bg-slate-600 rounded-r-xl border-r-2 border-white/50 transition-colors"></div>
      </div>
      
      {/* Shadow */}
      <div className="absolute -bottom-5 left-1/2 transform -translate-x-1/2 w-20 h-5 bg-indigo-900/10 dark:bg-black/40 rounded-[100%] blur-md animate-pulse"></div>
      
      <style>{`
        @keyframes fadeInUp {
            from { opacity: 0; transform: translate(-50%, 10px); }
            to { opacity: 1; transform: translate(-50%, 0); }
        }
        /* Custom adjustment for the CSS-only happy eyes on hover */
        .group:hover .bot-eye {
            animation: none;
        }
      `}</style>
    </div>
  );
};

export default FisioBot;