/* Desktop side tabs and a dismissible, scrollable phone tools sheet. */
(()=>{
 const $=id=>document.getElementById(id);
 const workspace=$('workspace'), bar=$('mobile-tools'), dock=$('mobile-tools-dock'), side=$('workspace-side'), backdrop=$('mobile-tools-backdrop'), closeButton=$('mobile-sheet-close');
 const media=matchMedia('(max-width: 680px)');
 const groups={analysis:[['Import',[0]],['Insights',[1]],['Moves',[2]],['Graph',[3,4]],['Report',[5,6,7]]],editor:[['Pieces',[0]],['Settings',[1]]],training:[['Setup',[0]],['Practice',[1]]],play:[['Setup',[0]],['Game',[1]]],online:[['Game',[0,1]],['Fun',[2]]]};
 let page='',selected=0,previousReady=false,sheetOpen=false,wasMobile=media.matches;
 const setShown=(el,visible)=>{if(el.hidden===visible)el.hidden=!visible;};
 const focusBoard=()=>document.body.classList.contains('focus-board');
 function sheet(open,restore=false){
  sheetOpen=!!(open&&media.matches&&page&&!focusBoard()&&!workspace.hidden);
  workspace.classList.toggle('tools-sheet-open',sheetOpen);
  const phone=!!(media.matches&&page&&!workspace.hidden);
  setShown(dock,phone&&!focusBoard());
  setShown(backdrop,sheetOpen);
  // Closed tools must not receive focus from the keyboard or assistive tech.
  side.inert=phone&&!sheetOpen;
  if(phone&&!sheetOpen)side.setAttribute('aria-hidden','true');else side.removeAttribute('aria-hidden');
  for(const b of dock.children){const active=sheetOpen&&Number(b.dataset.tool)===selected;b.classList.toggle('active',active);b.setAttribute('aria-expanded',String(active));}
  if(restore&&phone&&!sheetOpen)dock.querySelector('[data-tool="'+selected+'"]')?.focus({preventScroll:true});
 }
 function sync(requested){
  const panel=[...workspace.querySelectorAll('.page-panel')].find(p=>!p.hidden), name=panel?.id.replace('-panel','')||'', config=groups[name];
  if(!config||workspace.hidden){page='';previousReady=false;workspace.classList.remove('mobile-active');bar.replaceChildren();dock.replaceChildren();bar.dataset.signature='';setShown(bar,false);sheet(false);return;}
  workspace.classList.add('mobile-active');
  const cards=[...panel.children].filter(x=>x.classList.contains('card'));
  const ready=!!(name==='analysis'?cards[7]&&!cards[7].hidden:name==='training'||name==='play'||name==='online'?cards[1]&&!cards[1].hidden:false);
  const changed=page!==name, newlyReady=ready&&!previousReady;
  const freshOpening=()=>name==='training'&&!$('coach-panel').hidden&&!$('coach-knowledge').hidden;
  if(changed){page=name;selected=name==='online'?0:ready?1:0;sheetOpen=!ready||freshOpening();}
  else if(newlyReady){selected=name==='online'?0:1;sheetOpen=freshOpening();}
  else if(!ready&&previousReady){selected=0;sheetOpen=true;}
  previousReady=ready;
  if(media.matches&&!wasMobile)sheetOpen=!ready||freshOpening();
  wasMobile=media.matches;
  if(typeof requested==='string'){
   const i=config.findIndex(g=>g[0]===requested);
   if(i>=0){selected=i;if(requested==='Import'||requested==='Setup')sheetOpen=true;if(requested==='Game'||requested==='Insights'||requested==='Practice')sheetOpen=freshOpening();}
  }
  const available=config.map(g=>g[1].some(j=>cards[j]&&!cards[j].hidden));
  if(!available[selected])selected=Math.max(0,available.indexOf(true));
  cards.forEach((c,j)=>c.classList.toggle('mobile-inactive',!config[selected][1].includes(j)));
  const hideBar=name==='online'&&available.filter(Boolean).length<2;
  setShown(bar,!hideBar);
  const signature=name+':'+selected+':'+available.join(',');
  if(bar.dataset.signature!==signature||!dock.children.length){
   bar.dataset.signature=signature;bar.replaceChildren();dock.replaceChildren();
   config.forEach(([label],i)=>{
    if(!available[i])return;
    const b=document.createElement('button');b.type='button';b.textContent=label;b.className=i===selected?'active':'';b.setAttribute('aria-pressed',String(i===selected));
    const choose=()=>{selected=i;if(label==='Import'&&$('import-body').hidden)$('toggle-import').click();};
    b.onclick=()=>{choose();sync();};bar.append(b);
    const d=document.createElement('button');d.type='button';d.dataset.tool=String(i);d.textContent=label;d.setAttribute('aria-controls','workspace-side');
    d.onclick=()=>{if(sheetOpen&&selected===i){sheet(false,true);return;}choose();sheetOpen=true;sync();closeButton.focus({preventScroll:true});};dock.append(d);
   });
  }
  $('mobile-sheet-title').textContent=config[selected][0];
  sheet(sheetOpen);
 }
 closeButton.addEventListener('click',()=>sheet(false,true));
 backdrop.addEventListener('click',()=>sheet(false,true));
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&sheetOpen&&!document.querySelector('dialog[open]'))sheet(false,true);});
 // When placing pieces, selecting a piece returns the player to the board.
 $('piece-palette').addEventListener('click',e=>{if(e.target.closest('button')&&media.matches)sheet(false,true);});
 $('coach-yes').addEventListener('click',()=>{if(media.matches)sheet(false,true);});
 new MutationObserver(()=>sync()).observe(workspace,{subtree:true,attributes:true,attributeFilter:['hidden']});
 new MutationObserver(()=>{if(page)sheet(focusBoard()?false:sheetOpen);}).observe(document.body,{attributes:true,attributeFilter:['class']});
 media.addEventListener('change',()=>sync());
 window.addEventListener('chessalytic:tab',e=>sync(e.detail));
 sync();
})();
