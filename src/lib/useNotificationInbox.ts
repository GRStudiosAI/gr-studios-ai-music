import { useEffect,useState } from 'react';
import { collection,doc,onSnapshot,query,where,setDoc,writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import { useAuth } from '../contexts/AuthContext';
export function useNotificationInbox(){
 const {user}=useAuth();const [personal,setPersonal]=useState<any[]>([]),[patches,setPatches]=useState<any[]>([]),[preferences,setPreferences]=useState<any>({});
 useEffect(()=>{setPersonal([]);setPatches([]);setPreferences({});if(!user)return;let live=true;
  const a=onSnapshot(query(collection(db,'notifications'),where('recipientUid','==',user.uid)),s=>{if(live)setPersonal(s.docs.map(d=>({...d.data(),id:d.id})))},console.error);
  const b=onSnapshot(collection(db,'system_notifications'),s=>{if(live)setPatches(s.docs.map(d=>({...d.data(),id:d.id,system:true})))},console.error);
  const c=onSnapshot(doc(db,'users',user.uid,'preferences','account'),d=>{if(live)setPreferences(d.data()||{})},console.error);
  return()=>{live=false;a();b();c()};
 },[user?.uid]);
 const readPatchIds:string[]=preferences.readPatchIds||[];
 const items=[...personal,...(preferences.patchNotifications===false?[]:patches)].sort((a,b)=>(b.timestamp?.toMillis?.()||0)-(a.timestamp?.toMillis?.()||0));
 async function mark(ids:string[]){if(!user)return;const batch=writeBatch(db);for(const n of personal.filter(n=>ids.includes(n.id)))batch.update(doc(db,'notifications',n.id),{isRead:true,read:true});await batch.commit();const read=[...new Set([...readPatchIds,...patches.filter(n=>ids.includes(n.id)).map(n=>n.id)])];await setDoc(doc(db,'users',user.uid,'preferences','account'),{readPatchIds:read},{merge:true})}
 const isRead=(item:any)=>item.system?readPatchIds.includes(item.id):item.isRead===true;
 return {items,isRead,markAll:()=>void mark(items.map(n=>n.id)).catch(console.error),markOne:(id:string)=>void mark([id]).catch(console.error),unreadCount:items.filter(n=>!isRead(n)).length};
}
