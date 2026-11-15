import{createGame,command,step,STEP,WIDTH,HEIGHT,DURATION,FACILITIES,VARIANTS,dropSite,occupiedSite,grab,drag,release,scoreGame,waveInfo,ZONES,PLATFORMS,ROUTES,SKY_RETURN_Y}from'./engine.mjs';
import{loadArt,createRenderer}from'./renderer.mjs';
const $=s=>document.querySelector(s),game=$('#game'),stage=$('#stage'),targets=$('#tino-targets'),map=$('#map-viewport');
let state=createGame(),renderer,raf=0,last=0,acc=0,selected=null,pointer=null,samples=[],runId='',sent=false,lastUI=0;
let towerDrag=null, heldClient=null, lastWaveTip='';
const sectors=[...document.querySelectorAll('[data-map-zone]')], zones=Object.fromEntries(ZONES.map(z=>[z.id,z]));
const radar=$('#map-radar'), outline=$('#map-outline');
const ns='http://www.w3.org/2000/svg';
function mapRect(x,y,w,h,fill,parent=outline){
 const n=document.createElementNS(ns,'rect');
 for(const [key,v]of Object.entries({x,y,width:w,height:h,fill}))n.setAttribute(key,v);
 parent.appendChild(n);return n;
}
outline.setAttribute('viewBox',`0 0 ${WIDTH} ${HEIGHT}`);
for(const [i,z] of ZONES.entries())mapRect(z.x,0,z.end-z.x,HEIGHT,['#263846','#304a50','#293a50'][i]);
for(const p of PLATFORMS)mapRect(p.x,p.y,p.w,32,p.id==='ground'?'#83a89a':'#91bca9');
mapRect(0,SKY_RETURN_Y,WIDTH,12,'#608184');
const zonePulse=ZONES.map(z=>mapRect(z.x,0,z.end-z.x,22,'transparent'));
const viewportRect=mapRect(0,0,0,HEIGHT,'#fbd28817');viewportRect.setAttribute('stroke','#fbd288');viewportRect.setAttribute('stroke-width','4');
let arrivalKey='', currentRegion='';
const mapLimit=()=>Math.max(0,map.scrollWidth-map.clientWidth);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function updateMapNav(){
 const limit=mapLimit(),canPan=limit>2, renderedWidth=Math.max(1,stage.clientWidth);
 const progress=canPan?map.scrollLeft/limit:.5, near=ZONES[progress<.25?0:progress>.75?2:1];
 const display=canPan?near.name:'ì „ì²´ ë§µ';
 if(display!==currentRegion){currentRegion=display;$('#map-region').textContent=display;}
 for(const b of sectors)b.setAttribute('aria-pressed',String(canPan&&b.dataset.mapZone===near.id));
 document.querySelectorAll('.field-dossier li').forEach((li,i)=>li.dataset.active=String(canPan&&ZONES[i].id===near.id));
 viewportRect.setAttribute('x',String(map.scrollLeft/renderedWidth*WIDTH));
 viewportRect.setAttribute('width',String(Math.min(WIDTH,map.clientWidth/renderedWidth*WIDTH)));
}
function panTo(worldX,behavior='auto'){
 const limit=mapLimit(); if(!limit)return;
 map.scrollTo({left:clamp(worldX/WIDTH*stage.clientWidth-map.clientWidth/2,0,limit),behavior});
}
const overview=$('#overview'); let mapFocus=ZONES[0].focus;
overview.addEventListener('click',()=>{
 const next=map.dataset.overview!=='true';
 if(next)mapFocus=(map.scrollLeft+map.clientWidth/2)/stage.clientWidth*WIDTH;
 map.dataset.overview=String(next);overview.setAttribute('aria-pressed',String(next));
 overview.textContent=next?'í™•ëŒ€ ë³´ê¸°':'ë§µ ì „ì²´ ë³´ê¸°';
 if(!next)panTo(mapFocus);
 updateMapNav();
});
for(const button of sectors)button.addEventListener('click',()=>{
 if(map.dataset.overview==='true')overview.click();
 panTo(zones[button.dataset.mapZone].focus,matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth');
});
radar.addEventListener('click',event=>{
 const r=radar.getBoundingClientRect(); if(map.dataset.overview==='true')overview.click();
 panTo(event.detail===0?ZONES[1].focus:clamp((event.clientX-r.left)/r.width,0,1)*WIDTH);
 updateMapNav();
});
map.addEventListener('scroll',updateMapNav,{passive:true});
function insideMap(e){
 const a=map.getBoundingClientRect(), b=stage.getBoundingClientRect();
 return e.clientX>=a.left&&e.clientX<=a.right&&e.clientY>=b.top&&e.clientY<=b.bottom;
}
function panWhileDragging(dt){
 const e=towerDrag?.client??heldClient;
 if(!e||!insideMap(e)||!dt)return;
 const b=map.getBoundingClientRect(), edge=Math.min(56,b.width*.14);
 const l=clamp((b.left+edge-e.clientX)/edge,0,1),r=clamp((e.clientX-b.right+edge)/edge,0,1);
 if(!l&&!r)return;
 const before=map.scrollLeft;map.scrollLeft+=Math.round((r-l)*560*dt);
 if(before===map.scrollLeft)return;
 if(towerDrag)positionTower(e);
 else if(heldClient) {const p=coords(e);drag(state,p.x,p.y);}
}
const placementHelp='íƒ€ì›Œë¥¼ ëˆ„ë¥¸ ì±„ í†µë¡œë‚˜ í”Œëž«í¼ì˜ ë¹ˆ ì§€ì ìœ¼ë¡œ ëŒì–´ë‹¤ ë†“ìœ¼ì„¸ìš”.';
const ghost=document.createElement('div');ghost.className='tower-ghost';ghost.hidden=true;ghost.setAttribute('aria-hidden','true');document.body.appendChild(ghost);
function clearTower(){if(!towerDrag)return;const {button,id}=towerDrag;towerDrag=null;ghost.hidden=true;delete game.dataset.draggingTower;
 if(button.hasPointerCapture(id))button.releasePointerCapture(id);}
for(const button of document.querySelectorAll('[data-tower]')){
 button.addEventListener('pointerdown',e=>{if(e.button!==0||!e.isPrimary||state.phase!=='playing'||pointer!==null||towerDrag)return;
 e.preventDefault();const kind=button.dataset.tower;towerDrag={button,id:e.pointerId,point:null,kind};button.setPointerCapture(e.pointerId);
 ghost.replaceChildren(button.querySelector('img').cloneNode());ghost.hidden=false;game.dataset.draggingTower='true';towerMove(e);});
 button.addEventListener('pointermove',towerMove);
 button.addEventListener('pointerup',e=>{if(towerDrag?.id!==e.pointerId)return;towerMove(e);const {kind,point}=towerDrag;clearTower();
  placeFacility(kind,point);});
 for(const event of ['pointercancel','lostpointercapture'])button.addEventListener(event,e=>{if(towerDrag?.id===e.pointerId)clearTower();});
}
function towerMove(e){if(towerDrag?.id!==e.pointerId)return;
 towerDrag.client={clientX:e.clientX,clientY:e.clientY};
 positionTower(towerDrag.client);
}
function positionTower(e){
 const p=insideMap(e)?coords(e):null,site=p?dropSite(p.x,p.y):null;
 towerDrag.point=p;
 const ok=site!==null&&!occupiedSite(state,site)&&state.energy>=FACILITIES[towerDrag.kind].cost;
 ghost.dataset.valid=String(ok);
 const r=stage.getBoundingClientRect();
 ghost.style.left=`${site?r.left+site.x/WIDTH*r.width:e.clientX}px`;
 ghost.style.top=`${site?r.top+site.y/HEIGHT*r.height:e.clientY}px`;
 ghost.style.width=`${site?44/WIDTH*r.width:48}px`;
 ghost.style.height=`${site?54/HEIGHT*r.height:48}px`;
}

const nodes=new Map();const fmt=t=>`${Math.floor(t/60).toString().padStart(2,'0')}:${Math.floor(t%60).toString().padStart(2,'0')}`;
function coords(e){const r=stage.getBoundingClientRect();return{x:(e.clientX-r.left)/r.width*WIDTH,y:(e.clientY-r.top)/r.height*HEIGHT};}
function updateTargets(){for(const [id,node]of nodes)if(!state.units.some(u=>u.id===id)){node.remove();nodes.delete(id);}
 for(const u of state.units){let node=nodes.get(u.id);if(!node){node=document.createElement('button');node.className='tino-grab-target';node.type='button';node.dataset.tinoId=u.id;node.setAttribute('aria-label',`í‹°ë…¸ ${u.id} ìž¡ê¸°`);node.addEventListener('pointerdown',e=>{if(e.button!==0||state.phase!=='playing'||pointer!==null||towerDrag)return;const p=coords(e);if(grab(state,p.x,p.y,u.id)===null)return;e.preventDefault();selected=u.id;pointer=e.pointerId;heldClient={clientX:e.clientX,clientY:e.clientY};samples=[{x:e.clientX,y:e.clientY,t:e.timeStamp}];node.setPointerCapture(e.pointerId);node.focus({preventScroll:true});updateUI();});
 node.addEventListener('pointermove',e=>{if(e.pointerId!==pointer)return;e.preventDefault();const p=coords(e);heldClient={clientX:e.clientX,clientY:e.clientY};drag(state,p.x,p.y);samples.push({x:e.clientX,y:e.clientY,t:e.timeStamp});samples=samples.filter(v=>e.timeStamp-v.t<120);});
 const finish=(e,cancel)=>{if(e.pointerId!==pointer)return;const first=samples[0]||{x:e.clientX,y:e.clientY,t:e.timeStamp},dt=Math.max(.03,(e.timeStamp-first.t)/1000),r=stage.getBoundingClientRect();release(state,cancel?0:(e.clientX-first.x)/dt*WIDTH/r.width,cancel?0:(e.clientY-first.y)/dt*HEIGHT/r.height);pointer=null;heldClient=null;samples=[];if(node.hasPointerCapture(e.pointerId))node.releasePointerCapture(e.pointerId);updateUI();};
 node.addEventListener('pointerup',e=>finish(e,false));node.addEventListener('pointercancel',e=>finish(e,true));node.addEventListener('lostpointercapture',e=>{if(pointer===e.pointerId){release(state,0,0);pointer=null;heldClient=null;}});
 node.addEventListener('focus',()=>{selected=u.id;});node.addEventListener('keydown',e=>{if(state.phase!=='playing')return;if(e.key===' '){e.preventDefault();if(e.repeat)return;if(state.held===u.id)release(state,680,-460);else grab(state,u.x,u.y,u.id);updateUI();}else if(e.key.startsWith('Arrow')&&state.held===u.id){e.preventDefault();drag(state,u.x+(e.key==='ArrowRight'?30:e.key==='ArrowLeft'?-30:0),u.y+(e.key==='ArrowDown'?30:e.key==='ArrowUp'?-30:0));}});targets.appendChild(node);nodes.set(u.id,node);}
 node.dataset.grounded=String(u.grounded);node.style.left=`${u.x/WIDTH*100}%`;node.style.top=`${u.y/HEIGHT*100}%`;node.disabled=state.phase!=='playing';node.setAttribute('aria-pressed',String(u.held));node.setAttribute('aria-label',`${VARIANTS[u.kind].name} ${u.id} ${u.held?'ìž¡íž˜':u.thrown?'ë‚ ì•„ê°€ëŠ” ì¤‘':u.slowed?'ëŠë ¤ì§':'ìž¡ê¸°'}`);
 }}
function placeFacility(kind,point){
 if(state.phase!=='playing'||pointer!==null||towerDrag||!point||!Object.hasOwn(FACILITIES,kind))return false;
 const {name,cost}=FACILITIES[kind];
 const site=dropSite(point.x,point.y);
 const used=occupiedSite(state,site);
 const ok=site&&command(state,'buildAt',{kind,...point});
 $('#placement-note').textContent=ok?`${name} ì„¤ì¹˜ ì™„ë£Œ.`:!site?placementHelp:used?'ì´ë¯¸ ì‹œì„¤ì´ ìžˆëŠ” ê³³ì´ì—ìš”. ì¡°ê¸ˆ ì˜†ì— ë†“ì•„ë³´ì„¸ìš”.':`ì—ë„ˆì§€ê°€ ë¶€ì¡±í•´ìš”. ${name}ì—ëŠ” ${cost}ê°€ í•„ìš”í•©ë‹ˆë‹¤.`;
 updateUI();return Boolean(ok);
}
function updateUI(){const playing=state.phase==='playing',wave=waveInfo(state.time);for(const b of document.querySelectorAll('[data-tower]'))if(!towerDrag)b.disabled=!playing||state.energy<FACILITIES[b.dataset.tower].cost;$('#clock').textContent=fmt(state.time);$('#energy').textContent=Math.floor(state.energy);$('#ally-hp').value=state.hp;$('#ally-value').textContent=`${state.hp} / 10`;$('#saved').textContent=`ë³´ë‚¸ í‹°ë…¸ ${state.saved}`;$('#rescued').textContent=state.saved;$('#wave').textContent=`${wave.index} / 5`;$('#wave-name').textContent=wave.name;
 $('#wave-countdown').firstChild.textContent=fmt(Math.max(0,Math.ceil(wave.end-state.time)))+' ë‚¨ìŒ Â· ê²½ê³¼ ';
 $('#wave-progress').max=wave.end-wave.start;$('#wave-progress').value=Math.max(0,Math.min(wave.end,state.time)-wave.start);
 const brief=state.time>=DURATION?'ì›¨ì´ë¸Œ ì¢…ë£Œ. ë‚¨ì€ í‹°ë…¸ë¥¼ ëª¨ë‘ íšŒìˆ˜í•˜ë©´ ì„±ê³µì´ì—ìš”.':wave.brief;
 if(lastWaveTip!==brief){lastWaveTip=brief;$('#wave-tip').textContent=brief;}
 const nextKey=String(wave.nextAt)+'|'+wave.nextZones.join(',');
 if(nextKey!==arrivalKey){
  arrivalKey=nextKey; const nextNames=wave.nextZones.map(id=>zones[id]?.name).filter(Boolean);
  $('#next-route').textContent=wave.nextAt===null?'ì¶”ê°€ ì§„ìž… ì—†ìŒ':`ë‹¤ìŒ Â· ${nextNames.join(' + ')||wave.nextRoutes.map(id=>ROUTES[id]).join(' + ')}`;
  zonePulse.forEach((node,i)=>node.setAttribute('fill',wave.nextZones.includes(ZONES[i].id)?'#7eeab3':'transparent'));
 }
 $('#phase-label').textContent=state.phase==='ready'?'ì¤€ë¹„':state.time<DURATION?'êµìˆ˜ë‹˜ ì§€í‚¤ê¸°':'ë‚¨ì€ í‹°ë…¸ ë³´ë‚´ê¸°';$('#pause').disabled=!['playing','paused'].includes(state.phase);$('#pause').textContent=state.phase==='paused'?'ê³„ì†í•˜ê¸° Â· P':'ì¼ì‹œì •ì§€ Â· P';$('#select-tino').disabled=!playing||!state.units.length;$('#throw-tino').disabled=!playing||!state.units.some(u=>u.id===selected);$('#selection-note').textContent=selected&&state.units.some(u=>u.id===selected)?`í‹°ë…¸ ${selected} ì„ íƒ Â· ìž¡ì•„ì„œ ì›€ì§ì´ê±°ë‚˜ â€˜ë³´ë‚´ê¸°â€™ë¥¼ ëˆ„ë¥´ì„¸ìš”.`:'í‹°ë…¸ ëª¸ì„ ìž¡ê±°ë‚˜, ë‹¤ìŒ í‹°ë…¸ ì„ íƒìœ¼ë¡œ ì‹œìž‘í•˜ì„¸ìš”.';
 $('#battle-summary').textContent=`êµìˆ˜ë‹˜ ${state.hp}/10 Â· ë°©ë¬¸ ì¤‘ ${state.units.length}ëª… Â· íšŒìˆ˜ ${state.saved}ëª… Â· ${state.time<DURATION?'ë‚¨ì€ ì‹œê°„ '+fmt(DURATION-state.time):'ë‚¨ì€ í‹°ë…¸ë¥¼ ëª¨ë‘ ë³´ë‚´ì„¸ìš”.'}`;updateTargets();}
function cover(title,copy,kicker,button){$('#cover').hidden=false;$('#cover-title').textContent=title;$('#cover-description').textContent=copy;$('#cover-kicker').textContent=kicker;$('#start').textContent=button;}
function pause(){if(!command(state,'pause'))return;clearTower();pointer=null;heldClient=null;samples=[];cancelAnimationFrame(raf);cover('ìž ê¹ ì‰¬ì–´ê°€ìš”.','ì‹œê°„ê³¼ ì‹œì„¤, í‹°ë…¸ì˜ ì›€ì§ìž„ì´ ëª¨ë‘ ë©ˆì·„ì–´ìš”.','PAUSED','ê³„ì†í•˜ê¸°');updateUI();renderer.render(state);}
function end(){cancelAnimationFrame(raf);clearTower();pointer=null;heldClient=null;if(!sent){sent=true;window.dispatchEvent(new CustomEvent('idiots:game-result',{detail:{game:'campus-line',score:scoreGame(state),runId}}));}const won=state.phase==='won';cover(won?'êµìˆ˜ë‹˜ì„ ì§€ì¼°ì–´ìš”!':'ë‹¤ìŒ ë‹¹ë²ˆë„ ë¶€íƒí•´ìš”.',`ë³´ë‚¸ í‹°ë…¸ ${state.saved}ëª… Â· ${state.score}ì . ${won?'ëª¨ë‘ ë¬´ì‚¬ížˆ ë°”ê¹¥ìœ¼ë¡œ!':'ì‹œì„¤ì„ ë³´ì¡°ë¡œ ì“°ê³  í‹°ë…¸ë¥¼ ë©€ë¦¬ ë˜ì ¸ ë³´ì„¸ìš”.'}`,won?'MISSION COMPLETE':'RETRY / ë‹¤ì‹œ í•  ìˆ˜ ìžˆì–´ìš”','ë‹¤ì‹œ í”Œë ˆì´');updateUI();$('#start').focus({preventScroll:true});}
function loop(now){if(state.phase!=='playing')return;const dt=last?Math.min(.10,(now-last)/1000):0;last=now;panWhileDragging(dt);acc+=dt;while(acc>=STEP&&state.phase==='playing'){step(state);acc-=STEP;}renderer.render(state);updateTargets();if(now-lastUI>100){updateUI();lastUI=now;}if(['won','lost'].includes(state.phase))end();else raf=requestAnimationFrame(loop);}
function run(){last=0;acc=0;$('#cover').hidden=true;updateUI();cancelAnimationFrame(raf);raf=requestAnimationFrame(loop);}
$('#start').addEventListener('click',()=>{if(state.phase==='paused')command(state,'resume');else{state=createGame();selected=null;sent=false;panTo(ZONES[0].focus);updateMapNav();$('#placement-note').textContent=placementHelp;runId=crypto.randomUUID();command(state,'start');}run();});
$('#pause').addEventListener('click',()=>{if(state.phase==='paused'){command(state,'resume');run();}else pause();});
$('#select-tino').addEventListener('click',()=>{if(!state.units.length)return;const i=state.units.findIndex(u=>u.id===selected);const next=state.units[(i+1)%state.units.length];selected=next.id;
 const r=map.getBoundingClientRect(),a=stage.getBoundingClientRect(),x=a.left+next.x/WIDTH*a.width;if(x<r.left+35||x>r.right-35)panTo(next.x);nodes.get(selected)?.focus({preventScroll:true});updateUI();});
$('#throw-tino').addEventListener('click',()=>{const u=state.units.find(u=>u.id===selected);if(!u)return;if(state.held===null)grab(state,u.x,u.y,u.id);if(state.held===u.id)release(state,680,-460);updateUI();});
$('#help').addEventListener('click',()=>{pause();$('#guide').hidden=!$('#guide').hidden;$('#help').setAttribute('aria-expanded',String(!$('#guide').hidden));});$('#close-help').addEventListener('click',()=>{$('#guide').hidden=true;$('#help').setAttribute('aria-expanded','false');$('#help').focus();});
game.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#guide').hidden){e.preventDefault();$('#guide').hidden=true;$('#help').setAttribute('aria-expanded','false');$('#help').focus();return;}if(e.key==='Escape'||(e.key.toLowerCase()==='p'&&!/SELECT|INPUT/.test(e.target.tagName))){e.preventDefault();if(state.phase==='paused'){command(state,'resume');run();}else pause();}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});window.addEventListener('blur',pause);window.addEventListener('pagehide',pause);window.addEventListener('resize',()=>{if(pointer!==null||towerDrag)pause();updateMapNav();});
try{renderer=createRenderer(stage,await loadArt(),matchMedia('(prefers-reduced-motion:reduce)').matches);renderer.render(state);$('#start').disabled=false;$('#start').textContent='ë‹¹ë²ˆ ì‹œìž‘';updateMapNav();updateUI();}catch(e){$('#cover-title').textContent='ê·¸ë¦¼ì„ ë¶ˆëŸ¬ì˜¤ì§€ ëª»í–ˆì–´ìš”.';$('#cover-description').textContent='ì—°ê²°ì„ í™•ì¸í•˜ê³  ìƒˆë¡œê³ ì¹¨í•´ ì£¼ì„¸ìš”.';console.error(e);}