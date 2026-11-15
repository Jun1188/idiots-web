/** Original deterministic projectile puzzle. Preview and play share this collision path. */
export const WORLD = { width: 1600, height: 720, ground: 640, gravity: 380, radius: 24, origin: { x: 140, y: 550 } };
export const AMMO = {
  impact: {label:'ëŒê²© í‹°ë…¸',sprite:'fly',damage:1,radius:78,description:'í•œ ê³³ì— ê°•í•œ ì¶©ê²©'},
  echo: {label:'ë¶ˆê½ƒ í‹°ë…¸',sprite:'celebrate',damage:.9,radius:172,description:'íƒ„ì°©ì  ì£¼ìœ„ë¡œ í¼ì§€ëŠ” íë°œ'},
  glass: {label:'ëŒí’ í‹°ë…¸',sprite:'aim',damage:.9,radius:74,description:'íƒ„ì°©ì  ë„ˆë¨¸ë¥¼ ë°€ì–´ë‚´ëŠ” ì¶©ê²©íŒŒ'},
};
export const chargePower = elapsed => Math.round(20 + 80 * Math.min(1,Math.max(0,elapsed)/1800));
/** Pull behind/down like a slingshot; forward/up aiming remains available for touch. */
export function dragAngle(x,y,fallback=45){
 const dx=x-WORLD.origin.x,dy=y-WORLD.origin.y;
 if(Math.hypot(dx,dy)<12)return fallback;
 const upward=dx<0?dy:-dy;
 return Math.max(12,Math.min(80,Math.atan2(upward,Math.max(5,Math.abs(dx)))*180/Math.PI));
}

// Pointer aim is relative to where this finger grabbed the sling, not its offset
// from the sprite centre. Freeze near vertical/centre rather than jumping sides.
export function pointerAim(dx,dy,elapsed,angle=35,side=0){
 const distance=Math.hypot(dx,dy);
 if(distance<15)return {angle,power:chargePower(elapsed),side};
 const sign=Math.sign(dx);
 const direction=(Math.abs(dx)>=22&&(-dy*sign)>=6)?sign:side||(Math.abs(dx)>=12?sign:0);
 if(!direction)return {angle,power:chargePower(elapsed),side};
 if(dx*direction>=6){
   const raw=Math.atan2(-dy*direction,Math.max(24,Math.abs(dx)))*180/Math.PI;
   angle=Math.round(Math.max(12,Math.min(72,raw)));
 }
 // Pull is the coarse control; settling the finger adds a limited 26-point charge.
 const pull=Math.min(1,Math.max(0,(distance-15)/135));
 return {angle,power:Math.round(Math.min(100,20+60*pull+26*Math.min(1,elapsed/1350))),side:direction};
}
const destroyedMass=s=>s.blocks.reduce((n,b)=>n+(b.hp<=0?(b.scoreWeight??1):0),0);
export const zoneScore=s=>Math.round(destroyedMass(s)*100)+s.bonusScore+(s.phase==='won'?500+s.stars*100:0);
export const nextZone=s=>['won','lost'].includes(s.phase)?(s.level+1)%LEVELS.length:s.level;
export function selectAmmo(s,key){if(s.phase!=='aim'||!AMMO[key])return false;s.ammoType=key;return true;}
export const DT = 1 / 120;
export const MATERIALS = {
  brick: { hp: 145, label: 'ë²½ëŒ ë¬´ëŠ¬ íŒ' },
  glass: { hp: 95, label: 'ìœ ë¦¬ ë¬´ëŠ¬ íŒ' },
  pillar: { hp: 170, label: 'ëª¨í˜• ë°›ì¹¨' },
  roof: { hp: 85, label: 'ëª¨í˜• ìƒë‹¨' },
};
// Shared assembled/destruction kit. Normalized part positions are not decorations
// duplicated between scenes: the same part sprites become loose physics bodies.
const kitPart=(key,x,y,w,h,weight=1)=>({key,x,y,w,h,weight});
export function campusParts(b){
 const part=kitPart,beam=(x=0,y=.84,w=1,h=.16)=>part('kit-beam',x,y,w,h,1.45);
 if(b.art?.startsWith('photo-'))return [{...part(b.art,0,0,1,1,b.kind==='glass'?.85:1.48),crop:b.texCrop??[0,0,1,1]}];
 if(b.mechanic==='roller'||b.art==='release-wedge'||b.mechanic==='domino')return [part(b.art,0,0,1,1,b.mechanic==='roller'?2.2:1)];
 if(b.art==='hall-clock'||b.art==='engineering-fin'||b.art==='tip-link')return [part(b.art,0,0,1,1,1.6)];
 if(b.art==='hall-arch')return [part('hall-arch',0,0,1,1,1.7)];
 if(b.art==='engineering-stair')return [part(b.art,0,0,1,1,1.65)];
 if(b.art)return [part(b.art,0,0,1,.9,b.kind==='glass'?.85:1.4),beam(0,.86,1,.14)];
 if(b.skin==='sportsroof')return [part('kit-louver',.09,.22,.82,.72),part('kit-arch',0,0,1,1,1.6),beam(0,.85,1,.15)];
 if(b.skin==='crown')return [part('kit-fin',.04,0,.69,.94,1.3),part('kit-cap',.53,.32,.47,.66),beam(0,.88,1,.12)];
 if(b.kind==='roof'){
  if(b.theme==='research')return [part('kit-louver',.20,.04,.63,.87,1.15),beam(0,.76,1,.24)];
  return [part('kit-cap',.04,.03,.92,.83,1.25),beam(0,.75,1,.25)];
 }
 if(b.kind==='pillar'){
   const portal=b.skin==='pillar'||b.theme==='sports'?'kit-entry':'kit-glaze';
   return [part(portal,.13,.07,.74,.80,.8),part('kit-pier',.01,.12,.19,.86,1.65),part('kit-pier',.80,.12,.19,.86,1.65),beam(0,0,1,.15),beam(0,.9,1,.1)];
 }
 if(b.theme==='tip')return [part('kit-glaze',.05,.06,.83,.83,.56),part('kit-fin',.75,0,.25,.91,1.13),beam(0,.84,1,.16)];
 if(b.theme==='research')return [part('kit-glaze',0,.07,.72,.83,.52),part('kit-glaze',.68,.13,.32,.76,.46),beam()];
 return [part('kit-brick',0,.05,.63,.84,1.2),part('kit-brick',.60,.11,.4,.78,1.1),beam()];
}
export function partBody(b,part){
 const c=Math.cos(b.angle||0),s=Math.sin(b.angle||0),w=part.w*b.w,h=part.h*b.h;
 const dx=(part.x+part.w/2-.5)*b.w,dy=(part.y+part.h/2-.5)*b.h;
 return {x:b.x+b.w/2+dx*c-dy*s-w/2,y:b.y+b.h/2+dx*s+dy*c-h/2,w,h};
}
const block = (id, kind, x, y, w, h, supports = []) => ({ id, kind, x, y, w, h, supports, hp: MATERIALS[kind].hp, maxHp: MATERIALS[kind].hp });
// Fictional foam stage models: palette and silhouettes borrow broad campus
// motifs, not the real structures, materials, scale, or campus geography.
const foam=(group,theme)=>(key,kind,art,x,y,w,h,supports=[],extras={})=>{
 const hp=extras.hp??MATERIALS[kind].hp;
 return {...block(group+key,kind,x,y,w,h,supports.map(id=>group+id)),building:group,theme,art,...extras,hp,maxHp:hp};
};
// Components are authored floor-by-floor as visibly joined foam pieces. The
// stage arrangement and materials are entirely fictional tabletop puzzles.
// Visual fixtures are contiguous source-elevation crops. Art fits the whole
// module with no panel border. The support list is an invented foam-game rule.
const facade=(group,theme,x,scale,gridH)=>(id,kind,art,g,supports,extras={})=>{
 const F=foam(group,theme),[gx,gy,gw,gh]=g;
 return F(id,kind,'photo-'+art,x+gx*scale,WORLD.ground-(gridH-gy)*scale,gw*scale,gh*scale,supports,extras);
};
const centralStage=(x=630,scale=1.25)=>{
 const C=facade('a','hall',x,scale,208);
 return [
  C('BL','brick','central-base-left',[0,157,151,51],[],{hp:130}),
  C('BP','pillar','central-base-pier',[151,157,20,51],[],{hp:78}),
  C('BD','glass','central-base-door',[171,157,91,51],[],{hp:76,collision:[[0,0,1,.23],[0,.2,.14,.8],[.86,.2,.14,.8]]}),
  C('BR','brick','central-base-right',[262,157,98,51],[],{hp:115}),
  C('ML','brick','central-mid-left',[0,116,155,41],['BL'],{hp:107}),
  C('MR','glass','central-mid-right',[155,116,205,41],['BP','BD','BR'],{hp:99}),
  C('TL','brick','central-top-left',[0,65,155,51],['ML'],{hp:108}),
  C('TR','brick','central-top-right',[155,65,205,51],['MR'],{hp:115}),
  C('C','roof','central-tower',[113,0,64,65],['TL','TR'],{hp:83,collision:[[.02,.19,.94,.81],[.43,.03,.47,.20]]}),
 ];
};
const stageOne=()=>{
 const T=foam('aToy','domino'),J=foam('j','domino'),F=foam('bToy','domino');
 return [
  T('L','pillar','kit-pier',423,535,64,105,[],{hp:91}),
  T('M','roof','bridge-span',407,505,117,30,['L'],{hp:73}),
  T('R','roof','release-wedge',438,475,54,30,['M'],{hp:57,mechanic:'pin'}),
  T('O','roof','foam-roller',450,425,50,50,['R'],{hp:83,mechanic:'roller',rail:'clock-slide'}),
  J('D0','roof','foam-domino',537,487,29,153,[],{hp:72,mechanic:'domino'}),
  J('D1','roof','foam-domino',579,518,29,122,[],{hp:73,mechanic:'domino'}),
  ...centralStage(),
  F('L','pillar','kit-pier',1262,549,57,91,[],{hp:116}),
  F('C','roof','bridge-span',1235,510,105,39,['L'],{hp:89}),
 ];
};
const engineeringStage=(x=630,scale=1.25)=>{
 const E=facade('c','engineering',x,scale,176);
 return [
  E('B1','brick','e-base-a',[0,143,217,33],[],{hp:132}),
  E('B2','brick','e-base-b',[217,143,191,33],[],{hp:132}),
  E('N','pillar','e-end',[0,21,67,122],['B1'],{hp:124,collision:[[.04,.03,.94,.84],[.24,.77,.57,.23]]}),
  E('L1','glass','e-lower-a',[67,84,150,59],['B1'],{hp:108}),
  E('L2','glass','e-lower-b',[217,84,191,59],['B2'],{hp:109}),
  E('U1','glass','e-upper-a',[67,21,150,63],['L1'],{hp:105}),
  E('U2','glass','e-upper-b',[217,21,191,63],['L2'],{hp:105}),
  E('C','roof','e-roof',[0,0,408,21],['N','U1','U2'],{hp:105,collision:[[0,.13,1,.87]]}),
 ];
};
const stageTwo=()=>{
 const T=foam('cToy','domino'),F=foam('dToy','domino'),J=foam('j','domino');
 return [
   T('L','pillar','kit-pier',411,522,43,118,[],{hp:103}),
   T('R','pillar','engineering-fin',517,522,46,118,[],{hp:103}),
   T('M','roof','bridge-span',392,483,208,39,['L','R'],{hp:88}),
   T('B','glass','kit-glaze',573,414,50,69,['M'],{hp:79}),
   T('W','roof','release-wedge',508,452,47,31,['M'],{hp:57,mechanic:'pin'}),
   T('O','roof','foam-counterweight',520,399,53,53,['W'],{hp:89,mechanic:'roller',rail:'engineering-drop'}),
   J('D0','roof','foam-domino',593,505,27,135,[],{hp:74,mechanic:'domino'}),
   ...engineeringStage(),
   F('L','pillar','engineering-fin',1246,537,48,103,[],{hp:113}),
   F('R','pillar','engineering-fin',1356,537,43,103,[],{hp:106}),
   F('B','roof','bridge-span',1226,503,191,34,['L','R'],{hp:92}),
   F('G','glass','kit-glaze',1281,414,82,89,['B'],{hp:89}),
   F('C','roof','kit-cap',1271,381,96,33,['G'],{hp:76}),
 ];
};
const tipStage=(x=785,scale=1.20)=>{
 const T=facade('f','tip',x,scale,300);
 return [
   T('L','brick','tip-left-return',[22,170,81,130],[],{hp:118}),
   T('G1','glass','tip-glass-left',[103,197,104,103],[],{hp:106}),
   T('G2','glass','tip-glass-right',[207,197,123,103],[],{hp:111}),
   T('P','roof','tip-canopy',[103,170,227,27],['G1','G2'],{hp:92,collision:[[0,.1,.98,.9]]}),
   T('T1','brick','tip-tower-left',[62,46,85,124],['L','P'],{hp:109}),
   T('T2','brick','tip-tower-right',[147,46,69,124],['P'],{hp:106}),
   T('C','roof','tip-crown',[67,0,139,46],['T1','T2'],{hp:82,collision:[[.05,.16,.89,.84]]}),
 ];
};
const stageThree=()=>{
 const T=foam('fToy','domino'),H=foam('gToy','domino'),J=foam('j','domino');
 return [
   T('L','pillar','kit-pier',481,544,47,96,[],{hp:105}),
   T('R','pillar','kit-pier',625,544,49,96,[],{hp:105}),
   T('P','roof','bridge-span',464,514,225,30,['L','R'],{hp:88}),
   T('B','glass','kit-glaze',618,444,52,70,['P'],{hp:77}),
   T('C','roof','kit-cap',482,476,82,38,['P'],{hp:75}),
   ...tipStage(),
   J('D0','roof','foam-domino',1260,534,28,106,[],{hp:74,mechanic:'domino'}),
   J('D1','roof','foam-domino',1208,550,28,90,[],{hp:74,mechanic:'domino'}),
   H('L','pillar','kit-entry',1370,538,67,102,[],{hp:116}),
   H('B','roof','bridge-span',1325,499,134,39,['L'],{hp:96}),
   H('W','roof','release-wedge',1326,468,58,31,['B'],{hp:62,mechanic:'pin'}),
   H('O','roof','foam-counterweight',1334,413,56,55,['W'],{hp:90,mechanic:'roller',direction:-1,rail:'tip-return'}),
   H('G','glass','kit-glaze',1408,426,49,73,['B'],{hp:85}),
 ];
};
// Independent tabletop pieces share the source panorama. Dimensions are art
// sampling boundaries and make no claim about actual construction or materials.
const FACADE_GRID={
 aBL:[3,2],aBP:[1,2],aBD:[1,1],aBR:[3,2],aML:[3,1],aMR:[4,2],aTL:[3,2],aTR:[4,2],aC:[2,2],
 cB1:[5,1],cB2:[4,1],cN:[1,3],cL1:[3,2],cL2:[4,2],cU1:[3,2],cU2:[4,2],cC:[6,1],
 fL:[2,3],fG1:[3,2],fG2:[3,2],fP:[4,1],fT1:[2,3],fT2:[2,3],fC:[3,1],
};
const CHIP_HP={glass:45,brick:86,pillar:93,roof:66};
function intersection(a,b){
 const x=Math.max(a[0],b[0]),y=Math.max(a[1],b[1]);
 const w=Math.min(a[0]+a[2],b[0]+b[2])-x,h=Math.min(a[1]+a[3],b[1]+b[3])-y;
 return w>1e-9&&h>1e-9?[x,y,w,h]:null;
}
function panelize(definition){
 const sourceById=new Map(definition.blocks.map(x=>[x.id,x])),piecesById=new Map();
 const originals=definition.blocks;
 for(const b of originals){
  const config=FACADE_GRID[b.id];
  if(!config){piecesById.set(b.id,[{...b}]);continue;}
  const [cols,rows]=config,full={x:b.x,y:b.y,w:b.w,h:b.h};
  const pieces=[];
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
   const texCrop=[col/cols,row/rows,1/cols,1/rows];
   const collision=b.collision?.map(region=>intersection(region,texCrop)).filter(Boolean).map(([x,y,w,h])=>[(x-texCrop[0])*cols,(y-texCrop[1])*rows,w*cols,h*rows]);
   if(collision&&!collision.length)continue; // fully empty silhouette corners
   const w=b.w/cols,h=b.h/rows;
   const hp=config[0]*config[1]===1?b.hp:Math.round(CHIP_HP[b.kind]+Math.min(12,(w*h-950)/160));
   pieces.push({...b,id:cols*rows===1?b.id:`${b.id}-p${row}-${col}`,
     facadeParent:b.id,facadeRect:full,texCrop,scoreWeight:1,cellRow:row,cellCol:col,cellRows:rows,
     x:b.x+col*w,y:b.y+row*h,w,h,hp,maxHp:hp,collision,supports:[]});
  }
  // A parent panorama panel still contributes exactly one score unit, regardless of visual subdivision.
  for(const child of pieces)child.scoreWeight=1/pieces.length;
  piecesById.set(b.id,pieces);
 }
 const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x));
 for(const source of originals){
  const pieces=piecesById.get(source.id);
  for(const piece of pieces){
   let choices=source.supports.flatMap(id=>piecesById.get(id)||[]);
   if(piece.texCrop && piece.cellRow<piece.cellRows-1){
    const below=pieces.find(candidate=>candidate.cellCol===piece.cellCol&&candidate.cellRow===piece.cellRow+1);
    if(below){piece.supports=[below.id];continue;}
   }
   const horizontal=choices.filter(a=>Math.abs(a.y-(piece.y+piece.h))<1e-7&&overlap(piece,a)>1e-7);
   if(horizontal.length){
    const significant=horizontal.filter(a=>overlap(piece,a)/piece.w>=.19);
    piece.supports=(significant.length?significant:horizontal).map(a=>a.id);
   }else if(choices.length){
    // Missing artwork under a cantilever never generates a collision surface.
    // Choose the nearest edge of another authored foam panel for its fictional latch.
    choices.sort((a,b)=>Math.abs(a.x+a.w*.5-piece.x-piece.w*.5)+Math.abs(a.y-piece.y-piece.h)-
      Math.abs(b.x+b.w*.5-piece.x-piece.w*.5)-Math.abs(b.y-piece.y-piece.h));
    piece.supports=[choices[0].id];
   }
  }
 }
 const targetDefs=definition.bonus.map(([id,kind,align=.5,required=true,rooftop=false])=>{
  const base=sourceById.get(id),anchor=base.x+base.w*align;
  const top=piecesById.get(id).slice().sort((a,b)=>a.y-b.y||Math.abs(a.x+a.w*.5-anchor)-Math.abs(b.x+b.w*.5-anchor))[0];
  return {support:top.id,anchor,y:base.y,kind,required,rooftop};
 });
 return {...definition,originalCount:originals.length,blocks:[...piecesById.values()].flat(),targetDefs};
}
const scoreMobs=definition=>definition.targetDefs.map(({support,anchor,y,kind,required,rooftop},i)=>{
 const w=kind==='professor'?44:34,h=kind==='professor'?58:44;
 return {id:'bonus-'+i,required,rooftop,kind,x:anchor-w/2,y:y-h,w,h,support,value:kind==='professor'?300:150,collected:false,falling:false,vy:0};
});
// Rail points describe the visible surface, not invisible targeting helpers.
// The roller centers ride these rails after a visible pin comes loose.
export const LEVELS = [
 {name:'01 Â· ì‹œê³„íƒ‘ê³¼ ì¤‘ì•™ê´‘ìž¥',brief:'ë…¸ëž€ ìŠ¤í† í¼ë¥¼ ë§žížˆë©´ ì›í†µì´ ë‚®ì€ ìž¥ë‚œê° ë„ë¯¸ë…¸ë¡œ êµ´ëŸ¬ê°‘ë‹ˆë‹¤. ì‹œê³„íƒ‘ ìœ„ì™€ ë¨¼ ë°œíŒì˜ í‘œì‹ë„ ì±™ê¸°ì„¸ìš”.',shots:9,par:6,angle:20,power:80,clearRatio:.40,
  blocks:stageOne(), bonus:[['aC','exam',.5,true,true],['aTR','exam',.76,false,true],['bToyC','professor'],['aTL','professor',.24,false,true]],
  rails:[{id:'clock-slide',points:[[475,475],[520,505],[565,539],[607,570]]}],barriers:[]},
 {name:'02 Â· Eë™ ì‹¤í—˜ëŒ€',brief:'ì•žìª½ ì‹¤í—˜ëŒ€ì™€ ë’¤ìª½ ë†’ì€ ë°œíŒì˜ í‘œì‹ì„ ì±™ê¸°ì„¸ìš”. ì•ž ì‹¤í—˜ëŒ€ì˜ ë…¸ëž€ ìŠ¤í† í¼ëŠ” ì¶”ë¥¼ êµ´ë ¤ ë³´ë‚¼ ìˆ˜ ìžˆì–´ìš”.',shots:10,par:7,angle:35,power:36,clearRatio:.44,
  blocks:stageTwo(), bonus:[['cToyB','exam'],['dToyC','professor'],['cC','exam',.62,false,true],['cC','professor',.30,false,true]],
  rails:[{id:'engineering-drop',points:[[546.5,452],[580,491],[616,524],[660,568]]}],barriers:[]},
 {name:'03 Â· TIP ìºë…¸í”¼ì™€ ê´‘ìž¥',brief:'ì™¼ìª½ ë°œíŒê³¼ ì˜¤ë¥¸ìª½ ë†’ì€ ìž¥ë‚œê° ìœ„ì˜ í‘œì‹ì„ ê°ê° ì±™ê¸°ì„¸ìš”. ì˜¤ë¥¸ìª½ ìŠ¤í† í¼ë¥¼ í’€ë©´ ì›í†µì´ ì™¼ìª½ìœ¼ë¡œ êµ´ëŸ¬ê°‘ë‹ˆë‹¤.',shots:12,par:8,angle:29,power:55,clearRatio:.48,
  blocks:stageThree(), bonus:[['fToyC','exam'],['fC','exam',.5,false,true],['gToyG','professor'],['fToyB','exam',.85,false],['fP','professor',.85,false,true]],
  rails:[{id:'tip-return',points:[[1362,468],[1308,502],[1262,535],[1226,562]]}],barriers:[]},
].map(panelize);
export function levelGoal(s){
 const required=s.targets.filter(t=>t.required);
 const actual=destroyedMass(s),def=LEVELS[s.level];
 return {destroyed:Math.floor(actual+1e-8),needed:Math.ceil(def.originalCount*def.clearRatio),
   piecesDestroyed:s.blocks.filter(b=>b.hp<=0).length,pieceCount:s.blocks.length,
   total:required.length,collected:required.filter(t=>t.collected).length};
}
export function createGame(level = 0) {
  const definition = LEVELS[level];
  if (!definition) throw new RangeError('Unknown level');
  return { level, ammoType:'impact', phase:'aim', resumePhase:null, angle:definition.angle, power:definition.power, shotsLeft:definition.shots, used:0, time:0,
    blocks:structuredClone(definition.blocks), barriers:structuredClone(definition.barriers), rails:structuredClone(definition.rails), targets:scoreMobs(definition), bonusScore:0, projectile:null, rubble:[], events:[], lastImpact:null,
    lastShot:null, undoCount:0, settle:0, stars:0, hitStop:0, shotDestroyed:0, eventId:0 };
}
export const speedFor = power => 300 + power * 6.4;
export function setAim(s, angle, power) {
  if (s.phase !== 'aim') return false;
  s.angle = Math.round(Math.max(12,Math.min(80,angle)));
  s.power = Math.round(Math.max(20,Math.min(100,power)));
  return true;
}
// High arcs stay inside the playfield without bouncing against an invisible wall.
export const ARC_CEILING=48;
const STEEP_SHOT=55;
function projectileFor(s) {
  const angle=s.angle*Math.PI/180,speed=speedFor(s.power);
  const vx=Math.cos(angle)*speed,vy=-Math.sin(angle)*speed;
  // A constant per-shot acceleration retains the input tangent and yields
  // a single continuous parabola. Lower angles/power keep the ordinary arc.
  const ceilingGravity=vy**2/(2*(WORLD.origin.y-ARC_CEILING));
  const timeUntilFar=(WORLD.width-WORLD.radius-32-WORLD.origin.x)/vx;
  const farGravity=s.angle>=STEEP_SHOT?2*(WORLD.ground-WORLD.radius-WORLD.origin.y-vy*timeUntilFar)/timeUntilFar**2:0;
  const gravity=Math.max(WORLD.gravity,ceilingGravity,farGravity);
  return {ammoType:s.ammoType,x:WORLD.origin.x,y:WORLD.origin.y,vx,vy,gravity,age:0};
}
/** Entry time into expanded axis-aligned collider, including corner checks. */
export function segmentHit(a, b, rect, radius = WORLD.radius) {
  // Rounded-rectangle sweep: planes plus actual circular corners, not a square approximation.
  const dx=b.x-a.x, dy=b.y-a.y;
  const candidates=[];
  const add=(t,x,y)=>{if(t>=0&&t<=1)candidates.push({t,x,y});};
  if(dx!==0)for(const x of [rect.x-radius,rect.x+rect.w+radius]){
    const t=(x-a.x)/dx,y=a.y+t*dy;if(y>=rect.y&&y<=rect.y+rect.h)add(t,x,y);
  }
  if(dy!==0)for(const y of [rect.y-radius,rect.y+rect.h+radius]){
    const t=(y-a.y)/dy,x=a.x+t*dx;if(x>=rect.x&&x<=rect.x+rect.w)add(t,x,y);
  }
  const A=dx*dx+dy*dy;
  if(A>0)for(const cx of [rect.x,rect.x+rect.w])for(const cy of [rect.y,rect.y+rect.h]){
    const ox=a.x-cx,oy=a.y-cy,B=2*(ox*dx+oy*dy),C=ox*ox+oy*oy-radius*radius,D=B*B-4*A*C;
    if(D>=0){const t=(-B-Math.sqrt(D))/(2*A);add(t,a.x+t*dx,a.y+t*dy);}
  }
  const nearestX=Math.max(rect.x,Math.min(rect.x+rect.w,a.x)),nearestY=Math.max(rect.y,Math.min(rect.y+rect.h,a.y));
  if((a.x-nearestX)**2+(a.y-nearestY)**2<=radius*radius)add(0,a.x,a.y);
  return candidates.sort((p,q)=>p.t-q.t)[0]||null;
}
// Keep hits out of the empty arch opening and above stair steps. These
// are deliberately stylized toy profiles, shared by preview and flight.
const profiles={
 arch:[[0,.57,.19,.43],[.81,.57,.19,.43],[.04,.36,.23,.43],[.73,.36,.23,.43],[.13,.20,.25,.43],[.62,.20,.25,.43],[.24,.05,.24,.36],[.52,.05,.24,.36],[.36,0,.28,.30]],
 stair:[[0,.34,.21,.66],[.20,.25,.17,.75],[.36,.17,.2,.83],[.55,.09,.18,.91],[.72,0,.28,1]],
};
function segmentBlockHit(a,b,block){
 const r=WORLD.radius;
 if(Math.max(a.x,b.x)<block.x-r||Math.min(a.x,b.x)>block.x+block.w+r||
    Math.max(a.y,b.y)<block.y-r||Math.min(a.y,b.y)>block.y+block.h+r)return null;
 let first=null;
 for(const [x,y,w,h] of block.collision??profiles[block.profile]??[[0,0,1,1]]){
   const box={x:block.x+x*block.w,y:block.y+y*block.h,w:w*block.w,h:h*block.h};
   const hit=segmentHit(a,b,box);
   if(hit&&(!first||hit.t<first.t)){
     const contact={x:Math.max(box.x,Math.min(box.x+box.w,hit.x)),y:Math.max(box.y,Math.min(box.y+box.h,hit.y))};
     const nx=hit.x-contact.x,ny=hit.y-contact.y,norm=Math.hypot(nx,ny)||1;
     first={...hit,contact,normal:{x:nx/norm,y:ny/norm}};
   }
 }
 return first;
}
export function advanceProjectile(p, blocks, barriers, dt = DT) {
  const g=p.gravity??WORLD.gravity;
  const next={...p,x:p.x+p.vx*dt,y:p.y+p.vy*dt+g*dt*dt/2,vy:p.vy+g*dt,age:p.age+dt};
  const hits=[];
  for(const b of blocks.filter(b=>b.hp>0)){
    const hit=segmentBlockHit(p,next,b);
    if(hit){
      const atVy=p.vy+g*dt*hit.t;
      const surface=hit.normal.y<-.57?'top':hit.normal.y>.57?'underside':'side';
      const rooftop=(b.kind==='roof'||Boolean(b.facadeParent))&&surface==='top'&&atVy>=120&&atVy>Math.abs(p.vx)*.57;
      hits.push({...hit,type:'block',id:b.id,surface,rooftop,atVy});
    }
  }
  for(const b of barriers){const hit=segmentHit(p,next,b);if(hit)hits.push({...hit,type:'barrier',id:b.id});}
  if(next.y+WORLD.radius>=WORLD.ground&&next.vy>0){
    const t=Math.max(0,Math.min(1,(WORLD.ground-WORLD.radius-p.y)/(next.y-p.y)));
    hits.push({t,x:p.x+(next.x-p.x)*t,y:WORLD.ground-WORLD.radius,type:'ground'});
  }
  if(next.x>WORLD.width+WORLD.radius||next.y<-600||next.age>12)hits.push({t:1,x:next.x,y:next.y,type:'miss'});
  const hit=hits.sort((a,b)=>a.t-b.t)[0];
  return {next:hit?{...next,x:hit.x,y:hit.y,vy:p.vy+g*dt*hit.t,age:p.age+dt*hit.t}:next,hit:hit||null};
}
export function trajectory(s) {
  let p=projectileFor(s);const points=[{x:p.x,y:p.y}];let impact=null;
  for(let i=0;i<120*13;i++){
    const result=advanceProjectile(p,s.blocks,s.barriers);p=result.next;
    if(i%8===0)points.push({x:p.x,y:p.y});
    if(result.hit){impact=result.hit;points.push({x:p.x,y:p.y});break;}
  }
  return {points,impact};
}
function event(s,type,data={}){s.events.push({...data,sequence:++s.eventId,type,time:s.time});}
// The material labels describe the game pieces only. Splinters are samples
// from the original atlas crop; physics and scoring stay on their parent cell.
function facadeShards(b){
 const glass=b.kind==='glass',source=b.texCrop;
 const slices=glass?[[0,0,.42,.52],[.42,0,.58,.52],[0,.52,.58,.48],[.58,.52,.42,.48]]:
   b.kind==='brick'?[[0,0,.59,1],[.59,0,.41,.56],[.59,.56,.41,.44]]:[[0,0,.56,1],[.56,0,.44,1]];
 const weight=glass?.34:b.kind==='brick'?.87:.76;
 return slices.map(([x,y,w,h])=>({...kitPart(b.art,x,y,w,h,weight),
   crop:[source[0]+x*source[2],source[1]+y*source[3],w*source[2],h*source[3]]}));
}
function damagePiece(s,b,amount,cause,point=null){
 if(b.hp<=0||amount<=0)return;
 b.hp-=amount;
 if(!b.texCrop||amount<3)return;
 const broken=b.hp<=0,cracked=b.hp<b.maxHp*.8;
 const material=b.kind,x=point?Math.max(b.x,Math.min(b.x+b.w,point.x)):b.x+b.w*.5;
 const y=point?Math.max(b.y,Math.min(b.y+b.h,point.y)):b.y+b.h*.5;
 event(s,'facade-hit',{id:b.id,x,y,kind:material,material,damage:amount,cracked,broken,
  severity:Math.max(.12,Math.min(1,amount/b.maxHp)),cause,
  outcome:broken?(material==='glass'?'shatter':'crumble'):(cracked?'crack':'chip')});
}

function destroy(s,b,cause){
  if(b.hp<=0&&b.destroyed)return;
  if(b.texCrop&&b.hp>0)damagePiece(s,b,b.hp+1,cause);
  b.hp=0;b.destroyed=true;
  const impulse=s.lastImpact?.type==='block'?Math.min(100,s.lastImpact.speed*.11):25;
  if(b.mechanic==='roller'&&!b.rolling){
    const motion={id:b.id+'-roller',owner:b.id,key:b.art,kind:b.kind,x:b.x,y:b.y,w:b.w,h:b.h,
      crop:[0,0,1,1],mass:2.2,contacts:[],vx:246*(b.direction||1),vy:0,angle:0,spin:6*(b.direction||1),age:0,bounces:0,roller:true};
    s.rubble.push(motion);event(s,'roller-release',{id:b.id,x:b.x+b.w/2,y:b.y+b.h/2});
  }
  const parts=b.texCrop?facadeShards(b):campusParts(b);
  if(b.mechanic!=='roller')parts.forEach((part,i)=>{
    const mass=part.weight,body=partBody(b,part);
    s.rubble.push({id:b.id+'-part-'+i,owner:b.id,key:part.key,kind:b.kind,...body,
      crop:part.crop??[0,0,1,1],mass,contacts:[],vx:(b.vx||0)+(impulse+(i-(parts.length-1)/2)*39)/mass,
      vy:Math.min(35,(b.vy||0)*.19)-(65+i*12)/mass,angle:b.angle||0,
      spin:(i%2?1:-1)*(1.6+i*.24)/mass,age:0,bounces:0});
  });
  s.shotDestroyed++;
  event(s,'destroy',{id:b.id,kind:b.kind,cause,count:s.shotDestroyed,x:b.x+b.w/2,y:b.y+b.h/2});
}
function collectTarget(s,t,cause){
 if(t.collected)return;t.collected=true;s.bonusScore+=t.value;
 event(s,'bonus',{id:t.id,kind:t.kind,value:t.value,cause,x:t.x+t.w/2,y:t.y+t.h/2});
}
function updateTargets(s,dt){
 for(const t of s.targets.filter(t=>!t.collected)){
  const support=s.blocks.find(b=>b.id===t.support);
  if(!t.falling&&(!support||support.hp<=0||support.falling)){t.falling=true;t.vy=0;}
  if(t.falling){t.vy+=WORLD.gravity*dt;t.y+=t.vy*dt;if(t.y+t.h>=WORLD.ground){t.y=WORLD.ground-t.h;collectTarget(s,t,'landed');}}
 }
}
// Static toy guides are visible on the stage. A rolling piece engages
// the ramp only when its bottom reaches the rail from above.
function railAt(s,body){
 const rail=s.rails.find(el=>el.id===body.rail);if(!rail)return null;
 const x=body.x+body.w/2;
 for(let i=1;i<rail.points.length;i++){
   const [x0,y0]=rail.points[i-1],[x1,y1]=rail.points[i];
   if(x<Math.min(x0,x1)||x>Math.max(x0,x1))continue;
   const slope=(y1-y0)/(x1-x0);
   return {y:y0+(x-x0)*slope,slope};
 }
 return null;
}
function tipDomino(s,domino,source){
  domino.hp=Math.max(1,domino.hp);domino.falling=true;domino.vy=0;domino.fallAge=0;domino.fallDelay=.055;
  domino.vx=Math.sign(source.vx||1)*218;domino.spin=Math.sign(domino.vx)*3;
  domino.contacts=[source.id];domino.hop=true;
  event(s,'topple',{id:domino.id,x:domino.x+domino.w/2,y:domino.y+domino.h/2});
}
function collapse(s){
  const byId=new Map(s.blocks.map(b=>[b.id,b]));
  let changed=true;
  while(changed){changed=false;for(const b of s.blocks.filter(b=>b.hp>0&&b.supports.length)){
    if(!b.falling&&b.supports.every(id=>{const support=byId.get(id);return !support||support.hp<=0||support.falling;})){b.falling=true;b.vy=0;b.fallAge=0;b.angle=0;
      const hit=s.lastImpact||{x:b.x+b.w/2,speed:240};
      b.vx=Math.max(-75,Math.min(75,(b.x+b.w/2-hit.x)*.2+hit.speed*.035));
      b.spin=(b.vx>=0?1:-1)*(.3+Math.min(.5,Math.abs(b.x+b.w/2-hit.x)/400));
      const elevation=Math.max(0,WORLD.ground-b.y-b.h);
      b.fallDelay=.06+elevation*.00025+(b.texCrop?elevation*.00032+(b.cellCol%3)*.031:0);
      b.contacts=[];
      if(b.mechanic==='roller'){
        b.rolling=true;b.vx=246*(b.direction||1);b.spin=b.vx/(b.w/2);b.angle=0;
        event(s,'roller-release',{id:b.id,x:b.x+b.w/2,y:b.y+b.h/2});
      }
      event(s,'support-lost',{id:b.id,x:b.x+b.w/2,y:b.y+b.h/2});changed=true;}
  }}
}
function impact(s,p,hit){
  s.lastImpact={...hit,at:s.time,speed:Math.hypot(p.vx,p.vy),ammoType:p.ammoType};s.hitStop=hit.type==='block'?.055:0;event(s,'impact',{...s.lastImpact,hitType:hit.type});
  if(hit.type==='block'){
    const direct=s.blocks.find(b=>b.id===hit.id);
    const ammo=AMMO[p.ammoType]||AMMO.impact;
    const damage=Math.max(45,Math.min(155,Math.hypot(p.vx,p.vy)**2*.00028))*ammo.damage;
    let energy=direct.texCrop?damage*(direct.kind==='glass'?1.12:.74):damage;
    if(hit.rooftop){
      const plunge=Math.min(1,(p.vy-120)/300);
      energy=Math.max(energy*(1.38+.49*plunge),direct.maxHp*(.75+.35*plunge));
      event(s,'roof-impact',{id:direct.id,x:hit.contact.x,y:hit.contact.y,
        energy,kind:direct.kind,strength:.4+.6*plunge,vx:p.vx,vy:p.vy,normal:hit.normal});
      // Concentrated load on this tabletop roof. Chips can spread along the
      // same facade piece; falling parts, not blanket damage, carry the chain.
      if(direct.facadeParent)for(const neighbor of s.blocks.filter(b=>b!==direct&&b.hp>0&&b.facadeParent===direct.facadeParent)){
        const dist=Math.abs(neighbor.x+neighbor.w/2-(direct.x+direct.w/2));
        if(dist>=90||Math.abs(neighbor.y-direct.y)>direct.h*.5)continue;
        damagePiece(s,neighbor,(energy*.22)*(1-dist/90),'roof-load',hit.contact);
        if(neighbor.hp<=0)destroy(s,neighbor,'roof-load');
      }
    }
    damagePiece(s,direct,energy,'hit',hit);
    if(direct.hp<=0)destroy(s,direct,'hit');
    if(p.ammoType==='impact')for(const b of s.blocks.filter(b=>b.hp>0&&b.id!==hit.id)){
      const x=Math.max(b.x,Math.min(b.x+b.w,hit.x)),y=Math.max(b.y,Math.min(b.y+b.h,hit.y));
      const distance=Math.hypot(hit.x-x,hit.y-y);
      if(distance<ammo.radius){
        const transfer=damage*.2*(1-distance/ammo.radius)*(b.texCrop?(b.kind==='glass'?.72:.59):1);
        damagePiece(s,b,transfer,'impact',hit);if(b.hp<=0)destroy(s,b,'impact');
      }
    }
    for(const t of s.targets.filter(t=>!t.collected)){
      const x=Math.max(t.x,Math.min(t.x+t.w,hit.x)),y=Math.max(t.y,Math.min(t.y+t.h,hit.y));
      if(Math.hypot(hit.x-x,hit.y-y)<ammo.radius)collectTarget(s,t,'impact');
    }
    collapse(s);
  }

  if(hit.type==='block'||hit.type==='ground'){
    if(p.ammoType==='echo'||p.ammoType==='glass'){
      const kind=p.ammoType==='echo'?'blast':'shock';
      // Delay propagation through the scene, independent of impact FPS.
      s.pulse={kind,x:hit.x,y:hit.y,age:0,travel:0,seen:new Set(hit.id?[hit.id]:[]),dir:Math.sign(p.vx)||1};
      event(s,kind,{x:hit.x,y:hit.y,dir:s.pulse.dir});
    }
  }
  s.phase='settling';s.settle=1.1;
}

function advancePulse(s,dt){
 const pulse=s.pulse;if(!pulse)return;
 const blast=pulse.kind==='blast',reach=blast?AMMO.echo.radius:340;
 pulse.age+=dt;pulse.travel=Math.min(reach,pulse.age*(blast?430:510));
 for(const b of s.blocks.filter(b=>b.hp>0&&!pulse.seen.has(b.id))){
   const x=Math.max(b.x,Math.min(b.x+b.w,pulse.x)),y=Math.max(b.y,Math.min(b.y+b.h,pulse.y));
   const dx=(x-pulse.x)*pulse.dir,dy=Math.abs(y-pulse.y);
   if(!blast&&((b.x+b.w*.5-pulse.x)*pulse.dir<=0||dy>59+Math.max(0,dx)*.22))continue;
   const distance=blast?Math.hypot(dx,dy):Math.max(0,dx);
   if(distance>pulse.travel)continue;
   pulse.seen.add(b.id);
   const scale=b.texCrop?(b.kind==='glass'?(blast?.81:.87):.61):1;
   const energy=(blast?112:96)*(1-.65*distance/reach)*scale;
   damagePiece(s,b,energy,pulse.kind);if(b.falling)b.vx+=pulse.dir*energy*.7;
   event(s,'chain-hit',{id:b.id,x:b.x+b.w*.5,y:b.y+b.h*.5,energy});
   if(b.hp<=0)destroy(s,b,pulse.kind);
 }
 collapse(s);if(pulse.travel>=reach)s.pulse=null;
}
export function fire(s){
  if(s.phase!=='aim'||s.shotsLeft<=0)return false;
  s.lastShot={blocks:structuredClone(s.blocks),targets:structuredClone(s.targets),bonusScore:s.bonusScore,shotsLeft:s.shotsLeft,used:s.used,angle:s.angle,power:s.power,ammoType:s.ammoType};
  s.shotDestroyed=0;s.hitStop=0;s.pulse=null;s.rubble=[];s.projectile=projectileFor(s);s.shotsLeft--;s.used++;s.phase='flight';s.lastImpact=null;event(s,'launch');return true;
}
export function undo(s){
  if(!s.lastShot||s.phase==='paused')return false;
  const snapshot=s.lastShot;Object.assign(s,structuredClone(snapshot));
  s.projectile=null;s.pulse=null;s.rubble=[];s.events=[];s.hitStop=0;s.shotDestroyed=0;s.lastImpact=null;s.lastShot=null;s.phase='aim';s.stars=0;s.undoCount++;return true;
}
export function pause(s){if(!['aim','flight','settling'].includes(s.phase))return false;s.resumePhase=s.phase;s.phase='paused';return true;}
export function resume(s){if(s.phase!=='paused')return false;s.phase=s.resumePhase;s.resumePhase=null;return true;}
export function step(s,dt=DT){
  if(!['flight','settling'].includes(s.phase))return;
  dt=Math.max(0,Math.min(dt,DT));if(s.hitStop>0){s.hitStop=Math.max(0,s.hitStop-dt);return;}s.time+=dt;
  s.events=s.events.filter(e=>s.time-e.time<2);
  if(s.phase==='flight'){
    const result=advanceProjectile(s.projectile,s.blocks,s.barriers,dt);
    for(const t of s.targets.filter(t=>!t.collected))if(segmentHit(s.projectile,result.next,t))collectTarget(s,t,'projectile');
    s.projectile=result.next;
    if(result.hit)impact(s,result.next,result.hit);
  }else{
    advancePulse(s,dt);s.settle-=dt;
    if(s.settle<=0&&!s.blocks.some(b=>b.hp>0&&b.falling)&&!s.targets.some(t=>!t.collected&&t.falling)&&!s.rubble.some(r=>r.roller&&r.age<1.5&&Math.abs(r.vx)>30)){s.projectile=null;
      const goal=levelGoal(s);
      if(goal.destroyed>=goal.needed&&goal.collected===goal.total){s.phase='won';s.stars=s.used<=LEVELS[s.level].par?3:s.shotsLeft>0?2:1;}
      else s.phase=s.shotsLeft>0?'aim':'lost';
    }
  }
  // Unsupported modules retain their artwork and mass until they actually land.
  for(const b of s.blocks.filter(b=>b.hp>0&&b.falling).sort((a,b)=>b.y-a.y)){
    const wasWaiting=b.fallAge<b.fallDelay;
    b.fallAge+=dt;
    if(b.fallAge<b.fallDelay)continue;
    if(b.texCrop&&wasWaiting)event(s,'facade-fall',{id:b.id,x:b.x+b.w/2,y:b.y+b.h/2,kind:b.kind,material:b.kind});
    b.angle=b.rolling?b.angle+b.spin*dt:Math.max(-1.2,Math.min(1.2,(b.angle||0)+b.spin*dt));
    b.vy+=WORLD.gravity*dt;b.x+=b.vx*dt;
    // Falling mass can knock an adjacent bay loose instead of vanishing on a timer.
    for(const other of s.blocks.filter(other=>other!==b&&other.hp>0&&!other.falling)){
      const ox=Math.min(b.x+b.w,other.x+other.w)-Math.max(b.x,other.x);
      const oy=Math.min(b.y+b.h,other.y+other.h)-Math.max(b.y,other.y);
      if(ox>8&&oy>8&&!b.contacts.includes(other.id)){
        b.contacts.push(other.id);const energy=Math.min(b.rolling?135:56,Math.abs(b.vx)*(b.rolling?.54:.28)+b.vy*.07);
        damagePiece(s,other,energy*(b.texCrop?(b.kind==='glass'?.48:.68):1),'side-impact');
        event(s,'chain-hit',{id:other.id,x:other.x+other.w/2,y:other.y+other.h/2,energy});
        b.vx*=b.rolling?.9:.67;
        if(other.mechanic==='domino'&&energy>=17&&!other.falling){
          tipDomino(s,other,b);
        }else if(other.hp<=0){destroy(s,other,'side-impact');collapse(s);}
        else if(s.lastImpact?.ammoType!=='impact'&&other.supports.length&&other.hp<other.maxHp*.31&&energy>=15){
          // A heavily damaged elevated prop can tip off intact supports after a side collision.
          other.falling=true;other.vy=0;other.fallAge=0;other.fallDelay=.025;
          other.vx=b.vx*.8;other.spin=b.spin*.75;other.contacts=[b.id];
          event(s,'topple',{id:other.id,x:other.x+other.w/2,y:other.y+other.h/2});
          collapse(s);
        }
      }
    }
    const oldBottom=b.y+b.h,nextBottom=oldBottom+b.vy*dt;
    const surfaces=s.blocks.filter(other=>other!==b&&other.hp>0&&!other.falling&&other.y>=oldBottom-1&&Math.min(b.x+b.w,other.x+other.w)-Math.max(b.x,other.x)>Math.min(b.w,other.w)*.2);
    let rail=b.rolling?railAt(s,b):null;
    if(rail&&oldBottom>rail.y+Math.abs(b.vx*rail.slope*dt)+4)rail=null;
    const floor=Math.min(rail?.y??WORLD.ground,WORLD.ground,...surfaces.map(other=>other.y));
    if(rail&&floor===rail.y&&oldBottom>=rail.y-3&&b.vy>=0)b.vy=Math.max(b.vy,Math.abs(b.vx*rail.slope));
    b.y+=b.vy*dt;
    if(b.hop&&b.fallAge<.32){b.y= floor-b.h-Math.sin(Math.min(1,b.fallAge/.32)*Math.PI)*28;continue;}
    if(nextBottom>=floor){
      if(b.rolling&&b.fallAge<1.9&&Math.abs(b.vx)>105&&b.x>0&&b.x<WORLD.width-b.w){
        for(const other of surfaces.filter(other=>Math.abs(other.y-floor)<1&&other.mechanic==='domino'&&!b.contacts.includes(other.id))){
          b.contacts.push(other.id);const energy=Math.min(100,b.vy*.28+Math.abs(b.vx)*.17);
          damagePiece(s,other,energy*(b.texCrop?(b.kind==='glass'?.48:.68):1),'side-impact');
        event(s,'chain-hit',{id:other.id,x:other.x+other.w/2,y:other.y+other.h/2,energy});
          tipDomino(s,other,b);
        }
        b.y=floor-b.h;b.vy=rail&&floor===rail.y?b.vx*rail.slope:0;b.vx*=Math.exp(-dt*.36);continue;
      }
      b.y=floor-b.h;
      for(const other of surfaces.filter(other=>Math.abs(other.y-floor)<1)){
        damagePiece(s,other,Math.min(b.texCrop?31:55,b.vy*(b.kind==='glass'?.09:.15)),'fall-impact');
        if(other.hp<=0)destroy(s,other,'fall-impact');
      }
      destroy(s,b,'landed');collapse(s);s.settle=Math.max(s.settle,.65);
    }
  }
  updateTargets(s,dt);
  for(const r of s.rubble){
    r.age+=dt;r.vy+=WORLD.gravity*dt;r.x+=r.vx*dt;r.y+=r.vy*dt;r.angle+=r.spin*dt;
    // Debris reacts to adjacent intact kit pieces, but damage stays on the
    // load-bearing modules so particle density cannot independently change score.
    if(r.contacts.length<3&&r.age<1.4&&Math.abs(r.vx)>30){
      const hit=s.blocks.find(b=>b.id!==r.owner&&b.hp>0&&!b.falling&&!r.contacts.includes(b.id)&&
       r.x+r.w*.68>b.x&&r.x+r.w*.32<b.x+b.w&&r.y+r.h*.7>b.y&&r.y+r.h*.3<b.y+b.h);
      if(hit){
        r.contacts.push(hit.id);
        if(r.roller){
          const energy=Math.min(133,Math.abs(r.vx)*.54);
          damagePiece(s,hit,energy,'roller');event(s,'chain-hit',{id:hit.id,x:hit.x+hit.w/2,y:hit.y+hit.h/2,energy});
          r.vx*=.88;
          if(hit.hp<=0){destroy(s,hit,'roller');collapse(s);}
        }else{r.vx*=-.25;r.vy-=20/r.mass;r.spin*=-.65;}
      }
    }
    if(r.y+r.h>WORLD.ground){r.y=WORLD.ground-r.h;if(r.vy>45&&r.bounces<2){r.vy=-r.vy*(.34/Math.max(.8,r.mass));r.bounces++;}else r.vy=0;r.vx*=r.roller?.997:.88;r.spin*=r.roller?.998:.7;}
  }
  s.rubble=s.rubble.filter(r=>r.age<3).slice(-100);
}