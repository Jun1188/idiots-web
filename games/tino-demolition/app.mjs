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
 catch(_){soundEnabled=false;event.target.checked=false;announce('이 브라우저에서 효과음을 사용할 수 없어요.');}
});
function announce(text){$('#announcement').textContent=text;}
function targetText(){
  if(!preview?.impact)return '궤적을 조절해 보세요';
  const hit=preview.impact;
  if(hit.type==='block'){
    const b=state.blocks.find(b=>b.id===hit.id);
    const facadeLabel={brick:'벽돌 조각',glass:'유리 조각',pillar:'받침 조각',roof:'처마 조각'};
    const label={pin:'원통 스토퍼',roller:'굴러가는 원통',domino:'도미노'}[b.mechanic]||(b.facadeParent&&facadeLabel[b.kind])||MATERIALS[b.kind].label;
    const roof=hit.roofStrike||hit.rooftop;
    return `${roof?'옥상 낙하 타격':'첫 충돌'}: ${label}${b.hp<b.maxHp?' · 손상됨':''}`;
  }
  return hit.type==='barrier'?'가림막에 막혀요. 각도를 높여보세요.':hit.type==='ground'?'바닥에 닿아요. 세기·각도를 조절하세요.':'화면 밖으로 벗어나요.';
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
  $('#ammo').textContent=`남은 발 ${state.shotsLeft} / ${definition.shots}`;
  $('#damage').textContent=`붕괴 ${Math.round(progress.destroyed/parentCount*100)}%`;
  const goal=$('#stage-goal'),goalText=`필수 모형 ${progress.collected}/${progress.total} · 붕괴 ${Math.min(progress.destroyed,progress.needed)}/${progress.needed}`;
  if(goal.textContent!==goalText)goal.textContent=goalText;
  const roofMobs=state.targets.filter(t=>t.rooftop&&!t.required), roofProgress=$('#roof-progress');
  const roofText=`옥상 보너스 ${roofMobs.filter(t=>t.collected).length}/${roofMobs.length}`;
  roofProgress.hidden=!roofMobs.length;if(roofProgress.textContent!==roofText)roofProgress.textContent=roofText;
  $('#remaining').textContent=`남은 조각 ${alive}개 · 보너스 ${state.bonusScore}점`;
  $('#charge').value=state.power;
  $('#angle-value').textContent=`${state.angle}°`;$('#power-value').textContent=`${state.power}%`;
  const aiming=loaded&&state.phase==='aim';
  $('#aim-handle').disabled=!aiming;$('#aim-handle').hidden=!aiming;
  document.querySelectorAll('[name=ammo-type]').forEach(input=>{input.disabled=!aiming||Boolean(drag);input.checked=input.value===state.ammoType;});
  $('#undo').disabled=!loaded||!state.lastShot||state.phase==='paused';
  $('#reset').disabled=!loaded;
  $('#pause').disabled=!loaded||['won','lost'].includes(state.phase);
  $('#pause').textContent=state.phase==='paused'?'계속하기':'일시정지';
  const roofHit=Boolean(state.lastImpact?.roofStrike||state.lastImpact?.rooftop||state.events.some(e=>e.type==='roof-impact'&&e.time>=state.lastImpact?.at));
  $('#target').textContent=state.phase==='aim'?targetText():state.phase==='flight'?'티노 비행 중':state.phase==='settling'?(roofHit?'옥상 명중 · 지붕 조각이 흔들려요':'충돌과 연쇄를 지켜보세요'):state.phase==='paused'?'일시정지 · 조준과 비행이 멈췄어요.':state.phase==='won'?'퍼즐 완료':'남은 발을 모두 사용했어요.';
  $('#brief').textContent=definition.brief;
  const feedback=state.shotDestroyed?`${state.shotDestroyed}개 ${state.shotDestroyed>1?'연쇄 파괴':'파괴'}`:'';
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
  const feedbackParts=[roofHit&&'옥상 명중',glass&&`유리 조각 ${glass}개`,walls&&`부재 탈락 ${walls}개`,cracks&&`균열 ${cracks}곳`,chips&&`충격 ${chips}곳`].filter(Boolean);
  const material=$('#material-feedback'),feedbackText=feedbackParts.join(' · ');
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
    $('#result-title').textContent=won?'퍼즐 완료':'한 번 더 조준해 볼까요?';
    $('#result-description').textContent=`${zoneScore(state).toLocaleString('ko-KR')}점 · ${state.used}발 사용 · ${won?`별 ${state.stars}개`:'발사 횟수 소진'}`;
    $('#next').textContent=state.level<LEVELS.length-1?'다음 구역 →':'처음부터 다시';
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
    if(state.phase==='settling')announce(state.lastImpact.type==='block'?`명중! 필수 모형 ${levelGoal(state).total-levelGoal(state).collected}개 남음.`:'빗나갔어요. 다음 발은 궤적의 끝을 확인하세요.');
    if(state.phase==='aim'&&lastPhase==='settling'){const goal=levelGoal(state);announce(`이번 발로 부재 ${state.shotDestroyed}개 붕괴 · 필수 모형 ${goal.collected}/${goal.total}.`);}
    if(state.phase==='won')announce(`${LEVELS[state.level].name} 완료. ${state.used}발, 별 ${state.stars}개.`);
    if(state.phase==='lost')announce('남은 발을 모두 사용했습니다. 점수를 확인하고 다음 구역으로 이동할 수 있어요.');
    lastPhase=state.phase;
  }
  if(['flight','settling'].includes(state.phase))raf=requestAnimationFrame(loop);
  else{stopLoop();if(state.phase==='aim'){camera(true);aim();}else $('#next').focus({preventScroll:true});}
}
function launch(){cancelAnimationFrame(chargeFrame);chargeFrame=0;if(!loaded||!fire(state))return;drag=null;canvas.classList.remove('aiming');preview=null;lastPhase='flight';refresh();effectSound('launch');announce('발사!');raf=requestAnimationFrame(loop);}
function reset(level=state.level){cancelCharge();stopLoop();runId=crypto.randomUUID();resultSent=false;state=createGame(level);
 const address=new URL(location.href);address.searchParams.set('stage',stageKeys[state.level]);
 if(address.href!==location.href)history.replaceState(null,'',address);
 lastPhase='aim';drag=null;canvas.classList.remove('aiming');camera(true);aim();}
function togglePause(force=false){
  if(!loaded)return;
  cancelCharge();
  if(state.phase==='paused'&&!force){resume(state);lastPhase=state.phase;if(['flight','settling'].includes(state.phase))raf=requestAnimationFrame(loop);refresh();paint();return;}
  if(pause(state)){stopLoop();drag=null;canvas.classList.remove('aiming');refresh();paint();announce('일시정지했습니다. 계속하기를 누르면 이어집니다.');}
}
document.querySelectorAll('[name=ammo-type]').forEach(input=>input.addEventListener('change',()=>{if(selectAmmo(state,input.value))aim();}));
$('#undo').addEventListener('click',()=>{if(undo(state)){cancelCharge();stopLoop();lastPhase='aim';camera(true);aim();announce('마지막 한 발을 되돌렸습니다.');}});
$('#reset').addEventListener('click',()=>reset());
$('#next').addEventListener('click',()=>{reset(nextZone(state));$('#aim-handle').focus({preventScroll:true});});
$('#pause').addEventListener('click',()=>togglePause());
$('#overview').addEventListener('click',()=>{cancelCharge();const enabled=$('.stage-wrap').classList.toggle('overview');$('#overview').setAttribute('aria-pressed',String(enabled));$('#overview').textContent=enabled?'가까이 보기':'맵 전체 보기';camera(true);aim();});
$('#fullscreen').addEventListener('click',async()=>{cancelCharge();try{if(document.fullscreenElement)await document.exitFullscreen();else{await root.requestFullscreen();root.focus({preventScroll:true});}}catch(_){announce('이 브라우저에서는 전체 화면을 지원하지 않아요. 가로로 돌리면 넓게 볼 수 있어요.');}});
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
catch(error){$('#loading').textContent='그림을 불러오지 못했어요. 연결을 확인하고 새로고침해 주세요.';console.error('Angry Tino art load failed',error);}