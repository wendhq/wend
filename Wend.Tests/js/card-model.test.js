import { test } from "node:test";
import assert from "node:assert/strict";
import { createCardModel } from "../../Wend.Api/wwwroot/js/card/model.js";

// A server with one card. Every PUT waits for its own answer(status), so a test decides the order.
function fakeServer(t, card) {
  const puts = [];
  const reply = (status, body) => new Response(status === 204 ? null : JSON.stringify(body), { status });
  t.mock.method(globalThis, "fetch", async (path, { method = "GET", body } = {}) => {
    if (path.endsWith("/labels")) return reply(200, []);
    if (method === "GET") return server.down ? reply(500, null) : reply(200, { ...card });
    const sent = JSON.parse(body);
    const status = await new Promise((answer) => puts.push({ sent, answer }));
    if (status === 204) Object.assign(card, sent);
    return reply(status, null);
  });
  const server = { puts, card, down: false };
  return server;
}
const settle = () => new Promise((done) => setTimeout(done, 5));

async function loaded(t) {
  const server = fakeServer(t, { id: 1, boardId: 2, title: "Trip", description: "Old", dueDate: null });
  const model = createCardModel(1, 2);
  await model.load();
  return { server, model };
}

test("a rename during a save of the notes waits, and keeps the new notes", async (t) => {
  const { server, model } = await loaded(t);
  const notes = model.save({ description: "New", dueDate: "2027-01-05" });
  const title = model.save({ title: "voyage" });
  await settle();
  assert.equal(server.puts.length, 1);
  server.puts[0].answer(204);
  await settle();
  server.puts[1].answer(204);
  await Promise.all([notes, title]);
  assert.deepEqual(server.puts[1].sent, { title: "Voyage", description: "New", dueDate: "2027-01-05" });
});

test("a save after one that failed sends the values the server still has", async (t) => {
  const { server, model } = await loaded(t);
  const notes = assert.rejects(model.save({ description: "New", dueDate: null }), { status: 500 });
  const title = model.save({ title: "Voyage" });
  await settle();
  server.puts[0].answer(500);
  await settle();
  server.puts[1].answer(204);
  await Promise.all([notes, title]);
  assert.deepEqual(server.card, { id: 1, boardId: 2, title: "Voyage", description: "Old", dueDate: null });
});

test("a saved change is kept by the next save, also when the reload after it failed", async (t) => {
  const { server, model } = await loaded(t);
  server.down = true;
  const notes = assert.rejects(model.save({ description: "New", dueDate: null }), { reload: true });
  await settle();
  server.puts[0].answer(204);
  await notes;
  server.down = false;
  const title = model.save({ title: "Voyage" });
  await settle();
  server.puts[1].answer(204);
  await title;
  assert.equal(server.card.description, "New");
});

test("onSaved runs after the save and before the reload, and not after a failed save", async (t) => {
  const { server, model } = await loaded(t);
  const heard = [];
  model.subscribe((card) => heard.push(card.title));
  const failed = assert.rejects(model.save({ title: "Voyage" }, () => heard.push("saved")), { status: 500 });
  await settle();
  server.puts[0].answer(500);
  await failed;
  const title = model.save({ title: "Voyage" }, () => heard.push("saved"));
  await settle();
  server.puts[1].answer(204);
  await title;
  assert.deepEqual(heard, ["Trip", "saved", "Voyage"]);
});
