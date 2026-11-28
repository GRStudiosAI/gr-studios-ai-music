import { apiFetch } from "../../../packages/api-client/index.mjs";
import { useEffect,useState } from 'react';
import { addDoc,collection,doc,onSnapshot,query,where,serverTimestamp,updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
function Attachments({urls=[]}:{urls?:string[]}){
 const {user}=useAuth();const [error,setError]=useState('');
 return <>{urls.map((url,i)=><button key={i} className="block text-cyan-300 underline" onClick={async()=>{try{if(!user)return;let target=url;if(url.startsWith('music-attachment:')){const response=await apiFetch('/api/member/attachments/'+encodeURIComponent(url.slice(17)),{headers:{Authorization:'Bearer '+await user.getIdToken()}});const data=await response.json();if(!response.ok)throw new Error(data.error);target=data.url;}if(!target.startsWith('https://'))throw new Error('Invalid attachment.');window.open(target,'_blank','noopener,noreferrer');}catch(e){setError((e as Error).message)}}}>View attachment {i+1}</button>)}{error&&<span role="alert">{error}</span>}</>;
}
export default function SupportCenter(){
 const {user,isAdmin}=useAuth();const [tickets,setTickets]=useState<any[]>([]),[bugs,setBugs]=useState<any[]>([]),[messages,setMessages]=useState<any[]>([]);
 const [active,setActive]=useState<string|null>(null),[reply,setReply]=useState(''),[title,setTitle]=useState(''),[description,setDescription]=useState(''),[kind,setKind]=useState('support'),[error,setError]=useState('');
 useEffect(()=>{setTickets([]);setBugs([]);setActive(null);setMessages([]);if(!user)return;
  const a=onSnapshot(isAdmin?collection(db,'support_tickets'):query(collection(db,'support_tickets'),where('ownerUid','==',user.uid)),s=>setTickets(s.docs.map(d=>({...d.data(),id:d.id}))),e=>setError(e.message));
  const b=onSnapshot(isAdmin?collection(db,'bug_reports'):query(collection(db,'bug_reports'),where('reporterUid','==',user.uid)),s=>setBugs(s.docs.map(d=>({...d.data(),id:d.id}))),e=>setError(e.message));return()=>{a();b()};
 },[user?.uid,isAdmin]);
 useEffect(()=>{setMessages([]);if(!active)return;return onSnapshot(collection(db,'support_tickets',active,'messages'),s=>setMessages(s.docs.map(d=>({...d.data(),id:d.id})).sort((a:any,b:any)=>(a.timestamp?.toMillis?.()||0)-(b.timestamp?.toMillis?.()||0))),e=>setError(e.message));},[active]);
 async function submit(e:React.FormEvent){e.preventDefault();if(!user)return;try{
  if(kind==='bug')await addDoc(collection(db,'bug_reports'),{title,description,reporterUid:user.uid,reporterEmail:user.email,status:'Open',severity:'Medium',platform:'website',timestamp:serverTimestamp()});
  else{const ref=await addDoc(collection(db,'support_tickets'),{title,description,ownerUid:user.uid,userEmail:user.email,status:'Open',category:'General',timestamp:serverTimestamp(),participants:[user.uid,'support_team']});await addDoc(collection(ref,'messages'),{senderUid:user.uid,senderEmail:user.email,content:description,timestamp:serverTimestamp()});setActive(ref.id)}
  setTitle('');setDescription('');
 }catch(e){setError((e as Error).message)}}
 if(!user)return <main className="pt-24 p-8 text-white">Sign in to open support tickets or report a bug.</main>;
 return <main className="pt-20 p-5 max-w-4xl mx-auto text-white space-y-5"><h1 className="text-2xl font-bold">Support and bug reports</h1>{error&&<p role="alert" className="text-red-300">{error}</p>}
  <form onSubmit={submit} className="grid gap-3 bg-slate-900 p-4 rounded-xl"><select value={kind} onChange={e=>setKind(e.target.value)} className="p-3 bg-slate-800"><option value="support">Support ticket</option><option value="bug">Bug report</option></select><input aria-label="Subject" required maxLength={200} placeholder="Subject" value={title} onChange={e=>setTitle(e.target.value)} className="p-3 bg-slate-800 rounded"/><textarea aria-label="Description" required maxLength={10000} placeholder="Describe the problem" value={description} onChange={e=>setDescription(e.target.value)} className="p-3 bg-slate-800 rounded"/><button>Submit</button></form>
  <h2 className="font-bold">{isAdmin?'All support tickets':'Your support tickets'}</h2>{tickets.map(t=><button key={t.id} className="block w-full text-left p-4 bg-slate-900 rounded" onClick={()=>setActive(t.id)}>{t.title} · {t.status}</button>)}
  {active&&<section className="p-4 bg-slate-900 rounded space-y-3"><h2>{tickets.find(t=>t.id===active)?.title}</h2><Attachments urls={tickets.find(t=>t.id===active)?.attachmentUrls}/>{messages.map(m=><p key={m.id} className="p-3 bg-slate-800 rounded"><strong>{m.senderUid===user.uid?'You':'Support'}</strong><br/>{m.content}<Attachments urls={m.attachmentUrls}/></p>)}
   <form className="flex gap-2" onSubmit={e=>{e.preventDefault();void addDoc(collection(db,'support_tickets',active,'messages'),{senderUid:user.uid,senderEmail:user.email,content:reply.trim(),timestamp:serverTimestamp()}).then(()=>setReply('')).catch(e=>setError(e.message))}}><input required maxLength={10000} aria-label="Reply" value={reply} onChange={e=>setReply(e.target.value)} className="flex-1 p-3 bg-slate-800 rounded"/><button>Reply</button></form>
   {isAdmin&&<button onClick={()=>void updateDoc(doc(db,'support_tickets',active),{status:'Resolved'}).catch(e=>setError(e.message))}>Mark resolved</button>}
  </section>}
  <h2 className="font-bold">{isAdmin?'All bug reports':'Your bug reports'}</h2>{bugs.map(b=><article key={b.id} className="bg-slate-900 p-4 rounded"><h3>{b.title} · {b.status}</h3><p>{b.description}</p><Attachments urls={b.attachmentUrls}/>{isAdmin&&<button onClick={()=>void updateDoc(doc(db,'bug_reports',b.id),{status:'Resolved'}).catch(e=>setError(e.message))}>Mark resolved</button>}</article>)}
 </main>;
}
