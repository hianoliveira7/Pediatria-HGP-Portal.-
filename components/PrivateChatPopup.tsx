import React, { useState, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { UserProfile, PrivateMessage } from '../types';
import { supabase } from '../lib/supabase';
import { fetchPrivateMessages, sendPrivateMessage } from '../services/api';

interface PrivateChatPopupProps {
  currentUser: UserProfile;
  recipient: UserProfile;
  onClose: () => void;
}

const PrivateChatPopup: React.FC<PrivateChatPopupProps> = ({ currentUser, recipient, onClose }) => {
  const [messages, setMessages] = useState<PrivateMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    const loadMessages = async () => {
      try {
        const data = await fetchPrivateMessages(currentUser.id, recipient.id);
        setMessages(data);
      } catch (err) {
        console.error('Error loading private messages:', err);
      } finally {
        setLoading(false);
      }
    };

    loadMessages();

    const channel = supabase
      .channel(`private_chat_${currentUser.id}_${recipient.id}`)
      .on(
        'postgres_changes',
        { 
          event: 'INSERT', 
          schema: 'public', 
          table: 'private_messages'
        },
        (payload) => {
          const newMessage = payload.new as PrivateMessage;
          // Verify if the message belongs to this specific conversation
          const isFromRecipient = newMessage.sender_id === recipient.id && newMessage.recipient_id === currentUser.id;
          const isFromMe = newMessage.sender_id === currentUser.id && newMessage.recipient_id === recipient.id;
          
          if (isFromRecipient || isFromMe) {
            setMessages(prev => {
              // Check if message already exists (either from optimistic update or previous fetch)
              if (prev.find(m => m.id === newMessage.id)) return prev;
              
              // If it's a message from me, we might have an optimistic version with a different ID
              // But since we use randomUUID for optimistic and DB generates its own, 
              // we can't easily match them without more logic. 
              // For now, we just add it and let the user see the "confirmed" version.
              // A better way would be to match by content and timestamp, but that's risky.
              return [...prev, newMessage];
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUser.id, recipient.id]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim()) return;
    const msgContent = input.trim();
    setInput('');

    // Optimistic update
    const optimisticMsg: PrivateMessage = {
      id: crypto.randomUUID(),
      sender_id: currentUser.id,
      recipient_id: recipient.id,
      message: msgContent,
      created_at: new Date().toISOString(),
      is_read: false
    };
    
    setMessages(prev => [...prev, optimisticMsg]);

    try {
      await sendPrivateMessage(currentUser.id, recipient.id, msgContent, optimisticMsg.id);
    } catch (err) {
      console.error('Error sending private message:', err);
      // Remove optimistic message on error
      setMessages(prev => prev.filter(m => m.id !== optimisticMsg.id));
      toast.error('Erro ao enviar mensagem. Tente novamente.');
    }
  };

  return (
    <div className="fixed bottom-24 right-96 z-[80] w-80 bg-white dark:bg-slate-900 rounded-[2rem] shadow-2xl border border-slate-100 dark:border-slate-800 overflow-hidden animate-fadeIn flex flex-col h-[450px]">
      <div className="p-4 border-b border-slate-50 dark:border-slate-800 bg-brand-600 text-white flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center font-bold text-[10px] overflow-hidden">
            {recipient.avatar_url ? <img src={recipient.avatar_url} className="w-full h-full object-cover" alt="avatar" /> : recipient.full_name.substring(0, 2).toUpperCase()}
          </div>
          <div>
            <h4 className="text-xs font-bold truncate max-w-[120px]">{recipient.full_name}</h4>
            <p className="text-[8px] font-medium opacity-80 uppercase tracking-widest">Chat Privado</p>
          </div>
        </div>
        <button onClick={onClose} className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center transition-all">
          <i className="fas fa-times text-sm"></i>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/30 dark:bg-slate-900/30">
        {loading ? (
          <div className="h-full flex items-center justify-center">
            <i className="fas fa-circle-notch fa-spin text-brand-600"></i>
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-400 text-center px-4">
            <i className="fas fa-lock text-xl mb-2 opacity-20"></i>
            <p className="text-[10px] font-bold uppercase tracking-widest">Esta conversa é privada e segura.</p>
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className={`flex flex-col ${msg.sender_id === currentUser.id ? 'items-end' : 'items-start'}`}>
              <div className={`px-3 py-2 rounded-2xl text-[11px] max-w-[85%] shadow-sm ${msg.sender_id === currentUser.id ? 'bg-brand-600 text-white rounded-tr-none' : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-tl-none border border-slate-100 dark:border-slate-700'}`}>
                {msg.message}
              </div>
              <span className="text-[7px] font-bold text-slate-400 mt-1">
                {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-3 border-t border-slate-50 dark:border-slate-800 bg-white dark:bg-slate-900 flex gap-2">
        <input 
          type="text" 
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          placeholder="Mensagem privada..."
          className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-xl px-3 py-2 text-[11px] focus:ring-2 focus:ring-brand-500 outline-none transition-all"
        />
        <button 
          onClick={handleSend}
          disabled={!input.trim()}
          className="w-9 h-9 bg-brand-600 text-white rounded-xl flex items-center justify-center hover:bg-brand-700 transition-all disabled:opacity-50"
        >
          <i className="fas fa-paper-plane text-xs"></i>
        </button>
      </div>
    </div>
  );
};

export default PrivateChatPopup;
