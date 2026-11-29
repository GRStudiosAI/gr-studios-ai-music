import { resolveMediaUrl } from '../utilities/mediaUtils.js';
import { isVideoRecord } from '../utilities/catalogUtils.js';
import { currentUser,authEvents } from '../authentication/auth.js';
import { saveListeningProgress,flushListeningOutbox,listeningPlatform,getListeningState } from '../services/listeningSync.js';
import { mediaEndpoint } from '../services/api.js';
import { store } from '../core/dom.js';
export class PlaybackController extends EventTarget {
  constructor(audio,video){
    super();this.audio=audio;this.video=video;this.media=audio;this.track=null;this.queue=[];this.index=-1;this.shuffle=store('grstudios_shuffle')||false;this.repeat=store('grstudios_repeat')||'off';this.volume=store('grstudios_volume')??0.8;this.playedMs=0;this.lastPosition=0;this.startPosition=0;this.lastSaved=0;
    for(const media of [audio,video]){media.preload='metadata';media.crossOrigin='anonymous';media.volume=this.volume;
      for(const name of ['play','pause','timeupdate','durationchange','loadedmetadata','volumechange','ratechange','error']) media.addEventListener(name,()=>{
        if(media!==this.media)return;
        if(name==='timeupdate'){const delta=media.currentTime-this.lastPosition;if(!media.paused&&delta>0&&delta<3)this.playedMs+=delta*1000;this.lastPosition=media.currentTime;if(Date.now()-this.lastSaved>15000)this.checkpoint();}
        if(name==='error')this.dispatchEvent(new Event('playbackerror'));
        if(name==='pause')this.checkpoint();this.emit();
      });
      media.addEventListener('ended',()=>{if(media===this.media){this.checkpoint();this.next(true).catch(()=>{});}});
    }
    if('mediaSession' in navigator){for(const [name,fn] of Object.entries({play:()=>this.resume(),pause:()=>this.pause(),previoustrack:()=>this.previous(),nexttrack:()=>this.next(),seekto:d=>this.seek(d.seekTime),seekbackward:d=>this.seek(this.media.currentTime-(d.seekOffset||10)),seekforward:d=>this.seek(this.media.currentTime+(d.seekOffset||10))})){try{navigator.mediaSession.setActionHandler(name,fn);}catch{}}}
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.checkpoint();});
    window.addEventListener('pagehide',()=>this.checkpoint());
    window.addEventListener('online',()=>{if(currentUser())flushListeningOutbox(currentUser()).catch(()=>{});});
    authEvents.addEventListener('change',()=>{this.remoteState=null;if(currentUser()){flushListeningOutbox(currentUser()).catch(()=>{});getListeningState(currentUser()).then(state=>{this.remoteState=state;this.emit();}).catch(()=>{});}});
  }
  emit(){
    if(navigator.mediaSession){navigator.mediaSession.playbackState=this.media.paused?'paused':'playing';if(this.media.duration>0&&Number.isFinite(this.media.duration))try{navigator.mediaSession.setPositionState({duration:this.media.duration,position:Math.min(this.media.currentTime,this.media.duration),playbackRate:this.media.playbackRate});}catch{}}
    this.dispatchEvent(new Event('change'));
  }
  async play(track,queue){
    if(!track) return;
    if(this.track?.id===track.id){if(queue){this.queue=[...queue];this.index=this.queue.findIndex(t=>t.id===track.id);}return this.resume();}
    this.checkpoint();
    const video=isVideoRecord(track),target=video?this.video:this.audio;
    const raw=video?track.videoUrl||track.audioUrl:track.audioUrl||track.url;
    const resolved=resolveMediaUrl(raw,video?'video':'audio',video?'video':track.parentAlbumId||track.isAlbumTrack?'album':'track');
    if(!resolved)throw new Error('This release has no playable media.');
    for(const m of [this.audio,this.video]){m.pause();if(m!==target){m.removeAttribute('src');m.load();}}
    this.track=track;this.media=target;this.sessionId=crypto.randomUUID();this.playedMs=0;this.lastPosition=0;this.startPosition=0;this.lastSaved=Date.now();
    if(queue)this.queue=[...queue];if(!this.queue.some(t=>t.id===track.id))this.queue.push(track);this.index=this.queue.findIndex(t=>t.id===track.id);
    const src=mediaEndpoint(resolved);if(target.getAttribute('src')!==src){target.src=src;target.load();}target.volume=this.volume;
    store('grstudios_player_last',{id:track.id,position:0});
    const key='grstudios_user_history:'+(currentUser()?.uid||'anonymous');const history=store(key)||[];store(key,[{...track,lastPlayedAt:Date.now()},...history.filter(t=>t.id!==track.id)].slice(0,100));window.dispatchEvent(new Event('grstudios_history_updated'));
    if(navigator.mediaSession&&typeof MediaMetadata!=='undefined')navigator.mediaSession.metadata=new MediaMetadata({title:track.songTitle||track.title||'',artist:track.artistName||track.artist||'',album:track.album||'',artwork:track.coverArtwork?[{src:resolveMediaUrl(track.coverArtwork,'image',track.parentAlbumId?'album':'track')}]:[]});
    this.emit();return this.resume();
  }
  async resume(){if(this.track){await this.media.play();this.emit();}}
  pause(){this.media.pause();}
  toggle(){return this.media.paused?this.resume():this.pause();}
  async next(ended=false){if(!this.queue.length)return;if(ended&&this.repeat==='one'){this.seek(0);return this.resume();}let next=this.index+1;if(this.shuffle&&this.queue.length>1){do{next=Math.floor(Math.random()*this.queue.length);}while(next===this.index);}if(next>=this.queue.length){if(this.repeat==='all')next=0;else{this.pause();this.emit();return;}}return this.play(this.queue[next]);}
  previous(){if(this.media.currentTime>3){this.seek(0);return;}return this.play(this.queue[Math.max(0,this.index-1)]);}
  seek(value){if(!Number.isFinite(Number(value)))return;const duration=this.media.duration;if(!Number.isFinite(duration)||duration<=0)return;this.media.currentTime=Math.max(0,Math.min(duration,Number(value)));this.lastPosition=this.media.currentTime;this.emit();}
  setVolume(value){this.volume=Math.max(0,Math.min(1,Number(value)));for(const m of [this.audio,this.video])m.volume=this.volume;store('grstudios_volume',this.volume);this.emit();}
  setRate(value){if([0.5,0.75,1,1.25,1.5,2].includes(Number(value)))this.media.playbackRate=Number(value);}
  cycleRepeat(){this.repeat=['off','all','one'][(['off','all','one'].indexOf(this.repeat)+1)%3];store('grstudios_repeat',this.repeat);this.emit();}
  toggleShuffle(){this.shuffle=!this.shuffle;store('grstudios_shuffle',this.shuffle);this.emit();}
  enqueue(track){this.queue.push(track);this.emit();}
  move(index,direction){const to=index+direction;if(to<0||to>=this.queue.length)return;[this.queue[index],this.queue[to]]=[this.queue[to],this.queue[index]];this.index=this.queue.findIndex(t=>t.id===this.track?.id);this.emit();}
  remove(index){if(index===this.index)return;this.queue.splice(index,1);this.index=this.queue.findIndex(t=>t.id===this.track?.id);this.emit();}
  checkpoint(){if(!this.track||!this.sessionId)return;this.lastSaved=Date.now();store('grstudios_player_last',{id:this.track.id,position:this.media.currentTime});if(currentUser())saveListeningProgress(currentUser(),{trackId:this.track.id,sessionId:this.sessionId,positionMs:Math.round(this.media.currentTime*1000),durationMs:Math.round((Number.isFinite(this.media.duration)?this.media.duration:0)*1000),playedMs:Math.round(this.playedMs),startPositionMs:Math.round(this.startPosition*1000),platform:listeningPlatform(),clientUpdatedAt:Date.now()}).catch(()=>{});}
}
export const player=new PlaybackController(document.getElementById('audio'),document.getElementById('video'));
