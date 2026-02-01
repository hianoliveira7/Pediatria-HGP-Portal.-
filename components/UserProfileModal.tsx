
import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { updateUserProfile, updateUserPassword, uploadUserAvatar } from '../services/api';
import { UserProfile } from '../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile | null;
  onProfileUpdate: () => void;
  mandatory?: boolean;
}

const UserProfileModal: React.FC<Props> = ({ isOpen, onClose, currentUser, onProfileUpdate, mandatory = false }) => {
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('dados');
  
  // Form States - Dados Pessoais
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [registry, setRegistry] = useState(''); // CREFITO
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  
  // Novos Campos
  const [birthDate, setBirthDate] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');

  // Form States - Senha
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState<{type: 'success' | 'error', text: string} | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (currentUser) {
      setFullName(currentUser.full_name || '');
      setPhone(currentUser.phone || '');
      setRegistry(currentUser.professional_register || '');
      setAvatarUrl(currentUser.avatar_url || null);
      setBirthDate(currentUser.birth_date || '');
      setSpecialty(currentUser.specialty || '');
      setEmergencyContact(currentUser.emergency_contact || '');
    }
  }, [currentUser, isOpen]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0 || !currentUser) return;
    
    const file = e.target.files[0];
    setLoading(true);
    
    try {
      const publicUrl = await uploadUserAvatar(currentUser.id, file);
      await updateUserProfile(currentUser.id, { avatar_url: publicUrl });
      setAvatarUrl(publicUrl);
      onProfileUpdate();
    } catch (error: any) {
      alert('Erro ao fazer upload da imagem: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    if (mandatory && (!fullName || !phone || !registry || !avatarUrl || !specialty)) {
      alert("Por favor, preencha todos os campos obrigatórios e adicione uma foto.");
      return;
    }

    setLoading(true);
    try {
      await updateUserProfile(currentUser.id, {
        full_name: fullName,
        phone: phone,
        professional_register: registry,
        birth_date: birthDate,
        specialty: specialty,
        emergency_contact: emergencyContact
      });
      onProfileUpdate();
      if (!mandatory) onClose();
    } catch (error: any) {
      alert('Erro ao atualizar perfil: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);

    if (newPassword.length < 6) {
        setPasswordMsg({ type: 'error', text: 'A senha deve ter pelo menos 6 caracteres.' });
        return;
    }
    if (newPassword !== confirmPassword) {
        setPasswordMsg({ type: 'error', text: 'As senhas não coincidem.' });
        return;
    }

    setLoading(true);
    try {
        await updateUserPassword(newPassword);
        setPasswordMsg({ type: 'success', text: 'Senha atualizada com sucesso!' });
        setNewPassword('');
        setConfirmPassword('');
    } catch (error: any) {
        setPasswordMsg({ type: 'error', text: 'Erro ao atualizar: ' + error.message });
    } finally {
        setLoading(false);
    }
  };

  if (!isOpen || !currentUser) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6">
      <div 
        className="fixed inset-0 bg-slate-900/80 backdrop-blur-md transition-opacity" 
        onClick={mandatory ? undefined : onClose}
      />
      
      <div className="relative bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl w-full max-w-xl max-h-[90vh] overflow-hidden flex flex-col animate-fadeIn border border-white/20 z-10">
        
        {/* Header Decorativo Sutil */}
        <div className="relative h-20 bg-gradient-to-r from-indigo-600 to-purple-700 shrink-0">
           {!mandatory && (
             <button 
               onClick={onClose}
               className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/20 hover:bg-white/40 text-white flex items-center justify-center transition-colors backdrop-blur-md z-20"
             >
               <i className="fas fa-times"></i>
             </button>
           )}
        </div>

        {/* Intro Section */}
        <div className="px-10 py-8 flex flex-col sm:flex-row items-center sm:items-start justify-between gap-6 shrink-0 bg-white dark:bg-slate-800">
            <div className="flex-1 text-center sm:text-left mt-2">
                {mandatory ? (
                  <div className="mb-4">
                    <h2 className="text-2xl font-display font-black text-indigo-600 leading-tight">Bem-vindo(a) ao Portal!</h2>
                    <p className="text-sm text-slate-500 font-bold mt-1">Sua conta foi liberada. Complete seu perfil para acessar as ferramentas.</p>
                  </div>
                ) : (
                  <>
                    <h2 className="text-3xl font-display font-black text-slate-800 dark:text-white leading-tight mb-2">{fullName}</h2>
                    <p className="text-base text-slate-500 dark:text-slate-400 font-bold mb-4">{currentUser?.email}</p>
                  </>
                )}
                
                <div className="flex flex-wrap justify-center sm:justify-start gap-2">
                    <span className="px-4 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-[11px] font-black uppercase tracking-widest border border-indigo-100 dark:border-indigo-800">
                        {currentUser?.role === 'admin' ? 'Administrador' : 'Fisioterapeuta'}
                    </span>
                    {registry && !mandatory && (
                      <span className="px-4 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 text-[11px] font-black uppercase tracking-widest border border-slate-100 dark:border-slate-700">
                          {registry}
                      </span>
                    )}
                </div>
            </div>

            {/* Avatar Grande à Direita */}
            <div className="relative group shrink-0">
                <div className={`w-32 h-32 rounded-[2rem] bg-slate-100 dark:bg-slate-700 p-1.5 shadow-2xl border-4 ${mandatory && !avatarUrl ? 'border-rose-500 animate-pulse' : 'border-white dark:border-slate-800'} overflow-hidden group-hover:scale-105 transition-transform duration-300`}>
                    {avatarUrl ? (
                        <img src={avatarUrl} alt="Avatar" className="w-full h-full rounded-[1.5rem] object-cover" />
                    ) : (
                        <div className="w-full h-full rounded-[1.5rem] bg-slate-200 dark:bg-slate-600 flex flex-col items-center justify-center text-slate-400">
                            <i className="fas fa-user text-3xl mb-1"></i>
                            <span className="text-[8px] font-black uppercase tracking-tighter">Adicionar Foto</span>
                        </div>
                    )}
                </div>
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute bottom-1 right-1 w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-xl hover:bg-indigo-700 transition-all border-4 border-white dark:border-slate-800 hover:rotate-12"
                  title="Alterar foto"
                >
                    <i className="fas fa-camera text-sm"></i>
                </button>
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleFileChange} 
                  accept="image/*" 
                  className="hidden" 
                />
            </div>
        </div>

        {/* Tabs - Escondidas se obrigatório */}
        {!mandatory && (
          <div className="flex px-10 border-b border-slate-100 dark:border-slate-700 shrink-0">
              <button 
                onClick={() => setActiveTab('dados')}
                className={`pb-4 text-xs font-black uppercase tracking-widest transition-all border-b-4 ${activeTab === 'dados' ? 'text-indigo-600 border-indigo-600' : 'text-slate-400 border-transparent hover:text-slate-600'}`}
              >
                  Dados Pessoais
              </button>
              <button 
                onClick={() => setActiveTab('seguranca')}
                className={`pb-4 text-xs font-black uppercase tracking-widest transition-all border-b-4 ml-10 ${activeTab === 'seguranca' ? 'text-indigo-600 border-indigo-600' : 'text-slate-400 border-transparent hover:text-slate-600'}`}
              >
                  Segurança
              </button>
          </div>
        )}

        {/* Content */}
        <div className="p-10 bg-slate-50/50 dark:bg-slate-900/30 flex-1 overflow-y-auto">
            {activeTab === 'dados' ? (
                <form onSubmit={handleSaveProfile} className="space-y-6">
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Nome Completo</label>
                        <input 
                            required
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            className="w-full px-5 py-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white transition-all shadow-sm"
                        />
                    </div>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Telefone / Celular</label>
                            <input 
                                required
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                placeholder="(00) 00000-0000"
                                className="w-full px-5 py-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white transition-all shadow-sm"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Registro (CREFITO)</label>
                            <input 
                                required
                                value={registry}
                                onChange={(e) => setRegistry(e.target.value)}
                                placeholder="123456-F"
                                className="w-full px-5 py-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white transition-all shadow-sm"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Data Nascimento</label>
                            <input 
                                required
                                type="date"
                                value={birthDate}
                                onChange={(e) => setBirthDate(e.target.value)}
                                className="w-full px-5 py-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white transition-all shadow-sm"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Especialidade</label>
                            <select 
                                required
                                value={specialty}
                                onChange={(e) => setSpecialty(e.target.value)}
                                className="w-full px-5 py-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white transition-all shadow-sm"
                            >
                                <option value="">Selecione...</option>
                                <option value="Respiratória">Respiratória</option>
                                <option value="Neurofuncional">Neurofuncional</option>
                                <option value="Terapia Intensiva">Terapia Intensiva</option>
                                <option value="Motora">Motora</option>
                            </select>
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Contato de Emergência</label>
                        <div className="relative">
                            <i className="fas fa-heartbeat absolute left-5 top-1/2 -translate-y-1/2 text-rose-400"></i>
                            <input 
                                required
                                value={emergencyContact}
                                onChange={(e) => setEmergencyContact(e.target.value)}
                                placeholder="Nome e Telefone"
                                className="w-full pl-12 pr-5 py-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white transition-all shadow-sm"
                            />
                        </div>
                    </div>

                    <div className="pt-6 flex justify-end gap-4">
                        {!mandatory && (
                          <button 
                              type="button" 
                              onClick={onClose}
                              className="px-8 py-4 rounded-2xl text-xs font-black uppercase tracking-widest text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                          >
                              Cancelar
                          </button>
                        )}
                        <button 
                            type="submit" 
                            disabled={loading}
                            className={`px-10 py-4 rounded-2xl bg-indigo-600 text-white text-xs font-black uppercase tracking-widest shadow-xl hover:bg-indigo-700 transition-all flex items-center gap-3 active:scale-95 disabled:opacity-50 ${mandatory ? 'w-full justify-center' : ''}`}
                        >
                            {loading && <i className="fas fa-circle-notch fa-spin"></i>}
                            {mandatory ? 'Concluir Meu Cadastro e Acessar' : 'Salvar Alterações'}
                        </button>
                    </div>
                </form>
            ) : (
                <div className="h-full flex flex-col max-w-sm mx-auto">
                    <div className="text-center mb-10">
                        <div className="w-20 h-20 bg-indigo-100 dark:bg-indigo-900/30 rounded-[2rem] flex items-center justify-center text-indigo-600 dark:text-indigo-400 mx-auto mb-6 shadow-sm border border-indigo-200 dark:border-indigo-800">
                            <i className="fas fa-key text-2xl"></i>
                        </div>
                        <h3 className="text-xl font-display font-bold text-slate-800 dark:text-white">Redefinir Senha</h3>
                        <p className="text-xs text-slate-400 mt-2 font-medium">Crie uma nova senha de acesso segura.</p>
                    </div>

                    <form onSubmit={handlePasswordReset} className="space-y-5">
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Nova Senha</label>
                            <div className="relative">
                                <i className="fas fa-lock absolute left-5 top-1/2 -translate-y-1/2 text-slate-300"></i>
                                <input 
                                    type="password"
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    className="w-full pl-12 pr-5 py-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white transition-all shadow-sm"
                                    placeholder="••••••••"
                                />
                            </div>
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Confirmar Senha</label>
                            <div className="relative">
                                <i className="fas fa-check-double absolute left-5 top-1/2 -translate-y-1/2 text-slate-300"></i>
                                <input 
                                    type="password"
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    className="w-full pl-12 pr-5 py-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white transition-all shadow-sm"
                                    placeholder="••••••••"
                                />
                            </div>
                        </div>

                        {passwordMsg && (
                            <div className={`p-4 rounded-2xl text-xs font-bold flex items-center gap-3 animate-fadeIn ${passwordMsg.type === 'success' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-rose-50 text-rose-600 border border-rose-100'}`}>
                                <i className={`fas ${passwordMsg.type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle'}`}></i>
                                {passwordMsg.text}
                            </div>
                        )}

                        <button 
                            type="submit" 
                            disabled={loading || !newPassword || !confirmPassword}
                            className="w-full py-4 rounded-2xl bg-indigo-600 text-white font-black text-xs uppercase tracking-widest shadow-xl hover:bg-indigo-700 transition-all active:scale-95 disabled:opacity-50 mt-4"
                        >
                            {loading ? 'Processando...' : 'Atualizar Minha Senha'}
                        </button>
                    </form>
                </div>
            )}
        </div>

      </div>
    </div>,
    document.body
  );
};

export default UserProfileModal;
