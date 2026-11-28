import { useNotificationInbox } from '../lib/useNotificationInbox';
import { useEffect,useState } from 'react';
import { collection,doc,onSnapshot,query,where,updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { memberApi } from '../lib/memberApi';
import { Link } from 'react-router-dom';
export default function NotificationsPage(){
 const {user,isAdmin}=useAuth(); const inbox=useNotificationInbox();const [error,setError]=useState(''),[patch,setPatch]=useState('');
 if(!user)return <main className="pt-24 p-8 text-white">Sign in to view notifications.</main>;
 const all=inbox.items;
 return <main className="pt-20 p-5 max-w-3xl mx-auto text-white space-y-4"><h1 className="text-2xl font-bold">Notifications</h1>{error&&<p role="alert">{error}</p>}
  {isAdmin&&<form onSubmit={e=>{e.preventDefault();void memberApi('patches',{message:patch}).then(()=>setPatch('')).catch(e=>setError(e.message))}} className="flex gap-2"><input required maxLength={5000} aria-label="Patch notes" placeholder="Publish patch notes" value={patch} onChange={e=>setPatch(e.target.value)} className="flex-1 bg-slate-800 p-3 rounded"/><button>Publish</button></form>}
  {all.map(item=><article key={item.id} className="p-4 rounded-xl bg-slate-900 space-y-2"><p>{item.message||'New activity'}</p><small>{item.timestamp?.toDate?.().toLocaleString()||''}</small>
   {item.destinationRoute&&<Link className="block text-cyan-300" to={item.destinationRoute}>View</Link>}
   {!inbox.isRead(item)&&<button className="text-cyan-300" onClick={()=>inbox.markOne(item.id)}>Mark as read</button>}
  </article>)}{!all.length&&<p className="text-slate-400">No notifications yet.</p>}
 </main>;
}
