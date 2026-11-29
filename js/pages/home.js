import {el,button,link,panel,action,store} from '../core/dom.js';
import {currentUser} from '../authentication/auth.js';
import {list} from '../services/database.js';
import {releaseGrid,title} from '../components/releases.js';
import {player} from '../player/controller.js';
export async function home(ctx,data){
  const user=currentUser(),history=store('grstudios_user_history:'+(user?.uid||'anonymous'))||[];
  let liked=[];if(user){try{liked=(await list('users/'+user.uid+'/library')).map(r=>r.id);}catch{}}
  if(!ctx.current())return;
  const latest=data.raw.filter(t=>user&&(t.ownerUid===user.uid||t.userId===user.uid));
  const genres=new Set([...data.tracks.filter(t=>liked.includes(t.id)),...history].map(t=>t.genre?.toLowerCase()).filter(Boolean));
  const recommended=data.tracks.filter(t=>!liked.includes(t.id)&&genres.has(t.genre?.toLowerCase()));
  const section=(name,description,items,empty)=>panel(name,el('p',{class:'section-description'},description),items.length?releaseGrid(items,data.tracks):el('p',{class:'empty'},empty));
  ctx.host.append(section('Your Latest Upload','Your most recently uploaded master recordings and releases',latest.slice(0,8),user?'No master uploads yet.':'Sign in to access your personal releases.'),link(user?'See all your tracks':'Sign in',user?'/profile':'/sign-in',{class:'button'}),section('More of What You Like','Explore releases based on your saved music and listening history',(recommended.length?recommended:data.tracks).slice(0,8),'No published tracks yet.'),section('Recently Played','Your listening history ordered by recent playback',history.slice(0,6),'No recent activity recorded.'));
  const mixes=panel('Mixed for '+(user?.displayName||'You'),el('p',{},'Curated selections from the published catalog'));const mixGrid=el('div',{class:'release-grid'});
  for(const genre of [...new Set(data.tracks.map(t=>t.genre).filter(Boolean))].slice(0,4)){const tracks=data.tracks.filter(t=>t.genre===genre);mixGrid.append(panel(genre+' Daily Mix',el('p',{},tracks.length+' tracks'),button('▶ Play mix',action(()=>player.play(tracks[0],tracks)),{class:'primary'})));}mixes.append(mixGrid);ctx.host.append(mixes);
  // The existing implementation has no verified events. Preserve its honest empty state.
  const region=el('p',{},'Worldwide / Online');ctx.host.append(panel('Location & Events Near You',region,button('Detect region',action(async()=>{if(!navigator.geolocation)return;await new Promise(resolve=>navigator.geolocation.getCurrentPosition(()=>{region.textContent='Detected Region (Local)';resolve();},()=>{region.textContent='Worldwide / Online';resolve();},{timeout:6000}));})),el('p',{class:'empty'},'No verified live events are currently scheduled.')));
  const trending=el('div'),buttons=el('nav',{class:'tabs'});const draw=genre=>trending.replaceChildren(releaseGrid(data.tracks.filter(t=>genre==='All'||t.genre===genre).slice(0,8),data.tracks));for(const genre of ['All',...[...new Set(data.tracks.map(t=>t.genre).filter(Boolean))].slice(0,6)])buttons.append(button(genre,()=>draw(genre)));draw('All');ctx.host.append(panel('Trending by Genre',buttons,trending));
  const excluded=new Set([...latest,...history.slice(0,4)].map(t=>t.id));const made=data.tracks.filter(t=>!excluded.has(t.id));ctx.host.append(section('Made for You','More releases to explore',(made.length?made:data.tracks).slice(0,8),'No published releases yet.'),section('Albums for You','Explore complete albums and EPs',data.albums,'No published albums yet.'));
  const stations=panel('Discover with Stations');for(const [name,tracks] of [['GR Studios Continuum Radio',data.tracks],['Cybernetic Pulse Station',data.tracks.filter(t=>/darkwave|electronic/i.test(t.genre||''))]])stations.append(button('▶ '+name,action(async()=>{if(!tracks.length)return;if(!player.shuffle)player.toggleShuffle();if(player.repeat!=='all'){player.repeat='all';player.emit();}await player.play(tracks[0],tracks);}),{disabled:!tracks.length}));ctx.host.append(stations);
}
