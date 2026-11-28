import { memberApi } from '../lib/memberApi';
import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, query, where, setDoc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import UserAvatar from '../components/UserAvatar';
import { useSearchParams } from 'react-router-dom';

type RecordData = Record<string, any>;
export default function MessagesPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [people, setPeople] = useState<RecordData[]>([]);
  const [chats, setChats] = useState<RecordData[]>([]);
  const [messages, setMessages] = useState<RecordData[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  useEffect(() => {
    setPeople([]); setChats([]); setMessages([]); setActive(null); setText(''); setError('');
    if (!user) return;
    let live = true;
    const fail = (e: Error) => { if (live) setError(e.message); };
    const offPeople = onSnapshot(collection(db, 'public_profiles'), snap => {
      if (live) setPeople(snap.docs.map(d => ({ ...d.data(), uid: d.id })));
    }, fail);
    const offChats = onSnapshot(query(collection(db, 'direct_conversations'), where('participants', 'array-contains', user.uid)), snap => {
      if (live) setChats(snap.docs.map(d => ({ ...d.data(), id: d.id })).sort((a: RecordData, b: RecordData) =>
        (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0)));
    }, fail);
    return () => { live = false; offPeople(); offChats(); };
  }, [user?.uid]);
  useEffect(() => {
    setMessages([]);
    if (!user || !active) return;
    return onSnapshot(collection(db, 'direct_conversations', active, 'messages'), snap => {
      setMessages(snap.docs.map(d => ({ ...d.data(), id: d.id })).sort((a: RecordData, b: RecordData) =>
        (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0)));
    }, e => setError(e.message));
  }, [user?.uid, active]);
  async function openChat(uid: string) {
    if (!user || uid === user.uid) return;
    try {
      const { conversationId: id } = await memberApi('conversations', { targetUid: uid });
      setActive(id); setError('');
    } catch (e) { setError((e as Error).message); }
  }
  useEffect(() => {
    const uid = params.get('userId');
    if (user && uid) { setParams({}, { replace: true }); void openChat(uid); }
  }, [user?.uid, params]);
  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !active || !text.trim() || sending) return;
    const content = text.trim();
    setSending(true); setError('');
    try {
      await memberApi('messages', { conversationId: active, content }); setText('');
    } catch (e) { setError((e as Error).message); }
    finally { setSending(false); }
  }
  const chat = chats.find(c => c.id === active);
  const otherUid = chat?.participants?.find((id: string) => id !== user?.uid);
  const other = people.find(p => p.uid === otherUid);
  const name = other?.displayName || chat?.participantNames?.[otherUid] || 'Member';
  if (!user) return <main className="pt-24 p-8 text-white">Sign in to view your messages.</main>;
  return <main className="pt-20 px-4 pb-8 text-white max-w-6xl mx-auto">
    <div className="flex justify-between gap-4 mb-4"><h1 className="text-2xl font-bold">Messages</h1>
</div>
    <>
      <p className="text-sm text-slate-400 mb-4">These conversations sync with the Android app. Only conversation members can access them.</p>
      {error && <p role="alert" className="text-red-300 p-3">{error}</p>}
      <div className="grid md:grid-cols-[300px_1fr] border border-white/10 rounded-xl min-h-[65vh] overflow-hidden">
        <aside className="p-4 bg-slate-950 space-y-3">
          <h2 className="font-semibold">Chats</h2>
          {chats.map(c => { const uid = c.participants.find((id: string) => id !== user.uid); const p = people.find(p => p.uid === uid);
            return <button key={c.id} onClick={() => setActive(c.id)} className="block w-full text-left p-3 rounded bg-slate-900">
              {p?.displayName || c.participantNames?.[uid] || 'Member'}<span className="block truncate text-xs text-slate-400">{c.lastMessage}</span></button>; })}
          <h2 className="font-semibold pt-4">Find people</h2>
          <input aria-label="Find people" placeholder="Name or username" value={search} onChange={e => setSearch(e.target.value)} className="w-full p-2 rounded bg-slate-900" />
          {people.filter(p => p.uid !== user.uid && `${p.displayName} ${p.username}`.toLowerCase().includes(search.toLowerCase())).map(p =>
            <button key={p.uid} onClick={() => void openChat(p.uid)} className="flex items-center gap-2 w-full p-2 text-left">
              <UserAvatar photoURL={p.photoURL} displayName={p.displayName} size={32} /><span>{p.displayName}<small className="block text-slate-400">{p.username}</small></span></button>)}
        </aside>
        <section className="flex flex-col p-4 bg-slate-900/60">
          {active ? <><h2 className="font-bold border-b border-white/10 pb-3">{name}</h2>
            <div className="flex-1 overflow-auto max-h-[60vh] py-4 space-y-3" aria-live="polite">{messages.map(m =>
              <div key={m.id} className={`p-3 rounded-xl max-w-[85%] whitespace-pre-wrap break-words ${m.senderUid === user.uid ? 'ml-auto bg-cyan-800' : 'bg-slate-800'}`}>{m.content}</div>)}</div>
            <form onSubmit={send} className="flex gap-2"><input aria-label="Message" maxLength={2000} value={text} onChange={e => setText(e.target.value)} className="flex-1 min-w-0 p-3 rounded bg-slate-800" placeholder="Write a message" />
              <button disabled={sending || !text.trim()} className="px-4 rounded bg-cyan-700 disabled:opacity-50">{sending ? 'Sending…' : 'Send'}</button></form></>
            : <p className="m-auto text-slate-400">Choose a chat or a member to start a conversation.</p>}
        </section>
      </div></>
  </main>;
}
