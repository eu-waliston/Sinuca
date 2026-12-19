import {TABLE,POCKETS} from "../config.js";
export class Renderer{
 constructor(canvas){
  this.canvas=canvas;
  this.ctx=canvas.getContext("2d",{alpha:false});
  this.particles=[];
  this.effectsEnabled=true;
  this.cueSpriteLoaded=false;
  this.cueSprite=new Image();
  this.cueSprite.onload=()=>{this.cueSpriteLoaded=true;};
  this.cueSprite.onerror=()=>{this.cueSpriteLoaded=false;};
  this.cueSprite.src="https://images.rawpixel.com/image_png_social_landscape/cHJpdmF0ZS9sci9pbWFnZXMvd2Vic2l0ZS8yMDIyLTA0L2pvYjcyMS0wMjgtcC5wbmc.png";
 }
 emit(x,y,color="#ffffff",count=8,strength=1){if(!this.effectsEnabled)return;for(let i=0;i<count&&this.particles.length<220;i++){const a=Math.random()*Math.PI*2,s=(.35+Math.random()*.8)*strength;this.particles.push({x:47+x,y:47+y,vx:Math.cos(a)*s*90,vy:Math.sin(a)*s*90,life:.25+Math.random()*.35,max:.6,size:1+Math.random()*2,color});}}
 tickEffects(dt){const step=Math.min(.05,Math.max(0,dt));for(const p of this.particles){p.x+=p.vx*step;p.y+=p.vy*step;p.vx*=Math.pow(.08,step);p.vy*=Math.pow(.08,step);p.life-=step;}this.particles=this.particles.filter(p=>p.life>0);}
 drawParticles(){const c=this.ctx;for(const p of this.particles){c.globalAlpha=Math.max(0,p.life/p.max);c.fillStyle=p.color;c.beginPath();c.arc(p.x,p.y,p.size,0,Math.PI*2);c.fill();}c.globalAlpha=1;}
 draw(balls,aim,power,assist=true,shotActive=false){
  const c=this.ctx,W=this.canvas.width,H=this.canvas.height;c.clearRect(0,0,W,H);
  const wood=c.createLinearGradient(0,0,W,H);wood.addColorStop(0,"#713b32");wood.addColorStop(.25,"#241216");wood.addColorStop(.62,"#512126");wood.addColorStop(1,"#10090d");c.fillStyle=wood;this.round(c,0,0,W,H,28);c.fill();
  c.save();c.shadowColor="#000b";c.shadowBlur=24;c.fillStyle="#120c10";this.round(c,36,36,920,496,15);c.fill();c.restore();
  const felt=c.createRadialGradient(420,230,45,496,284,590);felt.addColorStop(0,"#8a3444");felt.addColorStop(.64,"#541b2a");felt.addColorStop(1,"#210a14");c.fillStyle=felt;this.round(c,47,47,898,474,10);c.fill();
  c.strokeStyle="#e7ac7299";c.lineWidth=2;c.strokeRect(55,55,882,458);
  for(const p of POCKETS){const x=47+p.x,y=47+p.y,g=c.createRadialGradient(x,y,3,x,y,31);g.addColorStop(0,"#010104");g.addColorStop(.76,"#0c070b");g.addColorStop(.9,"#8c3039");g.addColorStop(1,"#d6a06a");c.fillStyle=g;c.beginPath();c.arc(x,y,p.r+7,0,Math.PI*2);c.fill();}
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
  c.save();c.lineWidth=2;c.setLineDash([8,7]);c.strokeStyle="#f6d6c4cc";c.shadowColor="#fff";c.shadowBlur=5;c.beginPath();points.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.stroke();c.restore();
  if(hit){
   const pockets=[{x:0,y:0},{x:TABLE.width/2,y:0},{x:TABLE.width,y:0},{x:0,y:TABLE.height},{x:TABLE.width/2,y:TABLE.height},{x:TABLE.width,y:TABLE.height}];
   const candidates=pockets.map(p=>({p,d:Math.hypot(p.x-hit.x,p.y-hit.y)})).sort((a,b)=>a.d-b.d);
   let selected=candidates[0];
   for(const candidate of candidates){const blocked=balls.some(b=>b.active&&b!==hit&&!b.cue&&this.segmentDistance(b,{x:hit.x,y:hit.y},candidate.p)<b.r+2);if(!blocked){selected=candidate;break;}}
   const targetAngle=Math.atan2(selected.p.y-hit.y,selected.p.x-hit.x);
   c.save();c.setLineDash([5,6]);c.strokeStyle="#f08a75bb";c.lineWidth=1.7;c.beginPath();c.moveTo(47+hit.x,47+hit.y);c.lineTo(47+selected.p.x,47+selected.p.y);c.stroke();c.restore();
   c.save();c.beginPath();c.arc(47+hit.x,47+hit.y,cue.r+5,0,Math.PI*2);c.strokeStyle="#f0b274";c.lineWidth=1.4;c.stroke();c.restore();
   c.save();c.beginPath();c.arc(47+selected.p.x,47+selected.p.y,selected.d<80?7:5,0,Math.PI*2);c.strokeStyle="#f0b27499";c.stroke();c.restore();
  }
 }
 drawCue(c,x,y,dx,dy,power){
  const pull=42+power*105;
  c.save();
  c.translate(x-dx*pull,y-dy*pull);
  c.rotate(Math.atan2(dy,dx));
  if(this.cueSpriteLoaded){
   const w=this.cueSprite.width,h=this.cueSprite.height;
   c.rotate(.38);
   c.shadowColor="#000c";
   c.shadowBlur=8;
   c.drawImage(this.cueSprite,0,h*.18,w,h*.74,-345,-160,345,240);
  }else{
   c.shadowColor="#000c";
   c.shadowBlur=9;
   const wood=c.createLinearGradient(-345,-7,0,7);
   wood.addColorStop(0,"#09090d");
   wood.addColorStop(.08,"#3e2226");
   wood.addColorStop(.12,"#b77b4c");
   wood.addColorStop(.32,"#f0d2a0");
   wood.addColorStop(.62,"#bd8050");
   wood.addColorStop(.88,"#e4c18b");
   wood.addColorStop(1,"#f5e5c3");
   c.fillStyle=wood;
   c.beginPath();
   c.moveTo(-345,-5.2);c.lineTo(-326,-6.2);c.lineTo(-18,-2.1);c.lineTo(-3,-1.5);
   c.lineTo(0,-1.1);c.lineTo(0,1.1);c.lineTo(-3,1.5);c.lineTo(-18,2.1);
   c.lineTo(-326,6.2);c.lineTo(-345,5.2);c.closePath();c.fill();
   c.shadowBlur=0;
   c.fillStyle="#171116";c.fillRect(-344,-5.3,70,10.6);
   c.strokeStyle="#d7a35f";c.lineWidth=1.8;
   c.beginPath();c.moveTo(-275,-5.9);c.lineTo(-275,5.9);c.moveTo(-264,-5.7);c.lineTo(-264,5.7);c.stroke();
   c.strokeStyle="#7f4b37";c.lineWidth=.8;
   for(let i=0;i<6;i++){c.beginPath();c.moveTo(-335+i*9,-4.7);c.lineTo(-333+i*9,4.7);c.stroke();}
   c.fillStyle="#bddee9";c.fillRect(-3.2,-1.8,3.2,3.6);
   c.fillStyle="#f2e4d0";c.fillRect(-5.5,-1.45,2.3,2.9);
  }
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