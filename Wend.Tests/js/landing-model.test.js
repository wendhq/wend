import { test } from "node:test";
import assert from "node:assert/strict";
import { createLandingModel } from "../../Wend.Api/wwwroot/js/landing/model.js";

// "Pick the photos|Write the menu / Choose fonts / " is one string per board.
function start() {
  const model = createLandingModel();
  let state;
  model.subscribe((next) => { state = next; });
  return {
    model,
    board: () => state.lists.map((list) => list.cards.map((card) => card.title).join("|")).join(" / "),
    line: () => state.line,
  };
}

test("starts with the outlined card first in To do", () => {
  const { board, line } = start();
  assert.equal(board(), "Pick the photos|Write the menu / Choose fonts / ");
  assert.equal(line(), "Pick the photos. To do, 1 of 2.");
});

test("every arrow moves the card at once, and the answer is the line on the page", () => {
  const { model, board, line } = start();
  assert.equal(model.step("down"), "To do, 2 of 2");
  assert.equal(line(), "To do, 2 of 2");
  assert.equal(model.step("right"), "Doing, 2 of 2");
  assert.equal(board(), "Write the menu / Choose fonts|Pick the photos / ");
  assert.equal(model.step("up"), "Doing, 1 of 2");
  assert.equal(model.step("right"), "Done, 1 of 1");
  assert.equal(board(), "Write the menu / Choose fonts / Pick the photos");
  assert.equal(model.step("left"), "Doing, 1 of 2");
});

test("at each edge the card stays and the words say so", () => {
  const { model, board } = start();
  const before = board();
  assert.equal(model.step("up"), "Already first");
  assert.equal(model.step("left"), "No list to the left");
  assert.equal(board(), before);
  model.step("down");
  assert.equal(model.step("down"), "Already last");
  model.step("right");
  model.step("right");
  assert.equal(model.step("right"), "No list to the right");
});

test("picking the card says where it is now", () => {
  const { model } = start();
  model.step("right");
  assert.equal(model.pick(), "Pick the photos. Doing, 1 of 2.");
});

test("two visits do not share a board", () => {
  start().model.step("right");
  assert.equal(start().board(), "Pick the photos|Write the menu / Choose fonts / ");
});
