import {el,button,link,field,form,panel,notice,action,store} from '../core/dom.js';
import {catalog} from '../services/catalog.js';
import {get,list,watch,update} from '../services/database.js';
import {memberApi} from '../services/api.js';
import {currentUser} from '../authentication/auth.js';
import {matchesSlugOrId} from '../utilities/slugUtils.js';
import {releaseGrid,trackRow,artwork,title,share} from '../components/releases.js';
import {player} from '../player/controller.js';
export async function render(ctx){
  const {host,path,query}=ctx;
  if(path==='/'){host.append(el('section',{class:'hero'},el('p',{class:'eyebrow'},'Music • Discovery • Community'),el('h1',{},'GR Studios AI LLC'),el('p',{class:'slogan'},'Where Imagination Meets Intelligence.'),el('div',{class:'actions'},link('Discover music','#discover',{class:'primary'}),link('Your library','/library',{class:'button'}),link('Upload music','/upload',{class:'button'}))));}
  const data=await catalog();if(!ctx.current())return;
  const segments=path.split('/').filter(Boolean),kind=segments.at(-2),identifier=segments.at(-1);
  if(segments.length>1&&['track','tracks','album','albums','playlist','playlists','video','videos','movies'].includes(kind)){
    const isPlaylist=kind.startsWith('playlist'),isAlbum=kind.startsWith('album');let record;
    if(isPlaylist){record=await get('playlists/'+identifier);if(!record&&identifier.startsWith('playlist-'))record=await get('playlists/'+identifier.slice(9));if(!record)record=(await list('playlists',[['isPublic','==',true]])).find(t=>matchesSlugOrId(t,identifier));}
    else record=[...data.raw,...data.tracks,...data.videos].find(t=>matchesSlugOrId(t,identifier));
    if(!record&&!isPlaylist){const collection=isAlbum?'albums':kind.includes('video')||kind==='movies'?'movies':'artist_catalog';record=await get(collection+'/'+identifier);}
    if(!ctx.current())return;
    if(!record||((record.isPublic===false||record.published===false)&&currentUser()?.uid!==(record.ownerUid||record.userId))){host.append(panel('Release not found',el('p',{},'This release may be private or unavailable.'),link('Browse music','/')));return;}
    const tracks=isAlbum||isPlaylist?(record.tracks||record.trackIds?.map(id=>data.tracks.find(t=>t.id===id)).filter(Boolean)||data.tracks.filter(t=>t.parentAlbumId===record.id)):[];
    const playable=tracks.map(t=>({...data.tracks.find(c=>c.id===t.id),...t,songTitle:t.songTitle||t.title,coverArtwork:t.coverArtwork||record.coverArtwork||record.coverUrl}));
    host.append(el('section',{class:'release-detail panel'},artwork(record),el('div',{class:'stack'},el('p',{class:'eyebrow'},isPlaylist?'Playlist':isAlbum?'Album':record.releaseType||'Release'),el('h1',{},title(record)),link(record.artistName||record.artist||'View artist','/profile/'+encodeURIComponent(record.ownerUid||record.userId||record.artistId||'')),el('p',{},record.description||''),el('div',{class:'actions'},button('▶ Play',action(()=>player.play(playable[0]||record,playable.length?playable:data.tracks)),{class:'primary'}),button('Share',action(()=>share(record))),link('Download','/downloads',{class:'button'})))));
    if(playable.length){const rows=el('div',{class:'track-list'});const owner=currentUser()?.uid===(record.ownerUid||record.userId);const draw=()=>rows.replaceChildren(...playable.map((t,index)=>trackRow(t,playable,owner?[button('↑',action(async()=>{if(!index)return;[playable[index-1],playable[index]]=[playable[index],playable[index-1]];await update('playlists/'+record.id,{tracks:playable,trackIds:playable.map(t=>t.id)});draw();}),{disabled:!isPlaylist}),button('Remove',action(async()=>{playable.splice(index,1);await update('playlists/'+record.id,{tracks:playable,trackIds:playable.map(t=>t.id)});draw();}),{disabled:!isPlaylist})]:[])));draw();host.append(rows);
      if(isPlaylist&&owner){host.append(form([el('label',{},'Add a track',el('select',{name:'trackId'},data.tracks.filter(t=>!playable.some(p=>p.id===t.id)).map(t=>el('option',{value:t.id},title(t)))))],async values=>{const t=data.tracks.find(t=>t.id===values.trackId);if(t){playable.push(t);await update('playlists/'+record.id,{tracks:playable,trackIds:playable.map(t=>t.id)});draw();}},'Add track'));}}
    if(!isAlbum&&!isPlaylist){if(record.lyrics)host.append(panel('Lyrics',el('pre',{class:'policy-text'},record.lyrics)));await comments(ctx,record);}
    return;
  }
  const onlyVideo=path==='/videos';if(path==='/search')host.append(el('h1',{},'Search music'));
  const input=el('input',{type:'search',placeholder:'Search tracks, albums, artists, genres…',value:query.get('q')||'', 'aria-label':'Search music'}),genre=el('select',{'aria-label':'Vibe or genre'},el('option',{value:''},'All vibes'),[...new Set(data.raw.map(t=>t.genre).filter(Boolean))].sort().map(g=>el('option',{value:g},g)));
  const results=el('div',{id:'discover'});host.append(el('div',{class:'filters'},input,genre),results);
  function draw(){const q=input.value.toLowerCase(),matches=t=>(!genre.value||t.genre===genre.value)&&[t.songTitle,t.title,t.artist,t.artistName,t.genre,t.album].filter(Boolean).join(' ').toLowerCase().includes(q);results.replaceChildren();
    const sections=onlyVideo?[['Videos',data.videos]]:[['New releases',data.tracks],['Albums & EPs',data.albums],['Videos',data.videos]];
    for(const [name,items] of sections){const records=items.filter(matches);if(records.length)results.append(panel(name,releaseGrid(records,onlyVideo?records:data.tracks)));}
    if(!results.children.length)results.append(el('p',{class:'empty'},'No published releases match this selection.'));
  }input.addEventListener('input',draw);genre.addEventListener('change',draw);draw();
  if(path==='/'){const history=store('grstudios_user_history:'+(currentUser()?.uid||'anonymous'))||[];if(history.length)host.append(panel('Recently played',releaseGrid(history)));}
}
async function comments(ctx,track){
  // The existing track page does not implement a timestamp-comment mutation contract.
  // Feed comments retain their established postId API; never fabricate a track endpoint.
  const {host}=ctx;host.append(panel('Track options',button('Add to queue',()=>{player.enqueue(track);notice('Added to queue.');}),button('Save to favorites',action(async()=>{await memberApi('library',{trackId:track.id,save:true});notice('Saved to library.');})),button('Share at current timestamp',action(async()=>{const url=new URL('/tracks/'+encodeURIComponent(track.id),location.origin);url.searchParams.set('t',Math.floor(player.track?.id===track.id?player.media.currentTime:0));await navigator.clipboard.writeText(url.href);notice('Timestamp link copied.');}))));
  const timestamp=Number(ctx.query.get('t'));if(timestamp>0){host.append(button('Play from '+timestamp+' seconds',action(async()=>{await player.play(track);if(player.media.readyState<1)await new Promise(resolve=>player.media.addEventListener('loadedmetadata',resolve,{once:true}));player.seek(timestamp);})));}
}
