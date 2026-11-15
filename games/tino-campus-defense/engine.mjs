/** Campus Window: deterministic grab-and-throw platform defense, no DOM or clocks. */
export const WIDTH=1680, HEIGHT=580, STEP=1/120, DURATION=180, RECOVERY_X=1668, SKY_RETURN_Y=42;
export const GROUND={id:'ground',name:'중앙 통로',x:64,y:537,w:1616,zone:'west'};
export const ZONES=[
 {id:'west',name:'중앙관 앞',x:0,end:535,focus:270},
 {id:'center',name:'E동 연결부',x:535,end:1138,focus:820},
 {id:'east',name:'TIP 진입부',x:1138,end:1680,focus:1430}
];
// Fictional campus cross-section. Walkable silhouette and drop hitboxes share these coordinates.
export const MAIN_PLATFORMS=[
 {id:'east',name:'TIP 옥상 데크',x:1360,y:176,w:255,zone:'east'},
 {id:'upper',name:'TIP 유리 테라스',x:1145,y:238,w:202,zone:'east'},
 {id:'bridge',name:'E동 높은 연결교',x:915,y:301,w:216,zone:'center'},
 {id:'middle',name:'E동 작업 데크',x:661,y:363,w:239,zone:'center'},
 {id:'court',name:'중앙 계단 광장',x:433,y:421,w:214,zone:'west'},
 {id:'lower',name:'중앙관 현관 캐노피',x:205,y:477,w:213,zone:'west'},
 GROUND
 ];
export const BRANCH_PLATFORMS=[
 {id:'loft',name:'중앙관 짧은 발코니',x:473,y:333,w:128,zone:'west'},
 {id:'arcade',name:'TIP 하부 회랑',x:1139,y:446,w:328,zone:'east'}
];
export const PLATFORMS=[...MAIN_PLATFORMS,...BRANCH_PLATFORMS].sort((a,b)=>a.y-b.y);
export const PADS=PLATFORMS.flatMap(p=>Array.from({length:Math.floor((p.w-48)/48)+1},(_,i)=>({x:p.x+24+i*48,y:p.y,lane:p.name}))).filter(p=>p.y!==GROUND.y||p.x>=145);
export const ENTRIES={
 approach:{zone:'west',x:474}, crossing:{zone:'center',x:870}, yard:{zone:'center',x:1100}, ground:{zone:'east',x:1644},
 lower:{zone:'west'},court:{zone:'west'},middle:{zone:'center'},bridge:{zone:'center'},upper:{zone:'east'},east:{zone:'east'},loft:{zone:'west'},arcade:{zone:'east'},
 sky:{zone:'east',x:1599,air:true},centerSky:{zone:'center',x:1063,air:true}
};
export const ROUTES={
 approach:'중앙관 앞 통로',crossing:'E동 앞 통로',yard:'E동 바깥 통로',ground:'TIP 바깥 통로',lower:'중앙관 캐노피',court:'중앙 광장',
 middle:'E동 작업 데크',bridge:'E동 연결교',upper:'TIP 유리 테라스',east:'TIP 옥상 데크',loft:'중앙관 발코니',arcade:'TIP 하부 회랑',sky:'TIP 상공',centerSky:'E동 상공'
};
const routeKey={w:'approach',c:'crossing',y:'yard',g:'ground',l:'lower',r:'court',m:'middle',b:'bridge',u:'upper',e:'east',f:'loft',d:'arcade',a:'sky',z:'centerSky'};
const kindKey={n:'normal',s:'swift',t:'tank'};
/** Five authored shifts. Combinations deliberately return to earlier regions during the final rush. */
export const WAVE_PLAN=[
 {index:1,start:0,end:36,name:'중앙관 첫 순찰',brief:'중앙관 앞 통로부터 시작해요. 티노를 들어 올린 뒤 위로 튕겨 보내 보세요.',groups:[[1.5,'wn'],[5.2,'wn'],[9.2,'wn'],[13.2,'ws'],[17.6,'rn'],[20.5,'cn'],[24.2,'rn wn'],[29.2,'cn'],[33,'yn']]},
 {index:2,start:36,end:72,name:'E동 합류',brief:'E동의 아래 통로와 연결교가 동시에 열려요. 연결교 공격탑은 두 층을 모두 맡아요.',groups:[[37.2,'mn'],[39.3,'cn'],[42.3,'mn cs'],[45.5,'zn'],[48.2,'mn yn'],[51,'bs'],[54.3,'bn zn'],[57.4,'cn ms'],[60.2,'yt wn'],[63.4,'ms cn'],[67.7,'bn ys'],[70.4,'un']]},
 {index:3,start:72,end:108,name:'TIP 옥상 점검',brief:'TIP 옥상과 하부 회랑이 동시에 열려요. 높은 데크와 바로 지상에 닿는 지름길을 나눠 맡으세요.',groups:[[73.3,'et gn'],[76.1,'us an'],[79,'gs un'],[81.5,'en'],[83.7,'ut bs'],[85.9,'gt an'],[88.8,'an dn'],[92,'gs bn'],[94.8,'at'],[98.3,'en gs mn'],[101.5,'gt es rt'],[104.4,'bn gs']]},
 {index:4,start:108,end:144,name:'광장 역류',brief:'중앙관 발코니에서 오는 티노가 지름길을 타요. 서쪽 감속장과 동쪽 공격탑으로 두 구역을 맡아 보세요.',groups:[[108.9,'ln gt'],[111.5,'ls un an'],[114.3,'wt ms'],[117.3,'rn es gs'],[120,'ft zn'],[122.3,'rs mn wt'],[125.6,'ut gs ls'],[128.9,'at rn wn'],[132.1,'bs ws ln'],[135.7,'et ls gs'],[140.4,'lt ds bs yn']]},
 {index:5,start:144,end:180,name:'종강 전 순환 러시',brief:'중앙관·E동·TIP에 교대로 압박이 들어와요. 화면 구역 버튼으로 우선순위를 바꿔 보세요.',groups:[[144.6,'ls et ws'],[147.1,'bt an gt'],[149.9,'us ms ln'],[153,'wt rs at'],[155.5,'gs en mt'],[158.2,'lt bs cs'],[161,'es zn gt'],[163.8,'ls ut ms'],[166.2,'at cn lt'],[168.9,'ms ws un ys'],[171.8,'lt ds gs'],[174.3,'yt rs at'],[177.2,'us ft ws dn']]}
];
const GROUP_GAP=.43;
export const SPAWN_PLAN=WAVE_PLAN.flatMap(w=>w.groups.flatMap(([at,codes])=>codes.split(' ').map((code,i)=>({at:at+i*GROUP_GAP,group:at,wave:w.index,route:routeKey[code[0]],kind:kindKey[code[1]]}))));
const waveRecords=WAVE_PLAN.map(w=>SPAWN_PLAN.filter(e=>e.wave===w.index));
export function waveInfo(time){
 const t=Math.max(0,Number.isFinite(time)?time:0),i=Math.min(WAVE_PLAN.length-1,Math.floor(t/36)),w=WAVE_PLAN[i],records=waveRecords[i];
 const next=SPAWN_PLAN.findIndex(e=>e.at>t);
 const upcoming=next<0?[]:SPAWN_PLAN.slice(next,next+4).filter(e=>e.group===SPAWN_PLAN[next].group);
 return {index:w.index,start:w.start,end:w.end,name:w.name,brief:w.brief,count:records.length,routes:[...new Set(records.map(e=>e.route))],nextAt:upcoming[0]?.at??null,nextRoutes:[...new Set(upcoming.map(e=>e.route))],nextKinds:[...new Set(upcoming.map(e=>e.kind))],nextZones:[...new Set(upcoming.map(e=>ENTRIES[e.route].zone))]};
}
export const UNIT_CAP=48;
export const VARIANTS={normal:{name:'기본 티노',speed:1,hp:1},swift:{name:'질주 티노',speed:1.7,hp:1},tank:{name:'갑옷 티노',speed:.73,hp:3}};
// Pointer drops snap to the nearest visible surface, but keep the chosen horizontal position.
export function dropSite(x,y){
 if(!Number.isFinite(x)||!Number.isFinite(y))return null;
 let best=null,dist=Infinity;
 for(const p of PLATFORMS){
  const min=p===GROUND?145:p.x+24,max=p.x+p.w-24;
  if(x<min-14||x>max+14||y<p.y-88||y>p.y+24)continue;
  const d=Math.abs(y-(p.y-24));
  if(d<dist){dist=d;best={x:Math.round(Math.max(min,Math.min(max,x))),y:p.y};}
 }
 return best;
}
export function facilitySite(f){return f.site??PADS[f.slot];}
export function occupiedSite(s,site){
 return Boolean(site)&&s.facilities.some(f=>{const a=facilitySite(f);return a.y===site.y&&Math.abs(a.x-site.x)<44;});
}
export const FACILITIES={signal:{name:'공학 방어탑',cost:40,description:'주변의 티노에게 감속장을 펼쳐요'},bumper:{name:'전자 공격탑',cost:55,description:'아래 통로를 겨냥해 티노를 밀쳐요'}};
export function createGame(){return {phase:'ready',time:0,hp:10,energy:75,units:[],facilities:[],events:[],nextId:1,nextSpawn:SPAWN_PLAN[0].at,waveEvents:0,spawned:0,saved:0,leaked:0,held:null,score:0};}
export function command(s,action,arg){
 if(action==='start'&&s.phase==='ready'){s.phase='playing';return true;}
 if(action==='pause'&&s.phase==='playing'){if(s.held!==null)release(s,0,0);s.phase='paused';return true;}
 if(action==='resume'&&s.phase==='paused'){s.phase='playing';return true;}
 if(s.phase!=='playing')return false;
 if(action==='build'||action==='buildAt'){
  const m=action==='build'?/^(signal|bumper):(0|[1-9][0-9]*)$/.exec(String(arg)):null;
  const kind=m?.[1]??arg?.kind;if(!Object.hasOwn(FACILITIES,kind))return false;
  const slot=m?Number(m[2]):null;
  const site=m?PADS[slot]:action==='buildAt'?dropSite(arg?.x,arg?.y):null;
  const f=FACILITIES[kind];
  if(!site||occupiedSite(s,site)||s.energy<f.cost)return false;
  s.energy-=f.cost;s.facilities.push({kind,slot,site,cooldown:0});return true;
 }
 return false;
}
export function spawn(s,origin,kind){
 const n=s.spawned,t=s.time;
 origin??=t<15?'ground':(['ground','sky','platform','ground','platform'][n%5]);
 kind??=t>50&&n%7===0?'tank':t>20&&n%4===0?'swift':'normal';
 const def=VARIANTS[kind];const route=origin==='platform'?(n%2===0?'upper':'middle'):origin;
 const ledge=PLATFORMS.find(p=>p.id===route);const entry=ENTRIES[route]??ENTRIES.ground;
 const place=entry.air?{x:entry.x-(n%3)*22,y:-34,vx:-24,grounded:false}:
   ledge&&ledge!==GROUND?{x:ledge.x+ledge.w-28-(n%3)*11,y:ledge.y-26,vx:0,grounded:true}:
   {x:entry.x-(n%3)*10,y:GROUND.y-26,vx:0,grounded:true};
 const u={id:s.nextId++,...place,kind,origin,route,entryZone:entry.zone,hp:def.hp,maxHp:def.hp,vy:0,r:26,facing:-1,held:false,thrown:false,manualAirReturn:false,age:0,flash:0};
 s.units.push(u);s.spawned++;return u;
}
export function grab(s,x,y,hitId=null){if(s.phase!=='playing'||s.held!==null||!Number.isFinite(x)||!Number.isFinite(y))return null;const choices=s.units.filter(u=>Math.abs(u.x-x)<52&&Math.abs(u.y-y)<57).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y));const u=hitId===null?choices[0]:choices.find(v=>v.id===hitId);if(!u)return null;u.held=true;u.manualAirReturn=false;u.grounded=false;u.vx=0;u.vy=0;s.held=u.id;return u.id;}
export function drag(s,x,y){const u=s.units.find(u=>u.id===s.held);if(s.phase!=='playing'||!u||!Number.isFinite(x)||!Number.isFinite(y))return false;const delta=x-u.x;if(Math.abs(delta)>.1)u.facing=Math.sign(delta);u.x=Math.max(-40,Math.min(WIDTH+40,x));u.y=Math.max(30,Math.min(HEIGHT-30,y));return true;}
export function release(s,vx,vy){const u=s.units.find(u=>u.id===s.held);if(!u)return false;u.held=false;u.thrown=true;u.vx=Math.max(-900,Math.min(900,Number.isFinite(vx)?vx:0));u.vy=Math.max(-750,Math.min(750,Number.isFinite(vy)?vy:0));u.manualAirReturn=u.vy<=-220;if(Math.abs(u.vx)>.1)u.facing=Math.sign(u.vx);s.held=null;return true;}
const progress=time=>Math.max(0,Math.min(1,Number.isFinite(time)?time/DURATION:0));
/** The attack tower sees lower lanes from every platform. Both tests use game-world rectangles, not center/feet distance. */
function overlapsAttackRange(pad,u){
 const range={left:pad.x-126,right:pad.x+126,top:pad.y-114,bottom:Math.min(HEIGHT,pad.y+375)};
 return u.x+u.r>=range.left&&u.x-u.r<=range.right&&u.y+u.r>=range.top&&u.y-u.r<=range.bottom;
}
// Legacy timing helper, now reports local time to the next authored release.
export function spawnInterval(time){const t=Math.max(0,Number.isFinite(time)?time:0);const next=waveInfo(t).nextAt;return next===null?Infinity:next-t;}
export function walkSpeed(time){return 39+38*progress(time);}
export function scoreGame(s){return s.saved*100+(s.phase==='won'?1000+s.hp*100:0);}
export function step(s,dt=STEP){if(s.phase!=='playing')return;dt=Math.max(0,Math.min(.05,Number.isFinite(dt)?dt:0));s.time+=dt;s.energy=Math.min(150,s.energy+dt*1.5);s.events=s.events.filter(e=>s.time-e.at<.65);
 // Within the release window, a freed slot is filled by the oldest authored release first.
 while(s.time<DURATION&&s.time>=s.nextSpawn&&s.units.length<UNIT_CAP&&s.waveEvents<SPAWN_PLAN.length){
  const e=SPAWN_PLAN[s.waveEvents++];spawn(s,e.route,e.kind);s.nextSpawn=SPAWN_PLAN[s.waveEvents]?.at??Infinity;
 }
 for(const f of s.facilities)f.cooldown=Math.max(0,f.cooldown-dt);
 for(const u of s.units){u.age+=dt;u.flash=Math.max(0,u.flash-dt);if(u.held)continue;
 const oldFeet=u.y+u.r;let slowed=false;
 for(const f of s.facilities){const pad=facilitySite(f),dx=u.x-pad.x,dy=u.y+u.r-pad.y;
 if(f.kind==='signal'&&dx*dx/15876+dy*dy/12996<=1){
  slowed=true;if(f.cooldown<=0){f.cooldown=1.05;s.events.push({at:s.time,kind:'field',x:pad.x,y:pad.y-5,toX:u.x,toY:u.y});}
 }else if(f.kind==='bumper'&&f.cooldown<=0&&!u.thrown&&u.flash===0&&overlapsAttackRange(pad,u)){
  u.hp--;u.flash=.26;f.cooldown=1.45;
  if(u.hp<=0){u.vx=420;u.vy=-390;u.grounded=false;u.thrown=true;u.manualAirReturn=false;}
  else{u.vx=110;u.vy=-130;u.grounded=false;}
  s.events.push({at:s.time,kind:'pulse',x:pad.x,y:pad.y-40,toX:u.x,toY:u.y});
 }}
 u.slowed=slowed;
 if(u.grounded&&!u.thrown)u.vx=-walkSpeed(s.time)*VARIANTS[u.kind].speed*(slowed?.48:1);
 if(Math.abs(u.vx)>.1)u.facing=Math.sign(u.vx);
 u.vy+=900*dt;u.x+=u.vx*dt;u.y+=u.vy*dt;u.grounded=false;
 for(const p of PLATFORMS){if(u.vy>=0&&oldFeet<=p.y+2&&u.y+u.r>=p.y&&u.x>p.x&&u.x<p.x+p.w){u.y=p.y-u.r;u.vy=0;u.grounded=true;if(u.thrown){u.vx*=Math.pow(.08,dt);if(Math.abs(u.vx)<35){u.thrown=false;u.manualAirReturn=false;}}break;}}
 // Natural leftward route: pedestrians carry sufficient momentum when they step
 // off a catwalk, so they land on the next deck instead of dropping straight past it.
 if(!u.grounded){u.vx*=Math.pow(.85,dt);if(!u.thrown&&u.vx<0&&u.y>155)u.vx=Math.min(u.vx,-63);}

 if((u.thrown&&(u.x>=RECOVERY_X||(u.manualAirReturn&&u.y<=SKY_RETURN_Y&&u.vy<0)))||u.x>WIDTH+35||u.x< -35||u.y>HEIGHT+65){u.done=true;s.saved++;s.energy=Math.min(150,s.energy+5);s.events.push({at:s.time,x:Math.max(40,Math.min(WIDTH-40,u.x)),y:Math.min(HEIGHT-30,u.y),text:'+100 잘 가!'});}
 else if(u.grounded&&u.y>400&&u.x<105){u.done=true;s.hp--;s.leaked++;s.events.push({at:s.time,x:100,y:440,text:'F 시험지 -1'});}
 }
 s.units=s.units.filter(u=>!u.done);if(s.held!==null&&!s.units.some(u=>u.id===s.held))s.held=null;
 if(s.hp<=0){s.phase='lost';s.held=null;for(const u of s.units)u.held=false;}
 else if(s.time>=DURATION&&!s.units.length)s.phase='won';s.score=scoreGame(s);
}