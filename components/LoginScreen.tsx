import React, { useState } from 'react';
import FisioBot from './FisioBot';

interface Props {
  onLogin: () => void;
}

const LoginScreen: React.FC<Props> = ({ onLogin }) => {
  const [loading, setLoading] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (!username || !password) {
      setError('Por favor, preencha todos os campos.');
      return;
    }

    setLoading(true);

    // Simulação de delay de rede para sensação de "processando"
    setTimeout(() => {
      setLoading(false);
      onLogin();
    }, 1500);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      
      {/* Elementos de fundo decorativos (mantendo a consistência com o app) */}
      <div className="fixed top-20 left-10 w-32 h-32 bg-fun-blue/30 rounded-full blur-2xl animate-float opacity-60 pointer-events-none"></div>
      <div className="fixed bottom-20 right-10 w-40 h-40 bg-fun-pink/30 rounded-full blur-2xl animate-float opacity-60 pointer-events-none" style={{animationDelay: '1s'}}></div>

      <div className="w-full max-w-md relative z-10 perspective-1000">
        
        {/* Mascote acima do card */}
        <div className="flex justify-center mb-6 relative z-20">
            <FisioBot greeting="Olá! Quem é você?" />
        </div>

        <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl rounded-[2rem] shadow-2xl p-8 border border-white/50 dark:border-slate-700 animate-fadeInUp relative overflow-hidden">
          
          {/* Efeito de brilho no topo */}
          <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-fun-blue via-fun-purple to-fun-pink opacity-70"></div>

          <div className="text-center mb-8">
            <h1 className="font-display font-bold text-3xl text-slate-800 dark:text-white mb-2">
              Bem-vindo
            </h1>
            <p className="text-slate-500 dark:text-slate-400 font-medium">
              Portal UTI Pediátrica HGP
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <label className="text-sm font-bold text-slate-600 dark:text-slate-300 ml-1">Usuário</label>
              <div className="relative group">
                <div className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400 group-focus-within:text-fun-blueDark transition-colors">
                  <i className="fas fa-user"></i>
                </div>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-3.5 pl-12 pr-4 text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-fun-blue/50 focus:border-fun-blue transition-all font-medium"
                  placeholder="Seu nome"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-bold text-slate-600 dark:text-slate-300 ml-1">Senha</label>
              <div className="relative group">
                <div className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400 group-focus-within:text-fun-pinkDark transition-colors">
                  <i className="fas fa-lock"></i>
                </div>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-3.5 pl-12 pr-4 text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-fun-pink/50 focus:border-fun-pink transition-all font-medium"
                  placeholder="••••••••"
                />
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-300 text-sm font-bold flex items-center gap-2 animate-wiggle">
                <i className="fas fa-exclamation-circle"></i>
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className={`
                w-full py-4 rounded-xl font-bold text-white text-lg shadow-lg shadow-indigo-200 dark:shadow-none
                transform transition-all duration-300
                ${loading 
                  ? 'bg-slate-400 cursor-not-allowed scale-[0.98]' 
                  : 'bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 hover:scale-[1.02] hover:shadow-indigo-300'
                }
              `}
            >
              {loading ? (
                <div className="flex items-center justify-center gap-2">
                  <i className="fas fa-circle-notch fa-spin"></i>
                  <span>Entrando...</span>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2">
                  <span>Acessar Portal</span>
                  <i className="fas fa-arrow-right"></i>
                </div>
              )}
            </button>
          </form>

          <div className="mt-8 text-center">
            <p className="text-xs text-slate-400">
              Esqueceu a senha? <a href="#" className="text-indigo-500 hover:text-indigo-600 font-bold">Contate o admin</a>
            </p>
          </div>
        </div>

        <p className="text-center mt-6 text-slate-500 dark:text-slate-400 text-sm font-medium opacity-70">
          © 2024 Equipe de Fisioterapia
        </p>
      </div>
      
      <style>{`
        .perspective-1000 { perspective: 1000px; }
        @keyframes fadeInUp {
            from { opacity: 0; transform: translateY(20px); }
            to { opacity: 1; transform: translateY(0); }
        }
        .animate-fadeInUp {
            animation: fadeInUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
      `}</style>
    </div>
  );
};

export default LoginScreen;