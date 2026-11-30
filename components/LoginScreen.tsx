import React, { useState } from 'react';
import FisioBot from './FisioBot';
import { signInWithGoogle, signOutFirebase, setRegistrationInFlight } from '../src/lib/firebase';
import { syncFirebaseProfileWithServer, registerAccessRequestWithServer } from '../src/lib/cloudsqlClient';

import { UserProfile } from '../types';

interface Props {
  onLogin: (role: 'admin' | 'user', name: string, email?: string, profile?: UserProfile) => void;
}

const LoginScreen: React.FC<Props> = ({ onLogin }) => {
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Campos da aba Solicitar Cadastro
  const [fullName, setFullName] = useState('');
  const [crefito, setCrefito] = useState('');
  const [phone, setPhone] = useState('');
  const [specialty, setSpecialty] = useState('');

  const handleTabChange = (tab: 'login' | 'register') => {
    setActiveTab(tab);
    setError('');
    setMessage('');
  };

  const handleGoogleLogin = async () => {
    setError('');
    setMessage('');
    setLoading(true);
    setRegistrationInFlight(true);
    try {
      const { user } = await signInWithGoogle();
      const profile = await syncFirebaseProfileWithServer(user.displayName || undefined);

      if (!profile) {
        await signOutFirebase();
        throw new Error('Não foi possível localizar seu cadastro.');
      }

      const role = (profile.role || 'user').toLowerCase();
      const isApproved = profile.is_approved === true || role === 'admin';

      if (!isApproved) {
        await signOutFirebase();
        setMessage(
          'Seu cadastro está aguardando aprovação do Administrador. Assim que for liberado, você poderá entrar por aqui.'
        );
        return;
      }

      onLogin(
        role === 'admin' ? 'admin' : 'user',
        profile.full_name,
        profile.email || user.email || undefined,
        profile
      );
    } catch (err: any) {
      await signOutFirebase().catch(() => {});
      const code = err?.code || '';
      if (code === 'NOT_REGISTERED') {
        if (err?.message) {
          setError('Este e-mail ainda não possui cadastro aprovado. Preencha os dados na aba "Solicitar Cadastro" para aguardar liberação do ADM.');
        }
        setActiveTab('register');
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError('Login cancelado. Clique novamente para entrar com sua conta Google.');
      } else if (code === 'auth/popup-blocked') {
        setError('O navegador bloqueou o pop-up de login. Permita pop-ups para este site e tente novamente.');
      } else if (code === 'auth/unauthorized-domain') {
        setError(`Domínio (${window.location.hostname}) ainda não autorizado no Firebase Authentication. Adicione este domínio em Domínios Autorizados no Console do Firebase.`);
      } else {
        setError(err?.message || 'Erro ao autenticar com o Google.');
      }
    } finally {
      setRegistrationInFlight(false);
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (fullName.trim().length < 3 || !crefito.trim() || !phone.trim() || !specialty.trim()) {
      setError('Preencha Nome Completo, CREFITO, Telefone e Especialidade antes de vincular sua conta Google.');
      return;
    }

    setLoading(true);
    setRegistrationInFlight(true);
    try {
      const { user } = await signInWithGoogle();
      const { profile, alreadyApproved } = await registerAccessRequestWithServer({
        full_name: fullName.trim(),
        professional_register: crefito.trim(),
        phone: phone.trim(),
        specialty: specialty.trim(),
      });

      if (alreadyApproved) {
        const role = (profile.role || 'user').toLowerCase();
        onLogin(
          role === 'admin' ? 'admin' : 'user',
          profile.full_name,
          profile.email || user.email || undefined,
          profile
        );
        return;
      }

      await signOutFirebase();
      setFullName('');
      setCrefito('');
      setPhone('');
      setSpecialty('');
      setMessage(
        `Solicitação enviada com sucesso para ${user.email || 'sua conta'}! Aguarde a aprovação do Administrador para liberar seu acesso.`
      );
      setActiveTab('login');
    } catch (err: any) {
      await signOutFirebase().catch(() => {});
      const code = err?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError('Vinculação com o Google cancelada. É necessário autenticar seu e-mail Google para concluir a solicitação.');
      } else if (code === 'auth/popup-blocked') {
        setError('O navegador bloqueou o pop-up do Google. Permita pop-ups para concluir sua solicitação.');
      } else if (code === 'auth/unauthorized-domain') {
        setError(`Domínio (${window.location.hostname}) ainda não autorizado no Firebase Authentication. Adicione este domínio em Domínios Autorizados no Console do Firebase.`);
      } else {
        setError(err?.message || 'Erro ao enviar solicitação de cadastro.');
      }
    } finally {
      setRegistrationInFlight(false);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 relative overflow-hidden bg-slate-50 dark:bg-slate-950 font-sans">
      {/* Background Decor */}
      <div className="fixed top-[-10%] left-[-10%] w-[45%] h-[45%] bg-indigo-200/40 dark:bg-indigo-900/10 rounded-full blur-[100px] pointer-events-none animate-float"></div>
      <div className="fixed bottom-[-10%] right-[-10%] w-[45%] h-[45%] bg-pink-200/40 dark:bg-pink-900/10 rounded-full blur-[100px] pointer-events-none animate-float" style={{ animationDelay: '1s' }}></div>

      <div className="w-full max-w-md relative z-10 animate-fadeInUp">
        {/* Logo & Bot */}
        <div className="flex items-center justify-center gap-6 mb-8 translate-y-6">
          <div className="shrink-0">
            <FisioBot
              greeting="Olá!"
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
              <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.4em] ml-[0.4em]">
                {activeTab === 'login' ? 'Login' : 'Cadastro'}
              </span>
              <div className="h-px w-6 bg-indigo-500/30"></div>
            </div>
          </div>
        </div>

        {/* Card Principal com Glassmorphism */}
        <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl rounded-[2.5rem] shadow-2xl p-8 border border-white/50 dark:border-slate-800 relative overflow-hidden mt-4">
          <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 opacity-60"></div>

          {/* Abas Entrar / Solicitar Cadastro */}
          <div className="grid grid-cols-2 gap-1.5 p-1.5 bg-slate-100 dark:bg-slate-800/80 rounded-2xl mb-6">
            <button
              type="button"
              onClick={() => handleTabChange('login')}
              className={`py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                activeTab === 'login'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              <i className="fas fa-sign-in-alt mr-1.5"></i>
              Entrar
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('register')}
              className={`py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                activeTab === 'register'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              <i className="fas fa-user-plus mr-1.5"></i>
              Solicitar Cadastro
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-start gap-3 animate-wiggle border border-rose-100 dark:border-rose-800/50">
              <i className="fas fa-exclamation-circle text-sm shrink-0 mt-0.5"></i>
              <span className="leading-relaxed">{error}</span>
            </div>
          )}

          {message && (
            <div className="mb-4 p-4 rounded-[1.5rem] bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-start gap-3 animate-fadeIn border border-indigo-100 dark:border-indigo-800/50">
              <i className="fas fa-clock text-lg shrink-0 mt-0.5"></i>
              <p className="leading-relaxed">{message}</p>
            </div>
          )}

          {activeTab === 'login' ? (
            <>
              <div className="text-center space-y-3 mb-7 pt-1">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-indigo-50 dark:bg-indigo-900/30 border border-indigo-100 dark:border-indigo-800/50 flex items-center justify-center text-indigo-600 dark:text-indigo-400 text-2xl shadow-sm">
                  <i className="fas fa-hospital-user"></i>
                </div>
                <h2 className="text-xl font-display font-bold text-slate-800 dark:text-white">
                  Portal UTI Pediátrica HGP
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium leading-relaxed px-2">
                  Acesso restrito a profissionais autorizados. Caso seja seu primeiro acesso, envie sua solicitação na aba <strong className="text-indigo-600 dark:text-indigo-400">Solicitar Cadastro</strong>.
                </p>
              </div>

              <div className="space-y-4">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogleLogin}
                  className="w-full py-4 px-5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-[1.25rem] font-bold text-sm shadow-xl shadow-indigo-200 dark:shadow-none transition-all disabled:opacity-50 flex items-center justify-center gap-3 active:scale-95"
                >
                  {loading ? (
                    <i className="fas fa-circle-notch fa-spin text-base"></i>
                  ) : (
                    <i className="fab fa-google text-base"></i>
                  )}
                  {loading ? 'Verificando acesso...' : 'Entrar com Google'}
                </button>

                <div className="pt-2 flex items-center justify-center gap-2 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                  <i className="fas fa-shield-alt text-indigo-500"></i>
                  <span>Acesso liberado somente após aprovação do ADM</span>
                </div>
              </div>
            </>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              <div className="text-center mb-3">
                <h2 className="text-lg font-display font-bold text-slate-800 dark:text-white">
                  Solicitação de Acesso à Equipe
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-1 leading-relaxed">
                  Informe seus dados profissionais e vincule sua conta Google para análise e liberação pelo Administrador.
                </p>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                  Nome Completo
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ex: Dra. Maria Silva"
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-semibold text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                    CREFITO
                  </label>
                  <input
                    type="text"
                    required
                    value={crefito}
                    onChange={(e) => setCrefito(e.target.value)}
                    placeholder="123456-F"
                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-semibold text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                    Telefone / WhatsApp
                  </label>
                  <input
                    type="text"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="(63) 99999-9999"
                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-semibold text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                  Especialidade
                </label>
                <select
                  required
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-semibold text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all"
                >
                  <option value="">Selecione...</option>
                  <option value="Terapia Intensiva">Terapia Intensiva</option>
                  <option value="Respiratória">Respiratória</option>
                  <option value="Neurofuncional">Neurofuncional</option>
                  <option value="Motora">Motora</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[1.25rem] font-bold text-sm shadow-xl shadow-emerald-200 dark:shadow-none transition-all disabled:opacity-50 flex items-center justify-center gap-3 active:scale-95 mt-2"
              >
                {loading ? (
                  <i className="fas fa-circle-notch fa-spin text-base"></i>
                ) : (
                  <i className="fab fa-google text-base"></i>
                )}
                {loading ? 'Enviando solicitação...' : 'Vincular Google e Solicitar Acesso'}
              </button>

              <p className="text-center text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider pt-1">
                O e-mail Google será verificado e enviado ao ADM
              </p>
            </form>
          )}
        </div>

        {/* Créditos de Desenvolvedor */}
        <div className="mt-10 flex flex-col items-center gap-4">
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