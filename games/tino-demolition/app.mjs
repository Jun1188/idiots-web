import {createGame,setAim,trajectory,fire,step,undo,pause,resume,LEVELS,MATERIALS,WORLD,DT,AMMO,selectAmmo,chargePower,pointerAim,zoneScore,nextZone,levelGoal} from './engine.mjs';
import {loadArt,createRenderer} from './renderer.mjs';
const $=selector=>document.querySelector(selector);
const canvas=$('#stage'),root=$('#game'),stageTabs=[...document.querySelectorAll('.stage-track a')];
const stageKeys=['central','e','tip'];
const initialStage=Math.max(0,stageKeys.indexOf(new URLSearchParams(location.search).get('stage')));
let state=createGame(initialStage),renderer,preview=null,raf=0,last=0,accumulator=0,drag=null,loaded=false,lastPhase='aim';
let pan=null, shotKey='', materialHits=new Map();
let chargeFrame=0,runId=crypto.randomUUID(),resultSent=false,audioContext=null,soundEnabled=false,lastSound=0;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
function effectSound(kind){
 if(!soundEnabled||!audioContext||audioContext.state!=='running')return;
 const now=audioContext.currentTime;if(now-lastSound<.06)return;lastSound=now;
 const osc=audioContext.createOscillator(),gain=audioContext.createGain();
 osc.type=kind==='glass'?'sine':'triangle';const frequency=kind==='launch'?420:kind==='glass'?980:125;
 osc.frequency.setValueAtTime(frequency,now);osc.frequency.exponentialRampToValueAtTime(frequency*.35,now+.12);
 gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.045,now+.005);gain.gain.exponentialRampToValueAtTime(.0001,now+.14);
 osc.connect(gain);gain.connect(audioContext.destination);osc.start(now);osc.stop(now+.15);osc.onended=()=>{osc.disconnect();gain.disconnect();};
}
$('#sound-enabled').addEventListener('change',async event=>{
 soundEnabled=event.target.checked;if(!soundEnabled)return;
 try{const Context=window.AudioContext||window.webkitAudioContext;if(!Context)throw new Error('unsupported');audioContext ||= new Context();await audioContext.resume();effectSound('launch');}
 catch(_){soundEnabled=false;event.target.checked=false;announce('ì´ ë¸Œë¼ìš°ì €ì—ì„œ íš¨ê³¼ìŒì„ ì‚¬ìš©í•  ìˆ˜ ì—†ì–´ìš”.');}
});
function announce(text){$('#announcement').textContent=text;}
function targetText(){
  if(!preview?.impact)return 'ê¶¤ì ì„ ì¡°ì ˆí•´ ë³´ì„¸ìš”';
  const hit=preview.impact;
  if(hit.type==='block'){
    const b=state.blocks.find(b=>b.id===hit.id);
    const facadeLabel={brick:'ë²½ëŒ ì¡°ê°',glass:'ìœ ë¦¬ ì¡°ê°',pillar:'ë°›ì¹¨ ì¡°ê°',roof:'ì²˜ë§ˆ ì¡°ê°'};
    const label={pin:'ì›í†µ ìŠ¤í† í¼',roller:'êµ´ëŸ¬ê°€ëŠ” ì›í†µ',domino:'ë„ë¯¸ë…¸'}[b.mechanic]||(b.facadeParent&&facadeLabel[b.kind])||MATERIALS[b.kind].label;
    const roof=hit.roofStrike||hit.rooftop;
    return `${roof?'ì˜¥ìƒ ë‚™í•˜ íƒ€ê²©':'ì²« ì¶©ëŒ'}: ${label}${b.hp<b.maxHp?' Â· ì†ìƒë¨':''}`;
  }
  return hit.type==='barrier'?'ê°€ë¦¼ë§‰ì— ë§‰í˜€ìš”. ê°ë„ë¥¼ ë†’ì—¬ë³´ì„¸ìš”.':hit.type==='ground'?'ë°”ë‹¥ì— ë‹¿ì•„ìš”. ì„¸ê¸°Â·ê°ë„ë¥¼ ì¡°ì ˆí•˜ì„¸ìš”.':'í™”ë©´ ë°–ìœ¼ë¡œ ë²—ì–´ë‚˜ìš”.';
}
function refresh(){
  const definition=LEVELS[state.level];
  const alive=state.blocks.filter(b=>b.hp>0).length, progress=levelGoal(state);
  const parentCount=new Set(state.blocks.map(b=>b.facadeParent||b.id)).size;
  stageTabs.forEach((li,index)=>{if(index===state.level){if(li.getAttribute('aria-current')!=='page')li.setAttribute('aria-current','page');}else if(li.hasAttribute('aria-current'))li.removeAttribute('aria-current');});
  canvas.dataset.remainingBlocks=String(alive);
  canvas.dataset.totalBlocks=String(state.blocks.length);
  canvas.dataset.remainingHp=String(Math.round(state.blocks.reduce((sum,b)=>sum+Math.max(0,b.hp),0)));
  canvas.dataset.bonusScore=String(state.bonusScore);canvas.dataset.bonusRemaining=String(state.targets.filter(t=>!t.collected).length);
  canvas.dataset.angle=String(state.angle);canvas.dataset.power=String(state.power);
  $('#level-name').textContent=definition.name;
  $('#ammo').textContent=`ë‚¨ì€ ë°œ ${state.shotsLeft} / ${definition.shots}`;
  $('#damage').textContent=`ë¶•ê´´ ${Math.round(progress.destroyed/parentCount*100)}%`;
  const goal=$('#stage-goal'),goalText=`í•„ìˆ˜ ëª¨í˜• ${progress.collected}/${progress.total} Â· ë¶•ê´´ ${Math.min(progress.destroyed,progress.needed)}/${progress.needed}`;
  if(goal.textContent!==goalText)goal.textContent=goalText;
  const roofMobs=state.targets.filter(t=>t.rooftop&&!t.required), roofProgress=$('#roof-progress');
  const roofText=`ì˜¥ìƒ ë³´ë„ˆìŠ¤ ${roofMobs.filter(t=>t.collected).length}/${roofMobs.length}`;
  roofProgress.hidden=!roofMobs.length;if(roofProgress.textContent!==roofText)roofProgress.textContent=roofText;
  $('#remaining').textContent=`ë‚¨ì€ ì¡°ê° ${alive}ê°œ Â· ë³´ë„ˆìŠ¤ ${state.bonusScore}ì `;
  $('#charge').value=state.power;
  $('#angle-value').textContent=`${state.angle}Â°`;$('#power-value').textContent=`${state.power}%`;
  const aiming=loaded&&state.phase==='aim';
  $('#aim-handle').disabled=!aiming;$('#aim-handle').hidden=!aiming;
  document.querySelectorAll('[name=ammo-type]').forEach(input=>{input.disabled=!aiming||Boolean(drag);input.checked=input.value===state.ammoType;});
  $('#undo').disabled=!loaded||!state.lastShot||state.phase==='paused';
  $('#reset').disabled=!loaded;
  $('#pause').disabled=!loaded||['won','lost'].includes(state.phase);
  $('#pause').textContent=state.phase==='paused'?'ê³„ì†í•˜ê¸°':'ì¼ì‹œì •ì§€';
  const roofHit=Boolean(state.lastImpact?.roofStrike||state.lastImpact?.rooftop||state.events.some(e=>e.type==='roof-impact'&&e.time>=state.lastImpact?.at));
  $('#target').textContent=state.phase==='aim'?targetText():state.phase==='flight'?'í‹°ë…¸ ë¹„í–‰ ì¤‘':state.phase==='settling'?(roofHit?'ì˜¥ìƒ ëª…ì¤‘ Â· ì§€ë¶• ì¡°ê°ì´ í”ë“¤ë ¤ìš”':'ì¶©ëŒê³¼ ì—°ì‡„ë¥¼ ì§€ì¼œë³´ì„¸ìš”'):state.phase==='paused'?'ì¼ì‹œì •ì§€ Â· ì¡°ì¤€ê³¼ ë¹„í–‰ì´ ë©ˆì·„ì–´ìš”.':state.phase==='won'?'í¼ì¦ ì™„ë£Œ':'ë‚¨ì€ ë°œì„ ëª¨ë‘ ì‚¬ìš©í–ˆì–´ìš”.';
  $('#brief').textContent=definition.brief;
  const feedback=state.shotDestroyed?`${state.shotDestroyed}ê°œ ${state.shotDestroyed>1?'ì—°ì‡„ íŒŒê´´':'íŒŒê´´'}`:'';
  if($('#shot-feedback').textContent!==feedback)$('#shot-feedback').textContent=feedback;
  const key=runId+':'+state.used+':'+(state.undoCount||0);
  if(key!==shotKey){shotKey=key;materialHits=new Map();}
  if(state.lastImpact)for(const ev of state.events){
    if(ev.type!=='facade-hit'||ev.time<state.lastImpact.at)continue;
    const existing=materialHits.get(ev.id);if(!existing||ev.broken||!existing.broken)materialHits.set(ev.id,ev);
  }
  const hits=[...materialHits.values()], glass=hits.filter(e=>e.kind==='glass'&&e.broken).length, walls=hits.filter(e=>e.kind!=='glass'&&e.broken).length;
  const cracks=hits.filter(e=>!e.broken&&e.cracked).length;
  const chips=hits.length-glass-walls-cracks;
  const feedbackParts=[roofHit&&'ì˜¥ìƒ ëª…ì¤‘',glass&&`ìœ ë¦¬ ì¡°ê° ${glass}ê°œ`,walls&&`ë¶€ìž¬ íƒˆë½ ${walls}ê°œ`,cracks&&`ê· ì—´ ${cracks}ê³³`,chips&&`ì¶©ê²© ${chips}ê³³`].filter(Boolean);
  const material=$('#material-feedback'),feedbackText=feedbackParts.join(' Â· ');
  if(material.textContent!==feedbackText)material.textContent=feedbackText;material.hidden=!feedbackText;
  const finished=['won','lost'].includes(state.phase);
  $('#result').hidden=!finished;
  if(finished){
    if(!resultSent){
      resultSent=true;
      const score=zoneScore(state);
      const detail={game:'angry-tino',score,runId};
      window.dispatchEvent(new CustomEvent('idiots:game-result',{detail}));
      if(window.parent!==window)window.parent.postMessage({type:'idiots:game-result',...detail},location.origin);
    }
    const won=state.phase==='won';
    $('#result-title').textContent=won?'í¼ì¦ ì™„ë£Œ':'í•œ ë²ˆ ë” ì¡°ì¤€í•´ ë³¼ê¹Œìš”?';
    $('#result-description').textContent=`${zoneScore(state).toLocaleString('ko-KR')}ì  Â· ${state.used}ë°œ ì‚¬ìš© Â· ${won?`ë³„ ${state.stars}ê°œ`:'ë°œì‚¬ íšŸìˆ˜ ì†Œì§„'}`;
    $('#next').textContent=state.level<LEVELS.length-1?'ë‹¤ìŒ êµ¬ì— â†’':'ì²˜ìŒë¶€í„° ë‹¤ì‹œ';
  }
}
function camera(reset=false,follow=true){
 const wrap=$('.stage-wrap'),r=canvas.getBoundingClientRect();
 const scale=r.width/WORLD.width;
 const maximum=Math.max(0,wrap.scrollWidth-wrap.clientWidth);
 if(reset)wrap.scrollLeft=0;
 else if(follow&&((state.phase==='flight'&&state.projectile)||(state.phase==='settling'&&state.lastImpact?.type==='block'))){
  const focus=state.phase==='settling'?state.lastImpact.x:state.projectile.x;
  const target=Math.max(0,Math.min(maximum,focus*scale-wrap.clientWidth*.42));
  wrap.scrollLeft=reduced?target:wrap.scrollLeft+(target-wrap.scrollLeft)*.14;
 }
 canvas.dataset.cameraX=String(wrap.scrollLeft/scale);
 $('#map-left').disabled=state.phase==='flight'||Boolean(drag)||wrap.scrollLeft<1;
 $('#map-right').disabled=state.phase==='flight'||Boolean(drag)||wrap.scrollLeft>=maximum-1;
 $('#map-impact').disabled=!state.lastImpact||state.lastImpact.type==='miss'||Boolean(drag)||maximum<2;
 canvas.dataset.viewportWorldWidth=String(wrap.clientWidth/scale);
 canvas.dataset.phase=state.phase;
 canvas.dataset.worldWidth=String(WORLD.width);
 canvas.dataset.shooterX=String(WORLD.origin.x);
 canvas.dataset.shooterY=String(WORLD.origin.y);
 canvas.dataset.projectileX=state.projectile?String(state.projectile.x):'';
 canvas.dataset.projectileY=state.projectile?String(state.projectile.y):'';
}
function paint(){if(renderer)renderer.render(state,preview,Boolean(drag));camera();}
function aim(){preview=trajectory(state);refresh();paint();}
function stopLoop(){cancelAnimationFrame(raf);raf=0;last=0;accumulator=0;}
function loop(now){
  raf=0;if(!['flight','settling'].includes(state.phase))return;
  const delta=last?Math.min((now-last)/1000,.08):0;last=now;accumulator+=delta;
  while(accumulator>=DT&&['flight','settling'].includes(state.phase)){step(state);accumulator-=DT;}
  paint();refresh();
  if(state.phase!==lastPhase){
    if(state.phase==='settling'){effectSound(state.ammoType==='glass'?'glass':'impact');}
    if(state.phase==='settling')announce(state.lastImpact.type==='block'?`ëª…ì¤‘! í•„ìˆ˜ ëª¨í˜• ${levelGoal(state).total-levelGoal(state).collected}ê°œ ë‚¨ìŒ.`:'ë¹—ë‚˜ê°”ì–´ìš”. ë‹¤ìŒ ë°œì€ ê¶¤ì ì˜ ëì„ í™•ì¸í•˜ì„¸ìš”.');
    if(state.phase==='aim'&&lastPhase==='settling'){const goal=levelGoal(state);announce(`ì´ë²ˆ ë°œë¡œ ë¶€ìž¬ ${state.shotDestroyed}ê°œ ë¶•ê´´ Â· í•„ìˆ˜ ëª¨í˜• ${goal.collected}/${goal.total}.`);}
    if(state.phase==='won')announce(`${LEVELS[state.level].name} ì™„ë£Œ. ${state.used}ë°œ, ë³„ ${state.stars}ê°œ.`);
    if(state.phase==='lost')announce('ë‚¨ì€ ë°œì„ ëª¨ë‘ ì‚¬ìš©í–ˆìŠµë‹ˆë‹¤. ì ìˆ˜ë¥¼ í™•ì¸í•˜ê³  ë‹¤ìŒ êµ¬ì—ìœ¼ë¡œ ì´ë™í•  ìˆ˜ ìžˆì–´ìš”.');
    lastPhase=state.phase;
  }
  if(['flight','settling'].includes(state.phase))raf=requestAnimationFrame(loop);
  else{stopLoop();if(state.phase==='aim'){camera(true);aim();}else $('#next').focus({preventScroll:true});}
}
function launch(){cancelAnimationFrame(chargeFrame);chargeFrame=0;if(!loaded||!fire(state))return;drag=null;canvas.classList.remove('aiming');preview=null;lastPhase='flight';refresh();effectSound('launch');announce('ë°œì‚¬!');raf=requestAnimationFrame(loop);}
function reset(level=state.level){cancelCharge();stopLoop();runId=crypto.randomUUID();resultSent=false;state=createGame(level);
 const address=new URL(location.href);address.searchParams.set('stage',stageKeys[state.level]);
 if(address.href!==location.href)history.replaceState(null,'',address);
 lastPhase='aim';drag=null;canvas.classList.remove('aiming');camera(true);aim();}
function togglePause(force=false){
  if(!loaded)return;
  cancelCharge();
  if(state.phase==='paused'&&!force){resume(state);lastPhase=state.phase;if(['flight','settling'].includes(state.phase))raf=requestAnimationFrame(loop);refresh();paint();return;}
  if(pause(state)){stopLoop();drag=null;canvas.classList.remove('aiming');refresh();paint();announce('ì¼ì‹œì •ì§€í–ˆìŠµë‹ˆë‹¤. ê³„ì†í•˜ê¸°ë¥¼ ëˆ„ë¥´ë©´ ì´ì–´ì§‘ë‹ˆë‹¤.');}
}
document.querySelectorAll('[name=ammo-type]').forEach(input=>input.addEventListener('change',()=>{if(selectAmmo(state,input.value))aim();}));
$('#undo').addEventListener('click',()=>{if(undo(state)){cancelCharge();stopLoop();lastPhase='aim';camera(true);aim();announce('ë§ˆì§€ë§‰ í•œ ë°œì„ ë˜ëŒë ¸ìŠµë‹ˆë‹¤.');}});
$('#reset').addEventListener('click',()=>reset());
$('#next').addEventListener('click',()=>{reset(nextZone(state));$('#aim-handle').focus({preventScroll:true});});
$('#pause').addEventListener('click',()=>togglePause());
$('#overview').addEventListener('click',()=>{cancelCharge();const enabled=$('.stage-wrap').classList.toggle('overview');$('#overview').setAttribute('aria-pressed',String(enabled));$('#overview').textContent=enabled?'ê°€ê¹Œì´ ë³´ê¸°':'ë§µ ì „ì²´ ë³´ê¸°';camera(true);aim();});
$('#fullscreen').addEventListener('click',async()=>{cancelCharge();try{if(document.fullscreenElement)await document.exitFullscreen();else{await root.requestFullscreen();root.focus({preventScroll:true});}}catch(_){announce('ì´ ë¸Œë¼ìš°ì €ì—ì„œëŠ” ì „ì²´ í™”ë©´ì„ ì§€ì›í•˜ì§€ ì•Šì•„ìš”. ê°€ë¡œë¡œ ëŒë¦¬ë©´ ë„“ê²Œ ë³¼ ìˆ˜ ìžˆì–´ìš”.');}});
$('.stage-wrap').addEventListener('scroll',()=>{camera(false,false);},{passive:true});
const coordinates=event=>{const r=canvas.getBoundingClientRect();return{x:(event.clientX-r.left)/r.width*WORLD.width,y:(event.clientY-r.top)/r.height*WORLD.height};};
function tickCharge(now){
  if(!drag||state.phase!=='aim')return;
  updatePull(now);aim();
  chargeFrame=requestAnimationFrame(tickCharge);
}
function updatePull(now){
 if(drag.origin){
  const model=pointerAim(drag.dx||0,drag.dy||0,now-drag.started,state.angle,drag.side);
  drag.side=model.side;setAim(state,model.angle,model.power);
 }else setAim(state,state.angle,chargePower(now-drag.started));
}
function beginCharge(id,origin=null){
  if(drag||state.phase!=='aim'||!loaded)return false;
  drag={id,origin,angle:state.angle,power:state.power,started:performance.now()};
  canvas.classList.add('aiming');tickCharge(performance.now());return true;
}
function cancelCharge(){
  cancelAnimationFrame(chargeFrame);chargeFrame=0;
  if(!drag)return;
  const previous=drag;drag=null;canvas.classList.remove('aiming');
  setAim(state,previous.angle,previous.power);
  if(typeof previous.id==='number'&&canvas.hasPointerCapture(previous.id))canvas.releasePointerCapture(previous.id);
}
const viewport=$('.stage-wrap');
function panMap(delta){
 viewport.scrollLeft+=delta;
 camera();
}
$('#map-left').addEventListener('click',()=>panMap(-viewport.clientWidth*.65));
$('#map-right').addEventListener('click',()=>panMap(viewport.clientWidth*.65));
$('#map-impact').addEventListener('click',()=>{
 if(!state.lastImpact||state.lastImpact.type==='miss')return;
 const px=state.lastImpact.x*canvas.getBoundingClientRect().width/WORLD.width;
 viewport.scrollTo({left:Math.max(0,px-viewport.clientWidth*.53),behavior:reduced?'instant':'smooth'});
});
viewport.addEventListener('keydown',event=>{
 if(event.target!==viewport||!['ArrowLeft','ArrowRight'].includes(event.key))return;
 event.preventDefault();panMap((event.key==='ArrowLeft'?-1:1)*viewport.clientWidth*.35);
});
viewport.addEventListener('pointerdown',event=>{
 if(event.button!==0||!event.isPrimary||drag||pan)return;
 if(event.target===$('#aim-handle')&&beginCharge(event.pointerId,coordinates(event))){
   root.focus({preventScroll:true});canvas.setPointerCapture(event.pointerId);event.preventDefault();return;
 }
 // Touch uses the native horizontal scroller. Mouse drag pans the same viewport.
 if(event.pointerType==='mouse'&&event.target===canvas&&state.phase!=='flight'){
  pan={id:event.pointerId,x:event.clientX,scroll:viewport.scrollLeft};
  viewport.setPointerCapture(event.pointerId);viewport.classList.add('panning');event.preventDefault();
 }
});
viewport.addEventListener('pointermove',event=>{
 if(pan&&event.pointerId===pan.id){viewport.scrollLeft=pan.scroll+pan.x-event.clientX;camera();return;}
 if(!drag||event.pointerId!==drag.id)return;
 const p=coordinates(event);drag.dx=p.x-drag.origin.x;drag.dy=p.y-drag.origin.y;
 updatePull(performance.now());aim();
});
function finishDrag(event,cancelled=false){
 if(pan&&event.pointerId===pan.id){pan=null;viewport.classList.remove('panning');return;}
 if(!drag||event.pointerId!==drag.id)return;
 if(cancelled){cancelCharge();aim();return;}
 const id=drag.id,p=coordinates(event);drag.dx=p.x-drag.origin.x;drag.dy=p.y-drag.origin.y;
 if(Math.hypot(drag.dx,drag.dy)<15){cancelCharge();aim();return;}
 updatePull(performance.now());
 drag=null;cancelAnimationFrame(chargeFrame);chargeFrame=0;canvas.classList.remove('aiming');
 if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
 launch();
}
viewport.addEventListener('pointerup',event=>finishDrag(event));
viewport.addEventListener('pointercancel',event=>finishDrag(event,true));
viewport.addEventListener('lostpointercapture',event=>finishDrag(event,true));
window.addEventListener('resize',()=>{cancelCharge();if(loaded)aim();});
// Pointer charging is cancellable even if focus was outside the game when the drag began.
// Clear drag before releasing capture so pointerup/lostcapture cannot launch afterwards.
window.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&drag){event.preventDefault();event.stopPropagation();cancelCharge();aim();}
},true);
function closeHelp(){$('#help').hidden=true;$('#help-button').setAttribute('aria-expanded','false');$('#help-button').focus();}
$('#help-button').addEventListener('click',()=>{if(!$('#help').hidden){closeHelp();return;}togglePause(true);$('#help').hidden=false;$('#help-button').setAttribute('aria-expanded','true');$('#close-help').focus();});
$('#close-help').addEventListener('click',closeHelp);
root.addEventListener('keydown',event=>{
  if(event.ctrlKey||event.metaKey||event.altKey)return;
  const key=event.key.toLowerCase();
  if(key==='escape'){event.preventDefault();if(drag){cancelCharge();aim();}else if(!$('#help').hidden)closeHelp();else togglePause(true);return;}
  const onAim=event.target===canvas||event.target===$('#aim-handle')||event.target===root;
  if(!onAim)return;
  if(['arrowup','arrowdown','arrowleft','arrowright'].includes(key)){event.preventDefault();setAim(state,state.angle+(['arrowup','arrowleft'].includes(key)?1:-1),state.power);aim();}
  if(key===' '){event.preventDefault();if(!event.repeat)beginCharge('keyboard');}
  if(!event.repeat&&key==='p')togglePause();
  if(!event.repeat&&key==='u')$('#undo').click();
});
root.addEventListener('keyup',event=>{
  if(event.key===' '&&drag?.id==='keyboard'){
    event.preventDefault();setAim(state,state.angle,chargePower(performance.now()-drag.started));drag=null;launch();
  }
});
root.addEventListener('focusout',event=>{if(event.target===$('#aim-handle')&&drag?.id==='keyboard'){cancelCharge();aim();}});
window.addEventListener('blur',()=>togglePause(true));
document.addEventListener('visibilitychange',()=>{if(document.hidden)togglePause(true);});
window.addEventListener('pagehide',()=>togglePause(true));
try{const art=await loadArt();renderer=createRenderer(canvas,art,reduced);$('#badge').src=renderer.badgeUrl();document.querySelectorAll('[data-ammo-art]').forEach(img=>img.src=renderer.spriteUrl(img.dataset.ammoArt));loaded=true;$('#loading').hidden=true;aim();}
catch(error){$('#loading').textContent='ê·¸ë¦¼ì„ ë¶ˆëŸ¬ì˜¤ì§€ ëª»í–ˆì–´ìš”. ì—°ê²°ì„ í™•ì¸í•˜ê³  ìƒˆë¡œê³ ì¹¨í•´ ì£¼ì„¸ìš”.';console.error('Angry Tino art load failed',error);}