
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
        const { error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
              role: 'user',
              is_approved: false
            }
          }
        });

        if (signUpError) throw signUpError;
        
        // Bloqueio imediato: deslogar para aguardar aprovação do admin
        await supabase.auth.signOut();
        
        setMessage('Cadastro enviado! Um administrador precisa liberar seu acesso antes do primeiro login.');
        setFullName('');
        setEmail('');
        setPassword('');
        setTimeout(() => setIsRegistering(false), 6000);
      } else {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password
        });

        if (signInError) throw signInError;

        const user = data.user;
        
        // Validação de Perfil e Aprovação
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('is_approved, full_name, role')
          .eq('id', user.id)
          .single();

        if (profileError) {
          await supabase.auth.signOut();
          if (profileError.message.includes('is_approved')) {
            throw new Error('Erro técnico: A coluna de aprovação não existe no banco de dados.');
          }
          throw new Error('Erro ao carregar perfil. Tente novamente.');
        }

        const role = (profile.role || 'user').toLowerCase();
        const isApproved = profile.is_approved === true || role === 'admin';

        if (!isApproved) {
            await supabase.auth.signOut();
            throw new Error('Aguardando aprovação: Sua conta ainda não foi liberada pelo administrador.');
        }

        onLogin(role as any, profile.full_name, user.email);
      }
    } catch (err: any) {
      setError(err.message || 'Erro na autenticação.');
    } finally {
      setLoading(false);
    }
  };

  const handleGuestLogin = () => {
    onLogin('guest', 'Convidado');
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 relative overflow-hidden bg-slate-50 dark:bg-slate-950 font-sans">
      {/* Background Decor */}
      <div className="fixed top-[-10%] left-[-10%] w-[45%] h-[45%] bg-indigo-200/40 dark:bg-indigo-900/10 rounded-full blur-[100px] pointer-events-none animate-float"></div>
      <div className="fixed bottom-[-10%] right-[-10%] w-[45%] h-[45%] bg-pink-200/40 dark:bg-pink-900/10 rounded-full blur-[100px] pointer-events-none animate-float" style={{animationDelay: '1s'}}></div>

      <div className="w-full max-w-md relative z-10 animate-fadeInUp">
        {/* Logo & Bot - Ajustado translate para dar espaço ao balão */}
        <div className="flex items-center justify-center gap-6 mb-8 translate-y-6">
            <div className="shrink-0">
                <FisioBot 
                  greeting={isRegistering ? "Quase lá!" : "Olá!"} 
                  bubblePosition="top" 
                  shortMode={true} 
                  showBubble={false}
                />
            </div>
            <div className="flex flex-col items-center md:items-start">
              <h1 className="font-display font-bold text-5xl text-slate-800 dark:text-white leading-none tracking-tight">
                Fisio<span className="text-indigo-600 dark:text-indigo-400">PED</span>
              </h1>
              <div className="flex items-center justify-center gap-2 mt-2 w-full">
                <div className="h-px w-6 bg-indigo-500/30"></div>
                <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.4em] ml-[0.4em]">Login</span>
                <div className="h-px w-6 bg-indigo-500/30"></div>
              </div>
            </div>
        </div>

        {/* Card Principal com Glassmorphism */}
        <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl rounded-[2.5rem] shadow-2xl p-8 border border-white/50 dark:border-slate-800 relative overflow-hidden mt-4">
          {/* Decoração sutil no topo do card */}
          <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 opacity-60"></div>

          {/* Seletor de modo */}
          <div className="flex bg-slate-100 dark:bg-slate-800/50 p-1.5 rounded-2xl mb-8">
            <button 
              onClick={() => setIsRegistering(false)} 
              className={`flex-1 py-3 rounded-xl text-[11px] font-bold uppercase tracking-widest transition-all ${!isRegistering ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-md' : 'text-slate-400 hover:text-slate-600'}`}
            >
              Entrar
            </button>
            <button 
              onClick={() => setIsRegistering(true)} 
              className={`flex-1 py-3 rounded-xl text-[11px] font-bold uppercase tracking-widest transition-all ${isRegistering ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-md' : 'text-slate-400 hover:text-slate-600'}`}
            >
              Cadastrar
            </button>
          </div>

          <form onSubmit={handleAuth} className="space-y-5">
            {isRegistering && (
              <div className="space-y-1.5 animate-fadeIn">
                <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase ml-1 tracking-widest">Nome Completo</label>
                <div className="relative">
                  <i className="fas fa-user-md absolute left-4 top-1/2 -translate-y-1/2 text-slate-300"></i>
                  <input 
                    required 
                    type="text" 
                    value={fullName} 
                    onChange={e => setFullName(e.target.value)} 
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl py-3.5 pl-12 pr-4 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40 transition-all dark:text-white font-medium" 
                    placeholder="Seu nome profissional" 
                  />
                </div>
              </div>
            )}
            
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase ml-1 tracking-widest">E-mail Profissional</label>
              <div className="relative">
                <i className="fas fa-envelope absolute left-4 top-1/2 -translate-y-1/2 text-slate-300"></i>
                <input 
                  required 
                  type="email" 
                  value={email} 
                  onChange={e => setEmail(e.target.value)} 
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl py-3.5 pl-12 pr-4 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40 transition-all dark:text-white font-medium" 
                  placeholder="nome@hospital.com" 
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase ml-1 tracking-widest">Senha</label>
              <div className="relative">
                <i className="fas fa-lock absolute left-4 top-1/2 -translate-y-1/2 text-slate-300"></i>
                <input 
                  required 
                  type="password" 
                  value={password} 
                  onChange={e => setPassword(e.target.value)} 
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl py-3.5 pl-12 pr-4 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40 transition-all dark:text-white font-medium" 
                  placeholder="••••••••" 
                />
              </div>
            </div>

            {error && (
              <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-3 animate-wiggle border border-rose-100 dark:border-rose-800/50">
                <i className="fas fa-exclamation-circle text-sm"></i>
                {error}
              </div>
            )}

            {message && (
              <div className="p-4 rounded-[1.5rem] bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-300 text-xs font-bold flex items-center gap-4 animate-fadeIn border border-indigo-100 dark:border-indigo-800/50">
                <i className="fas fa-info-circle text-xl shrink-0"></i>
                <p className="leading-relaxed">{message}</p>
              </div>
            )}

            <div className="pt-4 space-y-4">
              <button 
                type="submit" 
                disabled={loading} 
                className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-[1.25rem] font-bold text-sm shadow-xl shadow-indigo-200 dark:shadow-none transition-all disabled:opacity-50 flex items-center justify-center gap-3 active:scale-95"
              >
                {loading ? <i className="fas fa-circle-notch fa-spin"></i> : <i className={`fas ${isRegistering ? 'fa-user-plus' : 'fa-sign-in-alt'}`}></i>}
                {isRegistering ? 'Solicitar Acesso' : 'Entrar no Portal'}
              </button>
              
              {!isRegistering && (
                <button 
                  type="button" 
                  onClick={handleGuestLogin} 
                  className="w-full py-2 text-slate-400 dark:text-slate-500 font-bold text-[10px] uppercase tracking-[0.3em] hover:text-indigo-500 transition-colors"
                >
                  Modo Visitante
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Créditos de Desenvolvedor - Restaurado & Clean */}
        <div className="mt-12 flex flex-col items-center gap-5">
          <div className="flex items-center gap-4 px-5 py-2.5 bg-white/40 dark:bg-slate-800/40 backdrop-blur-md rounded-2xl border border-white/20 dark:border-slate-700/50 shadow-sm transition-all hover:shadow-md group">
            <span className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">Desenvolvido por</span>
            <div className="flex items-center gap-2">
              <span className="font-display font-bold text-sm text-slate-800 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">Hian Oliveira</span>
              <div className="w-6 h-6 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 flex items-center justify-center text-indigo-600 dark:text-indigo-400 text-[10px]">
                <i className="fas fa-code"></i>
              </div>
            </div>
          </div>
          <div className="flex flex-col items-center gap-1 opacity-40">
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-[0.5em]">Portal UTI Pediátrica</p>
            <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">&copy; 2024 - Todos os direitos reservados</p>
          </div>
        </div>
      </div>
      
      <style>{`
        @keyframes fadeInUp { from { opacity: 0; transform: translateY(30px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fadeInUp { animation: fadeInUp 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        .animate-fadeIn { animation: fadeIn 0.5s ease-out; }
        @keyframes wiggle { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }
        .animate-wiggle { animation: wiggle 0.3s ease-in-out 2; }
      `}</style>
    </div>
  );
};

export default LoginScreen;
