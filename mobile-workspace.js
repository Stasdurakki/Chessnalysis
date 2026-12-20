/* One tabbed tools area across desktop and mobile; the page scrolls normally. */
(()=>{
 const workspace=document.getElementById('workspace'), bar=document.getElementById('mobile-tools');
 const groups={analysis:[['Import',[0]],['Insights',[1]],['Moves',[2]],['Graph',[3,4]],['Report',[5,6,7]]],editor:[['Pieces',[0]],['Settings',[1]]],training:[['Setup',[0]],['Practice',[1]]],play:[['Setup',[0]],['Game',[1]]],online:[['Game',[0,1]],['Fun',[2]]]};
 let page='', selected=0, previousReady=false;
 function sync(requested){
  const panel=[...workspace.querySelectorAll('.page-panel')].find(p=>!p.hidden), name=panel?.id.replace('-panel','')||'', config=groups[name];
  if(!config||workspace.hidden){if(bar.hidden)bar.hidden=false;bar.replaceChildren();workspace.classList.remove('mobile-active');page='';return;}
  workspace.classList.add('mobile-active');
  const cards=[...panel.children].filter(x=>x.classList.contains('card'));
  const ready=name==='analysis'?cards[7]&&!cards[7].hidden:name==='training'||name==='play'||name==='online'?!cards[1]?.hidden:false;
  if(page!==name){page=name;selected=name==='online'?0:ready?1:0;previousReady=ready;}
  else if(ready&&!previousReady)selected=name==='online'?0:1;
  else if(!ready&&previousReady)selected=0;
  previousReady=ready;
  if(typeof requested==='string'){const i=config.findIndex(g=>g[0]===requested);if(i>=0)selected=i;}
  const available=config.map(g=>g[1].some(j=>cards[j]&&!cards[j].hidden));
  if(!available[selected])selected=Math.max(0,available.indexOf(true));
  cards.forEach((c,j)=>c.classList.toggle('mobile-inactive',!config[selected][1].includes(j)));
  const hideBar=name==='online'&&available.filter(Boolean).length<2;if(bar.hidden!==hideBar)bar.hidden=hideBar;
  const signature=name+':'+selected+':'+available.join(',');
  if(bar.dataset.signature===signature&&bar.children.length)return;
  bar.dataset.signature=signature;bar.replaceChildren();
  config.forEach(([label],i)=>{if(!available[i])return;const b=document.createElement('button');b.type='button';b.textContent=label;b.className=i===selected?'active':'';b.setAttribute('aria-pressed',String(i===selected));b.onclick=()=>{selected=i;sync();if(label==='Import'&&document.getElementById('import-body').hidden)document.getElementById('toggle-import').click();};bar.append(b);});
 }
 new MutationObserver(()=>sync()).observe(workspace,{subtree:true,attributes:true,attributeFilter:['hidden']});
 window.addEventListener('chessalytic:tab',e=>sync(e.detail));
 sync();
})();
