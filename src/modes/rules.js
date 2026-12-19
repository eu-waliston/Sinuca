const SOLIDS = [1, 2, 3, 4, 5, 6, 7];
const STRIPES = [9, 10, 11, 12, 13, 14, 15];

export function evaluate(mode, balls, shot = {}) {
  const potted = Array.isArray(shot.potted) ? shot.potted : [];
  const cueScratch = potted.includes(0);
  const first = shot.firstContact ?? null;
  const railContact = shot.railContact !== false;
  const objectPotted = potted.some(number => number > 0);
  const noObjectsLeft = !balls.some(ball => !ball.cue && ball.active);
  const legalContinuation = objectPotted || railContact;

  if (mode === "practice") {
    return {
      message: cueScratch ? "Falta: bola branca encaçapada." : "Treino livre",
      turn: "player",
      over: false,
      foul: cueScratch,
      keepTurn: !cueScratch,
      winner: null
    };
  }

  if (mode === "9ball") {
    const lowest = balls
      .filter(ball => !ball.cue && (ball.active || potted.includes(ball.number)))
      .reduce((minimum, ball) => Math.min(minimum, ball.number), 10);
    const foul = cueScratch || !first || first !== lowest || !legalContinuation;
    const ninePotted = potted.includes(9);
    const win = ninePotted && !foul;
    // A foul on the final clearance must still end the rack. Otherwise the
    // cue ball may be the only active ball left and neither player can shoot.
    const over = win || noObjectsLeft;
    const winner = win ? "shooter" : noObjectsLeft ? "opponent" : null;
    const keepTurn = !foul && objectPotted && !over;

    let message;
    if (win) {
      message = "Vitória! Bola 9 encaçapada.";
    } else if (over) {
      message = foul
        ? "Fim de jogo: falta na última tacada. Vitória do adversário."
        : "Fim de jogo: todas as bolas foram encaçapadas. Vitória do adversário.";
    } else if (foul) {
      message = cueScratch
        ? "Falta: a branca caiu. A vez passa ao adversário."
        : first !== lowest
          ? "Falta: acerte primeiro a bola de menor número."
          : "Falta: nenhuma bola caiu e nenhuma bola tocou a tabela.";
    } else {
      message = objectPotted
        ? "Boa tacada! Você continua."
        : "Nenhuma bola encaçapada. A vez passa ao adversário.";
    }

    return { message, turn: "player", over, foul, keepTurn, winner };
  }

  let group = shot.group;
  const openTable = !group;
  const remainingOwnBeforeShot = selected => selected
    ? balls.some(ball => selected.includes(ball.number) &&
        (ball.active || potted.includes(ball.number)))
    : true;
  const ownBeforeShot = group === "solids" ? SOLIDS : group === "stripes" ? STRIPES : [];
  const legalFirst = openTable
    ? Boolean(first && first !== 8)
    : ownBeforeShot.includes(first) || (first === 8 && !remainingOwnBeforeShot(ownBeforeShot));
  const wrongGroup = Boolean(group && first && first !== 8 && !ownBeforeShot.includes(first));
  const blackPotted = potted.includes(8);
  const openAssignmentFailure = openTable && objectPotted && !potted.includes(first);
  const foul = cueScratch || !legalFirst || !legalContinuation || openAssignmentFailure;

  if (openTable && !foul && first && first !== 8 && potted.includes(first)) {
    group = SOLIDS.includes(first) ? "solids" : "stripes";
  }

  const own = group === "solids" ? SOLIDS : STRIPES;
  const remainingOwnAtBlack = blackPotted && group
    ? balls.some(ball => own.includes(ball.number) && ball.active) ||
      potted.some((number, index) => own.includes(number) && index > potted.indexOf(8))
    : true;
  const won = blackPotted && !foul && Boolean(group) && !remainingOwnAtBlack;
  const over = blackPotted || noObjectsLeft;
  const winner = over ? (won ? "shooter" : "opponent") : null;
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
  } else if (openAssignmentFailure) {
    message = "Falta: a bola encaçapada precisa ser a primeira bola atingida para definir o grupo.";
  } else if (!legalContinuation) {
    message = "Falta: nenhuma bola caiu e nenhuma bola tocou a tabela.";
  } else if (foul) {
    message = "Falta: primeiro contato inválido. A vez passa ao adversário.";
  }

  if (blackPotted) {
    message = won
      ? "Vitória! Bola preta encaçapada legalmente."
      : "Fim de jogo: derrota! A bola preta foi encaçapada antes da hora ou em falta.";
  } else if (noObjectsLeft) {
    message = "Fim de jogo: todas as bolas foram encaçapadas sem uma vitória legal. Vitória do adversário.";
  }

  return { message, group, turn: "player", over, foul, keepTurn, winner };
}
