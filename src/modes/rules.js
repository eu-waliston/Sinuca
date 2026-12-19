const SOLIDS = [1, 2, 3, 4, 5, 6, 7];
const STRIPES = [9, 10, 11, 12, 13, 14, 15];

export function evaluate(mode, balls, shot = {}) {
  const potted = Array.isArray(shot.potted) ? shot.potted : [];
  const cueScratch = potted.includes(0);
  const first = shot.firstContact ?? null;
  const railContact = Boolean(shot.railContact);
  const active = number => balls.some(ball => ball.number === number && ball.active);
  const objectPotted = potted.some(number => number > 0);
  const legalContinuation = objectPotted || railContact;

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
    // A lowest ball pocketed during this shot must still count as the
    // legal first contact. Reconstruct the pre-shot rack from the event list.
    const lowest = balls
      .filter(ball => !ball.cue && (ball.active || potted.includes(ball.number)))
      .reduce((minimum, ball) => Math.min(minimum, ball.number), 10);
    const foul = cueScratch || !first || first !== lowest || !legalContinuation;
    const win = potted.includes(9) && !foul;
    const remaining = balls.some(ball => ball.active && !ball.cue);
    const over = win || (!remaining && !foul);
    const keepTurn = !foul && objectPotted && !over;

    return {
      message: win
        ? "Vitória! Bola 9 encaçapada."
        : foul
          ? cueScratch
            ? "Falta: a branca caiu. A vez passa ao adversário."
            : first !== lowest
              ? "Falta: acerte primeiro a bola de menor número."
              : "Falta: nenhuma bola caiu e nenhuma bola tocou a tabela."
          : objectPotted
            ? "Boa tacada! Você continua."
            : "Nenhuma bola encaçapada. A vez passa ao adversário.",
      turn: "player",
      over,
      foul,
      keepTurn
    };
  }

  let group = shot.group ?? null;
  const openTable = !group;
  const remainingOwn = selected => selected
    ? balls.some(ball => selected.includes(ball.number) &&
        (ball.active || potted.includes(ball.number)))
    : true;
  const ownBeforeShot = group === "solids" ? SOLIDS : group === "stripes" ? STRIPES : [];
  const legalFirst = openTable
    ? Boolean(first && first !== 8)
    : ownBeforeShot.includes(first) || (first === 8 && !remainingOwn(ownBeforeShot));
  const wrongGroup = Boolean(group && first && first !== 8 && !ownBeforeShot.includes(first));
  const blackPotted = potted.includes(8);
  const foul = cueScratch || !legalFirst || !legalContinuation;

  // Assign groups only after a legal shot on an open table. The first
  // pocketed non-black ball determines the group, not necessarily first contact.
  if (openTable && !foul) {
    const firstPocketed = potted.find(number => number > 0 && number !== 8);
    if (firstPocketed !== undefined) {
      group = SOLIDS.includes(firstPocketed) ? "solids" : "stripes";
    }
  }

  const own = group === "solids" ? SOLIDS : STRIPES;
  const remaining = group ? remainingOwn(own) : true;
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
  } else if (!legalContinuation) {
    message = "Falta: nenhuma bola caiu e nenhuma bola tocou a tabela.";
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
