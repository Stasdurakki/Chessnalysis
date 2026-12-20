/* Mobile workspace: existing controls remain in their original DOM nodes. */
(()=>{
 const workspace=document.getElementById('workspace'), bar=document.getElementById('mobile-tools');
 const groups={analysis:[['Import',[0]],['Insights',[1]],['Moves',[2]],['Graph',[3,4]],['Report',[5,6,7]]],editor:[['Pieces',[0]],['Settings',[1]]],training:[['Setup',[0]],['Practice',[1]]],play:[['Setup',[0]],['Game',[1]]]};
 let page='', selected=0, previousReady=false;
 function sync(){
  const panel=[...workspace.querySelectorAll('.page-panel')].find(p=>!p.hidden), name=panel?.id.replace('-panel','')||'', config=groups[name];
  if(!config||workspace.hidden){bar.replaceChildren();workspace.classList.remove('mobile-active');page='';return;}
  workspace.classList.add('mobile-active');
  const cards=[...panel.children].filter(x=>x.classList.contains('card'));
  const ready=name==='analysis'?cards.slice(2).some(c=>!c.hidden):name==='training'||name==='play'?!cards[1]?.hidden:false;
  if(page!==name){page=name;selected=ready?(name==='analysis'?1:1):0;previousReady=ready;}
  else if(ready&&!previousReady)selected=1;
  else if(!ready&&previousReady)selected=0;
  previousReady=ready;
  const available=config.map((g,i)=>g[1].some(j=>cards[j]&&!cards[j].hidden));
  if(!available[selected])selected=Math.max(0,available.indexOf(true));
  cards.forEach((c,j)=>c.classList.toggle('mobile-inactive',!config[selected][1].includes(j)));
  const signature=name+':'+selected+':'+available.join(',');
  if(bar.dataset.signature===signature&&bar.children.length)return;
  bar.dataset.signature=signature;bar.replaceChildren();
  config.forEach(([label],i)=>{if(!available[i])return;const b=document.createElement('button');b.type='button';b.textContent=label;b.className=i===selected?'active':'';b.setAttribute('aria-pressed',String(i===selected));b.onclick=()=>{selected=i;sync();panel.scrollTop=0;};bar.append(b);});
 }
 new MutationObserver(sync).observe(workspace,{subtree:true,attributes:true,attributeFilter:['hidden']});
 sync();
})();
