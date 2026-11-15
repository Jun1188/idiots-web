import { WORLD, AMMO, campusParts, partBody } from './engine.mjs';
// Artist-verified compact-body circle within fly crop; tail/speed lines are decorative.
export const FLIGHT_BODY = { x:246, y:128, radius:128 };
export async function loadArt(){
  const response=await fetch(new URL('./art/atlas.json',import.meta.url));
  if(!response.ok)throw new Error('Atlas unavailable');
  const atlas=await response.json(),images={};
  const files=[atlas.background.file,...Object.values(atlas.sprites).map(s=>s.file)];
  await Promise.all([...new Set(files)].map(async file=>{const image=new Image();image.src=new URL(`./art/${file}`,import.meta.url);await image.decode();images[file]=image;}));
  return {atlas,images};
}
export function createRenderer(canvas,art,reducedMotion=false){
  const ctx=canvas.getContext('2d',{alpha:false});ctx.imageSmoothingEnabled=false;
  function sprite(key,x,y,w,h,rotation=0,alpha=1){
    const def=art.atlas.sprites[key];const [sx,sy,sw,sh]=def.rect;
    ctx.save();ctx.globalAlpha=alpha;ctx.translate(x+w/2,y+h/2);ctx.rotate(rotation);
    ctx.drawImage(art.images[def.file],sx,sy,sw,sh,-w/2,-h/2,w,h);ctx.restore();
  }
  function fragment(r,alpha){
    sprite(r.key,r.x,r.y,r.w,r.h,reducedMotion?0:r.angle,alpha);
  }
  const statePower=s=>Math.max(0,Math.min(1,(s.power-20)/80));
  function shadow(x,y,w){ctx.fillStyle='#26394242';ctx.beginPath();ctx.ellipse(x,y,w/2,5,0,0,Math.PI*2);ctx.fill();}
  function render(s,preview,dragging=false){
    const bg=art.images[art.atlas.background.file];
    ctx.fillStyle='#dbe0d2';ctx.fillRect(0,0,WORLD.width,WORLD.height);
    ctx.save();ctx.globalAlpha=.5;ctx.drawImage(bg,0,0,WORLD.width,WORLD.height);ctx.restore();
    // Pale distant campus remains scenery; crisp foreground bays are the real targets.
    ctx.fillStyle='#c9d1c650';ctx.fillRect(0,0,WORLD.width,WORLD.height);
    ctx.fillStyle='#a5b5aa';ctx.fillRect(0,WORLD.ground,WORLD.width,5);
    ctx.fillStyle='#718b84';ctx.fillRect(0,WORLD.ground+5,WORLD.width,3);
    ctx.save();
    const impact=s.events.findLast(e=>e.type==='impact'&&e.hitType==='block');
    const impactAge=impact?s.time-impact.time:99;
    if(!reducedMotion&&impact&&s.lastImpact?.type==='block'&&impactAge<.17){
      const strength=2.8*(1-impactAge/.17);ctx.translate(Math.sin(impactAge*110)*strength,Math.cos(impactAge*95)*strength*.5);
    }
    // Separate the interactive model from the distant illustrated campus.
    for(const b of s.blocks.filter(b=>b.hp>0)){
      if(!b.supports.length)shadow(b.x+b.w/2,WORLD.ground+3,b.w+12);
      const pose=reducedMotion&&b.angle?{...b,angle:0}:b;
      const angle=pose.angle||0;
      for(const part of campusParts(b)){
        const {x,y,w,h}=partBody(pose,part);
        sprite(part.key,x,y,w,h,angle);
      }
      // The damage overlay shares the same assembly pivot.
      if(b.hp<b.maxHp*.79){
        ctx.save();ctx.translate(b.x+b.w/2,b.y+b.h/2);ctx.rotate(angle);
        ctx.strokeStyle='#31434c';ctx.lineWidth=3;ctx.beginPath();
        ctx.moveTo(-b.w*.25,-b.h*.37);ctx.lineTo(-b.w*.07,-b.h*.14);
        ctx.lineTo(-b.w*.13,b.h*.06);ctx.lineTo(b.w*.12,b.h*.28);
        if(b.hp<b.maxHp*.46){ctx.moveTo(-b.w*.07,-b.h*.14);ctx.lineTo(b.w*.18,-b.h*.21);ctx.lineTo(b.w*.25,-b.h*.03);}
        ctx.stroke();ctx.restore();
      }
      if(b.hp<b.maxHp){ctx.fillStyle='#163242';ctx.fillRect(b.x,b.y-10,b.w,6);ctx.fillStyle='#f7c66f';ctx.fillRect(b.x+1,b.y-9,(b.w-2)*Math.max(0,b.hp/b.maxHp),4);}
    }
    const roofGroups=new Map();
    for(const b of s.blocks.filter(b=>b.hp>0&&b.kind==='roof'&&!b.falling)){
      const key=b.id[0];if(!roofGroups.has(key))roofGroups.set(key,[]);roofGroups.get(key).push(b);
    }
    for(const [key,roofs] of roofGroups){
      const left=Math.min(...roofs.map(b=>b.x)),right=Math.max(...roofs.map(b=>b.x+b.w));
      const y=WORLD.ground+14;
      ctx.fillStyle='#244956';ctx.fillRect((left+right)/2-69,y,138,20);
      ctx.fillStyle='#d9e5ca';ctx.font='bold 11px monospace';ctx.textAlign='center';
      const theme=roofs[0].theme;ctx.fillText(theme==='tip'?'TUK · TIP':theme==='sports'?'TUK · SPORTS':theme==='research'?'TUK · RESEARCH':'TUK · ENGINEERING',(left+right)/2,y+14);
    }
    for(const t of s.targets.filter(t=>!t.collected)){
      // Fictional bonus sprites, not depictions of identifiable university staff.
      sprite(t.kind,t.x-7,t.y-3,t.w+14,t.h+6,t.falling&&!reducedMotion?Math.sin(s.time*5)*.12:0);
      ctx.fillStyle='#edca6d';ctx.fillRect(t.x+t.w/2-3,t.y-11,6,5);
    }
    for(const e of s.events.filter(e=>e.type==='bonus'&&s.time-e.time<1.5)){
      ctx.save();ctx.globalAlpha=Math.min(1,(1.5-s.time+e.time)*2);ctx.font='bold 18px monospace';ctx.textAlign='center';
      const y=e.y-25-(reducedMotion?0:(s.time-e.time)*24);ctx.lineWidth=5;ctx.strokeStyle='#193b49';ctx.strokeText('+'+e.value,e.x,y);ctx.fillStyle='#ffe69c';ctx.fillText('+'+e.value,e.x,y);ctx.restore();
    }
    for(const b of s.barriers){
      // The visual barrier occupies the same bounds as its collision plane.
      sprite('barrier',b.x,b.y,b.w,b.h,b.falling&&!reducedMotion?(b.angle||0):0);
    }
    shadow(WORLD.origin.x,WORLD.ground+4,105);
    sprite('launcher',WORLD.origin.x-43,WORLD.ground-110,86,110);
    if(s.phase==='aim'||s.phase==='paused'){
      const pull=dragging?18+statePower(s)*30:0;
      const a=s.angle*Math.PI/180,px=WORLD.origin.x-Math.cos(a)*pull,py=WORLD.origin.y+Math.sin(a)*pull;
      if(dragging){ctx.strokeStyle='#6e4837';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(WORLD.origin.x-24,WORLD.origin.y+20);ctx.lineTo(px,py);ctx.lineTo(WORLD.origin.x+24,WORLD.origin.y+20);ctx.stroke();}
      sprite(AMMO[s.ammoType].sprite,px-42,py-25,76,55);
    }
    if(s.phase==='won')sprite('celebrate',WORLD.origin.x-34,WORLD.ground-87,83,78);
    if(preview&&s.phase==='aim'){
      ctx.save();ctx.lineWidth=5;ctx.strokeStyle='#173749bb';ctx.beginPath();
      preview.points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();
      ctx.strokeStyle='#fff1b9';ctx.lineWidth=2;ctx.setLineDash([7,9]);ctx.stroke();ctx.setLineDash([]);
      const hit=preview.impact;
      if(hit&&hit.x<=WORLD.width){
        ctx.strokeStyle=hit.type==='block'?'#183a40':'#654832';ctx.lineWidth=6;
        ctx.beginPath();ctx.arc(hit.x,hit.y,WORLD.radius,0,Math.PI*2);ctx.stroke();
        ctx.strokeStyle=hit.type==='block'?'#a4f1c7':'#ffda8a';ctx.lineWidth=3;ctx.stroke();
        ctx.beginPath();ctx.moveTo(hit.x-30,hit.y);ctx.lineTo(hit.x+30,hit.y);ctx.moveTo(hit.x,hit.y-30);ctx.lineTo(hit.x,hit.y+30);ctx.stroke();
        const block=s.blocks.find(b=>b.id===hit.id);
        if(block){ctx.strokeStyle='#fff2b0';ctx.lineWidth=2;ctx.strokeRect(block.x-3,block.y-3,block.w+6,block.h+6);}
      }
      if(dragging){
        // The angle guide points forward, matching the launched velocity exactly.
        const a=-s.angle*Math.PI/180;
        ctx.strokeStyle='#e8b65e';ctx.lineWidth=3;ctx.beginPath();
        ctx.moveTo(WORLD.origin.x,WORLD.origin.y);ctx.lineTo(WORLD.origin.x+Math.cos(a)*75,WORLD.origin.y+Math.sin(a)*75);ctx.stroke();
        ctx.beginPath();ctx.arc(WORLD.origin.x,WORLD.origin.y,42,a,0);ctx.stroke();
      }
      ctx.restore();
    }
    for(const r of s.rubble){
      const alpha=Math.min(1,Math.max(0,(3-r.age)/.7));
      fragment(r,alpha);
    }
    if(s.projectile){
      const p=s.projectile;
      const rotation=reducedMotion?0:Math.max(-.4,Math.min(.5,Math.atan2(p.vy,p.vx)));
      if(s.phase==='settling') sprite('impact',p.x-34,p.y-26,68,52,rotation);
      else {
        const spriteKey=AMMO[p.ammoType||'impact'].sprite;
        const frame=art.atlas.sprites[spriteKey];
        const [sx,sy,sw,sh]=frame.rect;
        const body=spriteKey==='fly'?FLIGHT_BODY:{x:sw/2,y:sh/2,radius:Math.min(sw,sh)/2};
        const scale=WORLD.radius/body.radius;
        const visualY=p.y<0?WORLD.radius+4:p.y;
        ctx.save();ctx.translate(p.x,visualY);ctx.rotate(rotation);
        ctx.drawImage(art.images[frame.file],sx,sy,sw,sh,-body.x*scale,-body.y*scale,sw*scale,sh*scale);
        ctx.restore();
      }
      if(p.y<0){ctx.font='bold 20px system-ui';ctx.textAlign='center';ctx.fillStyle='#153745';ctx.fillText('↑ 티노',p.x,85);}

    }
    for(const e of s.events){
      const age=s.time-e.time;
      if(e.type==='chain-hit'&&age<.36){
        sprite('fx-impact-dust',e.x-32,e.y-20,64,48,0,Math.max(0,(1-age/.36)*.55));
      }else if(e.type==='impact'&&e.ammoType==='impact'&&e.hitType!=='miss'&&age<.38){
        const size=age<.10?76:88+age*90;
        sprite(age<.10?'fx-impact-hit':'fx-impact-dust',e.x-size/2,e.y-size/2,size,size,0,reducedMotion?.58:1-age/.40);
      }else if(e.type==='blast'&&age<.52){
        const size=Math.max(60,Math.min(260,age*920));
        sprite(age<.15?'fx-blast-flare':'fx-blast-ring',e.x-size/2,e.y-size/2,size,size,0,reducedMotion?.52:1-age/.54);
      }else if(e.type==='shock'&&age<.52){
        const front=Math.max(16,Math.min(255,age*590)),size=76+age*53;
        sprite(age<.14?'fx-shock-front':'fx-shock-tail',e.x+e.dir*front-size/2,e.y-size/2,size,size,e.dir<0?Math.PI:0,reducedMotion?.58:1-age/.55);
      }
    }
    const latest=s.events.findLast(e=>e.type==='destroy');
    if(latest&&s.time-latest.time<1.25){
      const age=s.time-latest.time;
      ctx.save();ctx.globalAlpha=Math.min(1,(1.25-age)*2);ctx.font='bold 20px monospace';ctx.textAlign='center';
      const x=Math.max(90,Math.min(WORLD.width-90,latest.x)),y=latest.y-42-(reducedMotion?0:age*18);
      ctx.lineWidth=5;ctx.strokeStyle='#163746';ctx.strokeText(`${s.shotDestroyed} BREAK${s.shotDestroyed>1?' CHAIN':''}`,x,y);
      ctx.fillStyle='#ffe3a0';ctx.fillText(`${s.shotDestroyed} BREAK${s.shotDestroyed>1?' CHAIN':''}`,x,y);ctx.restore();
    }
    ctx.restore();
  }
  function badgeUrl(){
    const frame=art.atlas.sprites.badge;const c=document.createElement('canvas');c.width=120;c.height=132;
    c.getContext('2d').drawImage(art.images[frame.file],...frame.rect,0,0,c.width,c.height);return c.toDataURL();
  }
  function spriteUrl(key){const frame=art.atlas.sprites[key],c=document.createElement('canvas');c.width=96;c.height=72;c.getContext('2d').drawImage(art.images[frame.file],...frame.rect,0,0,96,72);return c.toDataURL();}
  return {render,badgeUrl,spriteUrl};
}
