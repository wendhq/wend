import { test } from "node:test";
import assert from "node:assert/strict";
import {
  activeCards, placeOf, stepPlace, withCardAt, serverPosition, dropIndex, moveText,
} from "../../Wend.Api/wwwroot/js/board/arrange.js";

// "A" is an active card, "b*" is a done one. Positions follow the order, as the server sends them.
function list(id, title, names) {
  return {
    id,
    title,
    cards: names.map((name, position) => ({
      id: name.replace("*", ""),
      position,
      completedAt: name.endsWith("*") ? "2026-12-28T10:00:00Z" : null,
    })),
  };
}
const ids = (l) => l.cards.map((card) => card.id).join("");

// The server's own algorithm (EfCardRepository.MoveCardAsync), so a test shows where the card ends up.
function serverMove(lists, cardId, listId, position) {
  const card = lists.flatMap((l) => l.cards).find((c) => c.id === cardId);
  return lists.map((l) => {
    const cards = l.cards.filter((c) => c.id !== cardId);
    if (l.id === listId) cards.splice(Math.min(Math.max(position, 0), cards.length), 0, card);
    return { ...l, cards: cards.map((c, i) => ({ ...c, position: i })) };
  });
}

test("placeOf counts active cards only, and does not find done or missing cards", () => {
  const lists = [list(1, "To do", ["A", "d*", "B"])];
  assert.deepEqual(placeOf(lists, "B"), { listId: 1, index: 1 });
  assert.equal(placeOf(lists, "d"), null);
  assert.equal(placeOf(lists, "X"), null);
  assert.equal(activeCards(lists[0]).length, 2);
});

test("a move down past a done card lands in front of the next active card", () => {
  const lists = [list(1, "To do", ["A", "d*", "B", "C"])];
  const place = { listId: 1, index: 1 };
  assert.equal(serverPosition(lists, "A", place), 2);
  assert.equal(ids(serverMove(lists, "A", 1, 2)[0]), "dBAC");
});

test("a move up sends the position of the card it lands in front of", () => {
  const lists = [list(1, "To do", ["A", "d*", "B", "C"])];
  assert.equal(serverPosition(lists, "C", { listId: 1, index: 1 }), 2);
  assert.equal(ids(serverMove(lists, "C", 1, 2)[0]), "AdCB");
});

test("the end of the same list is the number of other cards, done ones included", () => {
  const lists = [list(1, "To do", ["A", "B", "d*"])];
  assert.equal(serverPosition(lists, "A", { listId: 1, index: 1 }), 2);
  assert.equal(ids(serverMove(lists, "A", 1, 2)[0]), "BdA");
});

test("the end of another list is the number of cards there, done ones included", () => {
  const lists = [list(1, "To do", ["A"]), list(2, "Doing", ["B", "d*"])];
  assert.equal(serverPosition(lists, "A", { listId: 2, index: 1 }), 2);
});

test("in front of a card in another list sends that card's position", () => {
  const lists = [list(1, "To do", ["A"]), list(2, "Doing", ["d*", "B"])];
  assert.equal(serverPosition(lists, "A", { listId: 2, index: 0 }), 1);
});

test("an empty list, and a list with only done cards", () => {
  const lists = [list(1, "To do", ["A"]), list(2, "Doing", []), list(3, "Done", ["d*"])];
  assert.equal(serverPosition(lists, "A", { listId: 2, index: 0 }), 0);
  assert.equal(serverPosition(lists, "A", { listId: 3, index: 0 }), 1);
});

test("a drop in place sends nothing, and neither does a missing card or list", () => {
  const lists = [list(1, "To do", ["d*", "A", "B"])];
  assert.equal(serverPosition(lists, "A", { listId: 1, index: 0 }), null);
  assert.equal(serverPosition(lists, "X", { listId: 1, index: 0 }), null);
  assert.equal(serverPosition(lists, "A", { listId: 9, index: 0 }), null);
});

test("every place on random boards ends up where the preview shows it", () => {
  let seed = 7;
  const random = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let round = 0; round < 2000; round += 1) {
    let next = 0;
    const lists = [1, 2, 3].map((id) =>
      list(id, `List ${id}`, Array.from({ length: random(6) }, () => `c${next++}${random(3) ? "" : "*"}`)));
    const active = lists.flatMap(activeCards);
    if (!active.length) continue;
    const card = active[random(active.length)].id;
    const target = lists[random(3)];
    const room = activeCards(target).filter((c) => c.id !== card).length;
    const place = { listId: target.id, index: random(room + 1) };
    const position = serverPosition(lists, card, place);
    const after = position === null ? lists : serverMove(lists, card, target.id, position);
    assert.deepEqual(placeOf(after, card), place);
    const visible = (state) => state.map((l) => activeCards(l).map((c) => c.id));
    assert.deepEqual(visible(after), visible(withCardAt(lists, card, place)));
  }
});

test("steps inside a list, and its edges", () => {
  const lists = [list(1, "To do", ["A", "d*", "B"])];
  assert.deepEqual(stepPlace(lists, "A", "down"), { place: { listId: 1, index: 1 } });
  assert.deepEqual(stepPlace(lists, "B", "up"), { place: { listId: 1, index: 0 } });
  assert.deepEqual(stepPlace(lists, "A", "up"), { edge: "first" });
  assert.deepEqual(stepPlace(lists, "B", "down"), { edge: "last" });
  assert.deepEqual(stepPlace(lists, "A", "left"), { edge: "left" });
  assert.deepEqual(stepPlace(lists, "A", "right"), { edge: "right" });
  assert.equal(stepPlace(lists, "X", "up"), null);
});

test("a step sideways keeps the height, or takes the end of a shorter list", () => {
  const lists = [list(1, "To do", ["A", "B", "C"]), list(2, "Doing", ["D", "e*"]), list(3, "Done", ["F", "G", "H"])];
  assert.deepEqual(stepPlace(lists, "C", "right"), { place: { listId: 2, index: 1 } });
  assert.deepEqual(stepPlace(lists, "A", "right"), { place: { listId: 2, index: 0 } });
  assert.deepEqual(stepPlace(lists, "D", "right"), { place: { listId: 3, index: 0 } });
});

test("withCardAt leaves the input alone", () => {
  const lists = [list(1, "To do", ["A", "B"]), list(2, "Doing", ["C"])];
  const before = structuredClone(lists);
  const after = withCardAt(lists, "A", { listId: 2, index: 1 });
  assert.equal(ids(after[0]), "B");
  assert.equal(ids(after[1]), "CA");
  assert.deepEqual(lists, before);
});

test("the words", () => {
  assert.equal(moveText.started("Book the photographer"),
    "Moving Book the photographer. Arrow keys move it, Enter saves, Escape cancels.");
  assert.equal(moveText.step("In progress", 2, 3), "In progress, 2 of 3");
  assert.equal(moveText.saved("In progress", 2, 3), "Moved to In progress, 2 of 3");
  assert.equal(moveText.canceled("To do"), "Move canceled. Back in To do.");
  assert.equal(moveText.failed(), "Couldn't move the card. It is back where it was.");
  assert.deepEqual(["first", "last", "left", "right"].map(moveText.edge),
    ["Already first", "Already last", "No list to the left", "No list to the right"]);
});

test("a drop lands before the first card whose middle is below the pointer", () => {
  const middles = [100, 160, 220];
  assert.equal(dropIndex(middles, 40), 0); // above them all, for example over the list's name
  assert.equal(dropIndex(middles, 99), 0);
  assert.equal(dropIndex(middles, 101), 1);
  assert.equal(dropIndex(middles, 200), 2);
  assert.equal(dropIndex(middles, 900), 3); // over "Add card", or below the list's last card
  assert.equal(dropIndex([], 50), 0); // an empty list
});
