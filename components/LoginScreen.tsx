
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
        const { data, error: signUpError } = await supabase.auth.signUp({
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
        
        // CORREÇÃO CRÍTICA: O Supabase loga o usuário automaticamente no signUp.
        // Precisamos deslogar imediatamente para que ele aguarde a aprovação.
        await supabase.auth.signOut();
        
        setMessage('Cadastro realizado com sucesso! Sua conta foi enviada para análise. Você poderá acessar o portal assim que um administrador liberar seu acesso.');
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
        
        // Verificar aprovação na tabela de perfis
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('is_approved, full_name, role')
          .eq('id', user.id)
          .single();

        // Se houver erro de coluna ausente ou perfil não encontrado, bloqueamos por segurança
        if (profileError || !profile) {
            await supabase.auth.signOut();
            if (profileError?.message.includes('is_approved')) {
              throw new Error('Erro de configuração: A coluna de aprovação não existe no banco de dados. Contate o suporte.');
            }
            throw new Error('Seu perfil não foi encontrado ou ainda não foi processado.');
        }

        // Se não for admin e não estiver aprovado, desloga e avisa
        const role = (profile.role || 'user').toLowerCase();
        const isApproved = profile.is_approved === true || role === 'admin';

        if (!isApproved) {
            await supabase.auth.signOut();
            throw new Error('Sua conta ainda não foi liberada pelo administrador. Por favor, aguarde a aprovação.');
        }

        const name = profile.full_name || 'Usuário';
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
    <div className="min-h-screen flex flex-col items-center justify-center p-4 relative overflow-hidden bg-slate-50 dark:bg-slate-950 font-sans">
      <div className="fixed top-20 left-10 w-32 h-32 bg-indigo-200 dark:bg-indigo-900/20 rounded-full blur-2xl animate-float opacity-60 pointer-events-none"></div>
      <div className="fixed bottom-20 right-10 w-40 h-40 bg-pink-200 dark:bg-pink-900/20 rounded-full blur-2xl animate-float opacity-60 pointer-events-none" style={{animationDelay: '1s'}}></div>

      <div className="w-full max-w-md relative z-10">
        <div className="flex items-center justify-center gap-5 mb-5 relative z-20 translate-y-2">
            <div className="shrink-0">
                <FisioBot greeting={isRegistering ? "Vamos criar sua conta!" : "Quem está de plantão?"} bubblePosition="top" />
            </div>
            <div className="flex flex-col">
              <h1 className="font-display font-bold text-4xl sm:text-5xl text-slate-800 dark:text-white tracking-tight leading-none">
                Fisio<span className="text-indigo-600 dark:text-indigo-400">PED</span>
              </h1>
              <div className="mt-1 flex items-center gap-2">
                <div className="h-px w-6 bg-indigo-500/30"></div>
                <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.4em]">Login</span>
              </div>
            </div>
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
              <div className="p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 text-xs font-bold flex items-center gap-3 animate-fadeIn border border-indigo-100 dark:border-indigo-800">
                <i className="fas fa-info-circle text-lg"></i>
                <p>{message}</p>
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

        <div className="mt-10 flex flex-col items-center gap-4 animate-fadeInUp" style={{animationDelay: '0.4s'}}>
          <div className="group flex items-center gap-2 px-4 py-2 bg-white/50 dark:bg-slate-800/50 backdrop-blur-md rounded-2xl border border-white/40 dark:border-slate-700 shadow-sm transition-all hover:shadow-md">
            <span className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-tighter">Desenvolvido por</span>
            <span className="font-display font-bold text-sm text-slate-800 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
              Hian Oliveira
            </span>
            <div className="w-6 h-6 rounded-lg bg-indigo-50 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-500 text-[10px]">
              <i className="fas fa-code"></i>
            </div>
          </div>
          <p className="text-slate-400 dark:text-slate-500 text-[10px] font-bold uppercase tracking-widest">
            Portal UTI Pediátrica HGP &copy; 2024
          </p>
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
