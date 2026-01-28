import React, { useState } from 'react';
import FisioBot from './FisioBot';

interface Props {
  onLogin: (role: 'admin' | 'user' | 'guest') => void;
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

    // Simulação de delay de rede
    setTimeout(() => {
      setLoading(false);
      
      // Lógica de papéis simulada
      if (username.toLowerCase() === 'admin' && password === 'admin') {
        onLogin('admin');
      } else {
        onLogin('user');
      }
    }, 1200);
  };

  const handleGuestLogin = () => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      onLogin('guest');
    }, 800);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden bg-slate-50 dark:bg-slate-950">
      
      {/* Elementos de fundo decorativos */}
      <div className="fixed top-20 left-10 w-32 h-32 bg-indigo-200 dark:bg-indigo-900/20 rounded-full blur-2xl animate-float opacity-60 pointer-events-none"></div>
      <div className="fixed bottom-20 right-10 w-40 h-40 bg-pink-200 dark:bg-pink-900/20 rounded-full blur-2xl animate-float opacity-60 pointer-events-none" style={{animationDelay: '1s'}}></div>

      <div className="w-full max-w-md relative z-10">
        
        {/* Mascote acima do card - Balão configurado para o topo */}
        <div className="flex justify-center mb-10 relative z-20">
            <FisioBot greeting="Olá! Quem é você?" bubblePosition="top" />
        </div>

        <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl rounded-[2.5rem] shadow-2xl p-8 border border-white/50 dark:border-slate-700 animate-fadeInUp relative overflow-hidden">
          
          <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 opacity-70"></div>

          <div className="text-center mb-8">
            <h1 className="font-display font-bold text-3xl text-slate-800 dark:text-white mb-2">
              Bem-vindo
            </h1>
            <p className="text-slate-500 dark:text-slate-400 font-medium text-sm">
              Portal UTI Pediátrica HGP
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase ml-1">Usuário</label>
              <div className="relative group">
                <div className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-500 transition-colors">
                  <i className="fas fa-user"></i>
                </div>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl py-3.5 pl-12 pr-4 text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all font-medium"
                  placeholder="admin ou seu nome"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase ml-1">Senha</label>
              <div className="relative group">
                <div className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400 group-focus-within:text-pink-500 transition-colors">
                  <i className="fas fa-lock"></i>
                </div>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl py-3.5 pl-12 pr-4 text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-pink-500/50 transition-all font-medium"
                  placeholder="••••••••"
                />
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-300 text-xs font-bold flex items-center gap-2 animate-wiggle">
                <i className="fas fa-exclamation-circle"></i>
                {error}
              </div>
            )}

            <div className="space-y-3 pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-bold text-sm shadow-xl shadow-indigo-200 dark:shadow-none transition-all disabled:opacity-50"
              >
                {loading ? <i className="fas fa-circle-notch fa-spin mr-2"></i> : 'Entrar no Sistema'}
              </button>
              
              <button
                type="button"
                onClick={handleGuestLogin}
                disabled={loading}
                className="w-full py-4 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-200 rounded-2xl font-bold text-sm hover:bg-slate-50 transition-all disabled:opacity-50"
              >
                Entrar como Convidado
              </button>
            </div>
          </form>

          <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-700 flex justify-between items-center px-2">
             <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Dica: use admin/admin</span>
             <a href="#" className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest hover:underline">Precisa de Ajuda?</a>
          </div>
        </div>
      </div>
      
      <style>{`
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