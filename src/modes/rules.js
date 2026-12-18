export function evaluate(mode,balls,shot){
 const potted=shot.potted||[],cueScratch=potted.includes(0),first=shot.firstContact;
 const active=n=>balls.some(b=>b.active&&b.number===n);
 if(mode==="practice")return{message:cueScratch?"Falta: branca encaçapada":"Treino livre",turn:"player",over:false};
 if(mode==="9ball"){
  const lowest=balls.filter(b=>b.active&&!b.cue).reduce((m,b)=>Math.min(m,b.number),10);
  const foul=cueScratch||!first||first!==lowest,win=potted.includes(9)&&!foul;
  return{message:win?"Vitória! Bola 9 encaçapada.":foul?"Falta: acerte primeiro a bola de menor número.":potted.length?"Boa tacada":"Sua vez",turn:"player",over:win||(!balls.some(b=>b.active&&!b.cue))};
 }
 const solids=[1,2,3,4,5,6,7],stripes=[9,10,11,12,13,14,15];
 let group=shot.group;
 // A mesa só deixa de estar aberta quando o jogador encaçapa legalmente
 // uma bola do grupo que atingiu primeiro.
 if(!group&&!cueScratch&&first&&potted.includes(first)&&first!==8){
  group=solids.includes(first)?"solids":"stripes";
 }
 const own=group==="solids"?solids:stripes;
 const remaining=group?own.some(n=>active(n)):true;
 const legalFirst=!group||(own.includes(first)||(first===8&&!remaining));
 const wrongGroup=!!group&&first>0&&first!==8&&!own.includes(first);
 const foul=cueScratch||!first||!legalFirst;
 let over=false,msg="Sua vez";
 if(cueScratch)msg="Falta: a bola branca caiu. A vez passa ao adversário.";
 else if(!first)msg="Falta: nenhuma bola foi atingida.";
 else if(wrongGroup)msg=`Falta: você joga com ${group==="solids"?"lisas (1–7)":"riscadas (9–15)"}. Acerte uma bola do seu grupo.`;
 else if(foul)msg="Falta: primeiro contato inválido.";
 if(potted.includes(8)){
  over=true;
  msg=!foul&&group&&!remaining?"Vitória! Bola preta encaçapada legalmente.":"Fim de jogo: derrota! A bola preta foi encaçapada antes da hora ou em falta.";
 }
 return{message:msg,group,turn:"player",over,foul};
}
