import {el,button,link,field,form,panel,action,notice,safeUrl,safeReturn} from '../core/dom.js';
import {currentUser,google,emailLogin,register,resetPassword,verifyEmail,logout,completeCallback} from '../authentication/auth.js';
import {get,set,watch} from '../services/database.js';
import {json,memberApi,apiFetch} from '../services/api.js';
import {catalog} from '../services/catalog.js';
import {artwork,title} from '../components/releases.js';
import {navigate} from '../core/router.js';
const pendingDownloads=new Map();let callbackExchange;
export async function render(ctx){
  const {host,path}=ctx,user=currentUser();
  if(path.includes('/auth/'))return callback(ctx);
  if(path==='/sign-in')return signIn(ctx);
  if(path==='/mobile-apps')return apps(ctx,false);
  if(!user){host.append(panel('Sign in',el('p',{},'Your existing Music account is required.'),link('Continue to sign in','/sign-in?returnTo='+encodeURIComponent(path))));return;}
  if(path==='/settings')return settings(ctx,user);
  if(path==='/membership')return membership(ctx,user);
  if(path==='/downloads')return downloads(ctx,user);
  if(path==='/founder/apps')return apps(ctx,true);
  if(path==='/watch'){host.append(panel('Connect your Music watch',el('p',{},'Enter the eight-character code shown on your watch. Only approve a code from your own device.'),form([field('Pairing code','code','text',ctx.query.get('code')||'',{required:true,maxlength:9,autocomplete:'off'})],async(values,node)=>{const code=values.code.replace(/[^a-z0-9]/gi,'').toUpperCase();if(code.length!==8)throw new Error('Eight characters required.');await memberApi('watch-pairing',{code});node.reset();notice('Your watch pairing was approved.');},'Approve pairing')));}
}
function signIn(ctx){let mode='sign-in';const body=el('div');const draw=()=>{body.replaceChildren();const fields=[field('Email','email','email','',{required:true,autocomplete:'email'}),field('Password','password','password','',{required:true,minlength:6,autocomplete:mode==='register'?'new-password':'current-password'})];if(mode==='register')fields.unshift(field('Display name','displayName','text','',{required:true,maxlength:100}));
  body.append(form(fields,async values=>{if(mode==='register')await register(values.email,values.password,values.displayName);else await emailLogin(values.email,values.password);navigate(safeReturn(ctx.query.get('returnTo')));},mode==='register'?'Create account':'Sign in'),button(mode==='register'?'Already have an account? Sign in':'Create an account',()=>{mode=mode==='register'?'sign-in':'register';draw();}));};
  ctx.host.append(panel('Your Music account',button('Continue with Google',action(async()=>{await google();navigate(safeReturn(ctx.query.get('returnTo')));}),{class:'primary'}),body,form([field('Email for password reset','email','email','',{required:true})],async values=>{await resetPassword(values.email);notice('If this account exists, password reset instructions will be sent.');},'Reset password'),link('Privacy policy','/privacy')));draw();
}
async function callback(ctx){ctx.host.append(panel('Completing Google sign-in',el('p',{},'Restoring your existing account session…')));if(ctx.query.get('error')){navigate('/sign-in',true);return;}
  if(!callbackExchange)callbackExchange=json('/api/auth/google/session',undefined,false,{method:'POST',credentials:'include'});
  const data=await callbackExchange;await completeCallback(data);if(ctx.current())navigate(safeReturn(data.returnTo),true);
}
async function settings(ctx,user){const preferences=await get('users/'+user.uid+'/preferences/account')||{};if(!ctx.current())return;
  ctx.host.append(el('h1',{},'Settings'),panel('Your account',el('p',{},user.email||''),link('Your profile','/profile'),link('Manage subscription','/membership'),link('Connect your watch','/watch'),!user.emailVerified?button('Send verification email',action(async()=>{await verifyEmail();notice('Verification email sent.');})):null,button('Reset password',action(async()=>{await resetPassword(user.email);notice('Password reset requested.');})),button('Sign out',action(async()=>{await logout();navigate('/');}))));
  const notificationFields=['socialNotifications','pushNotifications','releaseNotifications','patchNotifications'].map(key=>el('label',{class:'check'},el('input',{type:'checkbox',name:key,checked:preferences[key]!==false}),{socialNotifications:'Social activity',pushNotifications:'Push notifications',releaseNotifications:'New releases',patchNotifications:'Patch notices'}[key]));
  ctx.host.append(panel('Shared preferences',form(notificationFields,async(values,node)=>{const next={};for(const key of ['socialNotifications','pushNotifications','releaseNotifications','patchNotifications'])next[key]=node.elements[key].checked;await set('users/'+user.uid+'/preferences/account',next);notice('Preferences saved.');})));
  const options=[['enabled','Enabled','checkbox',true],['style','Style','select','bars',['bars','waveform','circular','spectrum']],['custom_color','Color','color','#22d3ee'],['sensitivity','Sensitivity','number','1.5'],['thickness','Line thickness','number','2'],['smoothing','Smoothing','number','.85'],['glow','Glow','number','12']];
  const fields=options.map(([key,label,type,fallback,values])=>{const stored=localStorage.getItem('grstudios_visualizer_'+key);if(type==='select')return el('label',{},label,el('select',{name:key},values.map(v=>el('option',{value:v,selected:v===(stored||fallback)},v))));if(type==='checkbox')return el('label',{class:'check'},el('input',{name:key,type,checked:stored!=='false'}),label);return field(label,key,type,stored??fallback,{step:'any',...(key==='smoothing'?{min:0,max:.99}:{})});});
  ctx.host.append(panel('Playback visualizer',form(fields,async(values,node)=>{for(const [key,,,fallback] of options)localStorage.setItem('grstudios_visualizer_'+key,key==='enabled'?String(node.elements[key].checked):values[key]||String(fallback));notice('Visualizer settings saved.');})),panel('Support',link('Support tickets and bug reports','/support'),link('Keyboard shortcuts','/shortcuts')));
}
async function membership(ctx,user){const subscriptions=await json('/api/user/subscriptions/'+encodeURIComponent(user.uid),undefined,true);if(!ctx.current())return;ctx.host.append(el('h1',{},'Membership'));
  for(const [type,label,price,description] of [['download','Downloads',15,'1,000 included monthly track downloads.'],['artist_pro','Artist Pro',19.99,'Artist uploads and studio access.'],['artist_vip','Artist VIP',150,'Expanded artist upload access.']]){
    const active=subscriptions[type]?.status==='active'||subscriptions[type==='artist_pro'?'artistPro':type==='artist_vip'?'artistVip':'download']?.status==='active';
    ctx.host.append(panel(label,el('p',{},'$'+price.toFixed(2)+' / month'),el('p',{},description),el('p',{},active?'Active subscription':'No active subscription'),button(active?'Manage billing':'Subscribe',action(async()=>{const data=await json('/api/music/stripe/'+(active?'customer-portal':'create-subscription-checkout'),active?{priceType:type}:{userId:user.uid,customerEmail:user.email,priceType:type},true);const url=safeUrl(data.url);if(!url||!url.startsWith('https:'))throw new Error('Invalid checkout destination.');location.assign(url);}))));
  }
  ctx.host.append(panel('Download credits',el('p',{},'Tracks use 160 credits. Included downloads are used first. Videos cannot be downloaded.'),[['10000',10000,25],['25000',25000,50],['150000',150000,200]].map(([pack,count,price])=>button(count.toLocaleString()+' credits · $'+price.toFixed(2),action(async()=>{const data=await json('/api/music/stripe/create-credit-checkout',{pack},true);const url=safeUrl(data.url);if(!url||!url.startsWith('https:'))throw new Error('Invalid checkout destination.');location.assign(url);})))));
}
async function downloads(ctx,user){let summary=await memberApi('download-account');const data=await catalog();if(!ctx.current())return;const balance=el('p'),rows=el('div',{class:'stack'});ctx.host.append(el('h1',{},'Downloads'),panel('Your download account',balance,link('Manage membership and credits','/membership')),rows);
  function draw(){balance.textContent=summary.founder?'Founder access':'Included downloads: '+summary.includedRemaining+' / '+summary.includedLimit+' · Credits: '+Number(summary.creditBalance||0).toLocaleString();rows.replaceChildren(...data.tracks.filter(t=>!t.isVideo&&!t.videoUrl).map(t=>el('article',{class:'track-row'},artwork(t,'thumb'),el('div',{class:'track-info'},title(t)),button('Download',action(async()=>{
    const key='artist_catalog:'+t.id;const requestId=pendingDownloads.get(key)||crypto.randomUUID();pendingDownloads.set(key,requestId);const useCredits=!summary.founder&&summary.includedRemaining===0;
    try{const result=await memberApi('downloads/artist_catalog/'+encodeURIComponent(t.id)+'?requestId='+requestId+'&useCredits='+useCredits);const response=await apiFetch(result.url);if(!response.ok)throw new Error('File download failed.');const blob=await response.blob(),url=URL.createObjectURL(blob),a=el('a',{href:url,download:title(t).replace(/[<>:"/\\|?*]/g,'_')+'.'+(new URL(result.url,location.origin).pathname.match(/\.([a-z0-9]+)$/i)?.[1]||'mp3')});a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);pendingDownloads.delete(key);notice('Download started.');}finally{summary=await memberApi('download-account');if(ctx.current())draw();}
  }),{disabled:!(summary.founder||summary.includedRemaining>0||summary.creditBalance>=160)}))));}draw();
}
async function apps(ctx,manage){const data=manage?await memberApi('apps/manage'):await json('/api/member/apps');if(!ctx.current())return;ctx.host.append(el('h1',{},manage?'Manage mobile apps':'Music on your devices'));const items=data.apps||[];
  for(const app of items){const section=panel(app.title||'Music app',el('p',{},[app.platform,app.version,app.status].filter(Boolean).join(' · ')),el('p',{},app.description||''),app.url&&safeUrl(app.url)?link('Download',app.url,{class:'primary',download:true}):el('p',{},'Download unavailable'));ctx.host.append(section);
    if(manage)section.append(form([field('Title','title','text',app.title||'',{required:true}),field('Platform','platform','text',app.platform||'',{required:true}),field('Version','version','text',app.version||''),field('Description','description','textarea',app.description||''),field('Download URL','url','url',app.url||''),el('label',{class:'check'},el('input',{type:'checkbox',name:'published',checked:app.published===true}),'Published')],async(values,node)=>{await memberApi('apps',{...app,...values,published:node.elements.published.checked});notice('App listing saved.');}));
  }if(!items.length)ctx.host.append(el('p',{},'No published app releases were returned by the existing service.'));
}
