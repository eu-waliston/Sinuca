import {TABLE,POCKETS} from "../config.js";
export class Renderer{
 constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext("2d",{alpha:false});}
 draw(balls,aim,power,assist=true){
  const c=this.ctx,W=this.canvas.width,H=this.canvas.height;c.clearRect(0,0,W,H);
  const wood=c.createLinearGradient(0,0,W,H);wood.addColorStop(0,"#bd8951");wood.addColorStop(.3,"#5e3921");wood.addColorStop(.7,"#8c5b31");wood.addColorStop(1,"#2b190f");c.fillStyle=wood;this.round(c,0,0,W,H,28);c.fill();
  c.save();c.shadowColor="#000b";c.shadowBlur=24;c.fillStyle="#0b422f";this.round(c,36,36,920,496,15);c.fill();c.restore();
  const felt=c.createRadialGradient(496,284,60,496,284,570);felt.addColorStop(0,"#21835a");felt.addColorStop(.7,"#0d583b");felt.addColorStop(1,"#052c20");c.fillStyle=felt;this.round(c,47,47,898,474,10);c.fill();
  c.strokeStyle="#d9b77999";c.lineWidth=2;c.strokeRect(55,55,882,458);
  for(const p of POCKETS){const x=47+p.x,y=47+p.y,g=c.createRadialGradient(x,y,3,x,y,31);g.addColorStop(0,"#010302");g.addColorStop(.78,"#070b09");g.addColorStop(1,"#d0a46a");c.fillStyle=g;c.beginPath();c.arc(x,y,p.r+7,0,Math.PI*2);c.fill();}
  for(const b of balls)if(b.active)this.ball(c,b);
  const cue=balls.find(b=>b.cue&&b.active);if(cue&&Number.isFinite(aim)){
   const x=47+cue.x,y=47+cue.y,dx=Math.cos(aim),dy=Math.sin(aim);
   if(assist){c.save();c.setLineDash([7,8]);c.strokeStyle="#ffffff99";c.lineWidth=1.3;c.beginPath();c.moveTo(x+dx*14,y+dy*14);c.lineTo(x+dx*320,y+dy*320);c.stroke();c.restore();}
   this.drawCue(c,x,y,dx,dy,power);
  }
 }
 drawCue(c,x,y,dx,dy,power){
  c.save();c.translate(x-dx*(30+power*85),y-dy*(30+power*85));c.rotate(Math.atan2(dy,dx));
  const g=c.createLinearGradient(0,-4,0,4);g.addColorStop(0,"#f6e4bd");g.addColorStop(.25,"#bd8b50");g.addColorStop(.55,"#694022");g.addColorStop(.8,"#d2ad72");g.addColorStop(1,"#3a2113");
  c.shadowColor="#0009";c.shadowBlur=5;c.fillStyle=g;c.beginPath();c.moveTo(-205,-1.2);c.lineTo(-20,-2.2);c.lineTo(-5,-3.8);c.lineTo(0,-2.4);c.lineTo(0,2.4);c.lineTo(-5,3.8);c.lineTo(-20,2.2);c.lineTo(-205,1.2);c.closePath();c.fill();
  c.shadowBlur=0;c.fillStyle="#b8d9e8";c.fillRect(-3,-2.5,4,5);c.fillStyle="#d8b875";c.fillRect(-32,-2,2,4);c.fillRect(-38,-2,2,4);c.restore();
 }
 ball(c,b){const x=47+b.x,y=47+b.y,r=b.r;c.save();c.shadowColor="#0009";c.shadowBlur=7;c.shadowOffsetY=3;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=b.color;c.fill();c.shadowColor="transparent";
  if(b.stripe){c.save();c.beginPath();c.arc(x,y,r-1,0,Math.PI*2);c.clip();c.fillStyle="#f5f2e8";c.fillRect(x-r,y-r*.42,r*2,r*.84);c.restore();}
  if(!b.cue){c.beginPath();c.arc(x,y,5.5,0,Math.PI*2);c.fillStyle="#fff";c.fill();c.fillStyle="#171717";c.font="bold 7px system-ui";c.textAlign="center";c.textBaseline="middle";c.fillText(b.number,x,y+.5);}
  const hl=c.createRadialGradient(x-r*.38,y-r*.42,1,x,y,r*1.1);hl.addColorStop(0,"#ffffffd9");hl.addColorStop(.3,"#ffffff2b");hl.addColorStop(1,"#0008");c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=hl;c.fill();c.restore();
 }
 round(c,x,y,w,h,r){c.beginPath();c.roundRect(x,y,w,h,r);}
}