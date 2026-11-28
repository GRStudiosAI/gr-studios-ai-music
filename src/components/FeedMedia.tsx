import {useEffect,useRef,useState} from 'react';
import {resolveMediaUrl} from '../lib/mediaUtils';
export function FeedReel({url}:{url:string}){
 const ref=useRef<HTMLVideoElement>(null);const [error,setError]=useState(false);
 useEffect(()=>{const video=ref.current;if(!video)return;let visible=false;
 const stopOther=(event:Event)=>{if((event as CustomEvent).detail!==video)video.pause()};
 const update=()=>{if(visible&&!document.hidden){document.dispatchEvent(new CustomEvent('gr-feed-reel-play',{detail:video}));void video.play().catch(()=>{});}else video.pause()};
 const observer=new IntersectionObserver(entries=>{visible=entries[0].intersectionRatio>.6;update()},{threshold:[0,.6,1]});observer.observe(video);document.addEventListener('visibilitychange',update);document.addEventListener('gr-feed-reel-play',stopOther);
 return()=>{observer.disconnect();document.removeEventListener('visibilitychange',update);document.removeEventListener('gr-feed-reel-play',stopOther);video.pause();video.removeAttribute('src');video.load()};},[url]);
 return <div>{error&&<p role="alert">Reel could not load. Check your connection.</p>}<video ref={ref} muted loop controls playsInline controlsList="nodownload" preload="metadata" onError={()=>setError(true)} className="w-full max-h-[70vh] rounded bg-black" src={resolveMediaUrl(url,'video')||undefined}/></div>
}
export function FeedImage({url}:{url:string}){const [error,setError]=useState(false);const resolved=resolveMediaUrl(url,'image','account');let src=resolved;try{if(resolved&&new URL(resolved,window.location.origin).hostname.endsWith('grstudios.shop'))src='/api/media-proxy?url='+encodeURIComponent(resolved)}catch{}return error?<p role="status">This photo could not load.</p>:<img src={src||undefined} onError={()=>setError(true)} loading="lazy" className="w-full max-h-[32rem] object-contain rounded bg-slate-950" alt="Post attachment"/>}
