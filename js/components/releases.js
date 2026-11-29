import {el,button,link,action,notice,safeUrl} from '../core/dom.js';
import {resolveMediaUrl} from '../utilities/mediaUtils.js';
import {slugifyWithId} from '../utilities/slugUtils.js';
import {isVideoRecord,isAlbumContainerRecord} from '../utilities/catalogUtils.js';
import {player} from '../player/controller.js';
import {memberApi} from '../services/api.js';
export const title=t=>t.songTitle||t.title||t.name||'Untitled';
export function releasePath(t){return '/'+(isVideoRecord(t)?'videos':isAlbumContainerRecord(t)?'albums':'tracks')+'/'+encodeURIComponent(slugifyWithId(title(t),t.id));}
export function artwork(t,className='artwork'){const raw=t.coverArtwork||t.imageUrl||t.coverUrl||t.thumbnailUrl;const src=resolveMediaUrl(raw,'image',t.parentAlbumId||isAlbumContainerRecord(t)?'album':isVideoRecord(t)?'video':'track');return src&&safeUrl(src)?el('img',{src,alt:'',loading:'lazy',class:className}):el('div',{class:className+' artwork-empty','aria-hidden':'true'},'♫');}
export function trackRow(track,queue,extras=[]){return el('article',{class:'track-row'},artwork(track,'thumb'),button('▶',action(()=>player.track?.id===track.id?player.toggle():player.play(track,queue)),{'aria-label':'Play '+title(track),class:'round'}),el('div',{class:'track-info'},link(title(track),releasePath(track)),el('small',{},track.artistName||track.artist||track.genre||'')),el('span',{class:'duration'},track.duration||''),button('♡',action(async()=>{await memberApi('library',{trackId:track.id,save:true});notice('Saved to library.');}),{'aria-label':'Save '+title(track)}),button('+',()=>{player.enqueue(track);notice('Added to queue.');},{'aria-label':'Add to queue'}),extras);}
export function releaseGrid(records,queue=records){return el('div',{class:'release-grid'},records.map(t=>el('article',{class:'release-card'},link(artwork(t),releasePath(t)),el('div',{class:'card-body'},link(title(t),releasePath(t),{class:'card-title'}),el('small',{},t.artistName||t.artist||t.releaseType||''),button('▶ Play',action(()=>player.play(isAlbumContainerRecord(t)?t.tracks?.[0]:t,queue)),{class:'play-card',disabled:isAlbumContainerRecord(t)&&!t.tracks?.length})))));}
export async function share(record){const url=location.origin+releasePath(record);if(navigator.share)await navigator.share({title:title(record),url});else{await navigator.clipboard.writeText(url);notice('Link copied.');}}
