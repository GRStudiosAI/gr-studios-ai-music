import {useEffect,useState,useCallback} from 'react';
import {collection,doc,onSnapshot,query,where} from 'firebase/firestore';
import {auth,db} from './firebase';
import {useAuth} from '../contexts/AuthContext';
import {memberApi} from './memberApi';
export function useDownloadSummary(){const {user}=useAuth();const [summary,setSummary]=useState<any>(null),[error,setError]=useState('');
 const refresh=useCallback(async()=>{if(!user)return;try{const data=await memberApi('download-account');if(auth.currentUser?.uid===user.uid)setSummary(data);}catch(e){setError((e as Error).message)}},[user?.uid]);
 useEffect(()=>{setSummary(null);if(!user)return;const update=()=>{void refresh()};const a=onSnapshot(doc(db,'download_wallets',user.uid),update,console.error),b=onSnapshot(doc(db,'user_subscriptions',user.uid),update,console.error),c=onSnapshot(query(collection(db,'download_usage'),where('uid','==',user.uid)),update,console.error);void refresh();return()=>{a();b();c()};},[user?.uid,refresh]);
 return {summary,error,refresh};}
