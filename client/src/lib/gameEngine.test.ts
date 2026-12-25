import { describe, expect, it } from "vitest";
import { getNextAIAction } from "./ai";
import { canAttack, canUseEffect, gameReducer } from "./gameEngine";
import {
  CARD_DEFINITIONS,
  createInitialGameState,
  type CardLetter,
  type GameState,
  type PlayerState,
  type Uni,
} from "./gameTypes";

function setup(
  p1: Partial<PlayerState> = {},
  p2: Partial<PlayerState> = {}
): GameState {
  const s = createInitialGameState();
  return {
    ...s,
    player1: { ...s.player1, ...p1 },
    player2: { ...s.player2, ...p2 },
  };
}
const uni = (id: string, originLetter: CardLetter): Uni => ({
  id,
  attack: 1000,
  defense: 1000,
  originLetter,
});
const use = (s: GameState, card: CardLetter) =>
  gameReducer(s, { type: "USE_EFFECT_CARD", playerId: "player1", card });
const undead = [{ card: "U" as const, turnsRemaining: -1 }];

describe("damage", () => {
  it("Undead revives from effect damage", () => {
    const s = use(
      setup({ hand: ["A"] }, { life: 1000, appliedEffects: undead }),
      "A"
    );
    expect(s.status).toBe("playing");
    expect(s.player2.life).toBe(500);
    expect(s.player2.appliedEffects).toEqual([]);
  });

  it("Undead revives from Uni attacks", () => {
    const s = gameReducer(
      setup(
        { unis: [uni("a", "A")] },
        { life: 1000, appliedEffects: undead }
      ),
      { type: "ATTACK_ALL", playerId: "player1" }
    );
    expect(s.status).toBe("playing");
    expect(s.player2.life).toBe(500);
  });

  it("lethal damage ends the game", () => {
    expect(use(setup({ hand: ["A"] }, { life: 1000 }), "A").status).toBe(
      "player1-win"
    );
  });

  it("Zero and Negative self damage count toward the lowest life", () => {
    const s = use(setup({ hand: ["N", "Z"], life: 1200 }), "N");
    expect(s.matchStats.player1.minLife).toBe(700);
    expect(use(s, "Z").matchStats.player2.minLife).toBe(4250);
  });
});

describe("hand and deck", () => {
  it("never destroys cards drawn past the hand limit", () => {
    const s = use(
      setup({
        hand: ["D", "A", "B", "C", "E", "F", "G"],
        deck: ["X", "Y", "Z"],
      }),
      "D"
    );
    expect(s.player1.hand).toHaveLength(7);
    expect(s.player1.deck).toEqual(["X", "Y"]);
  });

  it("Quest draws a full 3 and returns one copy per selected card", () => {
    let s = use(
      setup({
        hand: ["Q", "A", "A", "C", "E", "F", "G"],
        deck: ["X", "Y", "Z"],
      }),
      "Q"
    );
    expect(s.player1.hand).toHaveLength(9);
    s = gameReducer(s, { type: "RESOLVE_SELECTION", selectedCards: ["A", "C"] });
    expect(s.selectionState).toBeNull();
    expect(s.player1.hand).toHaveLength(7);
    expect(s.player1.hand).toContain("A");
    expect(s.player1.deck).toEqual(["A", "C"]);
  });

  it("Quest cannot soft-lock with fewer than 2 cards", () => {
    expect(use(setup({ hand: ["Q"], deck: [] }), "Q").selectionState).toBeNull();
    const s = gameReducer(use(setup({ hand: ["Q"], deck: ["X"] }), "Q"), {
      type: "RESOLVE_SELECTION",
      selectedCards: ["X"],
    });
    expect(s.selectionState).toBeNull();
  });
});

describe("Unis", () => {
  it("fallen Unis keep their original letter", () => {
    const s = gameReducer(
      setup({ unis: [uni("a", "A")] }, { unis: [uni("b", "B")] }),
      { type: "ATTACK_ALL", playerId: "player1" }
    );
    expect(s.player1.commonGraveyard).toEqual(["A"]);
    expect(s.player2.commonGraveyard).toEqual(["B"]);
  });

  it("5 Unis against 3: the 2 left over hit the player for 2000", () => {
    const team = (n: number, id: string) =>
      Array.from({ length: n }, (_, i) => uni(`${id}${i}`, "A"));
    const s = gameReducer(
      setup({ unis: team(5, "a") }, { unis: team(3, "b") }),
      { type: "ATTACK_ALL", playerId: "player1" }
    );
    expect(s.player1.unis).toHaveLength(2);
    expect(s.player2.unis).toHaveLength(0);
    expect(s.player2.life).toBe(8000);
  });

  it("after Infinity, Unis can fight Unis but not the player", () => {
    let s = use(setup({ hand: ["I"] }), "I");
    expect(canAttack(s, "player1")).toBe(false);
    s = { ...s, player2: { ...s.player2, unis: [uni("b", "B")] } };
    expect(canAttack(s, "player1")).toBe(true);
    s = gameReducer(s, { type: "ATTACK_ALL", playerId: "player1" });
    expect(s.player2.unis).toHaveLength(0);
    expect(s.player2.life).toBe(10000);
  });
});

describe("rules", () => {
  it("canUseEffect respects each card's real cost", () => {
    const s = setup({ cost: 1 });
    for (const c of ["I", "Y", "Z"] as const)
      expect(canUseEffect(s, "player1", c)).toBe(false);
    expect(canUseEffect(s, "player1", "A")).toBe(true);
  });

  it("ignores actions from the player whose turn it is not", () => {
    const s = setup({}, { hand: ["A"] });
    expect(
      gameReducer(s, { type: "USE_EFFECT_CARD", playerId: "player2", card: "A" })
    ).toBe(s);
  });
});

it("AI vs AI games stay valid from start to finish", () => {
  let unfinished = 0;
  for (let g = 0; g < 300; g++) {
    let s = createInitialGameState();
    for (let i = 0; i < 3000 && s.status === "playing"; i++) {
      const action =
        getNextAIAction(s, "player1") ?? getNextAIAction(s, "player2");
      expect(action).not.toBeNull();
      const next = gameReducer(s, action!);
      expect(next, `no-op: ${JSON.stringify(action)}`).not.toBe(s);
      s = next;
      for (const p of [s.player1, s.player2]) {
        const cards = [
          ...p.hand,
          ...p.deck,
          ...p.graveyard,
          ...p.commonGraveyard,
          ...p.unis.map(u => u.originLetter),
        ];
        expect(cards.every(c => c in CARD_DEFINITIONS)).toBe(true);
        expect(p.unis.length).toBeLessThanOrEqual(5);
        if (!s.selectionState) expect(p.hand.length).toBeLessThanOrEqual(7);
      }
    }
    if (s.status === "playing") unfinished++;
  }
  expect(unfinished).toBe(0);
});
