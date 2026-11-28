import { apiFetch } from "../../../packages/api-client/index.mjs";
import {isVideoRecord} from '../lib/catalogUtils';
import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {useAuth} from '../contexts/AuthContext';
import {useDownloadSummary} from '../lib/useDownloadSummary';
import {memberApi} from '../lib/memberApi';
export default function DownloadsPage(){
 const {user}=useAuth();const {summary,error:summaryError,refresh}=useDownloadSummary();const [items,setItems]=useState<any[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState<string|null>(null),[notice,setNotice]=useState('');const pending=useRef<Record<string,string>>({});
 useEffect(()=>{let live=true;apiFetch('/api/sync/catalog').then(r=>{if(!r.ok)throw new Error('Downloads could not be loaded.');return r.json()}).then(music=>{if(live)setItems((music.tracks||[]).filter((t:any)=>!isVideoRecord(t)&&!t.isVideo).map((t:any)=>({...t,collection:'artist_catalog'})));}).catch(e=>setError(e.message));return()=>{live=false;pending.current={}}},[user?.uid]);
 async function download(item:any){if(!summary||!user||item.collection!=='artist_catalog'||item.isVideo||item.videoUrl)return;const key=item.collection+':'+item.id;setBusy(key);setError('');
  try{const useCredits=!summary.founder&&summary.includedRemaining===0;const requestId=pending.current[key]||(pending.current[key]=crypto.randomUUID());const result=await memberApi(`downloads/${item.collection}/${encodeURIComponent(item.id)}?requestId=${requestId}&useCredits=${useCredits}`);
   const response=await apiFetch(result.url);if(!response.ok)throw new Error('File could not be downloaded. Retry this download without an additional charge.');const blob=await response.blob(),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=(item.songTitle||item.title||'download')+('.'+(new URL(result.url,window.location.origin).pathname.split('.').pop()||'mp3'));link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);delete pending.current[key];setNotice(result.creditsSpent?`Downloaded using ${result.creditsSpent} credits.`:'Download started.');
  }catch(e){setError((e as Error).message)}finally{setBusy(null);void refresh()}
 }
 if(!user)return <main className="pt-24 p-8 text-white">Sign in to manage downloads and credits. <Link to="/sign-in" className="text-cyan-300">Sign in</Link></main>;
 return <main className="pt-20 p-5 max-w-4xl mx-auto text-white space-y-5"><h1 className="text-2xl font-bold">Downloads</h1>
  {summary&&<section className="bg-slate-900 p-4 rounded space-y-2">{summary.founder?<p>Founder access</p>:<><p>Included monthly downloads remaining: {summary.includedRemaining} / {summary.includedLimit}</p><p>Credit balance: {summary.creditBalance.toLocaleString()}</p><Link to="/membership" className="text-cyan-300">Add the $15/month download subscription or buy credits</Link><p className="text-sm text-slate-400">Tracks: 160 credits. Videos cannot be downloaded. Artist Pro and Artist VIP do not include downloads.</p></>}</section>}
  {(error||summaryError)&&<p role="alert" className="text-red-300">{error||summaryError}</p>}{notice&&<p role="status" className="text-cyan-300">{notice}</p>}
  {items.map(item=>{const key=item.collection+':'+item.id,cost=160,useCredits=summary&&!summary.founder&&summary.includedRemaining===0,can=summary&&(summary.founder||summary.includedRemaining>0||summary.creditBalance>=cost);return <article key={key} className="flex gap-4 items-center p-4 rounded bg-slate-900">{(item.coverArtwork||item.imageUrl||item.coverUrl)&&<img src={item.coverArtwork||item.imageUrl||item.coverUrl} alt="" className="w-16 h-16 rounded object-cover" loading="lazy"/>}<div className="flex-1"><h2>{item.songTitle||item.title}</h2><small className="text-slate-400">{item.artistName||item.artist||'Track'}</small></div><button disabled={!can||busy!==null} onClick={()=>void download(item)} className="px-4 py-2 rounded bg-cyan-700 disabled:opacity-40">{busy===key?'Downloading…':useCredits?`Download · ${cost} credits`:'Download'}</button></article>})}
 </main>;
}
