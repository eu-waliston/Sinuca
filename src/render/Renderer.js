import {TABLE,POCKETS} from "../config.js";
export class Renderer{
 constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext("2d",{alpha:false});this.particles=[];this.effectsEnabled=true;}
 emit(x,y,color="#ffffff",count=8,strength=1){if(!this.effectsEnabled)return;for(let i=0;i<count&&this.particles.length<220;i++){const a=Math.random()*Math.PI*2,s=(.35+Math.random()*.8)*strength;this.particles.push({x:47+x,y:47+y,vx:Math.cos(a)*s*90,vy:Math.sin(a)*s*90,life:.25+Math.random()*.35,max:.6,size:1+Math.random()*2,color});}}
 tickEffects(dt){const step=Math.min(.05,Math.max(0,dt));for(const p of this.particles){p.x+=p.vx*step;p.y+=p.vy*step;p.vx*=Math.pow(.08,step);p.vy*=Math.pow(.08,step);p.life-=step;}this.particles=this.particles.filter(p=>p.life>0);}
 drawParticles(){const c=this.ctx;for(const p of this.particles){c.globalAlpha=Math.max(0,p.life/p.max);c.fillStyle=p.color;c.beginPath();c.arc(p.x,p.y,p.size,0,Math.PI*2);c.fill();}c.globalAlpha=1;}
 draw(balls,aim,power,assist=true,shotActive=false){
  const c=this.ctx,W=this.canvas.width,H=this.canvas.height;c.clearRect(0,0,W,H);
  const wood=c.createLinearGradient(0,0,W,H);wood.addColorStop(0,"#bd8951");wood.addColorStop(.3,"#5e3921");wood.addColorStop(.7,"#8c5b31");wood.addColorStop(1,"#2b190f");c.fillStyle=wood;this.round(c,0,0,W,H,28);c.fill();
  c.save();c.shadowColor="#000b";c.shadowBlur=24;c.fillStyle="#0b422f";this.round(c,36,36,920,496,15);c.fill();c.restore();
  const felt=c.createRadialGradient(496,284,60,496,284,570);felt.addColorStop(0,"#21835a");felt.addColorStop(.7,"#0d583b");felt.addColorStop(1,"#052c20");c.fillStyle=felt;this.round(c,47,47,898,474,10);c.fill();
  c.strokeStyle="#d9b77999";c.lineWidth=2;c.strokeRect(55,55,882,458);
  for(const p of POCKETS){const x=47+p.x,y=47+p.y,g=c.createRadialGradient(x,y,3,x,y,31);g.addColorStop(0,"#010302");g.addColorStop(.78,"#070b09");g.addColorStop(1,"#d0a46a");c.fillStyle=g;c.beginPath();c.arc(x,y,p.r+7,0,Math.PI*2);c.fill();}
  const cue=balls.find(b=>b.cue&&b.active);
  if(cue&&!shotActive&&Number.isFinite(aim)){
   const x=47+cue.x,y=47+cue.y,dx=Math.cos(aim),dy=Math.sin(aim);
   if(assist)this.drawTrajectory(cue,balls,x,y,dx,dy);
   this.drawCue(c,x,y,dx,dy,power);
  }
  for(const b of balls)if(b.active)this.ball(c,b);
  this.drawParticles();
 }
 drawTrajectory(cue,balls,x,y,dx,dy){
  const c=this.ctx;let px=cue.x,py=cue.y,vx=dx,vy=dy,remaining=1150,points=[{x,y}],hit=null;
  for(let bounce=0;bounce<5&&remaining>0;bounce++){
   let distance=remaining,axis=null;
   const candidates=[{d:vx>0?(TABLE.width-cue.r-px)/vx:(cue.r-px)/vx,a:"x"},{d:vy>0?(TABLE.height-cue.r-py)/vy:(cue.r-py)/vy,a:"y"}].filter(q=>q.d>1);
   candidates.sort((a,b)=>a.d-b.d);if(candidates.length){distance=Math.min(distance,candidates[0].d);axis=candidates[0].a;}
   let nearest=null;
   for(const b of balls){if(!b.active||b.cue)continue;const ox=b.x-px,oy=b.y-py,proj=ox*vx+oy*vy;if(proj<=0)continue;const perp2=ox*ox+oy*oy-proj*proj,r=cue.r+b.r;if(perp2>r*r)continue;const d=proj-Math.sqrt(r*r-perp2);if(d>=0&&d<distance){distance=d;nearest=b;axis=null;}}
   px+=vx*distance;py+=vy*distance;remaining-=distance;points.push({x:47+px,y:47+py});
   if(nearest){hit=nearest;break;}if(!axis)break;
   if(axis==="x")vx=-vx;else vy=-vy;
   remaining-=3;
  }
  c.save();c.lineWidth=2;c.setLineDash([8,7]);c.strokeStyle="#fff3c9cc";c.shadowColor="#fff";c.shadowBlur=5;c.beginPath();points.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.stroke();c.restore();
  if(hit){
   const pockets=[{x:0,y:0},{x:TABLE.width/2,y:0},{x:TABLE.width,y:0},{x:0,y:TABLE.height},{x:TABLE.width/2,y:TABLE.height},{x:TABLE.width,y:TABLE.height}];
   const candidates=pockets.map(p=>({p,d:Math.hypot(p.x-hit.x,p.y-hit.y)})).sort((a,b)=>a.d-b.d);
   let selected=candidates[0];
   for(const candidate of candidates){const blocked=balls.some(b=>b.active&&b!==hit&&!b.cue&&this.segmentDistance(b,{x:hit.x,y:hit.y},candidate.p)<b.r+2);if(!blocked){selected=candidate;break;}}
   const targetAngle=Math.atan2(selected.p.y-hit.y,selected.p.x-hit.x);
   c.save();c.setLineDash([5,6]);c.strokeStyle="#f0c879bb";c.lineWidth=1.7;c.beginPath();c.moveTo(47+hit.x,47+hit.y);c.lineTo(47+selected.p.x,47+selected.p.y);c.stroke();c.restore();
   c.save();c.beginPath();c.arc(47+hit.x,47+hit.y,cue.r+5,0,Math.PI*2);c.strokeStyle="#f0c879";c.lineWidth=1.4;c.stroke();c.restore();
   c.save();c.beginPath();c.arc(47+selected.p.x,47+selected.p.y,selected.d<80?7:5,0,Math.PI*2);c.strokeStyle="#f0c87999";c.stroke();c.restore();
  }
 }
 drawCue(c,x,y,dx,dy,power){
  c.save();
  c.translate(x-dx*(42+power*105),y-dy*(42+power*105));
  c.rotate(Math.atan2(dy,dx));
  c.scale(1.18,1.42);
  const g=c.createLinearGradient(0,-6,0,6);
  g.addColorStop(0,"#f6e4bd");
  g.addColorStop(.25,"#bd8b50");
  g.addColorStop(.55,"#694022");
  g.addColorStop(.8,"#d2ad72");
  g.addColorStop(1,"#3a2113");
  c.shadowColor="#0009";
  c.shadowBlur=7;
  c.fillStyle=g;
  c.beginPath();
  c.moveTo(-335,-1.8);
  c.lineTo(-25,-3.1);
  c.lineTo(-6,-5);
  c.lineTo(0,-3.1);
  c.lineTo(0,3.1);
  c.lineTo(-6,5);
  c.lineTo(-25,3.1);
  c.lineTo(-335,1.8);
  c.closePath();
  c.fill();
  c.shadowBlur=0;
  c.fillStyle="#b8d9e8";
  c.fillRect(-3.5,-2.8,4.5,5.6);
  c.fillStyle="#d8b875";
  c.fillRect(-43,-2.2,2.5,4.4);
  c.fillRect(-51,-2.2,2.5,4.4);
  c.restore();
 }
 ball(c,b){
  const x=47+b.x,y=47+b.y,r=b.r;c.save();c.shadowColor="#0009";c.shadowBlur=7;c.shadowOffsetY=3;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=b.color;c.fill();c.shadowColor="transparent";
  if(b.stripe){c.save();c.translate(x,y);c.rotate(b.roll||0);c.beginPath();c.arc(0,0,r-1,0,Math.PI*2);c.clip();c.fillStyle="#f5f2e8";c.fillRect(-r,-r*.42,r*2,r*.84);c.restore();}
  else if(!b.cue){c.save();c.translate(x,y);c.rotate(b.roll||0);c.strokeStyle="#ffffff55";c.lineWidth=1;c.beginPath();c.arc(0,0,r*.68,-.9,.9);c.stroke();c.restore();}
  if(!b.cue){c.beginPath();c.arc(x,y,5.5,0,Math.PI*2);c.fillStyle="#fff";c.fill();c.fillStyle="#171717";c.font="bold 7px system-ui";c.textAlign="center";c.textBaseline="middle";c.fillText(b.number,x,y+.5);}
  const hl=c.createRadialGradient(x-r*.38,y-r*.42,1,x,y,r*1.1);hl.addColorStop(0,"#ffffffd9");hl.addColorStop(.3,"#ffffff2b");hl.addColorStop(1,"#0008");c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=hl;c.fill();c.restore();
 }
 segmentDistance(point,start,end){const dx=end.x-start.x,dy=end.y-start.y,length=dx*dx+dy*dy;if(!length)return Math.hypot(point.x-start.x,point.y-start.y);const t=Math.max(0,Math.min(1,((point.x-start.x)*dx+(point.y-start.y)*dy)/length));return Math.hypot(point.x-(start.x+t*dx),point.y-(start.y+t*dy));}
 round(c,x,y,w,h,r){c.beginPath();c.roundRect(x,y,w,h,r);}
}