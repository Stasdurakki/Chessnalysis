/* Chessalytic wood-contact mix, edited from Stephan’s public-domain
   “Knocking on wood or door” recording. No third-party runtime requests. */
(()=>{
 const clips={"move":[[0.0,0.115],[0.135,0.115],[0.27,0.115],[0.405,0.115]],"capture":[[0.54,0.235],[0.795,0.235],[1.05,0.235]],"check":[[1.305,0.255],[1.58,0.255]],"castle":[[1.855,0.235],[2.11,0.235]],"promotion":[[2.365,0.32]],"correct":[[2.705,0.235],[2.96,0.235]],"wrong":[[3.215,0.25]],"start":[[3.485,0.33]],"win":[[3.835,0.48]],"loss":[[4.335,0.36]],"draw":[[4.715,0.33]],"low":[[5.065,0.28]],"offer":[[5.365,0.29]]};
 let ctx=null,buffer=null,bytes=null,loading=null,last=null,active=new Set(),previousClip=new Map(),generation=0;
 const download=()=>bytes?Promise.resolve(bytes):loading||(loading=fetch('chessalytic-wood.wav?v=3.3').then(r=>{if(!r.ok)throw Error('Sound unavailable');return r.arrayBuffer();}).then(b=>bytes=b).catch(()=>null).finally(()=>{loading=null;}));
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
   if(!unlocked){unlocked=true;}const bank=clips[kind]||clips.move,stamp=performance.now(),token=generation,b=await prepare();
   if(token!==generation||!b||!ctx||ctx.state!=='running'||document.hidden||performance.now()-stamp>900)return;
   // Avoid overlapping repeated poll/clock events; different game events can finish naturally.
   if(last&&last.kind===kind&&stamp-last.stamp<55)return;last={kind,stamp};
   const previous=previousClip.get(kind);let choice=Math.floor(Math.random()*bank.length);if(bank.length>1&&choice===previous)choice=(choice+1+Math.floor(Math.random()*(bank.length-1)))%bank.length;previousClip.set(kind,choice);const clip=bank[choice];
   const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=b;gain.gain.value=Math.max(0,Math.min(1,volume/100))*.85;source.connect(gain);gain.connect(ctx.destination);active.add(source);
   source.onended=()=>{active.delete(source);source.disconnect();gain.disconnect();};
   try{source.start(0,clip[0],clip[1]);}catch(e){active.delete(source);}
  },
  stop(){generation++;for(const x of active)try{x.stop();}catch(e){}active.clear();},
  clips:Object.keys(clips)
 };
})();
