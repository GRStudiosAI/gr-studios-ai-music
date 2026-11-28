import {FeedReel,FeedImage} from '../components/FeedMedia';
import { Send, Video, ImagePlus, ThumbsUp, LoaderCircle } from 'lucide-react';
import { useEffect,useState } from 'react';

import { collection,doc,onSnapshot,setDoc,serverTimestamp,query,where,orderBy,limit } from 'firebase/firestore';

import { db } from '../lib/firebase';

import { useAuth } from '../contexts/AuthContext';

import { useUserProfile } from '../contexts/UserProfileContext';

import { uploadMedia } from '../lib/memberApi';

import { resolveMediaUrl } from '../lib/mediaUtils';

import { memberApi } from '../lib/memberApi';

import UserAvatar from '../components/UserAvatar';

import { Link } from 'react-router-dom';

export function Post({post}:{post:any}){

 const {user}=useAuth();const {resolveAuthor}=useUserProfile();const [comments,setComments]=useState<any[]>([]),[reactions,setReactions]=useState<any[]>([]),[reply,setReply]=useState(''),[error,setError]=useState('');

 const author=resolveAuthor(post.authorUid,post.authorDisplayName,post.authorUsername,post.authorPhotoUrl);

 useEffect(()=>{const a=onSnapshot(collection(db,'posts',post.id,'comments'),s=>setComments(s.docs.map(d=>({...d.data(),id:d.id}))),e=>setError(e.message));const b=onSnapshot(collection(db,'posts',post.id,'reactions'),s=>setReactions(s.docs.map(d=>({...d.data(),id:d.id}))),e=>setError(e.message));return()=>{a();b()};},[post.id]);

 const mine=reactions.find(r=>r.id===user?.uid);

 return <article className="bg-slate-900 p-5 rounded-xl space-y-4"><Link to={'/profile/'+post.authorUid} className="flex gap-3 items-center"><UserAvatar photoURL={author.photoURL} displayName={author.displayName} size={40}/><span>{author.displayName}<small className="block text-slate-400">{author.username}</small></span></Link><p className="whitespace-pre-wrap break-words">{post.content}</p>

  {post.videoUrl&&<FeedReel url={post.videoUrl}/>}
  {post.mediaUrls?.filter((url:unknown)=>typeof url==='string'&&url.trim()).map((url:string)=><FeedImage key={url} url={url}/>)}

  <button onClick={()=>{if(user)void memberApi('activity',{action:mine?'unlike':'like',postId:post.id,emoji:'👍'}).catch(e=>setError(e.message))}} aria-label={mine?'Remove like':'Like post'} aria-pressed={Boolean(mine)} className={`inline-flex items-center gap-2 p-2 rounded ${mine?'text-cyan-300 bg-cyan-400/10':'text-slate-400'}`}><ThumbsUp size={20} fill={mine?'currentColor':'none'}/><span>{reactions.length}</span></button>

  {comments.sort((a,b)=>(a.createdAt?.toMillis?.()||0)-(b.createdAt?.toMillis?.()||0)).map(c=><p key={c.id} className="p-3 bg-slate-800 rounded"><strong>{resolveAuthor(c.authorUid,c.authorDisplayName,'','').displayName}</strong> {c.content}</p>)}

  {user&&<form className="flex gap-2" onSubmit={e=>{e.preventDefault();void memberApi('comments',{postId:post.id,content:reply.trim()}).then(()=>setReply('')).catch(e=>setError(e.message))}}><input required maxLength={1000} aria-label="Comment" placeholder="Write a comment" value={reply} onChange={e=>setReply(e.target.value)} className="flex-1 min-w-0 p-2 bg-slate-800 rounded"/><button aria-label="Send comment" title="Send comment" className="p-3 text-cyan-300"><Send size={20}/></button></form>}

  {error&&<p role="alert" className="text-red-300">{error}</p>}

 </article>;

}

export default function Feed({ownerUid,reelsOnly=false}:{ownerUid?:string;reelsOnly?:boolean}={}){

 const {user}=useAuth();const {resolveAuthor}=useUserProfile();const [posts,setPosts]=useState<any[]>([]),[text,setText]=useState(''),[error,setError]=useState('');

 const [followed,setFollowed]=useState<Set<string>>(new Set()),[video,setVideo]=useState<File|null>(null),[busy,setBusy]=useState(false),[photos,setPhotos]=useState<File[]>([]);

 useEffect(()=>{if(!user){setFollowed(new Set());return}return onSnapshot(query(collection(db,'follows'),where('actorUid','==',user.uid)),s=>setFollowed(new Set(s.docs.map(d=>d.data().targetUid))),e=>setError(e.message))},[user?.uid]);

 useEffect(()=>onSnapshot(ownerUid?query(collection(db,'posts'),where('authorUid','==',ownerUid),limit(100)):query(collection(db,'posts'),orderBy('createdAt','desc'),limit(100)),s=>setPosts(s.docs.map(d=>({...d.data(),id:d.id})).sort((a:any,b:any)=>(b.createdAt?.toMillis?.()||0)-(a.createdAt?.toMillis?.()||0))),e=>setError(e.message)),[ownerUid]);

 const filtered=posts.filter(p=>!reelsOnly||p.type==='reel');

 const primary=filtered.filter(p=>p.authorUid===user?.uid||followed.has(p.authorUid)),discovery=filtered.filter(p=>p.authorUid!==user?.uid&&!followed.has(p.authorUid));

 const visible=ownerUid||!user?filtered:primary.length?primary.flatMap((p,i)=>[p,...(i%4===3&&discovery[Math.floor(i/4)]?[discovery[Math.floor(i/4)]]:[])]):discovery.slice(0,20);

 async function publish(e:React.FormEvent){e.preventDefault();if(!user||busy||ownerUid&&ownerUid!==user.uid)return;if(!text.trim()&&!video&&!photos.length)return;setBusy(true);setError('');try{

  const author=resolveAuthor(user.uid,user.displayName||'Member','','');let videoUrl='';let videoId='';

  if(video){const upload=await uploadMedia(video,undefined,'reel');const record=await memberApi('records',{collection:'reels',uploadId:upload.uploadId,record:{title:text.trim().slice(0,200)||'Reel',published:true}});videoUrl=record.record.videoUrl;videoId=record.record.id;}

  const mediaUrls:string[]=[];for(const photo of photos){if(!photo.type.startsWith('image/')||photo.size>10*1024*1024)throw new Error('Choose photos smaller than 10 MB.');const dataBase64=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(new Error('Photo could not be read.'));reader.readAsDataURL(photo)});const image=await memberApi('images',{purpose:'post',mimeType:photo.type,dataBase64});mediaUrls.push(image.publicUrl)}
  const ref=doc(collection(db,'posts'));await setDoc(ref,{postId:ref.id,authorUid:user.uid,authorDisplayName:author.displayName,authorUsername:author.username,authorPhotoUrl:author.photoURL,content:text.trim(),type:video?'reel':'post',...(video?{videoUrl,videoId}:{}),mediaUrls,commentCount:0,reactionCounts:{},createdAt:serverTimestamp()});setText('');setVideo(null);setPhotos([]);

 }catch(e){setError((e as Error).message)}finally{setBusy(false)}}



 return <main className="pt-6 p-4 max-w-3xl mx-auto text-white space-y-5">{user&&(!ownerUid||ownerUid===user.uid)&&<form onSubmit={publish} className="p-4 rounded-xl bg-slate-900 grid gap-3"><textarea maxLength={2000} aria-label="New post" placeholder="What’s on your mind?" value={text} onChange={e=>setText(e.target.value)} className="p-3 rounded bg-slate-800"/><div className="flex items-center justify-end gap-3"><label title="Add photos" className="p-3 text-cyan-300 cursor-pointer"><ImagePlus size={22}/><input className="sr-only" type="file" aria-label="Add photos" accept="image/*" multiple disabled={busy} onChange={e=>setPhotos(Array.from(e.target.files||[]).slice(0,4))}/></label><label className="p-3 text-cyan-300 rounded-lg cursor-pointer hover:bg-slate-800 focus-within:ring-2 focus-within:ring-cyan-400" title="Upload Reel"><Video size={22} aria-hidden="true"/><span className="sr-only">Upload Reel</span><input type="file" aria-label="Upload Reel" accept="video/*" disabled={busy} onChange={e=>setVideo(e.target.files?.[0]||null)} className="sr-only"/></label><button aria-label="Publish post" title="Publish post" className="p-3 rounded-full bg-cyan-400 text-slate-950 disabled:opacity-40" disabled={busy||!text.trim()&&!video&&!photos.length}>{busy?<LoaderCircle size={22} className="animate-spin"/>:<Send size={22}/>}</button></div>{photos.map(photo=><p key={photo.name} className="text-sm text-slate-400">{photo.name}</p>)}{video&&<p className="text-sm text-slate-400 text-right">{video.name}</p>}</form>}{error&&<p role="alert">{error}</p>}{visible.map(p=><div key={p.id} className="space-y-2">{!ownerUid&&user&&p.authorUid!==user.uid&&!followed.has(p.authorUid)&&<div className="flex justify-between text-sm text-slate-400"><span>Discover someone new</span></div>}<Post post={p}/></div>)}{!visible.length&&<p className="text-slate-400">{reelsOnly?'No reels yet.':'No posts yet.'}</p>}</main>;

}

