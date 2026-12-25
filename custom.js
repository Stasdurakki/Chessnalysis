'use strict'
const $=id=>document.getElementById(id), art=$('art'),ctx=art.getContext('2d')
let rules={}, strokes=[], drawing=false, icons={},positions=[],moves=[],selected=-1,timer,level,jump,repeat,legal=[],over
function draw(){
 ctx.clearRect(0,0,320,320)
 ctx.lineWidth=22;ctx.lineCap=ctx.lineJoin='round';ctx.strokeStyle='#fff5dc'
 for(const line of strokes){
 ctx.beginPath();ctx.moveTo(...line[0]);for(const p of line)ctx.lineTo(...p);ctx.stroke()
 }
}
function point(e){const r=art.getBoundingClientRect();return [(e.clientX-r.left)*320/r.width,(e.clientY-r.top)*320/r.height]}
art.onpointerdown=e=>{if(drawing)return;drawing=true;art.setPointerCapture(e.pointerId);strokes.push([point(e)]);draw()}
art.onpointermove=e=>{if(drawing&&art.hasPointerCapture(e.pointerId)){strokes.at(-1).push(point(e));draw()}}
art.onlostpointercapture=()=>drawing=false
$('undo').onclick=()=>{strokes.pop();draw()}
$('clear').onclick=()=>{strokes=[];draw()}
function grid(){
 $('grid').replaceChildren()
 for(let y=-3;y<=3;y++)for(let x=-3;x<=3;x++){
 const k=[x,y],v=rules[k]||0,b=document.createElement('button')
 b.textContent=['','●','×','✦'][v];b.style.color=['','#76d9c0','#ff8995','#ffc174'][v]
 b.ariaLabel=k+' '+['empty','move','capture','both'][v]
 if(!x&&!y){b.disabled=true;b.textContent='♟';b.style.background='#766396'}
 b.onclick=()=>{rules[k]=v===+$('brush').value?0:+$('brush').value;grid()}
 $('grid').append(b)
 }
}
$('reset').onclick=()=>{rules={};grid()}
const fields=['piece','replace','level','jump','repeat'],key='chessalytic.studio1'
$('save').onclick=()=>{
 try{localStorage.setItem(key,JSON.stringify({rules,strokes,options:fields.map((id,i)=>i<3?$(id).value:$(id).checked)}));$('msg').textContent='Design saved.'}catch{$('msg').textContent='Storage unavailable.'}
}
const saved=JSON.parse(localStorage.getItem(key)||'null')
if(saved){rules=saved.rules;strokes=saved.strokes;fields.forEach((id,i)=>$(id)[i<3?'value':'checked']=saved.options[i])}
else{
 strokes=[[[55,245],[98,131],[152,153],[241,54],[224,178],[173,220],[55,245]],[[154,153],[146,182],[174,171]],[[63,163],[31,200]],[[140,255],[100,280]]]
 for(let i of [-1,1])for(let j of [-1,1]){rules[[i,2*j]]=rules[[2*i,j]]=3}
 rules[[0,-1]]=3
}
draw();grid()
const side=p=>!p?0:p===p.toUpperCase()?1:-1
const straight=[[1,0],[-1,0],[0,1],[0,-1]],diagonal=[[1,1],[1,-1],[-1,1],[-1,-1]],all=straight.concat(diagonal)
const dirs={k:all,q:all,r:straight,b:diagonal,n:diagonal.flatMap(([x,y])=>[[2*x,y],[x,2*y]])}
const gcd=(a,b)=>b?gcd(b,a%b):a
function pseudo(b,s,target=-1){
 const out=[]
 for(let a=0;a<64;a++){
 if(side(b[a])!==s)continue
 const type=b[a].toLowerCase(),row=a>>3
 const vectors=type==='p'?[[0,-s,1],[-1,-s,2],[1,-s,2]]:dirs[type]
 for(let [dx,dy,mask=3] of vectors){
 if(type==='x')dy*=s
 const count=type==='x'?(repeat?7:1):type==='p'?(dx===0&&row===(s===1?6:1)?2:1):'qrb'.includes(type)?7:1
 let x=a%8,y=row
 for(let j=0;j<count;j++){
 x+=dx;y+=dy
 if(x<0||x>7||y<0||y>7)break
 const t=y*8+x
 if(type==='x'&&!jump){
 const g=gcd(Math.abs(dx),Math.abs(dy))
 let blocked=false
 for(let h=1;h<g;h++)if(b[t-h*(dy*8+dx)/g])blocked=true
 if(blocked)break
 }
 if(side(b[t])===s)break
 if(mask&(b[t]?2:1)){
 if(t===target)return true
 if(target<0)out.push([a,t])
 }
 if(b[t])break
 }
 }
 }
 return target<0?out:false
}
function check(b,s){return pseudo(b,-s,b.indexOf(s===1?'K':'k'))}
function apply(b,[a,t]){
 const c=b.slice();c[t]=b[a]==='P'&&t<8?'Q':b[a]==='p'&&t>=56?'q':b[a];c[a]='';return c
}
function options(b,s){return pseudo(b,s).filter(m=>b[m[1]].toLowerCase()!=='k'&&!check(apply(b,m),s))}
const val={p:100,n:315,b:330,r:500,q:900,k:0,x:400}
function score(b){
 let n=0
 b.forEach((p,i)=>{if(p)n+=side(p)*(val[p.toLowerCase()]+8-Math.abs(i%8-3.5)-Math.abs((i>>3)-3.5))})
 return n
}
function choose(b,list){
 if(level===1)return list[Math.floor(Math.random()*list.length)]
 const end=performance.now()+650
 function search(c,s,d,alpha,beta){
 if(performance.now()>end)throw 'timeout'
 if(!d)return score(c)*s
 const ms=options(c,s)
 if(!ms.length)return check(c,s)?-50000-d:0
 let best=-Infinity
 for(const m of ms){
 best=Math.max(best,-search(apply(c,m),-s,d-1,-beta,-alpha))
 alpha=Math.max(alpha,best);if(alpha>=beta)break
 }
 return best
 }
 let best=list[0]
 for(let d=1;d<=level;d++){
 let high=-Infinity,pick
 try{for(const m of list){
 const v=-search(apply(b,m),1,d-1,-Infinity,Infinity)+Math.random()*(level===2?24:3)
 if(v>high){high=v;pick=m}
 }}catch(e){if(e==='timeout')break;throw e}
 best=pick
 }
 return best
}
const square=i=>'abcdefgh'[i%8]+(8-(i>>3))
function play(m){moves.push(m);positions.push(apply(positions.at(-1),m));turn()}
function turn(){
 clearTimeout(timer);selected=-1
 const s=moves.length%2?-1:1,b=positions.at(-1),checked=check(b,s)
 legal=options(b,s)
 over=!legal.length||positions.filter((p,i)=>i%2===moves.length%2&&p.join('.')===b.join('.')).length>=3
 $('status').textContent=!legal.length?(checked?(s===1?'Black':'White')+' wins by checkmate':'Stalemate'):over?'Draw by repetition':(s===1?'White to move':level?'Bot is thinking…':'Black to move')+(checked?' · Check':'')
 $('log').textContent=$('piece').value+' · '+moves.slice(-8).map(([a,t])=>square(a)+'–'+square(t)).join('  ')
 render()
 if(!over&&s===-1&&level)timer=setTimeout(()=>play(choose(b,legal)),850)
}
function render(){
 $('board').replaceChildren()
 positions.at(-1).forEach((p,i)=>{
 const el=document.createElement('button'),target=legal.find(([a,t])=>a===selected&&t===i)
 el.className=[(i+(i>>3))%2?'dark':'',side(p)===1?'white':'',selected===i?'active':'',target?p?'target hit':'target':''].join(' ')
 el.ariaLabel=square(i)+' '+p
 if(p.toLowerCase()==='x'){const img=new Image();img.src=icons[p];img.alt=$('piece').value;el.append(img)}
 else if(p)el.textContent='♚♛♜♝♞♟'['kqrbnp'.indexOf(p.toLowerCase())]
 el.onclick=()=>{
 if(over||level&&moves.length%2)return
 if(target)return play(target)
 selected=selected!==i&&legal.some(m=>m[0]===i)?i:-1;render()
 }
 $('board').append(el)
 })
}
function start(){
 if(!ctx.getImageData(0,0,320,320).data.some(v=>v))return $('msg').textContent='Draw a piece first.'
 dirs.x=Object.entries(rules).filter(([k,v])=>v).map(([k,v])=>[...k.split(',').map(Number),v])
 if(!dirs.x.length)return $('msg').textContent='Choose at least one destination.'
 jump=$('jump').checked;repeat=$('repeat').checked;level=+$('level').value
 val.x=Math.min(1250,100+dirs.x.reduce((n,[x,y,v])=>n+(v===3?35:v===2?25:12)*(repeat?2:1),0))
 const row='rnbqkbnr'.replaceAll($('replace').value,'x')
 const b=[...row+'pppppppp'+' '.repeat(32)+'PPPPPPPP'+row.toUpperCase()].map(p=>p.trim())
 if(check(b,1)||check(b,-1))return $('msg').textContent='A king starts in check. Change the replacement or movement rules.'
 icons.X=art.toDataURL();ctx.save();ctx.globalCompositeOperation='source-in';ctx.fillStyle='#171827';ctx.fillRect(0,0,320,320);icons.x=art.toDataURL();ctx.restore();draw()
 moves=[];positions=[b];$('studio').hidden=true;$('game').hidden=false;turn();scrollTo(0,0)
}
$('start').onclick=$('again').onclick=start
$('edit').onclick=()=>{clearTimeout(timer);$('studio').hidden=false;$('game').hidden=true;$('msg').textContent=''}
$('back').onclick=()=>{if(moves.length){const n=level&&moves.length%2===0?2:1;moves.length-=n;positions.length-=n;turn()}}
