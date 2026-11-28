import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where, or } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { memberApi, uploadMedia } from '../lib/memberApi';
import { Link } from 'react-router-dom';
const sections = { artist_catalog:'Tracks', albums:'Albums', playlists:'Playlists', movies:'Videos' };
type RecordData = Record<string, any>;
export function StudioWorkspace({basic=false}:{basic?:boolean}) {
 const { user, isAdmin, isArtistPro, isArtistVip } = useAuth();
 const [section,setSection]=useState<keyof typeof sections>('artist_catalog');
 const [records,setRecords]=useState<Record<string,RecordData[]>>({});
 const [editing,setEditing]=useState<RecordData|null>(null),[file,setFile]=useState<File|null>(null);
 const [coverFile,setCoverFile]=useState<File|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [quota,setQuota]=useState<RecordData|null>(null);
 useEffect(()=>{
  setRecords({});setEditing(null);if(!user)return;
  let live=true;
  const off=Object.keys(sections).map(name=>onSnapshot(query(collection(db,name),or(where('ownerUid','==',user.uid),where('userId','==',user.uid),where('artistId','==',user.uid))),snap=>{if(live)setRecords(p=>({...p,[name]:snap.docs.filter(d=>{const data=d.data();return data.contentType!=='reel'&&data.type!=='reel'&&(data.ownerUid||data.userId||data.artistId)===user.uid}).map(d=>({...d.data(),id:d.id}))}));},e=>setError(e.message)));
  memberApi('account').then(d=>{if(live)setQuota(d)}).catch(e=>setError(e.message));
  return()=>{live=false;off.forEach(f=>f())};
 },[user?.uid]);
 async function remove(record:RecordData){
  if(busy||!window.confirm(`Delete ${record.title||record.songTitle||record.name}? This removes this item across your website and apps. Albums and playlists keep their separate tracks. This does not delete your account.`))return;
  setBusy(true);setError('');try{await memberApi('records/delete',{collection:section,id:record.id,confirmed:true});setEditing(null);setNotice('Item deleted across your GR Music account.');setQuota(await memberApi('account'))}catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 async function save(e:React.FormEvent){
  e.preventDefault();if(!editing)return;setBusy(true);setError('');const pending:string[]=[];
  try {
   const upload=file?await uploadMedia(file,editing.id):null;if(upload)pending.push(upload.uploadId);
   const cover=coverFile?await uploadMedia(coverFile):null;if(cover)pending.push(cover.uploadId);
   await memberApi('records',{collection:section,record:editing,uploadId:upload?.uploadId,coverUploadId:cover?.uploadId});
   setNotice('Saved. Your profile and Android app use this same record.');setEditing(null);setFile(null);setCoverFile(null);setQuota(await memberApi('account'));
  }catch(e){await Promise.all(pending.map(uploadId=>memberApi('uploads/cancel',{uploadId}).catch(()=>{})));setError((e as Error).message)}finally{setBusy(false)}
 }
 if(!user)return <main className="pt-24 p-8 text-white">Sign in to open your studio.</main>;
 if(!basic&&!isAdmin&&!isArtistPro&&!isArtistVip)return <main className="pt-24 p-8 text-white"><h1>Artist Studio</h1><p>An active Artist subscription unlocks your studio and upload storage.</p><Link to="/membership" className="text-cyan-400">View membership</Link></main>;
 return <main className="pt-20 p-4 max-w-6xl mx-auto text-white space-y-5">
  <div className="flex justify-between"><h1 className="text-2xl font-bold">{basic?'Upload':'Your Studio'}</h1><span>{isAdmin?'Founder':isArtistVip?'Artist VIP':isArtistPro?'Artist Pro':'Free'}</span></div>
  <p className="text-slate-400">Only your tracks, albums, playlists, and videos appear here.</p>
  {quota&&<p className="text-sm text-slate-400">Tracks: {quota.tracksUsed} / {quota.trackLimit ?? 'Unlimited'} · Videos: {quota.videosUsed} / {quota.videoLimit ?? 'Unlimited'}{quota.fileBytes?` · Audio and video: up to ${(quota.fileBytes/1024**2).toFixed(0)} MB per file`:''}. Covers, profile pictures, and banners do not use upload slots.</p>}
  {basic&&isArtistPro&&<Link to="/artist-studio" className="text-cyan-300">Open your studio</Link>}
  <nav className="flex gap-3 flex-wrap">{Object.entries(sections).filter(([key])=>!basic||['artist_catalog','movies'].includes(key)).map(([key,label])=><button key={key} onClick={()=>{setSection(key as keyof typeof sections);setEditing(null);setFile(null);setCoverFile(null)}} className={`px-4 py-2 rounded ${section===key?'bg-cyan-700':'bg-slate-800'}`}>{label}</button>)}</nav>
  {error&&<p role="alert" className="text-red-300">{error}</p>}{notice&&<p role="status" className="text-cyan-300">{notice}</p>}
  <button className="bg-cyan-700 px-4 py-2 rounded" onClick={()=>{setEditing({title:'',description:'',genre:'',published:false,trackIds:[]});setFile(null);setCoverFile(null)}}>Add {section==='artist_catalog'?'track':section==='movies'?'video':section==='albums'?'album':'playlist'}</button>
  {editing&&<form onSubmit={save} className="grid gap-4 p-5 bg-slate-900 rounded-xl">
    <label>Title<input required maxLength={200} value={editing.title||editing.songTitle||editing.name||''} onChange={e=>setEditing({...editing,title:e.target.value})} className="block w-full p-3 bg-slate-800 rounded"/></label>
    <label>Description<textarea value={editing.description||''} maxLength={5000} onChange={e=>setEditing({...editing,description:e.target.value})} className="block w-full p-3 bg-slate-800 rounded"/></label>
    <label>Genre<input value={editing.genre||''} onChange={e=>setEditing({...editing,genre:e.target.value})} className="block w-full p-3 bg-slate-800 rounded"/></label>
    {(section==='artist_catalog'||section==='movies')?<>
      <label>{section==='movies'?'Video file':'Audio file'}<input type="file" accept={section==='movies'?'video/*':'audio/*'} required={!editing.id} onChange={e=>setFile(e.target.files?.[0]||null)} className="block mt-2"/></label>
      {section==='movies'&&editing.videoUrl&&<video controlsList="nodownload" src={editing.videoUrl} controls preload="metadata" className="w-full max-h-64 bg-black"/>}
      {section==='artist_catalog'&&<label>Album title (optional)<input value={editing.album||''} onChange={e=>setEditing({...editing,album:e.target.value})} className="block w-full p-3 bg-slate-800 rounded"/></label>}
    </>:<fieldset><legend>Choose tracks from your catalog</legend>{(records.artist_catalog||[]).map(track=><label key={track.id} className="flex gap-2 p-2"><input type="checkbox" checked={(editing.trackIds||editing.tracks?.map((t:RecordData)=>t.id)||[]).includes(track.id)} onChange={e=>{const ids=editing.trackIds||editing.tracks?.map((t:RecordData)=>t.id)||[];setEditing({...editing,trackIds:e.target.checked?[...ids,track.id]:ids.filter((id:string)=>id!==track.id)})}}/>{track.songTitle||track.title}</label>)}</fieldset>}
    {section!=='movies'&&<label>Cover image<input type="file" accept="image/*" onChange={e=>setCoverFile(e.target.files?.[0]||null)} className="block mt-2"/></label>}
    {section!=='movies'&&<label>Cover image URL (optional)<input type="url" value={editing.coverArtwork||editing.imageUrl||''} onChange={e=>setEditing({...editing,coverArtwork:e.target.value})} className="block w-full p-3 bg-slate-800 rounded"/></label>}
    <label className="flex gap-2"><input type="checkbox" checked={editing.published===true} onChange={e=>setEditing({...editing,published:e.target.checked})}/>Published</label>
    <div className="flex gap-3"><button disabled={busy} className="px-4 py-2 bg-cyan-700 rounded">{busy?'Saving…':'Save'}</button><button type="button" onClick={()=>setEditing(null)}>Cancel</button></div>
  </form>}
  <div className="grid gap-3">{(records[section]||[]).map(record=><article key={record.id} className="flex gap-4 items-center p-4 rounded bg-slate-900">
    {section==='movies'&&record.videoUrl&&<video controlsList="nodownload" src={record.videoUrl+'#t=0.1'} preload="metadata" muted className="w-32 aspect-video bg-black"/>}
    <div className="flex-1"><h2 className="font-semibold">{record.title||record.songTitle||record.name}</h2><p className="text-sm text-slate-400">{record.published?'Published':'Draft'}{record.tracks?` · ${record.tracks.length} tracks`:''}</p></div>
    <button disabled={busy} onClick={()=>{setEditing({...record,title:record.title||record.songTitle||record.name});setFile(null);setCoverFile(null)}} className="text-cyan-300">Edit</button><button disabled={busy} onClick={()=>void remove(record)} className="text-red-300">Delete</button>
  </article>)}{!(records[section]||[]).length&&<p className="text-slate-400">No {sections[section].toLowerCase()} yet.</p>}</div>
 </main>;
}

export default function ArtistStudio(){return <StudioWorkspace/>;}
