
import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { fetchProfiles, sendUserTask, fetchAdmissions, fetchUserProfile } from '../services/api';
import { UserProfile } from '../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  currentUserId: string;
  currentUserName: string;
}

const PREDEFINED_MESSAGES = [
  "Revisar monitorização respiratória do leito",
  "Atualizar evolução clínica pendente",
  "Checar parâmetros de desmame ventilatório",
  "Realizar mobilização precoce no paciente",
  "Urgente: Validar extubação programada",
  "Completar dados de admissão pendentes",
  "Falar com a equipe médica sobre conduta",
  "Ajustar pressão de cuff do paciente",
  "Realizar higiene brônquica/aspiração",
  "Checar posicionamento no leito"
];

const SendPendencyModal: React.FC<Props> = ({ isOpen, onClose, currentUserId, currentUserName }) => {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [senderProfile, setSenderProfile] = useState<UserProfile | null>(null);
  const [selectedRecipient, setSelectedRecipient] = useState('');
  const [selectedPosto, setSelectedPosto] = useState('');
  const [selectedPatientName, setSelectedPatientName] = useState('');
  const [selectedMessage, setSelectedMessage] = useState('');
  const [customMessage, setCustomMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (isOpen) {
      Promise.all([
        fetchProfiles(),
        fetchAdmissions(),
        fetchUserProfile(currentUserId)
      ]).then(([profilesData, admissionsData, profile]) => {
        setUsers(profilesData.filter((u: UserProfile) => u.is_approved));
        setPatients(admissionsData || []);
        setSenderProfile(profile as UserProfile);
      }).catch(err => {
        console.error("Erro ao carregar dados do modal:", err);
      });
    }
  }, [isOpen, currentUserId]);

  const handleSend = async () => {
    if (!currentUserId) {
      toast.error("Erro de autenticação: Seu ID de usuário não foi encontrado.");
      return;
    }

    let finalMessage = selectedMessage;
    if (customMessage.trim()) {
      finalMessage = selectedMessage 
        ? `${selectedMessage}. Detalhes: ${customMessage}` 
        : customMessage;
    }

    if (!selectedRecipient || !finalMessage) {
      toast.error("Selecione um destinatário e uma mensagem.");
      return;
    }
    
    setLoading(true);
    try {
      await sendUserTask(
        currentUserId, 
        currentUserName, 
        selectedRecipient, 
        finalMessage, 
        selectedPatientName || undefined,
        senderProfile?.role || 'user'
      );
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        setSelectedRecipient('');
        setSelectedPosto('');
        setSelectedPatientName('');
        setSelectedMessage('');
        setCustomMessage('');
        onClose();
      }, 2000);
    } catch (err: any) {
      console.error("Erro ao enviar:", err);
      toast.error("Erro ao enviar pendência.");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-8 w-full max-w-md shadow-2xl border border-white/20 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1.5 bg-indigo-600"></div>
        
        <div className="flex justify-between items-start mb-6">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600 text-xl">
            <i className="fas fa-hand-holding-medical"></i>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-rose-500 transition-colors">
            <i className="fas fa-times"></i>
          </button>
        </div>

        <h2 className="text-2xl font-display font-bold text-slate-800 dark:text-white mb-2">Enviar Pendência</h2>
        <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mb-8">Direcione uma tarefa para um colega</p>

        {success ? (
          <div className="py-10 text-center animate-fadeIn">
            <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 rounded-full flex items-center justify-center text-2xl mx-auto mb-4">
              <i className="fas fa-check"></i>
            </div>
            <p className="font-bold text-emerald-600">Pendência enviada com sucesso!</p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Destinatário (Quem deve fazer)</label>
              <select 
                value={selectedRecipient} 
                onChange={e => setSelectedRecipient(e.target.value)}
                className="w-full p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border-none outline-none focus:ring-2 focus:ring-indigo-500 font-bold text-sm"
              >
                <option value="">Selecione o profissional...</option>
                {users.map((u: UserProfile) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name} {u.id === currentUserId ? "(Eu)" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Posto</label>
                <select 
                  value={selectedPosto} 
                  onChange={e => { setSelectedPosto(e.target.value); setSelectedPatientName(''); }}
                  className="w-full p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border-none outline-none focus:ring-2 focus:ring-indigo-500 font-bold text-sm"
                >
                  <option value="">Todos</option>
                  <option value="A">Posto A</option>
                  <option value="B">Posto B</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Paciente Associado</label>
                <select 
                  value={selectedPatientName} 
                  onChange={e => setSelectedPatientName(e.target.value)}
                  className="w-full p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border-none outline-none focus:ring-2 focus:ring-indigo-500 font-bold text-sm"
                >
                  <option value="">Nenhum</option>
                  {patients
                    .filter((p: any) => !selectedPosto || p.posto === selectedPosto)
                    .map((p: any) => (
                      <option key={p.id} value={p.patient_name}>{p.patient_name} ({p.leito})</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Tarefa / Pendência (Padrão)</label>
              <select 
                value={selectedMessage} 
                onChange={e => setSelectedMessage(e.target.value)}
                className="w-full p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border-none outline-none focus:ring-2 focus:ring-indigo-500 font-bold text-sm"
              >
                <option value="">Ou descreva abaixo...</option>
                {PREDEFINED_MESSAGES.map((msg, i) => (
                  <option key={i} value={msg}>{msg}</option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Mensagem Personalizada / Detalhes</label>
              <textarea 
                value={customMessage} 
                onChange={e => setCustomMessage(e.target.value)}
                rows={3}
                placeholder="Descreva a pendência detalhadamente aqui..."
                className="w-full p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border-none outline-none focus:ring-2 focus:ring-indigo-500 font-bold text-sm resize-none"
              />
            </div>

            <button 
              disabled={loading || !selectedRecipient || (!selectedMessage && !customMessage.trim())}
              onClick={handleSend}
              className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl hover:bg-indigo-700 transition-all active:scale-95 disabled:opacity-30 mt-2"
            >
              {loading ? <i className="fas fa-circle-notch fa-spin"></i> : "Confirmar Envio"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default SendPendencyModal;
