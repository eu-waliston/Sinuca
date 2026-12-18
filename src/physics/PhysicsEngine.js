import {TABLE,PHYSICS,POCKETS} from "../config.js";
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export class PhysicsEngine {
  step(balls,dt,onPocket=()=>{},onCollision=()=>{}) {
    for(const b of balls){
      if(!b.active) continue;
      const speed=b.speed;
      if(speed<=PHYSICS.stop){b.vx=0;b.vy=0;b.spinX*=Math.max(0,1-4*dt);b.spinY*=Math.max(0,1-4*dt);continue;}
      if(b.cue&&Math.abs(b.spinY)>.002){const curve=b.spinY*PHYSICS.spinCurve*dt,c=Math.cos(curve),s=Math.sin(curve),vx=b.vx*c-b.vy*s;b.vy=b.vx*s+b.vy*c;b.vx=vx;}
      const decel=PHYSICS.rolling+(PHYSICS.sliding-PHYSICS.rolling)*Math.min(1,speed/PHYSICS.threshold),next=Math.max(0,speed-decel*dt),ratio=next/speed;
      b.vx*=ratio;b.vy*=ratio;b.spinX*=Math.max(0,1-PHYSICS.spinDecay*dt);b.spinY*=Math.max(0,1-PHYSICS.spinDecay*dt);b.roll=(b.roll+speed*dt/b.r)%(Math.PI*2);b.x+=b.vx*dt;b.y+=b.vy*dt;
    }
    this.collideBalls(balls,onCollision);
    for(const b of balls){if(!b.active)continue;
      // A bola precisa ser capturada antes de atravessar a borda da mesa.
      // O raio efetivo inclui parte do raio da bola para cobrir toda a boca da caçapa.
      const pocket=POCKETS.find(p=>Math.hypot(b.x-p.x,b.y-p.y)<=p.r+b.r*.5);
      if(pocket){b.active=false;b.vx=b.vy=0;onPocket(b);continue;}
      const nearPocket=(x,y)=>POCKETS.some(p=>Math.hypot(x-p.x,y-p.y)<=p.r+b.r*.5);
      if(b.x<b.r&&!nearPocket(0,b.y)){b.x=b.r;b.vx=Math.abs(b.vx)*PHYSICS.wall;}
      else if(b.x>TABLE.width-b.r&&!nearPocket(TABLE.width,b.y)){b.x=TABLE.width-b.r;b.vx=-Math.abs(b.vx)*PHYSICS.wall;}
      if(b.y<b.r&&!nearPocket(b.x,0)){b.y=b.r;b.vy=Math.abs(b.vy)*PHYSICS.wall;}
      else if(b.y>TABLE.height-b.r&&!nearPocket(b.x,TABLE.height)){b.y=TABLE.height-b.r;b.vy=-Math.abs(b.vy)*PHYSICS.wall;}
      // Safety net: never leave an active ball outside the playable surface.
      if(b.x<0||b.x>TABLE.width){b.x=clamp(b.x,b.r,TABLE.width-b.r);b.vx*=-PHYSICS.wall;}
      if(b.y<0||b.y>TABLE.height){b.y=clamp(b.y,b.r,TABLE.height-b.r);b.vy*=-PHYSICS.wall;}
    }
  }
  collideBalls(balls,onCollision){
    for(let i=0;i<balls.length;i++)for(let j=i+1;j<balls.length;j++){
      const a=balls[i],b=balls[j];if(!a.active||!b.active)continue;
      let dx=b.x-a.x,dy=b.y-a.y,d2=dx*dx+dy*dy,min=a.r+b.r;if(d2>=min*min)continue;
      if(d2<1e-8){dx=1;dy=0;d2=1;}
      const d=Math.sqrt(d2),nx=dx/d,ny=dy/d,overlap=min-d;
      const correction=Math.max(0,overlap-.01)*.82;
      a.x-=nx*correction*.5;a.y-=ny*correction*.5;b.x+=nx*correction*.5;b.y+=ny*correction*.5;
      const relative=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
      if(relative>=0)continue;
      const impulse=-(1+PHYSICS.ball)*relative*.5;
      a.vx-=impulse*nx;a.vy-=impulse*ny;b.vx+=impulse*nx;b.vy+=impulse*ny;
      onCollision(a,b,Math.abs(relative));
      const cue=a.cue?a:b.cue?b:null;
      if(cue&&Math.abs(cue.spinX)>.01){const speed=cue.speed;if(speed>1){cue.vx+=cue.vx/speed*cue.spinX*PHYSICS.spinKick*.12;cue.vy+=cue.vy/speed*cue.spinX*PHYSICS.spinKick*.12;}cue.spinX*=.2;}
    }
  }
  allStopped(balls){return balls.every(b=>!b.active||b.speed<PHYSICS.stop+.01);}
}