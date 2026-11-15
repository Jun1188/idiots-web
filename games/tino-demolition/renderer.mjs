import { WORLD, AMMO, LEVELS, campusParts, partBody } from './engine.mjs';
// Artist-verified compact-body circle within fly crop; tail/speed lines are decorative.
export const FLIGHT_BODY = { x:246, y:128, radius:128 };
// Anchor the three original poses by their body, not by transparent crop edges.
const POSE_BODY={
  fly:FLIGHT_BODY,
  celebrate:{x:187,y:190,radius:133},
  aim:{x:188,y:141,radius:126},
};
export async function loadArt(){
  const response=await fetch(new URL('./art/atlas.json',import.meta.url));
  if(!response.ok)throw new Error('Atlas unavailable');
  const atlas=await response.json(),images={};
  const scenes=atlas.scenes?.length?atlas.scenes.map(s=>s.file):[atlas.background.file];
  const files=[...scenes,...Object.values(atlas.sprites).map(s=>s.file)];
  await Promise.all([...new Set(files)].map(async file=>{const image=new Image();image.src=new URL(`./art/${file}`,import.meta.url);await image.decode();images[file]=image;}));
  return {atlas,images};
}
export function createRenderer(canvas,art,reducedMotion=false){
  const ctx=canvas.getContext('2d',{alpha:false});ctx.imageSmoothingEnabled=false;
  function sprite(key,x,y,w,h,rotation=0,alpha=1,crop=null){
    const def=art.atlas.sprites[key];let [sx,sy,sw,sh]=def.rect;
    if(crop){const [u,v,uw,vh]=crop;sx+=sw*u;sy+=sh*v;sw*=uw;sh*=vh;}
    ctx.save();ctx.globalAlpha=alpha;ctx.translate(x+w/2,y+h/2);ctx.rotate(rotation);
    ctx.drawImage(art.images[def.file],sx,sy,sw,sh,-w/2,-h/2,w,h);ctx.restore();
  }
  function fragment(r,alpha){
    sprite(r.key,r.x,r.y,r.w,r.h,reducedMotion?0:r.angle,alpha,r.crop);
  }
  // Render unmoved cousins as their shared atlas source. This keeps the
  // complete initial facade pixel-aligned, even though physics is finer.
  function intactGroups(blocks){
    const groups=new Map();
    for(const b of blocks){
      if(!b.facadeParent||!b.facadeRect||!b.texCrop)continue;
      if(!groups.has(b.facadeParent))groups.set(b.facadeParent,[]);
      groups.get(b.facadeParent).push(b);
    }
    const out=new Map();
    for(const [id,parts] of groups){
      if(parts.every(b=>{
        const [u,v]=b.texCrop,g=b.facadeRect;
        return b.hp>0&&!b.falling&&!b.angle&&Math.abs(b.x-(g.x+g.w*u))<.01&&Math.abs(b.y-(g.y+g.h*v))<.01;
      }))out.set(id,parts[0]);
    }
    return out;
  }
  function fracture(b,angle,age){
    const ratio=Math.max(0,b.hp/b.maxHp),severity=1-ratio;
    const w=b.w,h=b.h,glass=b.kind==='glass';
    ctx.save();ctx.translate(b.x+w/2,b.y+h/2);ctx.rotate(angle);
    if(age<.2){
      ctx.globalAlpha=(1-age/.2)*(glass?.42:.48);ctx.fillStyle=glass?'#b7ffff':'#ffe2ae';
      ctx.fillRect(-w/2+1,-h/2+1,Math.max(1,w-2),Math.max(1,h-2));ctx.globalAlpha=1;
    }
    if(severity>=.10){
      const path=(stroke,line)=>{
        ctx.beginPath();ctx.moveTo(-w*.32,-h*.45);ctx.lineTo(-w*.13,-h*.22);ctx.lineTo(-w*.16,h*.05);ctx.lineTo(w*.06,h*.19);ctx.lineTo(w*.20,h*.42);
        if(severity>.32){ctx.moveTo(-w*.15,-h*.17);ctx.lineTo(w*.10,-h*.04);ctx.lineTo(w*.34,-h*.23);ctx.moveTo(w*.06,h*.19);ctx.lineTo(w*.34,h*.28);}
        if(glass&&severity>.38){ctx.moveTo(-w*.39,h*.18);ctx.lineTo(-w*.16,h*.05);ctx.lineTo(w*.24,-h*.33);}
        ctx.lineWidth=line;ctx.strokeStyle=stroke;ctx.stroke();
      };
      path(glass?'#173b4acb':'#37251fdf',glass?3.4:3.6);
      path(glass?'#d3fbf7e4':'#e5bc8ab7',glass?1.2:1);
    }
    ctx.restore();
  }
  function facadeParticles(e,age){
    const glass=e.kind==='glass', shard=e.broken===true, time=age/.65;
    if(time>=1||time<0)return;
    const salt=e.sequence||7, n=reducedMotion?3:shard?12:6;
    ctx.save();ctx.globalAlpha=1-time;
    for(let j=0;j<n;j++){
      const v=(Math.sin(salt*13.13+j*17.1)*.5+.5),angle=(j/n)*Math.PI*1.8-Math.PI*.89;
      const dx=reducedMotion?12+j*2:12+age*(45+v*77),dy=reducedMotion?14:14+age*(34+v*46);
      const x=e.x+Math.cos(angle)*dx,y=e.y+Math.sin(angle)*dy+age*age*50;
      ctx.fillStyle=glass?['#80bfc8','#c2f1ee','#f9fff5'][j%3]:['#bd7955','#ebbb7e','#845642'][j%3];
      const size=glass?4+v*5:5+v*7;
      if(glass){ctx.beginPath();ctx.moveTo(x,y-size);ctx.lineTo(x+size,y+size*.3);ctx.lineTo(x-size*.6,y+size);ctx.closePath();ctx.fill();}
      else ctx.fillRect(x,y,size,size*.75);
    }
    ctx.restore();
  }
  const statePower=s=>Math.max(0,Math.min(1,(s.power-20)/80));
  function shadow(x,y,w){ctx.fillStyle='#26394242';ctx.beginPath();ctx.ellipse(x,y,w/2,5,0,0,Math.PI*2);ctx.fill();}
  function accentRing(x,y,rx,ry,color,alpha){
    ctx.save();ctx.globalAlpha=Math.max(0,alpha)*(reducedMotion?.65:1);ctx.beginPath();
    ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.strokeStyle='#203440';ctx.lineWidth=9;ctx.stroke();
    ctx.strokeStyle=color;ctx.lineWidth=4;ctx.stroke();ctx.restore();
  }
  // The tabletop rails and course silhouettes are executed in the same world
  // coordinates as their toy collisions; skyline silhouettes never collide.
  function rails(s){
    for(const rail of s.rails||[]){
      if(rail.points.length<2)continue;
      const line=(offset,color,width)=>{
        ctx.beginPath();rail.points.forEach(([x,y],i)=> i?ctx.lineTo(x,y+offset):ctx.moveTo(x,y+offset));
        ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
      };
      for(const [i,[x,y]] of rail.points.entries()){
        if(i===0||i===rail.points.length-1)continue;
        ctx.fillStyle='#334a53';ctx.fillRect(x-4,y+2,8,16);
        ctx.fillStyle='#94715b';ctx.fillRect(x-2,y+4,4,11);
        ctx.fillStyle='#dfad6d';ctx.fillRect(x-8,y+16,16,4);
      }
      line(4,'#243948',12);line(3,'#90634d',8);line(0,'#f6cb84',4);
      line(2,'#dc9c65',2);
    }
  }
  function render(s,preview,dragging=false){
    const scene=art.atlas.scenes?.[s.level], sceneFile=scene?.file??art.atlas.background.file;
    const bg=art.images[sceneFile]??art.images[art.atlas.background.file];
    ctx.fillStyle='#dbe0d2';ctx.fillRect(0,0,WORLD.width,WORLD.height);
    ctx.save();ctx.globalAlpha=scene?.file&&art.images[sceneFile]?1:.5;ctx.drawImage(bg,0,0,WORLD.width,WORLD.height);ctx.restore();
    if(!scene?.file){
      ctx.fillStyle='#c9d1c650';ctx.fillRect(0,0,WORLD.width,WORLD.height);
      ctx.fillStyle='#a5b5aa';ctx.fillRect(0,WORLD.ground,WORLD.width,5);
      ctx.fillStyle='#718b84';ctx.fillRect(0,WORLD.ground+5,WORLD.width,3);
    }
    ctx.save();
    const impact=s.events.findLast(e=>e.type==='impact'&&e.hitType==='block');
    const impactAge=impact?s.time-impact.time:99;
    if(!reducedMotion&&impact&&s.lastImpact?.type==='block'&&impactAge<.17){
      const strength=2.8*(1-impactAge/.17);ctx.translate(Math.sin(impactAge*110)*strength,Math.cos(impactAge*95)*strength*.5);
    }
    rails(s);
    // Separate the interactive model from the distant illustrated campus.
    const bases=new Map(), intact=intactGroups(s.blocks), drawn=new Set();
    for(const b of s.blocks){if(b.hp<=0||b.supports.length||!b.art?.startsWith('photo-'))continue;
      const span=bases.get(b.building)??[b.x,b.x+b.w]; span[0]=Math.min(span[0],b.x);span[1]=Math.max(span[1],b.x+b.w);bases.set(b.building,span);
    }
    for(const [left,right] of bases.values())shadow((left+right)/2,WORLD.ground+3,right-left+18);
    for(const b of s.blocks.filter(b=>b.hp>0)){
      if(!b.supports.length&&!b.art?.startsWith('photo-'))shadow(b.x+b.w/2,WORLD.ground+3,b.w+12);
      const pose=reducedMotion&&b.angle?{...b,angle:0}:b;
      const angle=pose.angle||0;
      const whole=intact.get(b.facadeParent);
      if(whole){
        if(!drawn.has(b.facadeParent)){
          const g=whole.facadeRect;sprite(whole.art,g.x,g.y,g.w,g.h);drawn.add(b.facadeParent);
        }
      }else for(const part of campusParts(b)){
        const {x,y,w,h}=partBody(pose,part);
        sprite(part.key,x,y,w,h,angle,1,part.crop||b.texCrop);
      }
      // The damage overlay shares the same assembly pivot.
      if(b.texCrop&&b.hp<b.maxHp){const hit=s.events.findLast(e=>e.type==='facade-hit'&&e.id===b.id);fracture(b,angle,hit?s.time-hit.time:99);}
      if(!b.texCrop&&b.hp<b.maxHp*.79){
        ctx.save();ctx.translate(b.x+b.w/2,b.y+b.h/2);ctx.rotate(angle);
        ctx.strokeStyle='#31434c';ctx.lineWidth=3;ctx.beginPath();
        ctx.moveTo(-b.w*.25,-b.h*.37);ctx.lineTo(-b.w*.07,-b.h*.14);
        ctx.lineTo(-b.w*.13,b.h*.06);ctx.lineTo(b.w*.12,b.h*.28);
        if(b.hp<b.maxHp*.46){ctx.moveTo(-b.w*.07,-b.h*.14);ctx.lineTo(b.w*.18,-b.h*.21);ctx.lineTo(b.w*.25,-b.h*.03);}
        ctx.stroke();ctx.restore();
      }
      if(!b.texCrop&&b.hp<b.maxHp){ctx.fillStyle='#163242';ctx.fillRect(b.x,b.y-10,b.w,6);ctx.fillStyle='#f7c66f';ctx.fillRect(b.x+1,b.y-9,(b.w-2)*Math.max(0,b.hp/b.maxHp),4);}
    }
    const groups=new Map();
    const layout=LEVELS[s.level]?.blocks||s.blocks;
    for(const b of layout){
      if(!['hall','engineering','tip'].includes(b.theme)||!b.art?.startsWith('photo-'))continue;
      if(!groups.has(b.building))groups.set(b.building,[]);
      groups.get(b.building).push(b);
    }
    for(const group of groups.values()){
      if(!s.blocks.some(b=>b.building===group[0].building&&b.hp>0))continue;
      const left=Math.min(...group.map(b=>b.x)),right=Math.max(...group.map(b=>b.x+b.w));
      const x=Math.round((left+right)/2),y=WORLD.ground+14;
      const theme=group[0].theme,accent=theme==='tip'?'#9fd6d0':theme==='hall'?'#ecd38b':'#e9ad85';
      ctx.fillStyle='#233946';ctx.fillRect(x-76,y,152,25);
      ctx.fillStyle='#142934';ctx.fillRect(x-74,y+23,148,3);
      ctx.fillStyle=accent;ctx.fillRect(x-76,y,152,2);ctx.fillRect(x-66,y+9,6,6);ctx.fillRect(x+60,y+9,6,6);
      ctx.fillStyle='#f6ebcb';ctx.font='bold 13px system-ui';ctx.textAlign='center';
      ctx.fillText(theme==='tip'?'TIP Â· ì°½ìž‘ ëª¨í˜•':theme==='hall'?'ì¤‘ì•™ê´€ Â· ì°½ìž‘ ëª¨í˜•':'Eë™ Â· ì°½ìž‘ ëª¨í˜•',x,y+18);
    }
    for(const t of s.targets.filter(t=>!t.collected)){
      // Fictional bonus sprites, not depictions of identifiable university staff.
      sprite(t.kind,t.x-7,t.y-3,t.w+14,t.h+6,t.falling&&!reducedMotion?Math.sin(s.time*5)*.12:0);
      const tx=t.x+t.w/2,ty=t.y-11;
      if(t.required){
        ctx.fillStyle='#293b48';ctx.beginPath();
        ctx.moveTo(tx,ty-9);ctx.lineTo(tx+9,ty);ctx.lineTo(tx,ty+9);ctx.lineTo(tx-9,ty);ctx.closePath();ctx.fill();
        ctx.fillStyle='#ffdc88';ctx.beginPath();
        ctx.moveTo(tx,ty-5);ctx.lineTo(tx+5,ty);ctx.lineTo(tx,ty+5);ctx.lineTo(tx-5,ty);ctx.closePath();ctx.fill();
        ctx.fillStyle='#fff3c2';ctx.fillRect(tx-1,ty-3,2,2);
      }else{
        if(t.rooftop){
          ctx.fillStyle='#264951';ctx.beginPath();ctx.moveTo(tx,ty-8);ctx.lineTo(tx+9,ty+2);ctx.lineTo(tx-9,ty+2);ctx.closePath();ctx.fill();
          ctx.fillStyle='#9ef4df';ctx.beginPath();ctx.moveTo(tx,ty-5);ctx.lineTo(tx+5,ty+1);ctx.lineTo(tx-5,ty+1);ctx.closePath();ctx.fill();
        }else{ctx.fillStyle='#42616a';ctx.fillRect(tx-4,ty-3,8,7);ctx.fillStyle='#a9d1ca';ctx.fillRect(tx-2,ty-1,4,3);}
      }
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
    if(s.phase==='aim'||(s.phase==='paused'&&s.resumePhase==='aim')){
      const pull=dragging?18+statePower(s)*30:0;
      const a=s.angle*Math.PI/180,px=WORLD.origin.x-Math.cos(a)*pull,py=WORLD.origin.y+Math.sin(a)*pull;
      if(dragging){ctx.strokeStyle='#6e4837';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(WORLD.origin.x-24,WORLD.origin.y+20);ctx.lineTo(px,py);ctx.lineTo(WORLD.origin.x+24,WORLD.origin.y+20);ctx.stroke();}
      const ready=AMMO[s.ammoType].sprite, frame=art.atlas.sprites[ready], h=frame.rect[3]*(.18),w=frame.rect[2]*.18;
      sprite(ready,px-POSE_BODY[ready].x*.18,py-POSE_BODY[ready].y*.18,w,h);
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
        ctx.strokeStyle=hit.roofStrike||hit.rooftop?'#ffd47f':hit.type==='block'?'#a4f1c7':'#ffda8a';ctx.lineWidth=3;ctx.stroke();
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
      const spriteKey=AMMO[p.ammoType||'impact'].sprite;
      const frame=art.atlas.sprites[spriteKey], [sx,sy,sw,sh]=frame.rect;
      const body=POSE_BODY[spriteKey];
      const contactAge=s.lastImpact?s.time-s.lastImpact.at:0;
      // A landing squash uses the same original ammo image, never the common impact sprite.
      const squash=s.lastImpact&&!reducedMotion ? Math.min(.22,Math.max(0,1-contactAge/.26)*.22) : 0;
      const scale=WORLD.radius/body.radius, visualY=p.y<0?WORLD.radius+4:p.y;
      ctx.save();ctx.translate(p.x,visualY);ctx.rotate(rotation);ctx.scale(1+squash,1-squash);
      ctx.globalAlpha=s.lastImpact?Math.max(0,1-Math.max(0,contactAge-.40)*3):1;
      ctx.drawImage(art.images[frame.file],sx,sy,sw,sh,-body.x*scale,-body.y*scale,sw*scale,sh*scale);
      ctx.restore();
      if(p.y<0){ctx.font='bold 20px system-ui';ctx.textAlign='center';ctx.fillStyle='#153745';ctx.fillText('â†‘ í‹°ë…¸',p.x,85);}

    }
    for(const e of s.events){
      const age=s.time-e.time;
      if(e.type==='roof-impact'&&age<.48){
        const x=e.x,y=e.y+4, k=1-age/.48;
        accentRing(x,y,28+age*128,10+age*26,'#ffe39c',k*.90);
        if(age<.26){ctx.save();ctx.globalAlpha=k*.75;ctx.strokeStyle='#ffdb88';ctx.lineWidth=3;ctx.beginPath();
        for(const d of [-1,1]){ctx.moveTo(x+d*(15+age*27),y+2);ctx.lineTo(x+d*(48+age*90),y+5);}
        ctx.stroke();ctx.restore();}
      }else if(e.type==='facade-hit'){facadeParticles(e,age);}
      else if(e.type==='chain-hit'&&age<.40){
        sprite('fx-impact-dust',e.x-46,e.y-30,92,62,0,Math.max(0,(1-age/.40)*.55));
      }else if(e.type==='roller-release'&&age<.6){
        const size=84+age*70;
        sprite('fx-impact-hit',e.x-size/2,e.y-size/2,size,size,0,.75*(1-age/.6));
      }else if(e.type==='impact'&&e.ammoType==='impact'&&e.hitType!=='miss'&&age<.62){
        const size=age<.12?154:156+age*93, y=Math.min(e.y,WORLD.ground-22);
        sprite(age<.12?'fx-impact-hit':'fx-impact-dust',e.x-size/2,y-size*.60,size,size,0,(reducedMotion?.56:1)*(1-age/.68));
        if(age<.28)accentRing(e.x,y,30+age*285,17+age*86,'#fff2b2',.8-age*2.35);
      }else if(e.type==='blast'&&age<.80){
        const y=Math.min(e.y,WORLD.ground-36), progress=Math.min(1,age/.47);
        const size=102+progress*242;
        sprite(age<.17?'fx-blast-flare':'fx-blast-ring',e.x-size/2,y-size/2,size,size,0,(reducedMotion?.58:1)*(1-age/.88));
        if(age<.52){
          accentRing(e.x,y,40+progress*133,39+progress*106,'#ffce75',.82-age*1.16);
          if(age>.15)accentRing(e.x,y,32+progress*91,30+progress*78,'#fff1b9',.77-age);
        }
      }else if(e.type==='shock'&&age<.86){
        const y=Math.min(e.y,WORLD.ground-33), front=Math.max(28,Math.min(340,age*510));
        const w=178+age*41,h=124+age*64;
        sprite(age<.16?'fx-shock-front':'fx-shock-tail',e.x+e.dir*front-w/2,y-h/2,w,h,e.dir<0?Math.PI:0,(reducedMotion?.59:1)*(1-age/.92));
        if(age>.10&&age<.68) sprite('fx-shock-front',e.x+e.dir*Math.max(10,front-83)-w*.37,y-h*.36,w*.74,h*.72,e.dir<0?Math.PI:0,.75-age*.78);
        if(age<.37)accentRing(e.x,y,23+age*132,24+age*102,'#a7eff0',.8-age*1.62);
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
  function spriteUrl(key){const frame=art.atlas.sprites[key],c=document.createElement('canvas');c.width=96;c.height=72;const w=frame.rect[2],h=frame.rect[3],scale=Math.min(96/w,72/h);c.getContext('2d').drawImage(art.images[frame.file],...frame.rect,(96-w*scale)/2,(72-h*scale)/2,w*scale,h*scale);return c.toDataURL();}
  return {render,badgeUrl,spriteUrl};
}