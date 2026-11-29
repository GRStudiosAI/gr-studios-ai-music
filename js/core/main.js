import {el,link,button,action,notice} from './dom.js';
import {mountRouter,render,navigate} from './router.js';
import {mountPlayer} from '../player/view.js';
import {initAuth,currentUser,authEvents,logout} from '../authentication/auth.js';
const menu=document.getElementById('menu'),account=document.getElementById('account');
document.getElementById('menu-button').addEventListener('click',()=>{menu.hidden=!menu.hidden;document.getElementById('menu-button').setAttribute('aria-expanded',!menu.hidden);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){menu.hidden=true;document.getElementById('menu-button').setAttribute('aria-expanded','false');}});
function accountView(){const user=currentUser();account.replaceChildren(...(user?[link(user.displayName||'Your account','/profile'),button('Sign out',action(async()=>{await logout();navigate('/');}))]:[link('Sign in','/sign-in',{class:'button'})]));}
accountView();authEvents.addEventListener('change',()=>{accountView();render();});
mountPlayer();mountRouter();initAuth();
window.addEventListener('online',()=>notice('Connection restored.'));
window.addEventListener('offline',()=>notice('You are offline. Downloaded files remain on your device; streaming and account services need a connection.'));
window.addEventListener('unhandledrejection',event=>{event.preventDefault();notice('A service request failed. Please retry.',true);});
let installPrompt;
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;const button=document.getElementById('install');button.hidden=false;});
document.getElementById('install').addEventListener('click',async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null;document.getElementById('install').hidden=true;}});
