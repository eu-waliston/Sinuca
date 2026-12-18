export function evaluate(mode, balls, shot) {
  const potted = shot.potted || [];
  const cueScratch = potted.includes(0);
  const first = shot.firstContact;
  const active = number => balls.some(ball => ball.active && ball.number === number);
  const objectPotted = potted.some(number => number > 0);

  if (mode === "practice") {
    return {
      message: cueScratch ? "Falta: bola branca encaçapada." : "Treino livre",
      turn: "player",
      over: false,
      foul: cueScratch,
      keepTurn: !cueScratch
    };
  }

  if (mode === "9ball") {
    const lowest = balls
      .filter(ball => ball.active && !ball.cue)
      .reduce((minimum, ball) => Math.min(minimum, ball.number), 10);
    const foul = cueScratch || !first || first !== lowest;
    const win = potted.includes(9) && !foul;
    const over = win || !balls.some(ball => ball.active && !ball.cue);
    const keepTurn = !foul && objectPotted && !over;

    return {
      message: win
        ? "Vitória! Bola 9 encaçapada."
        : foul
          ? cueScratch
            ? "Falta: a branca caiu. A vez passa ao adversário."
            : "Falta: acerte primeiro a bola de menor número."
          : objectPotted
            ? "Boa tacada! Você continua."
            : "Nenhuma bola encaçapada. A vez passa ao adversário.",
      turn: "player",
      over,
      foul,
      keepTurn
    };
  }

  const solids = [1, 2, 3, 4, 5, 6, 7];
  const stripes = [9, 10, 11, 12, 13, 14, 15];
  let group = shot.group;

  // A mesa permanece aberta até o jogador encaçapar legalmente
  // a mesma bola que atingiu primeiro.
  if (!group && !cueScratch && first && potted.includes(first) && first !== 8) {
    group = solids.includes(first) ? "solids" : "stripes";
  }

  const own = group === "solids" ? solids : stripes;
  const remaining = group ? own.some(active) : true;
  const legalFirst = !group || own.includes(first) || (first === 8 && !remaining);
  const wrongGroup = Boolean(group && first > 0 && first !== 8 && !own.includes(first));
  const foul = cueScratch || !first || !legalFirst;
  const blackPotted = potted.includes(8);
  const won = blackPotted && !foul && Boolean(group) && !remaining;
  const over = blackPotted;
  const ownBallPotted = Boolean(group && potted.some(number => own.includes(number)));
  const keepTurn = !foul && !over && (group ? ownBallPotted : objectPotted);

  let message = keepTurn
    ? "Boa tacada! Você continua."
    : "Nenhuma bola do seu grupo foi encaçapada. A vez passa ao adversário.";

  if (cueScratch) {
    message = "Falta: a bola branca caiu. A vez passa ao adversário.";
  } else if (!first) {
    message = "Falta: nenhuma bola foi atingida. A vez passa ao adversário.";
  } else if (wrongGroup) {
    message = `Falta: você joga com ${group === "solids" ? "lisas (1–7)" : "riscadas (9–15)"}. Acerte uma bola do seu grupo.`;
  } else if (foul) {
    message = "Falta: primeiro contato inválido. A vez passa ao adversário.";
  }

  if (blackPotted) {
    message = won
      ? "Vitória! Bola preta encaçapada legalmente."
      : "Fim de jogo: derrota! A bola preta foi encaçapada antes da hora ou em falta.";
  }

  return { message, group, turn: "player", over, foul, keepTurn };
}
