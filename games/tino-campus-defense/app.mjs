import{createGame,command,step,STEP,WIDTH,HEIGHT,DURATION,FACILITIES,PADS,VARIANTS,dropSite,occupiedSite,grab,drag,release,scoreGame}from'./engine.mjs';
import{loadArt,createRenderer}from'./renderer.mjs';
const $=s=>document.querySelector(s),game=$('#game'),stage=$('#stage'),targets=$('#tino-targets');
let state=createGame(),renderer,raf=0,last=0,acc=0,selected=null,pointer=null,samples=[],runId='',sent=false,lastUI=0;
let towerDrag=null;
const placementHelp='타워를 누른 채 통로나 플랫폼의 빈 지점으로 끌어다 놓으세요.';
$('#build-slot').replaceChildren(...PADS.map((p,i)=>new Option(`${p.lane} ${i+1}번 위치`,String(i))));
const ghost=document.createElement('div');ghost.className='tower-ghost';ghost.hidden=true;ghost.setAttribute('aria-hidden','true');document.body.appendChild(ghost);
function clearTower(){if(!towerDrag)return;const {button,id}=towerDrag;towerDrag=null;ghost.hidden=true;delete game.dataset.draggingTower;
 if(button.hasPointerCapture(id))button.releasePointerCapture(id);}
for(const button of document.querySelectorAll('[data-tower]')){
 button.addEventListener('pointerdown',e=>{if(e.button!==0||!e.isPrimary||state.phase!=='playing'||pointer!==null||towerDrag)return;
 const kind=button.dataset.tower;towerDrag={button,id:e.pointerId,point:null,kind};button.setPointerCapture(e.pointerId);
 ghost.replaceChildren(button.querySelector('img').cloneNode());ghost.hidden=false;game.dataset.draggingTower='true';towerMove(e);});
 button.addEventListener('pointermove',towerMove);
 button.addEventListener('pointerup',e=>{if(towerDrag?.id!==e.pointerId)return;towerMove(e);const {kind,point}=towerDrag;clearTower();
  placeFacility(kind,{point});});
 for(const event of ['pointercancel','lostpointercapture'])button.addEventListener(event,e=>{if(towerDrag?.id===e.pointerId)clearTower();});
 button.addEventListener('click',e=>{if(e.detail===0){$('#build-slot').focus();$('#placement-note').textContent='위치를 고른 뒤 아래 설치 버튼을 누르세요.';}});
}
function towerMove(e){if(towerDrag?.id!==e.pointerId)return;const p=coords(e),site=dropSite(p.x,p.y);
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
 for(const u of state.units){let node=nodes.get(u.id);if(!node){node=document.createElement('button');node.className='tino-grab-target';node.type='button';node.dataset.tinoId=u.id;node.setAttribute('aria-label',`티노 ${u.id} 잡기`);node.addEventListener('pointerdown',e=>{if(e.button!==0||state.phase!=='playing'||pointer!==null||towerDrag)return;const p=coords(e);if(grab(state,p.x,p.y,u.id)===null)return;e.preventDefault();selected=u.id;pointer=e.pointerId;samples=[{...p,t:e.timeStamp}];node.setPointerCapture(e.pointerId);node.focus({preventScroll:true});updateUI();});
 node.addEventListener('pointermove',e=>{if(e.pointerId!==pointer)return;e.preventDefault();const p=coords(e);drag(state,p.x,p.y);samples.push({...p,t:e.timeStamp});samples=samples.filter(v=>e.timeStamp-v.t<120);});
 const finish=(e,cancel)=>{if(e.pointerId!==pointer)return;const p=coords(e),first=samples[0]||{...p,t:e.timeStamp},dt=Math.max(.03,(e.timeStamp-first.t)/1000);release(state,cancel?0:(p.x-first.x)/dt,cancel?0:(p.y-first.y)/dt);pointer=null;samples=[];if(node.hasPointerCapture(e.pointerId))node.releasePointerCapture(e.pointerId);updateUI();};
 node.addEventListener('pointerup',e=>finish(e,false));node.addEventListener('pointercancel',e=>finish(e,true));node.addEventListener('lostpointercapture',e=>{if(pointer===e.pointerId){release(state,0,0);pointer=null;}});
 node.addEventListener('focus',()=>{selected=u.id;});node.addEventListener('keydown',e=>{if(state.phase!=='playing')return;if(e.key===' '){e.preventDefault();if(e.repeat)return;if(state.held===u.id)release(state,680,-460);else grab(state,u.x,u.y,u.id);updateUI();}else if(e.key.startsWith('Arrow')&&state.held===u.id){e.preventDefault();drag(state,u.x+(e.key==='ArrowRight'?30:e.key==='ArrowLeft'?-30:0),u.y+(e.key==='ArrowDown'?30:e.key==='ArrowUp'?-30:0));}});targets.appendChild(node);nodes.set(u.id,node);}
 node.dataset.grounded=String(u.grounded);node.style.left=`${u.x/WIDTH*100}%`;node.style.top=`${u.y/HEIGHT*100}%`;node.disabled=state.phase!=='playing';node.setAttribute('aria-pressed',String(u.held));node.setAttribute('aria-label',`${VARIANTS[u.kind].name} ${u.id} ${u.held?'잡힘':u.thrown?'날아가는 중':u.slowed?'느려짐':'잡기'}`);
 }}
function placeFacility(kind,{slot,point}){
 if(state.phase!=='playing'||pointer!==null||towerDrag||!Object.hasOwn(FACILITIES,kind))return false;
 const {name,cost}=FACILITIES[kind];
 const site=point?dropSite(point.x,point.y):PADS[slot];
 const used=occupiedSite(state,site);
 const ok=site&&(point?command(state,'buildAt',{kind,...point}):command(state,'build',`${kind}:${slot}`));
 $('#placement-note').textContent=ok?`${name} 설치 완료.`:!site?placementHelp:used?'이미 시설이 있는 곳이에요. 조금 옆에 놓아보세요.':`에너지가 부족해요. ${name}에는 ${cost}가 필요합니다.`;
 updateUI();return Boolean(ok);
}
function updateUI(){const playing=state.phase==='playing';for(const b of document.querySelectorAll('[data-tower]'))if(!towerDrag)b.disabled=!playing||state.energy<FACILITIES[b.dataset.tower].cost;$('#clock').textContent=fmt(state.time);$('#energy').textContent=Math.floor(state.energy);$('#ally-hp').value=state.hp;$('#ally-value').textContent=`${state.hp} / 10`;$('#saved').textContent=`보낸 티노 ${state.saved}`;$('#rescued').textContent=state.saved;$('#wave').textContent=`${Math.min(5,Math.floor(state.time/36)+1)} / 5`;
 $('#phase-label').textContent=state.phase==='ready'?'준비':state.time<DURATION?'교수님 지키기':'남은 티노 보내기';$('#pause').disabled=!['playing','paused'].includes(state.phase);$('#pause').textContent=state.phase==='paused'?'계속하기 · P':'일시정지 · P';$('#select-tino').disabled=!playing||!state.units.length;$('#throw-tino').disabled=!playing||!state.units.some(u=>u.id===selected);$('#selection-note').textContent=selected&&state.units.some(u=>u.id===selected)?`티노 ${selected} 선택 · 잡아서 움직이거나 ‘보내기’를 누르세요.`:'티노 몸을 잡거나, 다음 티노 선택으로 시작하세요.';
 const slot=Number($('#build-slot').value),used=occupiedSite(state,PADS[slot]);for(const b of document.querySelectorAll('[data-build]'))b.disabled=!playing||used||state.energy<FACILITIES[b.dataset.build].cost;$('#build-note').textContent=used?'이 위치에는 이미 시설이 있어요. 다른 위치를 선택하세요.':'시설은 보조 역할이에요. 직접 잡고 보내는 것이 핵심!';$('#battle-summary').textContent=`교수님 ${state.hp}/10 · 방문 중 ${state.units.length}명 · 회수 ${state.saved}명 · ${state.time<DURATION?'남은 시간 '+fmt(DURATION-state.time):'남은 티노를 모두 보내세요.'}`;updateTargets();}
function cover(title,copy,kicker,button){$('#cover').hidden=false;$('#cover-title').textContent=title;$('#cover-description').textContent=copy;$('#cover-kicker').textContent=kicker;$('#start').textContent=button;}
function pause(){if(!command(state,'pause'))return;clearTower();pointer=null;samples=[];cancelAnimationFrame(raf);cover('잠깐 쉬어가요.','시간과 시설, 티노의 움직임이 모두 멈췄어요.','PAUSED','계속하기');updateUI();renderer.render(state);}
function end(){cancelAnimationFrame(raf);clearTower();pointer=null;if(!sent){sent=true;window.dispatchEvent(new CustomEvent('idiots:game-result',{detail:{game:'campus-line',score:scoreGame(state),runId}}));}const won=state.phase==='won';cover(won?'교수님을 지켰어요!':'다음 당번도 부탁해요.',`보낸 티노 ${state.saved}명 · ${state.score}점. ${won?'모두 무사히 바깥으로!':'시설을 보조로 쓰고 티노를 멀리 던져 보세요.'}`,won?'MISSION COMPLETE':'RETRY / 다시 할 수 있어요','다시 플레이');updateUI();$('#start').focus({preventScroll:true});}
function loop(now){if(state.phase!=='playing')return;acc+=last?Math.min(.1,(now-last)/1000):0;last=now;while(acc>=STEP&&state.phase==='playing'){step(state);acc-=STEP;}renderer.render(state);updateTargets();if(now-lastUI>100){updateUI();lastUI=now;}if(['won','lost'].includes(state.phase))end();else raf=requestAnimationFrame(loop);}
function run(){last=0;acc=0;$('#cover').hidden=true;updateUI();cancelAnimationFrame(raf);raf=requestAnimationFrame(loop);}
$('#start').addEventListener('click',()=>{if(state.phase==='paused')command(state,'resume');else{state=createGame();selected=null;sent=false;$('#placement-note').textContent=placementHelp;runId=crypto.randomUUID();command(state,'start');}run();});
$('#pause').addEventListener('click',()=>{if(state.phase==='paused'){command(state,'resume');run();}else pause();});
$('#select-tino').addEventListener('click',()=>{if(!state.units.length)return;const i=state.units.findIndex(u=>u.id===selected);selected=state.units[(i+1)%state.units.length].id;nodes.get(selected)?.focus({preventScroll:true});updateUI();});
$('#throw-tino').addEventListener('click',()=>{const u=state.units.find(u=>u.id===selected);if(!u)return;if(state.held===null)grab(state,u.x,u.y,u.id);if(state.held===u.id)release(state,680,-460);updateUI();});
for(const b of document.querySelectorAll('[data-build]'))b.addEventListener('click',()=>{
 const focused=document.activeElement===b;
 if(placeFacility(b.dataset.build,{slot:Number($('#build-slot').value)})&&focused)$('#build-slot').focus({preventScroll:true});
});$('#build-slot').addEventListener('change',updateUI);
$('#help').addEventListener('click',()=>{pause();$('#guide').hidden=!$('#guide').hidden;$('#help').setAttribute('aria-expanded',String(!$('#guide').hidden));});$('#close-help').addEventListener('click',()=>{$('#guide').hidden=true;$('#help').setAttribute('aria-expanded','false');$('#help').focus();});
game.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#guide').hidden){e.preventDefault();$('#guide').hidden=true;$('#help').setAttribute('aria-expanded','false');$('#help').focus();return;}if(e.key==='Escape'||(e.key.toLowerCase()==='p'&&!/SELECT|INPUT/.test(e.target.tagName))){e.preventDefault();if(state.phase==='paused'){command(state,'resume');run();}else pause();}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});window.addEventListener('blur',pause);window.addEventListener('pagehide',pause);window.addEventListener('resize',()=>{if(pointer!==null||towerDrag)pause();});
try{renderer=createRenderer(stage,await loadArt(),matchMedia('(prefers-reduced-motion:reduce)').matches);renderer.render(state);$('#start').disabled=false;$('#start').textContent='당번 시작';updateUI();}catch(e){$('#cover-title').textContent='그림을 불러오지 못했어요.';$('#cover-description').textContent='연결을 확인하고 새로고침해 주세요.';console.error(e);}
