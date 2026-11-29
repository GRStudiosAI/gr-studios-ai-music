import { player } from './controller.js';
export function visualizer(canvas){
  let context,analyser,frame=0,disposed=false,sourceAudio,sourceVideo;
  const ctx=canvas.getContext('2d');
  function setup(){if(analyser||disposed)return;const AudioContext=window.AudioContext||window.webkitAudioContext;if(!AudioContext)return;
    context=new AudioContext();analyser=context.createAnalyser();analyser.fftSize=256;analyser.smoothingTimeConstant=.85;
    sourceAudio=context.createMediaElementSource(player.audio);sourceVideo=context.createMediaElementSource(player.video);sourceAudio.connect(analyser);sourceVideo.connect(analyser);analyser.connect(context.destination);
  }
  function draw(){if(disposed)return;frame=requestAnimationFrame(draw);if(!analyser||document.hidden)return;
    const width=canvas.clientWidth,height=canvas.clientHeight;if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}ctx.clearRect(0,0,width,height);
    if(localStorage.getItem('grstudios_visualizer_enabled')==='false')return;
    analyser.smoothingTimeConstant=Math.min(.99,Math.max(0,Number(localStorage.getItem('grstudios_visualizer_smoothing')||.85)));
    const style=localStorage.getItem('grstudios_visualizer_style')||'bars',data=new Uint8Array(analyser.frequencyBinCount);const sensitivity=Number(localStorage.getItem('grstudios_visualizer_sensitivity')||1.5);
    if(style==='waveform')analyser.getByteTimeDomainData(data);else analyser.getByteFrequencyData(data);
    const color=localStorage.getItem('grstudios_visualizer_custom_color')||'#22d3ee';ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=Number(localStorage.getItem('grstudios_visualizer_thickness')||2);ctx.shadowColor=color;ctx.shadowBlur=Number(localStorage.getItem('grstudios_visualizer_glow')||12);
    if(style==='waveform'){ctx.beginPath();data.forEach((n,i)=>{const x=i/data.length*width,y=height/2+(n-128)/128*height/2*sensitivity;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.stroke();}
    else data.forEach((n,i)=>{const v=n/255*height*.75*sensitivity;if(style==='circular'){const a=i/data.length*Math.PI*2,r=height*.2;ctx.beginPath();ctx.moveTo(width/2+Math.cos(a)*r,height/2+Math.sin(a)*r);ctx.lineTo(width/2+Math.cos(a)*(r+v*.3),height/2+Math.sin(a)*(r+v*.3));ctx.stroke();}else ctx.fillRect(i*width/data.length,height-v,width/data.length-2,v);});
  }
  // Attach Web Audio only after an explicit user gesture, never during initial loading.
  const start=()=>{try{setup();context?.resume();}catch{}};
  document.addEventListener('pointerdown',start,{once:true});document.addEventListener('keydown',start,{once:true});draw();
  return ()=>{disposed=true;cancelAnimationFrame(frame);document.removeEventListener('pointerdown',start);document.removeEventListener('keydown',start);context?.close();};
}
