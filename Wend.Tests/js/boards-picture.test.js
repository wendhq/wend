import { test } from "node:test";
import assert from "node:assert/strict";
import { pictureTint, lineWidth, countFacts, openName } from "../../Wend.Api/wwwroot/js/boards/picture.js";

// ["lilac cyan", ""] is one list with two cards: the first has two labels, the second has none.
const lists = (...columns) =>
  columns.map((cards) => ({ cards: cards.map((labels) => ({ labelColours: labels.split(" ").filter(Boolean) })) }));

test("the tint is the label color the picture uses most", () => {
  assert.equal(pictureTint(lists(["cyan"], ["amber", "amber lilac"])), "amber");
});

test("on a tie the first color in the picture wins, so the tint never flickers", () => {
  assert.equal(pictureTint(lists(["rose"], ["mint", "rose mint"])), "rose");
  assert.equal(pictureTint(lists(["rose", "slate"])), "rose");
});

test("the tint is slate without labels, cards or lists", () => {
  assert.equal(pictureTint(lists(["", ""])), "slate");
  assert.equal(pictureTint(lists([])), "slate");
  assert.equal(pictureTint([]), "slate");
});

test("a longer title draws a longer line, inside the card", () => {
  assert.equal(lineWidth(18), 72);
  assert.equal(lineWidth(25), 100);
  assert.equal(lineWidth(200), 100);
  assert.equal(lineWidth(1), 16); // a dot would not read as a title
});

test("the facts count in words", () => {
  assert.deepEqual(countFacts({ listCount: 1, cardCount: 0 }), ["1 list", "0 cards"]);
  assert.deepEqual(countFacts({ listCount: 4, cardCount: 1 }), ["4 lists", "1 card"]);
});

test("the button's name holds the facts, with the date only when there is one", () => {
  const board = { title: "Website relaunch", listCount: 4, cardCount: 9, nextDue: "2027-01-04" };
  assert.equal(openName(board), "Open board: Website relaunch, 4 lists, 9 cards, due 04.01.2027");
  assert.equal(openName({ ...board, nextDue: null }), "Open board: Website relaunch, 4 lists, 9 cards");
});
