
import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { updateUserProfile, updateUserPassword, uploadUserAvatar } from '../services/api';
import { UserProfile } from '../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile | null;
  onProfileUpdate: () => void;
}

const UserProfileModal: React.FC<Props> = ({ isOpen, onClose, currentUser, onProfileUpdate }) => {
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
      const objectUrl = URL.createObjectURL(file);
      setAvatarUrl(objectUrl);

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
      onClose();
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
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity" 
        onClick={onClose}
      />
      
      <div className="relative bg-white dark:bg-slate-800 rounded-3xl shadow-2xl w-full max-w-lg max-h-[85vh] overflow-hidden flex flex-col animate-fadeIn border border-white/20 z-10">
        
        {/* Header */}
        <div className="relative h-32 bg-gradient-to-r from-indigo-500 to-purple-600 shrink-0">
           <button 
             onClick={onClose}
             className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/20 hover:bg-white/40 text-white flex items-center justify-center transition-colors backdrop-blur-md"
           >
             <i className="fas fa-times"></i>
           </button>
           
           <div className="absolute -bottom-12 left-8">
               <div className="relative group">
                   <div className="w-24 h-24 rounded-2xl bg-white dark:bg-slate-800 p-1 shadow-xl">
                       {avatarUrl ? (
                           <img src={avatarUrl} alt="Avatar" className="w-full h-full rounded-xl object-cover" />
                       ) : (
                           <div className="w-full h-full rounded-xl bg-indigo-50 dark:bg-indigo-900/50 flex items-center justify-center text-indigo-500 dark:text-indigo-300 text-3xl font-bold uppercase">
                               {fullName?.substring(0, 2) || 'US'}
                           </div>
                       )}
                   </div>
                   <button 
                     onClick={() => fileInputRef.current?.click()}
                     className="absolute bottom-[-8px] right-[-8px] w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center shadow-lg hover:bg-indigo-700 transition-transform hover:scale-110"
                     title="Alterar foto"
                   >
                       <i className="fas fa-camera text-xs"></i>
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
        </div>

        <div className="pt-16 pb-4 px-8 shrink-0">
            <h2 className="text-2xl font-bold text-slate-800 dark:text-white leading-tight">{fullName}</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">{currentUser?.email}</p>
            <div className="flex gap-2 mt-2">
                <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-[10px] font-black uppercase tracking-widest border border-indigo-100 dark:border-indigo-800">
                    {currentUser?.role === 'admin' ? 'Administrador' : 'Fisioterapeuta'}
                </span>
            </div>
        </div>

        {/* Tabs */}
        <div className="flex px-8 border-b border-slate-100 dark:border-slate-700 shrink-0">
            <button 
              onClick={() => setActiveTab('dados')}
              className={`pb-3 text-sm font-bold transition-all border-b-2 ${activeTab === 'dados' ? 'text-indigo-600 border-indigo-600' : 'text-slate-400 border-transparent hover:text-slate-600'}`}
            >
                Dados Pessoais
            </button>
            <button 
              onClick={() => setActiveTab('seguranca')}
              className={`pb-3 text-sm font-bold transition-all border-b-2 ml-6 ${activeTab === 'seguranca' ? 'text-indigo-600 border-indigo-600' : 'text-slate-400 border-transparent hover:text-slate-600'}`}
            >
                Segurança
            </button>
        </div>

        {/* Content */}
        <div className="p-8 bg-slate-50/50 dark:bg-slate-900/30 flex-1 overflow-y-auto">
            {activeTab === 'dados' ? (
                <form onSubmit={handleSaveProfile} className="space-y-5">
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Nome Completo</label>
                        <input 
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            className="w-full px-4 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white"
                        />
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Telefone / Celular</label>
                            <input 
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                placeholder="(00) 00000-0000"
                                className="w-full px-4 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Registro (CREFITO)</label>
                            <input 
                                value={registry}
                                onChange={(e) => setRegistry(e.target.value)}
                                placeholder="123456-F"
                                className="w-full px-4 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Data Nascimento</label>
                            <input 
                                type="date"
                                value={birthDate}
                                onChange={(e) => setBirthDate(e.target.value)}
                                className="w-full px-4 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Especialidade</label>
                            <select 
                                value={specialty}
                                onChange={(e) => setSpecialty(e.target.value)}
                                className="w-full px-4 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white"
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
                            <i className="fas fa-heartbeat absolute left-4 top-1/2 -translate-y-1/2 text-rose-400"></i>
                            <input 
                                value={emergencyContact}
                                onChange={(e) => setEmergencyContact(e.target.value)}
                                placeholder="Nome e Telefone"
                                className="w-full pl-10 pr-4 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white"
                            />
                        </div>
                    </div>

                    <div className="pt-4 flex justify-end gap-3">
                        <button 
                            type="button" 
                            onClick={onClose}
                            className="px-6 py-3 rounded-xl text-xs font-bold uppercase text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                        >
                            Cancelar
                        </button>
                        <button 
                            type="submit" 
                            disabled={loading}
                            className="px-8 py-3 rounded-xl bg-indigo-600 text-white text-xs font-bold uppercase shadow-lg hover:bg-indigo-700 transition-all flex items-center gap-2"
                        >
                            {loading && <i className="fas fa-circle-notch fa-spin"></i>}
                            Salvar Alterações
                        </button>
                    </div>
                </form>
            ) : (
                <div className="h-full flex flex-col">
                    <div className="text-center mb-6">
                        <div className="w-16 h-16 bg-indigo-100 dark:bg-indigo-900/30 rounded-full flex items-center justify-center text-indigo-600 dark:text-indigo-400 mx-auto mb-4">
                            <i className="fas fa-key text-xl"></i>
                        </div>
                        <h3 className="text-lg font-bold text-slate-600 dark:text-slate-300">Redefinir Senha</h3>
                        <p className="text-xs text-slate-400 mt-1">Crie uma nova senha segura para sua conta.</p>
                    </div>

                    <form onSubmit={handlePasswordReset} className="space-y-4">
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Nova Senha</label>
                            <div className="relative">
                                <i className="fas fa-lock absolute left-4 top-1/2 -translate-y-1/2 text-slate-300"></i>
                                <input 
                                    type="password"
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    className="w-full pl-10 pr-4 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white"
                                    placeholder="••••••••"
                                />
                            </div>
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Confirmar Senha</label>
                            <div className="relative">
                                <i className="fas fa-check-double absolute left-4 top-1/2 -translate-y-1/2 text-slate-300"></i>
                                <input 
                                    type="password"
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    className="w-full pl-10 pr-4 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white"
                                    placeholder="••••••••"
                                />
                            </div>
                        </div>

                        {passwordMsg && (
                            <div className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 ${passwordMsg.type === 'success' ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
                                <i className={`fas ${passwordMsg.type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle'}`}></i>
                                {passwordMsg.text}
                            </div>
                        )}

                        <button 
                            type="submit" 
                            disabled={loading || !newPassword || !confirmPassword}
                            className="w-full py-3.5 rounded-xl bg-indigo-600 text-white font-bold text-xs uppercase shadow-md hover:bg-indigo-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed mt-4"
                        >
                            {loading ? 'Atualizando...' : 'Atualizar Senha'}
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
