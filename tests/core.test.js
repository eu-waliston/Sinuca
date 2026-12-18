import test from "node:test";import assert from "node:assert/strict";import {PhysicsEngine} from "../src/physics/PhysicsEngine.js";import {Ball,rack} from "../src/entities/Ball.js";import {evaluate} from "../src/modes/rules.js";import {PHYSICS,TABLE} from "../src/config.js";
test("rack cria bola branca e conjunto correto para 8-ball",()=>{const b=rack("8ball");assert.equal(b.length,16);assert.equal(b.filter(x=>x.cue).length,1);});
test("rack de 9-ball cria nove bolas objetivas",()=>assert.equal(rack("9ball").length,10));
test("bola desacelera e para sem velocidade negativa",()=>{const p=new PhysicsEngine(),b=new Ball(1,100,100);b.vx=100;p.step([b],.1);assert.ok(b.vx>=0&&b.vx<100);});
test("colisão separa bolas sobrepostas",()=>{const p=new PhysicsEngine(),a=new Ball(1,100,100),b=new Ball(2,115,100);p.step([a,b],1/240);assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=TABLE.ballRadius*2-.01);});
test("9-ball encerra com vitória ao encaçapar a nove em tacada legal",()=>{const balls=[new Ball(9,10,10)];balls[0].active=false;const r=evaluate("9ball",balls,{potted:[9],firstContact:9});assert.equal(r.over,true);});
test("8-ball identifica bola 8 antecipada como derrota",()=>{const r=evaluate("8ball",[],{potted:[8],firstContact:1,group:"solids"});assert.match(r.message,/Derrota/);});
