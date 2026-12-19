import test from "node:test";
import assert from "node:assert/strict";
import {PhysicsEngine} from "../src/physics/PhysicsEngine.js";
import {Ball,rack} from "../src/entities/Ball.js";
import {evaluate} from "../src/modes/rules.js";
import {ShotPlanner} from "../src/ai/ShotPlanner.js";
import {TABLE} from "../src/config.js";
test("rack cria bola branca e conjunto correto para 8-ball",()=>{const b=rack("8ball");assert.equal(b.length,16);assert.equal(b.filter(x=>x.cue).length,1);});
test("rack de 9-ball cria nove bolas objetivas",()=>assert.equal(rack("9ball").length,10));
test("bola desacelera e para sem velocidade negativa",()=>{const p=new PhysicsEngine(),b=new Ball(1,100,100);b.vx=100;p.step([b],.1);assert.ok(b.vx>=0&&b.vx<100);});
test("colisão separa bolas sobrepostas",()=>{const p=new PhysicsEngine(),a=new Ball(1,100,100),b=new Ball(2,115,100);p.step([a,b],1/240);assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=TABLE.ballRadius*2-.1);});
test("bolas que se aproximam transferem velocidade sem atravessar",()=>{const p=new PhysicsEngine(),a=new Ball(0,100,100),b=new Ball(1,122,100);a.vx=120;b.vx=-40;p.step([a,b],1/240);assert.ok(a.vx<120);assert.ok(b.vx>-40);assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=21.8);});
test("bolas que se afastam não recebem impulso de colisão falso",()=>{const p=new PhysicsEngine(),a=new Ball(1,100,100),b=new Ball(2,121,100);a.vx=-40;b.vx=80;p.step([a,b],1/240);assert.ok(a.vx<0);assert.ok(b.vx>0);assert.ok(Math.abs(a.vx)<40);assert.ok(b.vx<80);});
test("9-ball encerra com vitória ao encaçapar a nove após contato legal",()=>{const balls=[new Ball(1,100,100),new Ball(9,200,100)];balls[1].active=false;const r=evaluate("9ball",balls,{potted:[9],firstContact:1});assert.equal(r.over,true);assert.match(r.message,/Vitória/);});
test("8-ball identifica bola 8 antecipada como derrota",()=>{const balls=[...Array.from({length:7},(_,i)=>new Ball(i+1,100+i*25,100)),new Ball(8,300,100)];balls[7].active=false;const r=evaluate("8ball",balls,{potted:[8],firstContact:1,group:"solids"});assert.match(r.message,/derrota/i);});
test("8-ball aceita bola 8 após limpar o grupo",()=>{const balls=[...Array.from({length:7},(_,i)=>new Ball(i+1,100+i*25,100)),new Ball(8,300,100)];for(let i=0;i<7;i++)balls[i].active=false;balls[7].active=false;const r=evaluate("8ball",balls,{potted:[8],firstContact:8,group:"solids"});assert.match(r.message,/Vitória/);});
test("IA produz tacada finita e com força limitada",()=>{const balls=rack("9ball"),plan=new ShotPlanner("ai-hard").choose(balls,{mode:"9ball"});assert.ok(plan);assert.ok(Number.isFinite(plan.angle));assert.ok(plan.power>=.25&&plan.power<=.82);});
test("IA não tenta tacar sem bola branca",()=>{const balls=rack("9ball").filter(b=>!b.cue);assert.equal(new ShotPlanner().choose(balls),null);});

test("8-ball não define grupo quando a bola encaçapada não foi a primeira atingida",()=>{const balls=[new Ball(1,100,100),new Ball(9,200,100)];const r=evaluate("8ball",balls,{potted:[1],firstContact:9});assert.equal(r.group,undefined);assert.equal(r.foul,true);});
test("8-ball does not assign groups after a scratch",()=>{const balls=[new Ball(1,100,100),new Ball(9,200,100)];const r=evaluate("8ball",balls,{potted:[0,1],firstContact:9});assert.equal(r.group,undefined);});
test("8-ball keeps the assigned group between turns",()=>{const balls=[new Ball(1,100,100),new Ball(9,200,100)];const r=evaluate("8ball",balls,{potted:[9],firstContact:1,group:"solids"});assert.equal(r.group,"solids");});

test("8-ball avisa quando o jogador acerta o grupo adversário",()=>{const balls=[new Ball(1,100,100),new Ball(9,200,100)];const r=evaluate("8ball",balls,{potted:[],firstContact:9,group:"solids"});assert.equal(r.foul,true);assert.match(r.message,/lisas/);});
test("8-ball encerra imediatamente em derrota ao encaçapar a preta antes de limpar o grupo",()=>{const balls=[new Ball(1,100,100),new Ball(8,200,100)];balls[1].active=false;const r=evaluate("8ball",balls,{potted:[8],firstContact:1,group:"solids"});assert.equal(r.over,true);assert.match(r.message,/Fim de jogo: derrota/i);});
test("8-ball vence ao encaçapar a preta depois de limpar o grupo",()=>{const balls=[new Ball(8,200,100)];balls[0].active=false;const r=evaluate("8ball",balls,{potted:[8],firstContact:8,group:"solids"});assert.equal(r.over,true);assert.match(r.message,/Vitória/);});

test("8-ball mantém a vez quando encaçapa bola do próprio grupo",()=>{
 const balls=[new Ball(1,100,100),new Ball(2,130,100),new Ball(9,200,100)];
 const r=evaluate("8ball",balls,{potted:[1],firstContact:1,group:"solids"});
 assert.equal(r.foul,false);
 assert.equal(r.keepTurn,true);
});
test("8-ball passa a vez quando não encaçapa bola do próprio grupo",()=>{
 const balls=[new Ball(1,100,100),new Ball(9,200,100)];
 const r=evaluate("8ball",balls,{potted:[],firstContact:1,group:"solids"});
 assert.equal(r.foul,false);
 assert.equal(r.keepTurn,false);
});
test("8-ball passa a vez em falta mesmo que encaçape bola própria",()=>{
 const balls=[new Ball(1,100,100),new Ball(9,200,100)];
 const r=evaluate("8ball",balls,{potted:[1,0],firstContact:9,group:"solids"});
 assert.equal(r.foul,true);
 assert.equal(r.keepTurn,false);
});
test("9-ball mantém a vez após encaçapar legalmente uma bola",()=>{
 const balls=[new Ball(1,100,100),new Ball(2,130,100),new Ball(9,200,100)];
 const r=evaluate("9ball",balls,{potted:[1],firstContact:1});
 assert.equal(r.foul,false);
 assert.equal(r.keepTurn,true);
});
test("9-ball passa a vez quando a tacada legal não encaçapa bola",()=>{
 const balls=[new Ball(1,100,100),new Ball(2,130,100)];
 const r=evaluate("9ball",balls,{potted:[],firstContact:1});
 assert.equal(r.foul,false);
 assert.equal(r.keepTurn,false);
});
test("9-ball passa a vez após scratch",()=>{
 const balls=[new Ball(1,100,100),new Ball(2,130,100)];
 const r=evaluate("9ball",balls,{potted:[0],firstContact:1});
 assert.equal(r.foul,true);
 assert.equal(r.keepTurn,false);
});
