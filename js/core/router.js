import {el,link} from './dom.js';
const aliases={'/zphris':'/profile','/music/artist':'/profile','/music':'/profile','/account':'/settings','/account/security':'/settings','/admin':'/artist-studio','/admin/mailbox':'/artist-studio','/mailbox':'/artist-studio','/music/studio':'/artist-studio','/music/artist/admin':'/artist-studio','/music/admin':'/artist-studio','/music/upload':'/upload','/legal':'/terms','/legal/terms':'/terms','/legal/privacy':'/privacy','/legal/refund':'/refund','/legal/copyright-info':'/copyright','/legal/community':'/aup'};
let cleanup=()=>{},navigation=0;
export function navigate(href,replace=false){const url=new URL(href,location.href);if(url.origin!==location.origin){location.assign(url.href);return;}history[replace?'replaceState':'pushState']({},'',url.pathname+url.search+url.hash);render();}
export async function render(){
  const id=++navigation;cleanup();cleanup=()=>{};const host=document.getElementById('page'),controller=new AbortController();cleanup=()=>controller.abort();
  let path=location.pathname.replace(/\/$/,'')||'/';if(aliases[path]){history.replaceState({},'',aliases[path]+location.search+location.hash);path=aliases[path];}
  host.setAttribute('aria-busy','true');host.replaceChildren(el('p',{class:'loading',role:'status'},'Loading…'));
  const context={host,path,query:new URLSearchParams(location.search),signal:controller.signal,onCleanup(fn){const previous=cleanup;cleanup=()=>{previous();fn();};},current:()=>id===navigation};
  try {
    let module;
    if(path==='/'||path==='/search'||/^\/(tracks?|albums?|playlists?|videos?|movies)(\/|$)/.test(path)||/^\/music\/(track|album|playlist|video)\//.test(path))module=await import('../pages/catalog.js');
    else if(/^\/(profile|artists)(\/|$)/.test(path))module=await import('../pages/profile.js');
    else if(['/feed','/library','/messages','/notifications'].includes(path))module=await import('../pages/community.js');
    else if(['/settings','/sign-in','/watch','/membership','/downloads','/mobile-apps','/founder/apps'].includes(path)||path.includes('/auth/'))module=await import('../pages/account.js');
    else if(['/artist-studio','/upload'].includes(path))module=await import('../pages/studio.js');
    else if(['/support','/fan-support'].includes(path))module=await import('../pages/support.js');
    else module=await import('../pages/information.js');
    if(!context.current())return;host.replaceChildren();await module.render(context);
  }catch {if(context.current())host.replaceChildren(el('section',{class:'panel stack'},el('h1',{},'Connection required'),el('p',{},'This section needs the existing Music backend or Firebase connection. Its public connection settings have not been supplied, or the service is unavailable.'),link('Try again',location.pathname+location.search),link('Back to Music','/')));}
  finally{if(context.current()){host.removeAttribute('aria-busy');document.querySelectorAll('nav a').forEach(a=>{if(a.pathname===path)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});host.focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'});if(location.hash){try{document.querySelector(location.hash)?.scrollIntoView();}catch{}}}}
}
export function mountRouter(){document.addEventListener('click',event=>{const a=event.target.closest('a[href]');if(!a||event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||a.target||a.hasAttribute('download'))return;const url=new URL(a.href,location.href);if(url.origin===location.origin&&!/\.(apk|png|jpg|svg|pdf|txt|ico|json|webp|mp3|mp4)$/i.test(url.pathname)&&!url.pathname.startsWith('/api/')){event.preventDefault();navigate(url.pathname+url.search+url.hash);}});window.addEventListener('popstate',render);render();}
