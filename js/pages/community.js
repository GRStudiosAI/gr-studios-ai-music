import {el,button,link,field,form,panel,action,notice,fail,safeUrl,date,store} from '../core/dom.js';
import {currentUser} from '../authentication/auth.js';
import {list,get,watch,add,set,update} from '../services/database.js';
import {memberApi,uploadMedia} from '../services/api.js';
import {catalog} from '../services/catalog.js';
import {releaseGrid,trackRow,title,artwork} from '../components/releases.js';
export async function render(ctx){const {host,path}=ctx;host.append(el('h1',{},path.slice(1).replace(/^./,c=>c.toUpperCase())));const user=currentUser();if(!user){host.append(panel('Your Music community',el('p',{},'Sign in to use your library, messages, notifications, and community feed.'),link('Sign in','/sign-in?returnTo='+encodeURIComponent(path))));return;}
  if(path==='/library')return library(ctx,user);if(path==='/messages')return messages(ctx,user);if(path==='/notifications')return notifications(ctx,user);return feed(ctx,user);
}
async function bind(ctx,path,callback,options={}){const off=await watch(path,items=>{if(ctx.current())callback(items);},{...options,error:fail});if(ctx.current())ctx.onCleanup(off);else off();}
async function library(ctx,user){
  const data=await catalog();if(!ctx.current())return;const saved=el('div'),playlists=el('div'),follows=el('div'),history=el('div');ctx.host.append(panel('Favorites',saved),panel('Your playlists',link('Create playlist','/artist-studio'),playlists),panel('Following',follows),panel('Listening history',history));
  await bind(ctx,'users/'+user.uid+'/library',items=>saved.replaceChildren(...items.map(i=>data.tracks.find(t=>t.id===i.id)).filter(Boolean).map(t=>trackRow(t,data.tracks,[button('Remove',action(()=>memberApi('library',{trackId:t.id,save:false})))]))));
  await bind(ctx,'playlists',items=>playlists.replaceChildren(releaseGrid(items)),{filters:[['ownerUid','==',user.uid]]});
  await bind(ctx,'follows',items=>follows.replaceChildren(...items.map(i=>link(i.targetUid,'/profile/'+encodeURIComponent(i.targetUid)))),{filters:[['actorUid','==',user.uid]]});
  const drawHistory=()=>history.replaceChildren(...(store('grstudios_user_history:'+user.uid)||[]).map(t=>trackRow(t,data.tracks)));drawHistory();window.addEventListener('grstudios_history_updated',drawHistory);ctx.onCleanup(()=>window.removeEventListener('grstudios_history_updated',drawHistory));
}
async function messages(ctx,user){
  const people=el('div',{class:'stack'}),chats=el('div',{class:'stack'}),conversation=el('div',{class:'conversation'}),body=el('div',{class:'message-list','aria-live':'polite'});let active=null,offMessages=()=>{};
  ctx.onCleanup(()=>offMessages());const composer=form([field('Message','content','textarea','',{required:true,maxlength:2000})],async(values,node)=>{if(!active)throw new Error('Choose a conversation.');await memberApi('messages',{conversationId:active,content:values.content.trim()});node.reset();},'Send');
  conversation.append(body,composer);ctx.host.append(el('div',{class:'message-layout'},panel('People',people),panel('Conversations',chats),conversation));
  async function open(id){offMessages();active=id;body.replaceChildren();const off=await watch('direct_conversations/'+id+'/messages',items=>{if(!ctx.current()||active!==id)return;body.replaceChildren(...items.map(m=>el('article',{class:m.senderUid===user.uid?'message mine':'message'},el('p',{},m.content||''),el('small',{},date(m.createdAt)))));body.scrollTop=body.scrollHeight;},{order:['createdAt','asc'],error:fail,max:500});if(!ctx.current()||active!==id)off();else offMessages=off;}
  async function start(uid){const {conversationId}=await memberApi('conversations',{targetUid:uid});await open(conversationId);}
  await bind(ctx,'public_profiles',items=>people.replaceChildren(...items.filter(p=>p.id!==user.uid).map(p=>button(p.displayName||p.username||'Member',action(()=>start(p.id))))));
  await bind(ctx,'direct_conversations',items=>chats.replaceChildren(...items.map(c=>button(c.title||c.participants?.filter(id=>id!==user.uid).join(', ')||'Conversation',action(()=>open(c.id))))),{filters:[['participants','array-contains',user.uid]]});
  if(ctx.query.get('userId'))await start(ctx.query.get('userId'));
}
async function feed(ctx,user){
  const ownProfile=await get('public_profiles/'+user.uid)||{};if(!ctx.current())return;const content=field('Share with your community','content','textarea','',{maxlength:5000}),photos=field('Photos (up to 10 MB each)','photos','file','',{accept:'image/*',multiple:true}),video=field('Reel','video','file','',{accept:'video/*'});
  ctx.host.append(panel('Create a post',form([content,photos,video],async(values,node)=>{
    const text=values.content.trim(),videoFile=node.elements.video.files[0],images=[...node.elements.photos.files];if(!text&&!videoFile&&!images.length)return;
    let record=null;const pending=[];
    try{if(videoFile){const ticket=await uploadMedia(videoFile,undefined,'reel');pending.push(ticket.uploadId);record=(await memberApi('records',{collection:'reels',uploadId:ticket.uploadId,record:{title:text.slice(0,200)||'Reel',published:true}})).record;}
      const mediaUrls=[];for(const photo of images){if(!photo.type.startsWith('image/')||photo.size>10*1024**2)throw new Error('Invalid image.');const dataBase64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(photo);});mediaUrls.push((await memberApi('images',{purpose:'post',mimeType:photo.type,dataBase64})).publicUrl);}
      await add('posts',{authorUid:user.uid,authorDisplayName:ownProfile.displayName||user.displayName||'Member',authorUsername:ownProfile.username||'',authorPhotoUrl:ownProfile.photoURL||'',content:text,type:record?'reel':'post',...(record?{videoUrl:record.videoUrl,videoId:record.id}:{}),mediaUrls,commentCount:0,reactionCounts:{}});node.reset();notice('Post published.');
    }catch(error){await Promise.all(pending.map(uploadId=>memberApi('uploads/cancel',{uploadId}).catch(()=>{})));throw error;}
  },'Post')));
  const posts=el('div',{class:'stack'});ctx.host.append(posts);let offChildren=[];ctx.onCleanup(()=>offChildren.forEach(off=>off()));
  await bind(ctx,'posts',items=>{offChildren.forEach(off=>off());offChildren=[];posts.replaceChildren();for(const post of items){
    const comments=el('div',{class:'comments'}),reactions=button('Like',action(()=>memberApi('activity',{action:reactions.getAttribute('aria-pressed')==='true'?'unlike':'like',postId:post.id,emoji:'👍'})),{'aria-pressed':false});
    const card=panel(post.authorDisplayName||'Member',link('View profile','/profile/'+encodeURIComponent(post.authorUid)),el('small',{},date(post.createdAt)),el('p',{class:'pre-wrap'},post.content||''),(post.mediaUrls||[]).filter(u=>safeUrl(u)).map(src=>el('img',{src,alt:'Post attachment',loading:'lazy',class:'post-image'})),post.videoUrl&&safeUrl(post.videoUrl)?el('video',{src:post.videoUrl,controls:true,preload:'none',class:'post-video'}):null,reactions,comments,form([field('Comment','content','text','',{required:true,maxlength:1000})],async(values,node)=>{await memberApi('comments',{postId:post.id,content:values.content.trim()});node.reset();},'Comment'));
    posts.append(card);
    watch('posts/'+post.id+'/comments',items=>{if(ctx.current())comments.replaceChildren(...items.map(c=>el('p',{},el('strong',{},c.authorDisplayName||'Member'),': ',c.content||'')));},{error:fail}).then(off=>{if(ctx.current()&&card.isConnected)offChildren.push(off);else off();}).catch(fail);
    watch('posts/'+post.id+'/reactions',items=>{if(ctx.current()){reactions.textContent='👍 '+items.length;reactions.setAttribute('aria-pressed',items.some(r=>r.actorUid===user.uid||r.userId===user.uid||r.id===user.uid));}},{error:fail}).then(off=>{if(ctx.current()&&card.isConnected)offChildren.push(off);else off();}).catch(fail);
  }},{order:['createdAt','desc']});
}
async function notifications(ctx,user){
  let personal=[],patches=[],preferences={};const output=el('div',{class:'stack'});ctx.host.append(button('Mark all as read',action(()=>mark([...personal,...patches]))),output);
  async function mark(items){for(const n of items.filter(n=>!n.system))await update('notifications/'+n.id,{isRead:true,read:true});await set('users/'+user.uid+'/preferences/account',{readPatchIds:[...new Set([...(preferences.readPatchIds||[]),...items.filter(n=>n.system).map(n=>n.id)])]});}
  function draw(){const items=[...personal,...(preferences.patchNotifications===false?[]:patches)];output.replaceChildren(...items.map(n=>panel(n.title||'Notification',el('p',{},n.message||n.content||''),el('small',{},date(n.timestamp)),button((n.system?(preferences.readPatchIds||[]).includes(n.id):n.isRead)?'Read':'Mark as read',action(()=>mark([n]))))));}
  await bind(ctx,'notifications',items=>{personal=items;draw();},{filters:[['recipientUid','==',user.uid]]});await bind(ctx,'system_notifications',items=>{patches=items.map(i=>({...i,system:true}));draw();});await bind(ctx,'users/'+user.uid+'/preferences/account',value=>{preferences=value||{};draw();},{document:true});
}
