
import React, { useState } from 'react';
import FisioBot from './FisioBot';
import { supabase } from '../lib/supabase';

interface Props {
  onLogin: (role: 'admin' | 'user' | 'guest', name: string, email?: string) => void;
}

const LoginScreen: React.FC<Props> = ({ onLogin }) => {
  const [isRegistering, setIsRegistering] = useState(false);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    
    if (!email || !password || (isRegistering && !fullName)) {
      setError('Por favor, preencha todos os campos obrigatórios.');
      return;
    }

    setLoading(true);

    try {
      if (isRegistering) {
        // Fluxo de Cadastro
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
              role: 'user'
            }
          }
        });

        if (signUpError) throw signUpError;
        
        setMessage('Cadastro realizado! Verifique seu e-mail para confirmar a conta.');
        setTimeout(() => setIsRegistering(false), 3000);
      } else {
        // Fluxo de Login
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password
        });

        if (signInError) throw signInError;

        const user = data.user;
        const name = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Usuário';
        const role = user?.user_metadata?.role || 'user';
        
        onLogin(role as any, name, user?.email);
      }
    } catch (err: any) {
      setError(err.message || 'Ocorreu um erro na autenticação.');
    } finally {
      setLoading(false);
    }
  };

  const handleGuestLogin = () => {
    onLogin('guest', 'Convidado');
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden bg-slate-50 dark:bg-slate-950 font-sans">
      {/* Background Decor */}
      <div className="fixed top-20 left-10 w-32 h-32 bg-indigo-200 dark:bg-indigo-900/20 rounded-full blur-2xl animate-float opacity-60 pointer-events-none"></div>
      <div className="fixed bottom-20 right-10 w-40 h-40 bg-pink-200 dark:bg-pink-900/20 rounded-full blur-2xl animate-float opacity-60 pointer-events-none" style={{animationDelay: '1s'}}></div>

      <div className="w-full max-w-md relative z-10">
        <div className="flex justify-center mb-10 relative z-20">
            <FisioBot greeting={isRegistering ? "Vamos criar sua conta!" : "Quem está de plantão?"} bubblePosition="top" />
        </div>

        <div className="bg-white/90 dark:bg-slate-800/90 backdrop-blur-xl rounded-[2.5rem] shadow-2xl p-8 border border-white/50 dark:border-slate-700 animate-fadeInUp relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 opacity-70"></div>

          <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-2xl mb-8">
            <button 
              onClick={() => setIsRegistering(false)}
              className={`flex-1 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${!isRegistering ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-sm' : 'text-slate-400'}`}
            >
              Entrar
            </button>
            <button 
              onClick={() => setIsRegistering(true)}
              className={`flex-1 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${isRegistering ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-sm' : 'text-slate-400'}`}
            >
              Cadastrar
            </button>
          </div>

          <form onSubmit={handleAuth} className="space-y-4">
            {isRegistering && (
              <div className="space-y-1.5 animate-fadeIn">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Nome Completo</label>
                <div className="relative group">
                  <div className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-500">
                    <i className="fas fa-id-card"></i>
                  </div>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl py-3 pl-12 pr-4 text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all font-medium text-sm"
                    placeholder="Seu nome completo"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">E-mail Profissional</label>
              <div className="relative group">
                <div className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-500">
                  <i className="fas fa-envelope"></i>
                </div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl py-3 pl-12 pr-4 text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all font-medium text-sm"
                  placeholder="exemplo@hospital.com.br"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Senha</label>
              <div className="relative group">
                <div className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400 group-focus-within:text-pink-500">
                  <i className="fas fa-lock"></i>
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl py-3 pl-12 pr-4 text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-pink-500/50 transition-all font-medium text-sm"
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

            {message && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-300 text-xs font-bold flex items-center gap-2 animate-fadeIn">
                <i className="fas fa-check-circle"></i>
                {message}
              </div>
            )}

            <div className="space-y-3 pt-4">
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-bold text-sm shadow-xl shadow-indigo-200 dark:shadow-none transition-all disabled:opacity-50 flex items-center justify-center gap-3"
              >
                {loading ? <i className="fas fa-circle-notch fa-spin"></i> : <i className={`fas ${isRegistering ? 'fa-user-plus' : 'fa-sign-in-alt'}`}></i>}
                {isRegistering ? 'Criar minha conta' : 'Entrar no Portal'}
              </button>
              
              {!isRegistering && (
                <button
                  type="button"
                  onClick={handleGuestLogin}
                  disabled={loading}
                  className="w-full py-3.5 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-200 rounded-2xl font-bold text-sm hover:bg-slate-50 transition-all disabled:opacity-50"
                >
                  Modo Visualização (Convidado)
                </button>
              )}
            </div>
          </form>

          <div className="mt-8 pt-4 border-t border-slate-100 dark:border-slate-700 text-center">
             <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Acesso Restrito à Equipe de Fisioterapia</p>
          </div>
        </div>
      </div>
      <style>{`
        @keyframes fadeInUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fadeInUp { animation: fadeInUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        .animate-fadeIn { animation: fadeIn 0.3s ease-out; }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
      `}</style>
    </div>
  );
};

export default LoginScreen;
