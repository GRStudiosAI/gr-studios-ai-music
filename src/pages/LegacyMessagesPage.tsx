import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useUserProfile } from '../contexts/UserProfileContext';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  serverTimestamp, 
  orderBy, 
  updateDoc, 
  doc, 
  setDoc,
  limit,
  getDocs
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { 
  Send, 
  Search, 
  MoreVertical, 
  MessageSquare, 
  ArrowLeft,
  User as UserIcon,
  Clock,
  Check,
  CheckCheck
} from 'lucide-react';
import UserAvatar from '../components/UserAvatar';
import { useSearchParams, Link } from 'react-router-dom';
import { encryptionService, EncryptedPayload } from '../lib/encryption';
import { Shield, ShieldAlert, Lock, Unlock, Key, Copy, AlertTriangle, Eye, EyeOff } from 'lucide-react';

interface Message {
  id: string;
  senderId: string;
  content: string; // Decrypted content for display
  ciphertext?: string;
  nonce?: string;
  ephemeralPublicKey?: string;
  senderCiphertext?: string;
  senderNonce?: string;
  senderEphemeralPublicKey?: string;
  timestamp: any;
  isEncrypted?: boolean;
  decryptionError?: boolean;
}

interface Conversation {
  id: string;
  participants: string[];
  lastMessage: string;
  lastMessageAt: any;
  otherUser?: {
    uid: string;
    displayName: string;
    photoURL: string;
    username: string;
  };
}

export default function MessagesPage() {
  const { user } = useAuth();
  const { resolveAuthor } = useUserProfile();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSidebar, setShowSidebar] = useState(true);
  const [searchParams, setSearchParams] = useSearchParams();
  const targetUserId = searchParams.get('userId');
  const [showRecoveryModal, setShowRecoveryModal] = useState(false);
  const [recoveryPhrase, setRecoveryPhrase] = useState('');
  const [importPhrase, setImportPhrase] = useState('');
  const [showPhrase, setShowPhrase] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'conversations'),
      where('participants', 'array-contains', user.uid),
      orderBy('lastMessageAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const convs = await Promise.all(snapshot.docs.map(async (docSnap) => {
        const data = docSnap.data();
        const otherUserId = data.participants.find((p: string) => p !== user.uid);
        const otherUser = resolveAuthor(otherUserId, 'User', '@user', '');
        
        return {
          id: docSnap.id,
          ...data,
          otherUser: {
            uid: otherUserId,
            displayName: otherUser.displayName,
            photoURL: otherUser.photoURL,
            username: otherUser.username
          }
        } as Conversation;
      }));
      
      setConversations(convs);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user, resolveAuthor]);

  // Handle ?userId= query param
  useEffect(() => {
    if (!user || !targetUserId || loading) return;

    const existingConv = conversations.find(c => c.otherUser?.uid === targetUserId);
    if (existingConv) {
      setActiveConversation(existingConv);
      setShowSidebar(false);
      // Clear the param after handling
      setSearchParams({}, { replace: true });
    } else {
      // Create new conversation if it doesn't exist
      const startNewConversation = async () => {
        try {
          const convRef = await addDoc(collection(db, 'conversations'), {
            participants: [user.uid, targetUserId],
            lastMessage: 'Conversation started',
            lastMessageAt: serverTimestamp(),
            createdAt: serverTimestamp()
          });
          // The onSnapshot listener will pick this up and add it to conversations list
          // But we want to select it immediately
          setSearchParams({}, { replace: true });
        } catch (err) {
          console.error('Error starting new conversation:', err);
        }
      };
      startNewConversation();
    }
  }, [user, targetUserId, conversations, loading, setSearchParams]);

  useEffect(() => {
    if (!user) return;
    const key = encryptionService.getLocalPrivateKey(user.uid);
    // Note: We don't store mnemonic by default for security, 
    // but users can view/generate one if they want.
    // For this demo, we'll check if there's a stored mnemonic (non-standard but helpful)
    const storedMnemonic = localStorage.getItem(`grstudios_e2ee_mnemonic_${user.uid}`);
    if (storedMnemonic) setRecoveryPhrase(storedMnemonic);
  }, [user]);

  const handleImportKeys = async () => {
    if (!user || !importPhrase.trim()) return;
    try {
      const keys = await encryptionService.generateKeys(importPhrase.trim());
      encryptionService.setLocalPrivateKey(user.uid, keys.privateKey);
      encryptionService.setLocalPublicKey(user.uid, keys.publicKey);
      localStorage.setItem(`grstudios_e2ee_mnemonic_${user.uid}`, importPhrase.trim());
      setRecoveryPhrase(importPhrase.trim());
      
      // Update public key in Firestore
      await setDoc(doc(db, 'user_public_keys', user.uid), {
        publicKey: keys.publicKey,
        updatedAt: serverTimestamp()
      }, { merge: true });
      
      alert('Security keys imported successfully! You can now decrypt messages intended for this identity.');
      setShowRecoveryModal(false);
      window.location.reload(); // Refresh to re-initialize everything
    } catch (err) {
      alert('Invalid recovery phrase. Please check and try again.');
    }
  };

  const handleGenerateNewRecovery = async () => {
    if (!user) return;
    if (!window.confirm('Generating a new recovery phrase will REPLACE your current identity. Existing messages encrypted for your old key will become UNREADABLE. Continue?')) return;
    
    try {
      const mnemonic = await encryptionService.generateMnemonic();
      const keys = await encryptionService.generateKeys(mnemonic);
      encryptionService.setLocalPrivateKey(user.uid, keys.privateKey);
      encryptionService.setLocalPublicKey(user.uid, keys.publicKey);
      localStorage.setItem(`grstudios_e2ee_mnemonic_${user.uid}`, mnemonic);
      setRecoveryPhrase(mnemonic);
      
      await setDoc(doc(db, 'user_public_keys', user.uid), {
        publicKey: keys.publicKey,
        updatedAt: serverTimestamp()
      }, { merge: true });
      
      alert('New recovery phrase generated and registered.');
      window.location.reload();
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (!activeConversation || !user) return;

    const q = query(
      collection(db, 'conversations', activeConversation.id, 'messages'),
      orderBy('timestamp', 'asc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      if (!user) return;
      const myPrivateKey = encryptionService.getLocalPrivateKey(user.uid);
      
      const msgs = await Promise.all(snapshot.docs.map(async (docSnap) => {
        const data = docSnap.data();
        let content = data.content || '';
        let isEncrypted = !!(data.ciphertext && data.nonce && data.ephemeralPublicKey);
        let decryptionError = false;

        if (isEncrypted) {
          if (myPrivateKey) {
            try {
              // Try recipient payload first; if this user is the sender and a sender payload exists, use sender payload
              const isSender = data.senderId === user.uid;
              if (isSender && data.senderCiphertext && data.senderNonce && data.senderEphemeralPublicKey) {
                content = await encryptionService.decrypt({
                  ciphertext: data.senderCiphertext,
                  nonce: data.senderNonce,
                  ephemeralPublicKey: data.senderEphemeralPublicKey
                }, myPrivateKey);
              } else {
                content = await encryptionService.decrypt({
                  ciphertext: data.ciphertext,
                  nonce: data.nonce,
                  ephemeralPublicKey: data.ephemeralPublicKey
                }, myPrivateKey);
              }
            } catch (err) {
              console.error('Decryption error for message', docSnap.id, err);
              content = '[Encrypted message - could not decrypt]';
              decryptionError = true;
            }
          } else {
            content = '[Encrypted message - no private key]';
            decryptionError = true;
          }
        }

        return {
          id: docSnap.id,
          ...data,
          content,
          isEncrypted,
          decryptionError
        } as Message;
      }));
      
      setMessages(msgs);
      scrollToBottom();
    });

    return () => unsubscribe();
  }, [activeConversation, user]);

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!user || !activeConversation || !newMessage.trim()) return;

    const messageContent = newMessage.trim();
    const recipientUid = activeConversation.otherUser?.uid;
    if (!recipientUid) return;

    setNewMessage('');

    try {
      // 1. Get Recipient Public Key
      const keyDoc = await getDocs(query(
        collection(db, 'user_public_keys'),
        where('__name__', '==', recipientUid)
      ));
      
      if (keyDoc.empty) {
        alert('Recipient has not initialized encryption keys yet. Cannot send encrypted message.');
        return;
      }

      const recipientPublicKey = keyDoc.docs[0].data().publicKey;

      // 2. Encrypt Content for both recipient and sender
      const myPublicKey = encryptionService.getLocalPublicKey(user.uid) || undefined;
      const dualEncrypted = await encryptionService.encryptForBoth(messageContent, recipientPublicKey, myPublicKey);

      const msgData: Record<string, any> = {
        senderId: user.uid,
        ciphertext: dualEncrypted.recipientPayload.ciphertext,
        nonce: dualEncrypted.recipientPayload.nonce,
        ephemeralPublicKey: dualEncrypted.recipientPayload.ephemeralPublicKey,
        content: '[End-to-End Encrypted]', // Non-plaintext placeholder
        timestamp: serverTimestamp()
      };

      if (dualEncrypted.senderPayload) {
        msgData.senderCiphertext = dualEncrypted.senderPayload.ciphertext;
        msgData.senderNonce = dualEncrypted.senderPayload.nonce;
        msgData.senderEphemeralPublicKey = dualEncrypted.senderPayload.ephemeralPublicKey;
      }

      await addDoc(collection(db, 'conversations', activeConversation.id, 'messages'), msgData);
      
      await updateDoc(doc(db, 'conversations', activeConversation.id), {
        lastMessage: '🔐 [Encrypted Message]',
        lastMessageAt: serverTimestamp()
      });

      // Create notification for recipient
      await addDoc(collection(db, 'notifications'), {
        type: 'message',
        fromUserId: user.uid,
        toUserId: recipientUid,
        read: false,
        timestamp: serverTimestamp()
      });
      
      scrollToBottom();
    } catch (error) {
      console.error('Error sending encrypted message:', error);
      alert('Encryption failed. Message was not sent.');
    }
  };

  const formatTime = (timestamp: any) => {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-center pt-24">
        <div className="w-20 h-20 bg-slate-900 rounded-3xl flex items-center justify-center text-slate-500 mb-6 border border-white/5">
          <MessageSquare size={40} />
        </div>
        <h1 className="text-2xl font-black text-white uppercase tracking-tight mb-2">Private Messages</h1>
        <p className="text-slate-400 max-w-sm mb-8 font-mono text-xs uppercase leading-relaxed">
          Sign in to your GR Studios account to securely communicate with artists and fans.
        </p>
        <Link to="/" className="px-8 py-3 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black uppercase tracking-wider rounded-xl transition-all shadow-[0_0_20px_rgba(34,211,238,0.3)]">
          Return Home
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white font-mono flex pt-12">
      <div className="max-w-7xl mx-auto w-full flex border-x border-white/5 h-[calc(100vh-3rem)]">
        
        {/* Sidebar: Conversations List */}
        <div className={`${showSidebar ? 'flex' : 'hidden'} md:flex flex-col w-full md:w-80 lg:w-96 border-r border-white/10 shrink-0 bg-slate-950/50 backdrop-blur-xl`}>
          <div className="p-4 border-b border-white/10 flex items-center justify-between">
            <h2 className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
              <MessageSquare size={16} className="text-cyan-400" /> Messages
            </h2>
            <button 
              onClick={() => setShowRecoveryModal(true)}
              className="p-1.5 hover:bg-white/5 rounded-lg text-slate-500 hover:text-cyan-400 transition-colors"
              title="E2EE Security Settings"
            >
              <Key size={16} />
            </button>
          </div>

          <div className="p-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={14} />
              <input 
                type="text" 
                placeholder="Search conversations..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-900 border border-white/10 rounded-xl pl-9 pr-4 py-2 text-xs focus:outline-none focus:border-cyan-500/50"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar">
            {loading ? (
              <div className="p-8 text-center text-slate-500 text-[10px] uppercase animate-pulse">Loading conversations...</div>
            ) : conversations.length === 0 ? (
              <div className="p-8 text-center space-y-4">
                <div className="w-12 h-12 bg-slate-900 rounded-2xl flex items-center justify-center text-slate-700 mx-auto">
                  <MessageSquare size={24} />
                </div>
                <p className="text-[10px] text-slate-500 uppercase leading-relaxed">No messages yet. Start a conversation from an artist's profile.</p>
              </div>
            ) : (
              conversations
                .filter(c => c.otherUser?.displayName.toLowerCase().includes(searchQuery.toLowerCase()))
                .map(conv => (
                <button
                  key={conv.id}
                  onClick={() => {
                    setActiveConversation(conv);
                    setShowSidebar(false);
                  }}
                  className={`w-full p-4 flex items-center gap-3 transition-colors text-left group ${
                    activeConversation?.id === conv.id ? 'bg-cyan-500/10 border-l-2 border-cyan-500' : 'hover:bg-white/5 border-l-2 border-transparent'
                  }`}
                >
                  <UserAvatar 
                    photoURL={conv.otherUser?.photoURL} 
                    displayName={conv.otherUser?.displayName} 
                    size={48} 
                    className="border border-white/10"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="text-xs font-bold text-white truncate group-hover:text-cyan-400 transition-colors">
                        {conv.otherUser?.displayName}
                      </span>
                      <span className="text-[9px] text-slate-500 uppercase">
                        {conv.lastMessageAt ? formatTime(conv.lastMessageAt) : ''}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400 truncate line-clamp-1">
                      {conv.lastMessage || 'No messages yet'}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Main Content: Active Chat */}
        <div className={`${!showSidebar ? 'flex' : 'hidden'} md:flex flex-col flex-1 bg-slate-950/30`}>
          {activeConversation ? (
            <>
              {/* Chat Header */}
              <div className="p-3 border-b border-white/10 flex items-center justify-between bg-slate-950/80 backdrop-blur-md sticky top-0 z-10">
                <div className="flex items-center gap-3">
                  <button 
                    onClick={() => setShowSidebar(true)}
                    className="md:hidden p-2 text-slate-400 hover:text-white"
                  >
                    <ArrowLeft size={20} />
                  </button>
                  <Link to={`/profile/${activeConversation.otherUser?.uid}`} className="flex items-center gap-3 group">
                    <UserAvatar 
                      photoURL={activeConversation.otherUser?.photoURL} 
                      displayName={activeConversation.otherUser?.displayName} 
                      size={36} 
                      className="border border-cyan-500/30"
                    />
                    <div>
                      <h3 className="text-xs font-bold text-white group-hover:text-cyan-400 transition-colors uppercase tracking-tight flex items-center gap-1.5">
                        {activeConversation.otherUser?.displayName}
                        <Shield size={10} className="text-cyan-500" />
                      </h3>
                      <p className="text-[9px] text-slate-500 uppercase tracking-widest flex items-center gap-1">
                        {activeConversation.otherUser?.username} 
                        <span className="text-[7px] bg-cyan-500/10 text-cyan-500 px-1 rounded-sm border border-cyan-500/20">E2EE ACTIVE</span>
                      </p>
                    </div>
                  </Link>
                </div>
                <div className="flex items-center gap-1">
                  <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 bg-slate-900 border border-white/5 rounded-full mr-2">
                    <Lock size={10} className="text-emerald-400" />
                    <span className="text-[8px] font-bold text-slate-400 uppercase tracking-tighter">SECURE CHANNEL</span>
                  </div>
                  <button className="p-2 text-slate-500 hover:text-white transition-colors">
                    <MoreVertical size={18} />
                  </button>
                </div>
              </div>

              {/* Messages Area */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                {messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-4 opacity-50">
                    <div className="w-16 h-16 bg-slate-900 rounded-full flex items-center justify-center text-slate-600">
                      <MessageSquare size={32} />
                    </div>
                    <p className="text-xs uppercase max-w-xs">Start of conversation with {activeConversation.otherUser?.displayName}. Say hello!</p>
                  </div>
                ) : (
                  messages.map((msg, idx) => {
                    const isMine = msg.senderId === user.uid;
                    const showAvatar = idx === 0 || messages[idx-1].senderId !== msg.senderId;
                    
                    return (
                      <div key={msg.id || idx} className={`flex items-end gap-2 ${isMine ? 'flex-row-reverse' : 'flex-row'}`}>
                        {!isMine && showAvatar && (
                          <UserAvatar 
                            photoURL={activeConversation.otherUser?.photoURL} 
                            displayName={activeConversation.otherUser?.displayName} 
                            size={28} 
                            className="shrink-0 mb-1"
                          />
                        )}
                        {!isMine && !showAvatar && <div className="w-7 h-7 shrink-0" />}
                        
                        <div className={`max-w-[75%] sm:max-w-[60%] space-y-1 ${isMine ? 'items-end' : 'items-start'}`}>
                          <div className={`px-4 py-2.5 rounded-2xl text-xs leading-relaxed shadow-lg ${
                            isMine 
                              ? 'bg-cyan-600 text-white rounded-br-none border border-cyan-400/30' 
                              : 'bg-slate-900 text-slate-200 rounded-bl-none border border-white/5'
                          } ${msg.decryptionError ? 'border-red-500/50 bg-red-950/20 text-red-200 italic' : ''}`}>
                            {msg.content}
                          </div>
                          <div className={`flex items-center gap-1.5 text-[8px] uppercase font-bold text-slate-500 ${isMine ? 'justify-end' : 'justify-start'}`}>
                            {msg.isEncrypted ? (
                              <Lock size={8} className="text-emerald-500/60" />
                            ) : (
                              <Unlock size={8} className="text-amber-500/60" />
                            )}
                            <Clock size={8} /> {formatTime(msg.timestamp)}
                            {isMine && <CheckCheck size={10} className="text-cyan-500/60" />}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Input */}
              <div className="p-4 bg-slate-950 border-t border-white/10">
                <form onSubmit={handleSendMessage} className="relative">
                  <textarea 
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                    placeholder={`Message ${activeConversation.otherUser?.displayName}...`}
                    className="w-full bg-slate-900 border border-white/10 rounded-2xl pl-4 pr-12 py-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500/50 resize-none min-h-[44px] max-h-32 transition-all"
                  />
                  <button 
                    type="submit"
                    disabled={!newMessage.trim()}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-xl bg-cyan-500 text-slate-950 flex items-center justify-center disabled:opacity-30 disabled:grayscale transition-all cursor-pointer"
                  >
                    <Send size={14} />
                  </button>
                </form>
                <p className="mt-2 text-[8px] text-slate-500 uppercase tracking-widest text-center">
                  Private end-to-end communication via GR Studios AI Secure Message Protocol
                </p>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center space-y-6 opacity-30">
              <div className="w-24 h-24 bg-slate-900 rounded-[2.5rem] flex items-center justify-center text-slate-700 border border-white/5 shadow-inner">
                <MessageSquare size={48} />
              </div>
              <div className="space-y-2">
                <h3 className="text-lg font-black uppercase tracking-tight text-white">Select a Conversation</h3>
                <p className="text-xs uppercase max-w-xs leading-relaxed">
                  Choose a contact from the sidebar or visit an artist's profile to start a new private message.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Security / Recovery Modal */}
        {showRecoveryModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-md">
            <div className="bg-slate-900 border border-white/10 w-full max-w-md rounded-3xl overflow-hidden shadow-2xl flex flex-col">
              <div className="p-6 border-b border-white/5 flex items-center justify-between bg-white/5">
                <div className="flex items-center gap-3">
                  <Shield size={24} className="text-cyan-500" />
                  <div>
                    <h3 className="text-sm font-black uppercase tracking-widest text-white">Security & Recovery</h3>
                    <p className="text-[9px] text-slate-500 uppercase tracking-tighter">End-to-End Encryption Keys</p>
                  </div>
                </div>
                <button onClick={() => setShowRecoveryModal(false)} className="text-slate-500 hover:text-white">
                  <ArrowLeft size={20} />
                </button>
              </div>

              <div className="p-6 space-y-6 overflow-y-auto max-h-[70vh]">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-emerald-400">
                    <Lock size={14} />
                    <h4 className="text-[10px] font-bold uppercase tracking-widest">Active Identity</h4>
                  </div>
                  <p className="text-[10px] text-slate-400 leading-relaxed">
                    Your messages are automatically encrypted on your device. Only you and the recipient can read them.
                    GR Studios AI does not have access to your private keys.
                  </p>
                </div>

                <div className="space-y-3 bg-black/30 p-4 rounded-2xl border border-white/5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-[10px] font-bold uppercase tracking-widest text-slate-300">Your Recovery Phrase</h4>
                    <button 
                      onClick={() => setShowPhrase(!showPhrase)}
                      className="text-[9px] font-bold text-cyan-500 hover:text-cyan-400 flex items-center gap-1"
                    >
                      {showPhrase ? <EyeOff size={12} /> : <Eye size={12} />}
                      {showPhrase ? 'HIDE' : 'SHOW'}
                    </button>
                  </div>
                  
                  {recoveryPhrase ? (
                    <div className="relative">
                      <div className={`p-4 bg-slate-950 border border-white/10 rounded-xl font-mono text-xs leading-loose break-words ${!showPhrase ? 'blur-sm select-none' : ''}`}>
                        {recoveryPhrase}
                      </div>
                      <button 
                        onClick={() => {
                          navigator.clipboard.writeText(recoveryPhrase);
                          alert('Recovery phrase copied to clipboard. Keep it safe!');
                        }}
                        className="absolute right-2 bottom-2 p-2 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-lg transition-colors"
                      >
                        <Copy size={14} />
                      </button>
                    </div>
                  ) : (
                    <div className="text-center py-4">
                      <p className="text-[9px] text-slate-500 mb-4 italic uppercase">No recovery phrase stored locally.</p>
                      <button 
                        onClick={handleGenerateNewRecovery}
                        className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-[10px] font-black uppercase tracking-widest text-cyan-500 transition-all"
                      >
                        Generate Recovery Phrase
                      </button>
                    </div>
                  )}

                  <div className="flex items-start gap-2 p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-200">
                    <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                    <p className="text-[8px] uppercase leading-relaxed font-bold">
                      Write this down! If you lose your device and this phrase, you will lose access to all your encrypted message history forever.
                    </p>
                  </div>
                </div>

                <div className="space-y-4 pt-4 border-t border-white/5">
                  <h4 className="text-[10px] font-bold uppercase tracking-widest text-slate-300">Import Identity</h4>
                  <p className="text-[10px] text-slate-400 leading-relaxed">
                    Signed in on a new device? Enter your recovery phrase below to restore your encryption identity.
                  </p>
                  <textarea 
                    value={importPhrase}
                    onChange={(e) => setImportPhrase(e.target.value)}
                    placeholder="Enter your 12 or 24 word recovery phrase..."
                    className="w-full bg-slate-950 border border-white/10 rounded-xl p-4 text-xs font-mono text-white placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 resize-none h-24"
                  />
                  <button 
                    onClick={handleImportKeys}
                    disabled={!importPhrase.trim()}
                    className="w-full py-3 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black uppercase tracking-wider rounded-xl transition-all disabled:opacity-50"
                  >
                    Import & Sync Key
                  </button>
                </div>
              </div>

              <div className="p-6 bg-white/5 border-t border-white/5 flex justify-center">
                <button 
                  onClick={() => setShowRecoveryModal(false)}
                  className="text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-white transition-colors"
                >
                  Close Settings
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
