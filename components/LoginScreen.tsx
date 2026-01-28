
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
        
        // Deslogar imediatamente após o cadastro para evitar bypass
        await supabase.auth.signOut();
        
        setMessage('Cadastro realizado! Sua conta foi enviada para análise do administrador. Você poderá entrar assim que for liberado.');
        setFullName('');
        setEmail('');
        setPassword('');
        setTimeout(() => setIsRegistering(false), 5000);
      } else {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password
        });

        if (signInError) throw signInError;

        const user = data.user;
        
        // Verificação manual de aprovação
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('is_approved, full_name, role')
          .eq('id', user.id)
          .single();

        if (profileError) {
          await supabase.auth.signOut();
          if (profileError.message.includes('is_approved')) {
            throw new Error('Configuração pendente: O administrador precisa adicionar a coluna "is_approved" na tabela profiles.');
          }
          throw new Error('Erro ao verificar seu perfil. Tente novamente.');
        }

        const role = (profile.role || 'user').toLowerCase();
        const isApproved = profile.is_approved === true || role === 'admin';

        if (!isApproved) {
            await supabase.auth.signOut();
            throw new Error('Acesso pendente: Sua conta ainda não foi liberada por um administrador.');
        }

        onLogin(role as any, profile.full_name, user.email);
      }
    } catch (err: any) {
      console.error("Erro Auth:", err);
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
      <div className="w-full max-w-md relative z-10">
        <div className="flex items-center justify-center gap-5 mb-5 translate-y-2">
            <div className="shrink-0">
                <FisioBot greeting={isRegistering ? "Criando conta..." : "Bem-vindo de volta!"} bubblePosition="top" />
            </div>
            <div className="flex flex-col">
              <h1 className="font-display font-bold text-4xl text-slate-800 dark:text-white leading-none">
                Fisio<span className="text-indigo-600 dark:text-indigo-400">PED</span>
              </h1>
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.4em] mt-1 ml-1">Portal HGP</span>
            </div>
        </div>

        <div className="bg-white/90 dark:bg-slate-800/90 backdrop-blur-xl rounded-[2.5rem] shadow-2xl p-8 border border-white/50 dark:border-slate-700 animate-fadeInUp">
          <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-2xl mb-8">
            <button onClick={() => setIsRegistering(false)} className={`flex-1 py-2.5 rounded-xl text-xs font-bold uppercase transition-all ${!isRegistering ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-sm' : 'text-slate-400'}`}>Entrar</button>
            <button onClick={() => setIsRegistering(true)} className={`flex-1 py-2.5 rounded-xl text-xs font-bold uppercase transition-all ${isRegistering ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-sm' : 'text-slate-400'}`}>Cadastrar</button>
          </div>

          <form onSubmit={handleAuth} className="space-y-4">
            {isRegistering && (
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Nome Completo</label>
                <input required type="text" value={fullName} onChange={e => setFullName(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl py-3 px-4 text-sm" placeholder="Seu nome" />
              </div>
            )}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">E-mail</label>
              <input required type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl py-3 px-4 text-sm" placeholder="email@hospital.com" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Senha</label>
              <input required type="password" value={password} onChange={e => setPassword(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl py-3 px-4 text-sm" placeholder="••••••••" />
            </div>

            {error && <div className="p-3 rounded-xl bg-red-50 text-red-600 text-xs font-bold flex items-center gap-2"><i className="fas fa-exclamation-circle"></i>{error}</div>}
            {message && <div className="p-4 rounded-xl bg-indigo-50 text-indigo-600 text-xs font-bold flex items-center gap-2"><i className="fas fa-info-circle"></i>{message}</div>}

            <button type="submit" disabled={loading} className="w-full py-3.5 bg-indigo-600 text-white rounded-2xl font-bold text-sm shadow-xl hover:bg-indigo-700 transition-all disabled:opacity-50">
              {loading ? <i className="fas fa-circle-notch fa-spin mr-2"></i> : null}
              {isRegistering ? 'Criar Conta' : 'Acessar Portal'}
            </button>
            
            {!isRegistering && (
              <button type="button" onClick={handleGuestLogin} className="w-full py-3 text-slate-400 font-bold text-xs uppercase tracking-widest hover:text-indigo-500 transition-colors">Entrar como Visitante</button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};

export default LoginScreen;
