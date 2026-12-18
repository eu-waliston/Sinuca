import {TABLE} from "../config.js";
const R=22,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const normAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
export class ShotPlanner{
 constructor(level="ai-medium"){this.level=level;}
 choose(balls,options={}){
  const cue=balls.find(b=>b.cue&&b.active),targets=balls.filter(b=>b.active&&!b.cue);
  if(!cue||!targets.length)return null;
  let eligible=targets;
  if(options.mode==="9ball"){const lowest=Math.min(...targets.map(b=>b.number));eligible=targets.filter(b=>b.number===lowest);}
  if(options.mode==="8ball"&&options.group){const group=options.group==="solids"?[1,2,3,4,5,6,7]:[9,10,11,12,13,14,15],own=targets.filter(b=>group.includes(b.number));eligible=own.length?own:targets.filter(b=>b.number===8);}
  const pockets=[{x:0,y:0},{x:TABLE.width/2,y:0},{x:TABLE.width,y:0},{x:0,y:TABLE.height},{x:TABLE.width/2,y:TABLE.height},{x:TABLE.width,y:TABLE.height}];
  const obstacles=balls.filter(b=>b.active&&!b.cue),candidates=[];
  for(const target of eligible)for(const pocket of pockets){
   const op={x:pocket.x-target.x,y:pocket.y-target.y},od=Math.hypot(op.x,op.y);if(od<1)continue;
   const ux=op.x/od,uy=op.y/od,ghost={x:target.x-ux*(R+target.r),y:target.y-uy*(R+target.r)};
   if(ghost.x<18||ghost.x>TABLE.width-18||ghost.y<18||ghost.y>TABLE.height-18)continue;
   const angle=Math.atan2(ghost.y-cue.y,ghost.x-cue.x),cd=dist(cue,ghost);if(cd<1)continue;
   const blocked=obstacles.some(b=>b!==target&&(this.segmentDistance(b, cue,ghost)<b.r+R*.88||this.segmentDistance(b,target,pocket)<b.r+2));
   if(blocked)continue;
   const approach=Math.atan2(target.y-cue.y,target.x-cue.x),cut=Math.abs(normAngle(angle-approach));
   const score=cd+od*.32+cut*190+(blocked?10000:0);
   candidates.push({angle,score,cut,cd,od,target});
  }
  candidates.sort((a,b)=>a.score-b.score);if(!candidates.length)return this.safeShot(cue,eligible);
  const rank=this.level==="ai-hard"?0:this.level==="ai-medium"?Math.min(candidates.length-1,Math.floor(candidates.length*.18)):Math.min(candidates.length-1,Math.floor(candidates.length*.45));
  const shot=candidates[rank],accuracy=this.level==="ai-hard"?1:this.level==="ai-medium"?.94:.82;
  return{angle:shot.angle+(Math.random()-.5)*(1-accuracy)*.22,power:Math.max(.25,Math.min(.82,.32+shot.cd/900+shot.od/1800)),target:shot.target.number};
 }
 segmentDistance(p,a,b){const dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy;if(!l)return dist(p,a);const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/l));return Math.hypot(p.x-(a.x+t*dx),p.y-(a.y+t*dy));}
 safeShot(cue,targets){const t=targets.sort((a,b)=>dist(cue,a)-dist(cue,b))[0];return t?{angle:Math.atan2(t.y-cue.y,t.x-cue.x),power:.35,target:t.number}:null;}
}