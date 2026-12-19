import test from "node:test";
import assert from "node:assert/strict";
import { evaluate } from "../src/modes/rules.js";

function rack(activeNumbers = Array.from({ length: 15 }, (_, index) => index + 1)) {
  return [
    { number: 0, cue: true, active: true },
    ...Array.from({ length: 15 }, (_, index) => ({
      number: index + 1,
      cue: false,
      active: activeNumbers.includes(index + 1)
    }))
  ];
}

test("practice mode remains open and reports a cue scratch", () => {
  const result = evaluate("practice", rack(), { potted: [0] });
  assert.equal(result.over, false);
  assert.equal(result.foul, true);
  assert.match(result.message, /branca encaçapada/i);
});

test("8-ball assigns the group when the first-contact ball is pocketed", () => {
  const result = evaluate("8ball", rack([9]), {
    potted: [9],
    firstContact: 9,
    railContact: false
  });
  assert.equal(result.foul, false);
  assert.equal(result.group, "stripes");
  assert.equal(result.keepTurn, true);
});

test("8-ball rejects a shot that neither pockets a ball nor reaches a rail", () => {
  const result = evaluate("8ball", rack([1]), {
    potted: [],
    firstContact: 1,
    railContact: false
  });
  assert.equal(result.foul, true);
  assert.match(result.message, /tabela/i);
});

test("8-ball rejects the black ball before the group is cleared", () => {
  const result = evaluate("8ball", rack([1, 2, 3]), {
    group: "solids",
    potted: [8],
    firstContact: 8,
    railContact: false
  });
  assert.equal(result.over, true);
  assert.equal(result.foul, true);
  assert.match(result.message, /derrota/i);
});

test("8-ball allows the black ball after the group was cleared before the shot", () => {
  const result = evaluate("8ball", rack([]), {
    group: "solids",
    potted: [8],
    firstContact: 8,
    railContact: false
  });
  assert.equal(result.over, true);
  assert.equal(result.foul, false);
  assert.match(result.message, /vitória/i);
});

test("9-ball accepts the lowest ball even after it becomes inactive", () => {
  const result = evaluate("9ball", rack([2, 3, 4, 5, 6, 7, 8, 9]), {
    potted: [1],
    firstContact: 1,
    railContact: false
  });
  assert.equal(result.foul, false);
  assert.equal(result.keepTurn, true);
});

test("9-ball rejects a wrong first contact", () => {
  const result = evaluate("9ball", rack([1, 2, 3]), {
    potted: [],
    firstContact: 2,
    railContact: true
  });
  assert.equal(result.foul, true);
  assert.match(result.message, /menor número/i);
});

test("9-ball requires a pocket or a rail after first contact", () => {
  const result = evaluate("9ball", rack([1, 2, 3]), {
    potted: [],
    firstContact: 1,
    railContact: false
  });
  assert.equal(result.foul, true);
  assert.match(result.message, /tabela/i);
});

test("9-ball wins when the nine is legally pocketed on a combination", () => {
  const result = evaluate("9ball", rack([2, 3, 4, 5, 6, 7, 8]), {
    potted: [1, 9],
    firstContact: 1,
    railContact: false
  });
  assert.equal(result.over, true);
  assert.equal(result.foul, false);
  assert.match(result.message, /vitória/i);
});


test("9-ball ends with the shooter as winner after a legal nine-ball clearance", () => {
  const balls = rack([]);
  const result = evaluate("9ball", balls, {
    potted: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    firstContact: 1,
    railContact: false
  });
  assert.equal(result.over, true);
  assert.equal(result.winner, "shooter");
  assert.match(result.message, /vitória/i);
});

test("9-ball ends and awards the opponent when the final clearance is a foul", () => {
  const balls = rack([]);
  const result = evaluate("9ball", balls, {
    potted: [1, 2, 3, 4, 5, 6, 7, 8, 9, 0],
    firstContact: 2,
    railContact: false
  });
  assert.equal(result.over, true);
  assert.equal(result.foul, true);
  assert.equal(result.winner, "opponent");
  assert.match(result.message, /vitória do adversário/i);
});

test("8-ball ends when no object balls remain and returns a winner", () => {
  const balls = rack([]);
  const result = evaluate("8ball", balls, {
    group: "solids",
    potted: [1, 2, 3, 4, 5, 6, 7, 8],
    firstContact: 1,
    railContact: false
  });
  assert.equal(result.over, true);
  assert.equal(result.winner, "opponent");
  assert.match(result.message, /fim de jogo/i);
});

test("8-ball returns the shooter as winner after a legal black-ball finish", () => {
  const balls = rack([9, 10, 11, 12, 13, 14, 15]);
  const result = evaluate("8ball", balls, {
    group: "solids",
    potted: [8],
    firstContact: 8,
    railContact: false
  });
  assert.equal(result.over, true);
  assert.equal(result.foul, false);
  assert.equal(result.winner, "shooter");
});
