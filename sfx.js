/* Original Chessalytic sample library. All clips are rendered wood/contact
   resonances and plucked chimes; no third-party audio or external requests. */
(()=>{
 const clips={"move":[0.0,0.14],"capture":[0.17,0.22],"check":[0.42,0.31],"castle":[0.76,0.27],"promotion":[1.06,0.59],"correct":[1.68,0.4],"wrong":[2.11,0.31],"start":[2.45,0.48],"win":[2.96,0.93],"loss":[3.92,0.65],"draw":[4.6,0.58],"low":[5.21,0.37],"offer":[5.61,0.43]};
 let ctx=null,buffer=null,bytes=null,loading=null,last=null,active=new Set();
 const download=()=>bytes?Promise.resolve(bytes):loading||(loading=fetch('chessalytic-sfx.wav?v=3.2').then(r=>{if(!r.ok)throw Error('Sound unavailable');return r.arrayBuffer();}).then(b=>bytes=b).catch(()=>null).finally(()=>{loading=null;}));
 let decoding=null;
 function prepare(){
  try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return Promise.resolve(null);
  ctx=ctx||new AC();if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume().catch(()=>{});
  if(buffer)return Promise.resolve(buffer);
  return decoding||(decoding=download().then(b=>b?ctx.decodeAudioData(b.slice(0)):null).then(b=>buffer=b).catch(()=>null).finally(()=>{decoding=null;}));
  }catch(e){return Promise.resolve(null);}
 }
 // Unlock on real user input. Fetch/decode once; mute and volume are kept in the app preferences.
 let unlocked=false;
 function unlock(){unlocked=true;prepare();}
 document.addEventListener('pointerdown',unlock,{once:true,passive:true});document.addEventListener('keydown',unlock,{once:true,passive:true});
 window.ChessalyticSfx={
  async play(kind,volume){
   if(!unlocked){unlocked=true;}const clip=clips[kind]||clips.move,stamp=performance.now(),b=await prepare();
   if(!b||!ctx||ctx.state!=='running'||document.hidden||performance.now()-stamp>900)return;
   // Avoid overlapping repeated poll/clock events; different game events can finish naturally.
   if(last&&last.kind===kind&&stamp-last.stamp<55)return;last={kind,stamp};
   const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=b;gain.gain.value=Math.max(0,Math.min(1,volume/100))*.85;source.connect(gain);gain.connect(ctx.destination);active.add(source);
   source.onended=()=>{active.delete(source);source.disconnect();gain.disconnect();};
   try{source.start(0,clip[0],clip[1]);}catch(e){active.delete(source);}
  },
  stop(){for(const x of active)try{x.stop();}catch(e){}active.clear();},
  clips:Object.keys(clips)
 };
})();
