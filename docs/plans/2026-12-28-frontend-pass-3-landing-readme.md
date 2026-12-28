# Wend Frontend Pass Implementation Plan (part 3 of 3: landing page, README, pull request)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Visitors who are not signed in meet a landing page with a board they can play, and the README shows the finished app.

**Spec:** [`docs/2026-12-28-wend-frontend-pass-design.md`](../2026-12-28-wend-frontend-pass-design.md)

**Before this:** [part 1](2026-12-28-frontend-pass-1-shared-board.md), build steps 1 to 3, and [part 2](2026-12-28-frontend-pass-2-moving-card-boards.md), build steps 4 to 6.

**Global Constraints are in part 1** and count here too. So does its paths rule: `js/`, `css/`, `img/` and `index.html` are under `Wend.Api/wwwroot/`. `checks/` and `pictures/` are folders in `%LOCALAPPDATA%/Wend/frontend-pass/`.

## Review Focus

For steps 7 and 8. Each line is pinned by a check in the task named at the end.

1. Back, right after signing in: the browser can bring back the landing page from memory, with "Sign in" on it, to someone who is signed in. (Task 13)
2. "Try again" on the load error, and now the answer is 401: the landing page shows and focus is on its heading, not on `<body>`. (Task 13)
3. A browser without `moveBefore`: focus stays on the card at every step. (Task 12)
4. A phone downloads the wide picture anyway, because CSS only hides it. (Task 14)
5. A new clone follows the README's quick start and gets stuck after registering, because no email arrives. (Task 16)

## Where this part differs from the spec

Parts 1 and 2 list the differences that count for the whole plan. These are new:

| Spec says | Plan does | Why |
|---|---|---|
| Nothing about Enter or a click on the outlined card | It says where the card is: "Pick the photos. To do, 1 of 2." | A button has to do something. It is the start text from the mockup. |
| Nothing about the Back button | A landing page that comes back from the browser's memory asks `/me` again | Otherwise it shows "Sign in" to someone who just did. |
| Two pictures on the landing page | Both show dark mode, in light mode too | That is Wend's default, and light ones would be two more files. The README does get a light version. |
| "GIF" in step 8 | It shows the landing page's playable board | It is the only place where the words a screen reader hears are visible. |

## What has been run, and what has not

I rebuilt the state after step 2 in a throwaway copy, from the code blocks in part 1, with a small fake API and two plain gradients as pictures. The code below was applied to that copy and run in Playwright's Chromium. The copy is deleted.

- **Run:** the 5 Node tests for the landing model. `step-7.mjs` to `all ok` in 15 seconds. With the `media` rule of the picture broken on purpose, its two phone checks went red. `gif.mjs` made a GIF of 74 KB.
- **Not run:** `seed.mjs` and `shoot.mjs`, `dotnet test`, anything against the real API, the real pictures, the landing page together with steps 3 to 6, Firefox, Safari, a screen reader, forced colors.
- The layout was measured, but nobody has looked at it. I judge the look at the stop in Task 14.

## File map for steps 7 and 8

| File | Change | Job |
|---|---|---|
| `js/landing/{model,view,controller}.js` | new | The landing page |
| `Wend.Tests/js/landing-model.test.js` | new | Node tests |
| `js/main.js`, `index.html`, `css/app.css` | edit | What `/` shows, "Sign in" in the header, styles |
| `img/board.webp`, `img/phone.webp` | new | The two pictures |
| `docs/assets/{board-light.webp,card.webp,move-a-card.gif}` | new | README pictures |
| `README.md`, `docs/development.md`, `docs/backlog.md` | edit, new, edit | Docs |

---

# Build step 7: landing page and what `/` shows

Three tasks, one commit at the end of Task 14.

### Task 12: The landing page

**Files:**
- Create: `js/landing/model.js`, `js/landing/view.js`, `js/landing/controller.js`; outside the repo `checks/step-7.mjs`
- Modify: `css/app.css` (append)
- Test: `Wend.Tests/js/landing-model.test.js`

**Interfaces:**
- Consumes: `activeCards`, `placeOf`, `stepPlace`, `withCardAt`, `moveText` from `js/board/arrange.js`; `wendIcon(name)`; `escapeHtml(s)`; `announce(message)`.
- Produces:
  - `createLandingModel() => { subscribe(fn), pick() => string, step("up" | "down" | "left" | "right") => string }`. `fn` gets `{ lists, line }`. Both answers equal `line`.
  - `createLandingView(root) => { render({ lists, line }), bindActions({ tryBoard, pick, step }), focusCard(), showCard() }`
  - `createLandingController(model, view, announce)`
  - `h1.landing-heading[tabindex="-1"]` inside `.landing`.

- [ ] **Step 1: Write the model's tests**

`Wend.Tests/js/landing-model.test.js`:

```js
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
```

- [ ] **Step 2: Run them to see them fail**

Run in Git Bash: `node --test Wend.Tests/js/*.test.js`
Expected: FAIL, `landing-model.test.js` can't find `landing/model.js`. The other 19 pass.

- [ ] **Step 3: Write `js/landing/model.js`**

```js
import { activeCards, placeOf, stepPlace, withCardAt, moveText } from "../board/arrange.js";

// The one card that moves.
export const CARD_ID = "photos";

const card = (id, title, position) => ({ id, title, position, completedAt: null });

function startLists() {
  return [
    { id: "todo", title: "To do", cards: [card(CARD_ID, "Pick the photos", 0), card("menu", "Write the menu", 1)] },
    { id: "doing", title: "Doing", cards: [card("fonts", "Choose fonts", 0)] },
    { id: "done", title: "Done", cards: [] },
  ];
}

// The playable board on the landing page. It lives in memory: no API call, nothing saved. The rules
// and the words come from arrange.js, the same file the real board uses. line is what was said last.
export function createLandingModel() {
  let lists = startLists();
  let line = whereIsIt();
  const subscribers = [];

  function whereIsIt() {
    const { listId, index } = placeOf(lists, CARD_ID);
    const list = lists.find((l) => l.id === listId);
    const { title } = list.cards.find((c) => c.id === CARD_ID);
    return `${title}. ${moveText.step(list.title, index + 1, activeCards(list).length)}.`;
  }

  function say(text) {
    line = text;
    subscribers.forEach((fn) => fn({ lists, line }));
    return line;
  }

  return {
    subscribe(fn) {
      subscribers.push(fn);
      fn({ lists, line });
    },

    // The visitor chose the card: say where it is.
    pick: () => say(whereIsIt()),

    // direction: "up" | "down" | "left" | "right". Answers what to announce.
    step(direction) {
      const { place, edge } = stepPlace(lists, CARD_ID, direction);
      if (edge) return say(moveText.edge(edge));
      lists = withCardAt(lists, CARD_ID, place);
      const list = lists.find((l) => l.id === place.listId);
      return say(moveText.step(list.title, place.index + 1, activeCards(list).length));
    },
  };
}
```

- [ ] **Step 4: Run the tests**

Run: `node --test Wend.Tests/js/*.test.js`
Expected: `pass 24`, `fail 0`.

- [ ] **Step 5: Write the browser check for the whole build step**

`checks/step-7.mjs`. It covers Tasks 12, 13 and 14, so it ends with `all ok` in Task 14 and not before.

```js
import { base, WIDTHS, THEMES, openBrowser, newPage, signIn, audit, check, finish } from "./lib.mjs";

const browser = await openBrowser();
const visible = (page, selector) => page.locator(selector).isVisible();
const reply = (status, body = "", contentType = "application/json") => (route) => route.fulfill({ status, body, contentType });
const me = "**/api/auth/me";
const path = (page) => new URL(page.url()).pathname;
const focused = (page) => page.evaluate(() => {
  const el = document.activeElement;
  return el.getAttribute("aria-label") || el.textContent.trim().slice(0, 50) || el.tagName;
});

// ---- What / shows ----

async function routing() {
  const page = await newPage(browser);
  // Not answered yet, for as long as it takes: only the wordmark. Then no answer in 10 seconds.
  await page.route(me, () => {});
  const started = Date.now();
  await page.goto(base);
  await page.waitForTimeout(500);
  check(await visible(page, ".app-logo") && (await page.locator(".app-header .btn:visible").count()) === 0,
    "waiting: the wordmark and no buttons");
  check((await page.locator("#app").innerText()).trim() === "", "waiting: no screen yet");
  await page.locator(".load-error").waitFor({ timeout: 15000 });
  const seconds = (Date.now() - started) / 1000;
  check(seconds > 9 && seconds < 13, "no answer: the load error after 10 seconds", seconds);
  await page.unroute(me);

  for (const [name, answer] of [["500", reply(500)], ["HTML", reply(200, "<p>Hotel wifi</p>", "text/html")], ["offline", (r) => r.abort()]]) {
    await page.route(me, answer);
    await page.goto(base);
    await page.locator(".load-error").waitFor();
    check(!(await visible(page, ".landing")) && !(await visible(page, "#signin-link")), `/me ${name}: the load error, no landing page`);
    await page.unroute(me);
  }
  // Try again, and now the answer is 401.
  await page.locator(".load-error button").click();
  await page.locator(".landing").waitFor();
  check((await focused(page)).startsWith("A kanban board"), "try again: focus on the landing heading", await focused(page));

  for (const address of ["/", "/no-such-page", "/boards/42"]) {
    await page.goto(base + address);
    await page.locator(".landing").waitFor();
    check(await visible(page, "#signin-link") && !(await visible(page, "#settings-link")) && !(await visible(page, "#logout-link")),
      `${address} signed out: the landing page with Sign in only`);
    check((await page.title()) === "Wend" && (await focused(page)).startsWith("Skip to content"), `${address}: title, and no forced focus`, await focused(page));
  }
  await page.close();
}

// The screens with their own address never ask who is there.
async function ownAddresses() {
  const page = await newPage(browser);
  let asked = 0;
  page.on("request", (r) => { if (r.url().endsWith("/api/auth/me")) asked += 1; });
  for (const address of ["/login", "/register", "/forgot-password", "/verify?userId=x&code=y", "/reset-password?userId=x&code=y", "/confirm-email-change?userId=x&newEmail=a%40example.test&code=y"]) {
    await page.goto(base + address);
    await page.locator(".auth-heading").waitFor();
    await page.waitForTimeout(300);
    check((await page.locator(".landing").count()) === 0 && !page.url().includes("?"), `${path(page)} signed out: its own screen, clean address`, page.url());
  }
  check(asked === 0, "none of them asks /me", asked);
  await page.close();
}

async function session() {
  const page = await newPage(browser);
  await page.goto(base);
  await page.locator("#signin-link").click();
  await page.locator(".auth-heading").waitFor();
  check(path(page) === "/login", "Sign in leads to /login");
  await signIn(page);
  await page.locator(".boards-heading").waitFor();
  check(path(page) === "/", "signed in: the address is /", page.url());
  await page.reload();
  await page.locator(".boards-heading").waitFor();
  check(!(await visible(page, "#signin-link")), "refresh right after signing in: the boards");
  await page.goto(`${base}/no-such-page`);
  await page.locator(".boards-heading").waitFor();
  check(true, "an unknown address signed in: the boards");

  await page.route("**/api/boards", reply(401));
  await page.reload();
  await page.locator(".auth-heading").waitFor();
  check((await page.locator(".landing").count()) === 0, "a session that ends while Wend is open: the sign-in form");
  await page.unroute("**/api/boards");

  await page.goto(base);
  await page.locator("#logout-link").click();
  await page.locator(".auth-heading").waitFor();
  check(path(page) === "/" && !(await visible(page, "#signin-link")), "sign-out: the sign-in form");
  await page.reload();
  await page.locator(".landing").waitFor();
  check(true, "a refresh after sign-out: the landing page");

  // Back from the browser's memory. Playwright has that memory turned off, so the event is made by hand.
  await page.route(me, reply(200, '{"displayName":"Demo","email":"demo@example.test"}'));
  await page.route("**/api/boards", reply(200, "[]"));
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
  await page.locator(".boards-heading").waitFor();
  check(!(await visible(page, "#signin-link")) && await visible(page, "#settings-link"), "Back to a remembered landing page: the boards");
  await page.close();
}

// ---- The playable board ----

async function playing({ withoutMoveBefore = false } = {}) {
  const page = await newPage(browser);
  if (withoutMoveBefore) await page.addInitScript(() => { delete Element.prototype.moveBefore; });
  const calls = [];
  page.on("request", (r) => { if (new URL(r.url()).pathname.startsWith("/api/")) calls.push(r.url()); });
  await page.goto(base);
  await page.locator(".landing").waitFor();
  const board = () => page.locator(".landing-cards").evaluateAll((all) => all.map((ul) => [...ul.children].map((li) => li.textContent.trim()).join("|")).join(" / "));
  const line = () => page.locator(".landing-say").innerText();
  const heard = async () => { await page.waitForTimeout(200); return page.locator("#status").innerText(); };
  async function expect(name, cards, words, focus) {
    const got = [await board(), await line(), await heard(), await focused(page)];
    check(got.join() === [cards, words, words, focus].join(), name, got);
  }
  const mine = "Pick the photos";

  check((await line()) === "Pick the photos. To do, 1 of 2.", "start text");
  await page.locator("[data-action=try]").click();
  await page.waitForTimeout(600);
  const middle = await page.locator(".landing-card-yours").evaluate((el) => {
    const r = el.getBoundingClientRect();
    return Math.abs((r.top + r.bottom) / 2 - innerHeight / 2);
  });
  check((await focused(page)) === mine && middle < 60, "Try the board: focus on the card, card in the middle", middle);

  await page.keyboard.press("ArrowUp");
  await expect("up at the top", "Pick the photos|Write the menu / Choose fonts / ", "Already first", mine);
  await page.keyboard.press("ArrowLeft");
  await expect("left at the edge", "Pick the photos|Write the menu / Choose fonts / ", "No list to the left", mine);
  await page.keyboard.press("ArrowDown");
  await expect("down", "Write the menu|Pick the photos / Choose fonts / ", "To do, 2 of 2", mine);
  await page.keyboard.press("ArrowDown");
  await expect("down at the bottom", "Write the menu|Pick the photos / Choose fonts / ", "Already last", mine);
  await page.keyboard.press("ArrowRight");
  await expect("right, same height", "Write the menu / Choose fonts|Pick the photos / ", "Doing, 2 of 2", mine);
  await page.keyboard.press("ArrowRight");
  await expect("right, shorter list", "Write the menu / Choose fonts / Pick the photos", "Done, 1 of 1", mine);
  await page.keyboard.press("ArrowRight");
  await expect("right at the edge", "Write the menu / Choose fonts / Pick the photos", "No list to the right", mine);
  await page.keyboard.press("Enter");
  await expect("Enter says where it is", "Write the menu / Choose fonts / Pick the photos", "Pick the photos. Done, 1 of 1.", mine);
  await page.keyboard.press("Shift+ArrowLeft");
  await expect("Shift and an arrow does nothing", "Write the menu / Choose fonts / Pick the photos", "Pick the photos. Done, 1 of 1.", mine);

  await page.getByRole("button", { name: "Move left" }).click();
  await expect("a button moves it and keeps focus", "Write the menu / Pick the photos|Choose fonts / ", "Doing, 1 of 2", "Move left");
  await page.getByRole("button", { name: "Move up" }).click();
  await expect("a button at an edge stays and says so", "Write the menu / Pick the photos|Choose fonts / ", "Already first", "Move up");

  await page.locator(".landing-card-yours").focus();
  await page.keyboard.press("Tab");
  check((await focused(page)) === "Move left", "Tab leaves the card", await focused(page));
  check(calls.length === 1, "no API call but /me", calls);
  await page.close();
}

// ---- Layout ----

async function layout(theme) {
  const page = await newPage(browser, { theme });
  await page.goto(base);
  await page.locator(".landing").waitFor();
  await page.evaluate(() => document.fonts.ready);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    const { sideways, small, h1 } = await audit(page);
    check(sideways <= 0 && !small.length && h1 === 1, `layout ${width} ${theme}`, { sideways, small, h1 });
    const m = await page.evaluate(() => {
      const boxes = (s) => [...document.querySelectorAll(s)].filter((el) => el.checkVisibility()).map((el) => el.getBoundingClientRect());
      const same = (all, side) => Math.max(...all.map((b) => b[side])) - Math.min(...all.map((b) => b[side])) < 0.6;
      const center = (s) => { const b = boxes(s)[0]; return Math.abs((b.left + b.right) / 2 - document.documentElement.clientWidth / 2); };
      const cut = [...document.querySelectorAll(".landing *")].filter((el) => el.clientWidth && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== "inline");
      const [hero, keys, lists, links] = [".landing-actions .btn", ".landing-keys .btn", ".landing-list", ".landing-footer a, #signin-link"].map(boxes);
      return {
        hero: hero.every((b) => b.height >= 48) && (hero[0].top !== hero[1].top || same(hero, "bottom")),
        keys: keys.length === 4 && same(keys, "bottom") && keys.every((b) => b.height === 48 && b.width === 48),
        lists: lists.length === 3 && same(lists, "top") && same(lists, "bottom"),
        links: links.every((b) => b.height >= 43.9),
        centered: [".landing-heading", ".landing-lists", ".landing-keys", ".landing-shots"].every((s) => center(s) < 1),
        cut: cut.map((el) => el.className || el.tagName),
      };
    });
    check(m.hero && m.keys && m.lists && m.links && m.centered && !m.cut.length, `parts ${width} ${theme}`, m);
  }
  // 200 % text
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
    check((await audit(page)).sideways <= 0, `200 % text ${width} ${theme}`, await audit(page));
  }
  await page.close();
}

// ---- The pictures ----

async function pictures(width, expected) {
  const page = await newPage(browser, { width });
  const loaded = [];
  const elsewhere = [];
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (url.origin !== base && url.protocol !== "data:") elsewhere.push(r.url());
    if (url.pathname.startsWith("/img/")) loaded.push(url.pathname);
  });
  await page.goto(base);
  await page.locator(".landing").waitFor();
  const before = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.locator(".landing-shots").scrollIntoViewIfNeeded();
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForLoadState("networkidle");
  const shown = await page.evaluate(() => [...document.querySelectorAll(".landing-shots img")].filter((el) => el.checkVisibility()).map((el) => ({
    src: new URL(el.currentSrc).pathname, alt: el.alt !== "", lazy: el.loading === "lazy",
    ratio: Math.abs(el.naturalWidth / el.naturalHeight - el.clientWidth / el.clientHeight) < 0.02,
  })));
  const after = await page.evaluate(() => document.documentElement.scrollHeight);
  check(loaded.sort().join() === expected.join(), `pictures ${width}: downloaded once each`, loaded);
  check(shown.length === expected.length && shown.every((s) => s.alt && s.lazy && s.ratio), `pictures ${width}: alt, lazy, right shape`, shown);
  check(before === after, `pictures ${width}: the page doesn't jump`, [before, after]);
  check(elsewhere.length === 0, `pictures ${width}: nothing from other sites`, elsewhere);
  await page.close();
}

const response = await fetch(`${base}/img/board.webp`);
check(response.headers.get("content-type") === "image/webp", "the server knows .webp", response.headers.get("content-type"));
await Promise.all([routing(), ownAddresses(), session(), playing(), playing({ withoutMoveBefore: true }), ...THEMES.map(layout)]);
await pictures(320, ["/img/phone.webp"]);
await pictures(639, ["/img/phone.webp"]);
await pictures(640, ["/img/board.webp", "/img/phone.webp"]);
await pictures(1280, ["/img/board.webp", "/img/phone.webp"]);
await finish(browser);
```

Start the app and run it: `node "$LOCALAPPDATA/Wend/frontend-pass/checks/step-7.mjs"`
Expected: `FAIL the server knows .webp`, and then it stops, because there is no `.landing`.

- [ ] **Step 6: Write `js/landing/view.js`**

The copy is the approved mockup's, word for word. Two things are easy to undo by accident:

- `render` moves the card's own `<li>` instead of drawing the lists again. A new button would make a screen reader read its name and its description at every step, on top of the line.
- `width` and `height` are the files' real sizes. Task 14 makes the files in exactly these sizes.

```js
import { escapeHtml } from "../escape.js";
import { wendIcon } from "../icons.js";
import { CARD_ID } from "./model.js";

const REPO = "https://github.com/wendhq/wend";
const ARROWS = { ArrowLeft: "left", ArrowUp: "up", ArrowDown: "down", ArrowRight: "right" };

// The real size of the two files in /img, so the page doesn't jump when they arrive.
const BOARD = { src: "/img/board.webp", width: 2480, height: 1440 };
const PHONE = { src: "/img/phone.webp", width: 720, height: 1280 };
const size = ({ width, height }) => `width="${width}" height="${height}"`;

const FACTS = [
  ["No mouse needed", "Every move, edit and delete works from the keyboard."],
  ["Every change is read out", "A screen reader hears what happened, and focus stays on the card you moved."],
  ["Undo for deleted cards", "A deleted card or checklist item comes back with one press."],
  ["Yours to read and change", "MIT license. No tracking, and no paid tier."],
];

function renderCard(card) {
  const title = escapeHtml(card.title);
  return `
    <li data-landing-card="${card.id}">${card.id === CARD_ID
      ? `<button type="button" class="landing-card landing-card-yours" data-action="pick" aria-describedby="landing-how">${title}</button>`
      : `<div class="landing-card">${title}</div>`}</li>`;
}

function renderList(list) {
  return `
    <div class="landing-list">
      <h2 class="landing-list-title" id="landing-list-${list.id}">${escapeHtml(list.title)}</h2>
      <ul class="landing-cards" data-landing-list="${list.id}" aria-labelledby="landing-list-${list.id}">${list.cards.map(renderCard).join("")}</ul>
    </div>`;
}

const renderArrow = (direction) => `
  <button type="button" class="btn btn-secondary" data-action="step" data-direction="${direction}"
    aria-label="Move ${direction}">${wendIcon(`arrow-${direction}`)}</button>`;

// Below 640 px the picture element shows the phone and the second image is display: none, so only the
// phone file is downloaded. The first alt text has to be true for both files.
function renderPage(lists) {
  return `
    <div class="landing">
      <div class="landing-wrap">
        <section class="landing-hero">
          <h1 class="landing-heading" tabindex="-1">A kanban board you can run from the keyboard</h1>
          <p class="landing-sub">Wend is free and open source. Mouse, keyboard and screen reader all get the same board.</p>
          <div class="landing-actions">
            <button type="button" class="btn btn-primary" data-action="try">Try the board</button>
            <a class="btn btn-secondary" href="${REPO}">View the code</a>
          </div>
        </section>

        <section class="landing-play" aria-label="Playable board">
          <p class="landing-how" id="landing-how">Pick the outlined card and press an arrow key, or use the buttons.</p>
          <div class="landing-lists">${lists.map(renderList).join("")}</div>
          <p class="landing-say-label">What a screen reader hears</p>
          <p class="landing-say"></p>
          <div class="landing-keys" role="group" aria-label="Move the outlined card">${Object.values(ARROWS).map(renderArrow).join("")}</div>
        </section>

        <section class="landing-pictures">
          <h2 class="landing-pictures-heading">Plan the whole project on one screen</h2>
          <p class="landing-pictures-text">Lists, cards, labels, due dates and checklists. On a phone you see one list at a time.</p>
          <div class="landing-shots">
            <picture>
              <source media="(min-width: 640px)" srcset="${BOARD.src}" ${size(BOARD)}>
              <img class="landing-shot" src="${PHONE.src}" ${size(PHONE)} loading="lazy"
                alt="A Wend board called Website relaunch. The cards show labels, due dates and checklist progress.">
            </picture>
            <img class="landing-shot-phone" src="${PHONE.src}" ${size(PHONE)} loading="lazy"
              alt="The same board on a phone, one list at a time">
          </div>
        </section>

        <dl class="landing-facts">${FACTS.map(([name, text]) => `<div><dt>${name}</dt><dd>${text}</dd></div>`).join("")}</dl>
      </div>

      <footer class="landing-footer">
        <span>Built by Malin Fossum and Henry Elendheim</span>
        <a href="${REPO}">Code on GitHub</a>
        <a href="${REPO}/blob/main/LICENSE">MIT license</a>
      </footer>
    </div>`;
}

export function createLandingView(root) {
  let handlers = {};
  const yours = () => root.querySelector(".landing-card-yours");

  // Only the first call draws the page. After that the moved card's <li> is put in its new place, so
  // focus stays on the card or on the arrow button, and a screen reader hears the new line and not
  // the whole button again.
  function render({ lists, line }) {
    if (!root.querySelector(".landing")) root.innerHTML = renderPage(lists);
    const focused = document.activeElement;
    for (const list of lists) {
      const ul = root.querySelector(`[data-landing-list="${list.id}"]`);
      list.cards.forEach((card, index) => {
        const item = root.querySelector(`[data-landing-card="${card.id}"]`);
        // moveBefore keeps focus. A browser without it loses it, and the last line brings it back.
        if (ul.children[index] !== item) {
          ul[ul.moveBefore ? "moveBefore" : "insertBefore"](item, ul.children[index] ?? null);
        }
      });
    }
    root.querySelector(".landing-say").textContent = line;
    if (focused !== document.activeElement && focused === yours()) focused.focus({ preventScroll: true });
  }

  function bindActions(landingHandlers) {
    handlers = landingHandlers;

    root.addEventListener("click", (e) => {
      const el = e.target.closest("[data-action]");
      if (!el) return;
      if (el.dataset.action === "try") handlers.tryBoard();
      if (el.dataset.action === "pick") handlers.pick();
      if (el.dataset.action === "step") handlers.step(el.dataset.direction);
    });

    root.addEventListener("keydown", (e) => {
      const direction = ARROWS[e.key];
      // Alt and an arrow is the browser's own Back, so only plain arrows count.
      if (!direction || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.target !== yours()) return;
      e.preventDefault();
      handlers.step(direction);
    });
  }

  function focusCard() {
    yours().focus({ preventScroll: true });
  }

  // For "Try the board": bring the card to the middle of the window first.
  function showCard() {
    yours().scrollIntoView({ block: "center" });
    focusCard();
  }

  return { render, bindActions, focusCard, showCard };
}
```

- [ ] **Step 7: Write `js/landing/controller.js`**

```js
// Wires the landing page. The model answers with the exact text that is on the page, and that text
// goes to the live region. The line on the page is plain text, so nothing is read twice.
export function createLandingController(model, view, announce) {
  view.bindActions({
    tryBoard: () => view.showCard(),
    pick: () => {
      view.focusCard(); // Safari does not focus a button that is clicked
      announce(model.pick());
    },
    step: (direction) => announce(model.step(direction)),
  });
  model.subscribe(view.render);
}
```

- [ ] **Step 8: Append the styles to `css/app.css`**

```css
/* ---- Landing page --------------------------------------------------------- */

/* The footer's line goes from edge to edge, so the page has no width of its own. The parts do. */
#app:has(.landing) { max-width: none; padding: 0; }

.landing-wrap {
  max-inline-size: 75rem;
  margin-inline: auto;
  padding-inline: var(--space-4);
}

.landing-hero {
  padding-block-start: 3.5rem;
  text-align: center;
}
.landing-heading {
  max-inline-size: 17ch;
  margin-inline: auto;
  font-size: clamp(2.125rem, 6.2vw, 4rem);
  line-height: 1.08;
  letter-spacing: -0.04em;
}
.landing-sub {
  max-inline-size: 52ch;
  margin: 1.25rem auto 1.75rem;
  color: var(--text-muted);
  font-size: var(--text-lg);
  text-wrap: balance;
}
.landing-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--space-3);
}
.landing-actions .btn { min-block-size: 3rem; padding-inline: 1.375rem; }
.landing-actions a,
#signin-link { text-decoration: none; }

.landing-play {
  max-inline-size: 55rem;
  margin: 3.5rem auto 0;
  text-align: center;
}
.landing-how { margin-block-end: 0.875rem; color: var(--text-muted); }
.landing-lists {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-2);
  text-align: start;
}
.landing-list {
  min-block-size: 13.25rem; /* room for all three cards, so the page below doesn't jump */
  padding: 0.75rem 0.375rem 0.375rem;
  border-radius: var(--radius-lg);
  background: var(--surface-2);
}
.landing-list-title {
  padding: 0 0.375rem 0.625rem;
  font: 600 1rem/1.25 var(--font-sans);
  letter-spacing: normal;
}
.landing-cards {
  display: grid;
  gap: 0.375rem;
  margin: 0;
  padding: 0;
  list-style: none;
}
.landing-card {
  display: block;
  inline-size: 100%;
  min-block-size: 3rem;
  padding: 0.75rem 0.5rem;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-md);
  background: var(--surface-3);
  color: var(--text);
  font: 500 0.9375rem/1.3 var(--font-sans);
  text-align: start;
  overflow-wrap: anywhere;
}
/* A thicker border and not only a color, so it also shows in forced colors. */
.landing-card-yours {
  border: 2px solid var(--accent-strong);
  background: color-mix(in srgb, var(--accent) 14%, var(--surface-3));
  cursor: pointer;
}

.landing-say-label {
  margin-block-start: 1.375rem;
  color: var(--text-faint);
  font-size: var(--text-sm);
  font-weight: 600;
}
.landing-say { min-block-size: 1.5em; font-size: 1.25rem; line-height: 1.5; }
.landing-keys {
  display: flex;
  justify-content: center;
  gap: var(--space-2);
  margin-block-start: 0.875rem;
}
.landing-keys .btn { inline-size: 3rem; block-size: 3rem; padding: 0; }

.landing-pictures { padding-block-start: 5.5rem; text-align: center; }
.landing-pictures-heading { font-size: clamp(1.625rem, 3.6vw, 2.375rem); line-height: 1.15; }
.landing-pictures-text {
  max-inline-size: 56ch;
  margin: 0.75rem auto 2.25rem;
  color: var(--text-muted);
  text-wrap: balance;
}
.landing-shot {
  display: block;
  inline-size: min(100%, 18.75rem);
  block-size: auto;
  margin-inline: auto;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-xl);
}
.landing-shot-phone { display: none; }

.landing-facts {
  display: grid;
  gap: 1.75rem;
  max-inline-size: 55rem;
  margin: 4.5rem auto 0;
}
.landing-facts dt { font-size: var(--text-lg); }
.landing-facts dd { max-inline-size: 44ch; margin: 0.25rem 0 0; color: var(--text-muted); }

.landing-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0 var(--space-5);
  margin-block-start: 5rem;
  padding: var(--space-3) var(--space-4);
  border-block-start: 1px solid var(--border);
  color: var(--text-muted);
}
.landing-footer a { display: inline-flex; align-items: center; min-block-size: var(--control-height); }

@media (min-width: 640px) {
  .landing-wrap { padding-inline: var(--space-5); }
  .landing-lists { gap: 0.875rem; }
  .landing-list { padding: 0.875rem 0.625rem 0.5rem; }
  .landing-card { padding: 0.875rem; }
  .landing-shots { position: relative; padding-block-end: 13.5%; }
  .landing-shot { inline-size: 100%; border-radius: 0.875rem; }
  .landing-shot-phone {
    display: block;
    position: absolute;
    inset-block-end: 0;
    inset-inline-end: 2.6%;
    inline-size: 16.5%;
    block-size: auto;
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-xl);
    box-shadow: 0 0 0 6px var(--page-bg), var(--shadow-md);
  }
  .landing-facts { grid-template-columns: 1fr 1fr; gap: 2rem 3.5rem; }
}
@media (min-width: 1024px) {
  .landing-hero { padding-block-start: 5rem; }
}
```

- [ ] **Step 9: Stage**

```bash
for f in Wend.Api/wwwroot/js/landing/*.js; do node --check "$f" || echo "BAD $f"; done
git add Wend.Api/wwwroot Wend.Tests/js
```

---

### Task 13: What `/` shows, and the address after signing in

**Files:**
- Modify: `index.html`, `js/main.js`

**Interfaces:**
- Consumes: Task 12, and from part 1 `mount`, `screenLoader`, `showHome`, `showLogin`, `hideAppChrome`, `focusScreenHeading`, `toast.dismissAll()`.
- Produces: `showLanding()`, and `#signin-link` in the header.

The table in the spec ends up like this. Everything but the 401 row is already there after part 1:

| `/api/auth/me` | Code that handles it |
|---|---|
| 200 | `showHome`, `onLoaded` |
| 401 | `showHome`, `onSignedOut`: `showLanding` (new) |
| Anything else, or nothing in 10 seconds | `screenLoader`, `renderLoadError` |
| Not answered yet | `mount` has emptied the page, and all three header buttons start `hidden` |

- [ ] **Step 1: Add "Sign in" to the header**

`index.html`, right under the `app-logo` link:

```html
    <a class="btn btn-ghost" id="signin-link" href="/login" hidden>Sign in</a>
```

- [ ] **Step 2: Edit `js/main.js`**

Under the `renderLoadError` import:

```js
import { createLandingModel } from "./landing/model.js";
import { createLandingView } from "./landing/view.js";
import { createLandingController } from "./landing/controller.js";
```

Under `const app = ...`:

```js
const signInLink = document.getElementById("signin-link");
```

In `mount`, right above `app.replaceChildren();`:

```js
  signInLink.hidden = true; // only the landing page shows it, and turns it on itself
```

In `showLogin`, `onSignedIn` becomes:

```js
      onSignedIn: () => {
        // Leave /login behind: a refresh there would show the form to someone who is signed in.
        history.replaceState(null, "", "/");
        showAppChrome();
        showOverview(null, true);
      },
```

In `showHome`, `onSignedOut: () => showLogin(),` becomes `onSignedOut: showLanding,`. In the comment above it, "between the app and the login screen" becomes "between the app and the landing page".

Right above the comment `// The server renders the SPA shell for every non-API path`:

```js
// What / shows to someone who is not signed in. Signing out and a session that ends while Wend is open
// go to the sign-in form instead.
function showLanding() {
  // After "Try again" focus was on a button that is gone now. On a first visit nothing has focus, and
  // it stays that way, so the skip link comes first.
  const hadFocus = app.contains(document.activeElement);
  hideAppChrome();
  toast.dismissAll();
  mount((root) => {
    const model = createLandingModel();
    const view = createLandingView(root);
    createLandingController(model, view, announce);
  });
  signInLink.hidden = false;
  if (hadFocus && document.activeElement === document.body) focusScreenHeading();
}

// The Back button after signing in can bring the landing page back from the browser's memory, without
// running anything. Ask again who is there.
window.addEventListener("pageshow", (e) => {
  if (e.persisted && app.querySelector(".landing")) showHome();
});
```

`mount` already sets the tab title to plain "Wend", which is the landing page's title.

- [ ] **Step 3: Run the check**

Run: `node "$LOCALAPPDATA/Wend/frontend-pass/checks/step-7.mjs"`
Expected: every line `ok` except `the server knows .webp`, the console's missing pictures, and the lines that start with `pictures`.

- [ ] **Step 4: Stage**

```bash
node --check Wend.Api/wwwroot/js/main.js
git add Wend.Api/wwwroot
```

---

### Task 14: The two pictures, and the commit

**Files:**
- Create: `img/board.webp`, `img/phone.webp`; outside the repo `pictures/seed.mjs`, `pictures/shoot.mjs`

**Interfaces:**
- Consumes: `signIn`, `openBrowser`, `newPage`, `check`, `finish` from `checks/lib.mjs`; the finished board and card screen.
- Produces: `node shoot.mjs <repo folder> landing` and `node shoot.mjs <repo folder> readme` (Task 15). `BOARD` is 2480x1440 and `PHONE` 720x1280, as in the view.

- [ ] **Step 1: Write `pictures/seed.mjs`**

The board from the approved mockup, plus one done card. All of it is made up. It goes through the API in a signed-in page, like `seedBoards`.

```js
// Fills the demo account with made-up boards. Usage: node seed.mjs --replace
import { openBrowser, newPage, signIn, check, finish } from "../checks/lib.mjs";

const TITLES = ["Website relaunch", "Reading list", "Home projects"];
const LABELS = { Content: "lilac", Frontend: "cyan", Copy: "amber", Accessibility: "mint", Launch: "rose" };
const WEBSITE = {
  Ideas: [
    { title: "Newsletter sign-up", labels: ["Content"] },
    { title: "Photo gallery", labels: ["Content", "Frontend"] },
  ],
  "To do": [
    { title: "Book the photographer", labels: ["Content"], due: "2027-01-08" },
    { title: "Write the About page", labels: ["Content", "Copy"], due: "2027-01-12", items: ["Draft the text", "Pick a photo", "Ask for a read-through", "Publish"], checked: 1 },
    { title: "Move the old blog posts", labels: ["Copy"] },
  ],
  "In progress": [
    {
      title: "Rebuild the contact form", labels: ["Frontend"], due: "2027-01-05",
      notes: "Keep it to three fields: name, email and message.\n\nThe error text goes under the field it belongs to.",
      items: ["Sketch the form", "Build the fields", "Write the error texts", "Test with the keyboard", "Test on a phone"], checked: 3,
    },
    { title: "Check color contrast", labels: ["Accessibility"] },
    { title: "Choose a font", labels: ["Frontend"], done: true },
  ],
  Review: [
    { title: "New navigation menu", labels: ["Frontend", "Accessibility"], due: "2027-01-04", items: ["Desktop", "Phone", "Keyboard", "Focus order", "Dark mode", "Light mode"], checked: 6 },
  ],
};

const browser = await openBrowser();
const page = await newPage(browser);
await signIn(page);

const result = await page.evaluate(async ({ titles, labels, website, replace }) => {
  const call = async (method, path, body) => {
    const response = await fetch(path, {
      method, headers: { "Content-Type": "application/json" }, body: body && JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`${method} ${path}: ${response.status}`);
    return response.status === 204 ? null : response.json();
  };
  const old = (await call("GET", "/api/boards")).filter((board) => titles.includes(board.title));
  if (old.length && !replace) return { stopped: `${old.length} of these boards exist. Run again with --replace.` };
  for (const board of old) await call("DELETE", `/api/boards/${board.id}`);

  const board = await call("POST", "/api/boards", { title: titles[0] });
  const labelIds = {};
  for (const [name, colour] of Object.entries(labels)) {
    labelIds[name] = (await call("POST", `/api/boards/${board.id}/labels`, { name, colour })).id;
  }
  let cards = 0;
  for (const [listTitle, listCards] of Object.entries(website)) {
    const list = await call("POST", `/api/boards/${board.id}/lists`, { title: listTitle });
    for (const c of listCards) {
      const { id } = await call("POST", `/api/lists/${list.id}/cards`, { title: c.title });
      if (c.due || c.notes) await call("PUT", `/api/cards/${id}`, { title: c.title, description: c.notes ?? null, dueDate: c.due ?? null });
      for (const name of c.labels) await call("POST", `/api/cards/${id}/labels`, { labelId: labelIds[name] });
      for (const text of c.items ?? []) await call("POST", `/api/cards/${id}/checklist-items`, { text });
      const { items } = await call("GET", `/api/cards/${id}`);
      for (const item of items.slice(0, c.checked ?? 0)) await call("PUT", `/api/checklist-items/${item.id}/check`, { checked: true });
      if (c.done) await call("PUT", `/api/cards/${id}/complete`, { completed: true });
      cards += 1;
    }
  }
  for (const title of titles.slice(1)) {
    const other = await call("POST", "/api/boards", { title });
    for (const listTitle of ["To do", "Done"]) await call("POST", `/api/boards/${other.id}/lists`, { title: listTitle });
  }
  return { cards, boards: titles.length };
}, { titles: TITLES, labels: LABELS, website: WEBSITE, replace: process.argv.includes("--replace") });

check(!result.stopped, "demo data", result.stopped);
if (!result.stopped) console.log(`${result.boards} boards, ${result.cards} cards on Website relaunch`);
await finish(browser);
```

- [ ] **Step 2: Ask me before `--replace`, then fill the demo account**

The demo account already has three boards with these names. Ask: "The seed deletes the three boards in the demo account and makes them again. OK?" It touches no other account and no other board. Without a yes, stop here.

With the app started: `node "$LOCALAPPDATA/Wend/frontend-pass/pictures/seed.mjs" --replace`
Expected: `3 boards, 9 cards on Website relaunch`, then `all ok`.

- [ ] **Step 3: Write `pictures/shoot.mjs`**

```js
// Pictures of the demo account, as WebP. Usage: node shoot.mjs <repo folder> <landing | readme>
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { base, openBrowser, newPage, signIn, check, finish } from "../checks/lib.mjs";

const [repo, what] = process.argv.slice(2);
const images = join(repo, "Wend.Api/wwwroot/img");
const assets = join(repo, "docs/assets");
const temp = mkdtempSync(join(tmpdir(), "wend-shots-"));
const browser = await openBrowser();

// One sign-in, then the same session in every window.
const first = await newPage(browser);
await signIn(first);
const session = await first.context().storageState();

async function open(width, height, theme) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2, storageState: session });
  await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
  await page.goto(base);
  await page.getByRole("button", { name: "Open board: Website relaunch" }).click();
  await page.locator(".board-heading").waitFor();
  return page;
}

// No focus ring, no hover, and the fonts are in.
async function save(page, folder, name, maxKb) {
  await page.mouse.move(0, 0);
  await page.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); return document.fonts.ready; });
  await page.waitForTimeout(400);
  mkdirSync(folder, { recursive: true });
  const png = join(temp, `${name}.png`);
  const webp = join(folder, `${name}.webp`);
  await page.screenshot({ path: png });
  execFileSync("magick", [png, "-strip", "-quality", "82", webp]);
  const size = execFileSync("magick", ["identify", "-format", "%wx%h", webp]).toString();
  const kb = Math.round(statSync(webp).size / 1024);
  console.log(`${name}.webp`, size, kb, "KB");
  check(kb <= maxKb, `${name}.webp under ${maxKb} KB`, kb);
}

// The phone picture lies over the lower right corner of the board picture. The numbers are the ones in
// app.css: 16.5 % wide, 2.6 % from the right, 13.5 % below, plus its ring.
async function boardPicture(theme, folder, name) {
  const page = await open(1240, 720, theme);
  const { lowest, covered, sideways } = await page.evaluate(() => {
    const boxes = (s) => [...document.querySelectorAll(s)].filter((el) => el.checkVisibility()).map((el) => el.getBoundingClientRect());
    const phone = { left: innerWidth * (1 - 0.026 - 0.165) - 8, top: innerHeight - innerWidth * (0.165 * (1280 / 720) - 0.135) - 8 };
    return {
      lowest: Math.max(...boxes(".list-card").map((b) => b.bottom)),
      covered: boxes(".card-item").filter((b) => b.right > phone.left && b.bottom > phone.top).length,
      sideways: document.querySelector(".board-scroller").scrollWidth - document.querySelector(".board-scroller").clientWidth,
    };
  });
  check(lowest <= 720 && sideways <= 0, "all lists fit in the picture", { lowest, sideways });
  check(covered === 0, "the phone covers no card", covered);
  await save(page, folder, name, 200);
  await page.close();
}

if (what === "landing") {
  await boardPicture("dark", images, "board");
  const phone = await open(360, 640, "dark");
  await phone.locator("#list-switcher").selectOption({ label: "To do" });
  await save(phone, images, "phone", 80);
}
if (what === "readme") {
  await boardPicture("light", assets, "board-light");
  const card = await open(1240, 720, "dark");
  await card.getByRole("button", { name: /^Open card: Rebuild the contact form/ }).click();
  await card.locator(".card-heading").waitFor();
  await save(card, assets, "card", 150);
}
rmSync(temp, { recursive: true });
await finish(browser);
```

- [ ] **Step 4: Take the landing pictures**

```bash
node "$LOCALAPPDATA/Wend/frontend-pass/pictures/shoot.mjs" "$PWD" landing
```

Expected: two files in `img/`, `all ok`, `board.webp` under 200 KB and `phone.webp` under 80 KB. Two checks can go red for a real reason:

- `all lists fit in the picture`: the board is higher than 720 px. Raise the height in `shoot.mjs`, and double it for `BOARD.height` in `view.js`.
- `the phone covers no card`: the last list has grown into the corner. Move a card in `seed.mjs`.

- [ ] **Step 5: Run all the checks**

```bash
for f in $(find Wend.Api/wwwroot/js -name '*.js'); do node --check "$f" || echo "BAD $f"; done
node --test Wend.Tests/js/*.test.js
for n in 1 2 3 4 5 6 7; do echo "== step $n"; node "$LOCALAPPDATA/Wend/frontend-pass/checks/step-$n.mjs" | grep -v '^ok'; done
```

Expected: no `BAD` line, `pass 24`, and `all ok` seven times. What `step-7.mjs` covers:

| Checked | Expected |
|---|---|
| `/me` not answered yet | the wordmark, no buttons, an empty page |
| No answer in 10 seconds, 500, HTML with 200, network off | the load error, no landing page, no "Sign in" |
| "Try again", then 401 | landing page, focus on its heading |
| `/`, `/no-such-page` and `/boards/42` signed out | landing page, "Sign in" only, title "Wend", no forced focus |
| `/login`, `/register`, `/forgot-password` and the three emailed links signed out | their own screens, a clean address, never a call to `/me` |
| Signed in from the landing page | address `/`, and a refresh shows the boards |
| Session ends while Wend is open; sign-out; refresh after sign-out | sign-in form; sign-in form; landing page |
| Back to a remembered landing page | the boards |
| Every arrow, every edge, Enter, Shift with an arrow, two of the buttons | the right board, the same text on the line and in the live region, focus on the card or the button |
| Tab from the card; calls to the API | the first arrow button; only `/me` |
| All of that without `moveBefore` | the same |
| 320, 768, 1024, 1280, 1600 and 1920 px, dark and light | one `h1`, no sideways scroll, nothing cut; controls and header and footer links at least 44 px; hero buttons 48 px on one bottom edge when they share a row; arrow buttons 48x48 on one row; three lists with the same top and bottom; heading, lists, buttons and pictures centered within 1 px |
| 200 % text at 320 and 1280 px | no sideways scroll |
| Pictures at 320 and 639 px | only `phone.webp` is downloaded, once |
| Pictures at 640 and 1280 px | both files, once each |
| Pictures at all four widths | `alt`, lazy, right shape, the page keeps its height, nothing from other sites |
| Type of `/img/board.webp` | `image/webp` |

- [ ] **Step 6: Run the .NET tests**

Stop the app. Run: `dotnet test`, as one process.
Expected: 318 passed, 0 failed.

- [ ] **Step 7: Commit**

```bash
git add Wend.Api/wwwroot Wend.Tests/js
git commit -m "Add a landing page with a board to play" -m "/ shows the landing page when nobody is signed in, and the boards when somebody is. The board on it runs in memory and uses arrange.js, so it moves and speaks like the real one. After signing in the address is /, so a refresh stays in the app. Below 640 px only the phone picture is downloaded."
```

- [ ] **Step 8: STOP. I look, and I test by hand**

Start the app, signed out, and show me the landing page at 320, 768, 1280 and 1920 px, in dark and light. Questions I answer by looking: do the dark pictures work on the light page, and does the phone sit well on the corner? Build step 8 does not start before I say yes. Changes go into this commit with `git commit --amend`, as long as it is not pushed.

**By hand, 10 minutes:**

- Keyboard only, from the address bar: skip link, "Sign in", both hero buttons, the card, the arrows, the footer.
- Forced colors: the outlined card still stands out from the others.
- Reduced motion: "Try the board" jumps without gliding.
- Back after signing in, in a normal browser window: the boards, not the landing page.
- One real reset link for `test@example.test`, opened signed out. I read the log myself.
- Stop the app while the board is open, then move a card: the load error shows. Start it again and press "Try again".

**With NVDA, by me,** in browse mode and in focus mode:

1. The landing board. "Try the board" reads the card's name and the how-to line once. Each arrow reads only the new line. Nothing is read twice.
2. In browse mode the arrows belong to NVDA. The four buttons work and say the same words.
3. Both edges, on the card and on a button.
4. The real board again: a card's menu, and all three ways to move that I can use there (menu, move mode, and a mouse drag that is announced).
5. Add a card, delete one, and Undo.
6. A failed save and the load error, with the network off (F12, Offline).

If a change is not read out, "Every change is read out" goes from the landing page, and the matching sentence goes from the README in Task 16. The result goes in the pull request either way.

---

# Build step 8: README and `backlog.md`

Three tasks, one commit at the end of Task 17. The README is Henry's too, so he reads it in the pull request before anything merges.

### Task 15: The README pictures and the GIF

**Files:**
- Create: `docs/assets/board-light.webp`, `docs/assets/card.webp`, `docs/assets/move-a-card.gif`; outside the repo `pictures/gif.mjs`

**Interfaces:**
- Consumes: `shoot.mjs` and the demo data from Task 14, the landing page from Task 12.
- Produces: the three files. The README's dark board picture is `Wend.Api/wwwroot/img/board.webp`, so that one lives in one place.

- [ ] **Step 1: Take the two pictures**

With the app started: `node "$LOCALAPPDATA/Wend/frontend-pass/pictures/shoot.mjs" "$PWD" readme`
Expected: `board-light.webp` under 200 KB, `card.webp` under 150 KB, `all ok`.

- [ ] **Step 2: Write `pictures/gif.mjs`**

Six pictures, 1.2 seconds each: the start, four moves and one edge. It shows made-up cards only, and it needs no sign-in. `ffmpeg` is already on this machine.

```js
// The playable board on the landing page, driven with the arrow keys. One picture per step, then
// ffmpeg turns them into a GIF. Usage: node gif.mjs <repo folder>
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { base, openBrowser, check, finish } from "../checks/lib.mjs";

const target = join(process.argv[2], "docs/assets");
mkdirSync(target, { recursive: true });
const temp = mkdtempSync(join(tmpdir(), "wend-gif-"));
const browser = await openBrowser();
const page = await browser.newPage({ viewport: { width: 960, height: 900 }, deviceScaleFactor: 2 });
await page.goto(base);
await page.locator(".landing").waitFor();
await page.evaluate(() => document.fonts.ready);
await page.locator("[data-action=try]").press("Enter"); // with the keyboard, so the focus ring shows

const steps = [null, "ArrowDown", "ArrowRight", "ArrowUp", "ArrowRight", "ArrowRight"];
const frames = [];
for (const [i, key] of steps.entries()) {
  if (key) await page.keyboard.press(key);
  await page.waitForTimeout(700); // the smooth scroll of the first step, and any transition
  const file = join(temp, `${i}.png`);
  await page.locator(".landing-play").screenshot({ path: file });
  frames.push(file.replaceAll("\\", "/"));
}
const said = await page.locator(".landing-say").innerText();
check(said === "No list to the right", "the last picture is the edge", said);

// concat needs the last picture twice, or it drops the last duration.
const list = join(temp, "frames.txt");
writeFileSync(list, [...frames.flatMap((f) => [`file '${f}'`, "duration 1.2"]), `file '${frames.at(-1)}'`].join("\n"));
const gif = join(target, "move-a-card.gif");
execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, "-vf",
  "fps=10,split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=none", "-loop", "0", gif]);
rmSync(temp, { recursive: true });
const kb = Math.round(statSync(gif).size / 1024);
console.log("move-a-card.gif", kb, "KB");
check(kb < 500, "GIF under 500 KB", kb);
await finish(browser);
```

- [ ] **Step 3: Make the GIF**

Run: `node "$LOCALAPPDATA/Wend/frontend-pass/pictures/gif.mjs" "$PWD"`
Expected: `all ok`, and well under 500 KB. On the throwaway copy it was 74 KB.

- [ ] **Step 4: Stage**

`git add docs/assets`

---

### Task 16: The README and `docs/development.md`

**Files:**
- Modify: `README.md` (whole file)
- Create: `docs/development.md`

**Interfaces:**
- Consumes: the pictures from Tasks 14 and 15.
- Produces: `docs/development.md`, which the README links to.

What happens to today's README:

| Part | Where it goes |
|---|---|
| Header image, CI badge, the sentence with both names, the localhost-only warning, the license line | Stays, word for word |
| Structure, the notes on the secret, the environment, the port and the cache, the account details, Tests | `docs/development.md` |
| "Still to come in 2a" and "Then Slice 2b" | Out. Account settings are done, and the rest is not planned. |
| "NUnit: 318 tests" | Out. The number was stale more often than it was right. |
| "You will land on the sign-in screen" | Out. It is the landing page now. |

- [ ] **Step 1: Write `README.md`**

````md
<div align="center">
  <img src="docs/brand/wend-readme-header.png" alt="Wend: open-source, accessible, dark-mode-first kanban" width="640">
</div>

# Wend

[![CI](https://github.com/wendhq/wend/actions/workflows/ci.yml/badge.svg)](https://github.com/wendhq/wend/actions/workflows/ci.yml)

A free, open-source, accessible, dark-mode-first kanban board. A calm alternative to Trello. Built by
Malin Fossum and Henry Elendheim.

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/board-light.webp">
  <img alt="A Wend board called Website relaunch with four lists: Ideas, To do, In progress and Review. The cards show labels, due dates and checklist progress." src="Wend.Api/wwwroot/img/board.webp">
</picture>

> **Wend is localhost only and is not deployed.** `/api/auth/*` is not yet rate limited. That is a
> deliberate, tracked gate. Security hardening lands before Wend is ever exposed. See
> [`docs/backlog.md`](docs/backlog.md).

---

## Quick start

> **Requires:** the .NET 10 SDK and PostgreSQL 17. On Windows:
> `winget install --exact --id PostgreSQL.PostgreSQL.17`

Set the `postgres` password to `postgres` and keep port `5432`. Then, from the repo folder:

```
dotnet user-secrets set "ConnectionStrings:WendDb" "Host=localhost;Port=5432;Database=wend;Username=postgres;Password=postgres" --project Wend.Api
dotnet run --project Wend.Api
```

Open http://127.0.0.1:5174, choose "Sign in" and then create an account. No email is sent in
development. The link that confirms your address is the newest one in
`%LOCALAPPDATA%\Wend\auth-emails.log`.

---

## What it does

- **Boards, lists and cards** with labels, due dates, notes and checklists. On a phone you see one list
  at a time.
- **Three ways to move a card:** drag it, use its menu, or pick "Move with arrow keys".
- **Keyboard and screen reader first.** Every change is announced, and focus stays where you are
  working.
- **Undo** for deleted cards and checklist items.
- **Accounts:** confirm your address, reset or change your password, change your email address. Every
  board belongs to one person, and nobody else can tell that it exists.
- **Dark and light mode.** No tracking.

![The board on the landing page. The outlined card moves one step for each arrow key, and the line below shows what a screen reader hears, such as "Doing, 2 of 2".](docs/assets/move-a-card.gif)

*The landing page has a board to try. The line below it is what a screen reader hears.*

![The card "Rebuild the contact form": notes and a checklist on the left, and its list, due date and labels in a rail on the right.](docs/assets/card.webp)

---

## Stack

ASP.NET Core on .NET 10 (minimal API, Identity with cookie sessions) · EF Core and PostgreSQL ·
vanilla JavaScript with a model, view and controller per screen, no build step · NUnit and Node's
built-in test runner

---

## What we would build next

1. **A live demo** with one shared account that is reset every night. The launch gates in
   [`docs/backlog.md`](docs/backlog.md) come first.
2. **Your current password before an email change**, so a borrowed session can't take over an account.
3. **Sharing a board** with other people.

---

## Development

Projects, configuration, accounts and tests: [docs/development.md](docs/development.md). Design docs and
build plans live in [`docs/`](docs).

## License

[MIT](LICENSE) © 2026 Malin Fossum and Henry Elendheim
````

If the NVDA test in step 7 failed on a change, "Every change is announced, and" goes from the third bullet.

- [ ] **Step 2: Write `docs/development.md`**

````md
# Development

How Wend is put together, and what to know when you run and test it.

## Projects

| Project | Responsibility |
|---|---|
| `Wend.Core` | Board domain, `WendUser`, the repository seams, EF Core data access |
| `Wend.Api` | Minimal API endpoints (boards and `/api/auth/*`), Identity and cookie configuration. Serves the frontend |
| `Wend.Tests` | NUnit tests for Core and the API, and the JavaScript tests in `js/` |

The API lives under `/api/auth`, `/api/boards`, `/api/lists`, `/api/cards`, `/api/labels` and
`/api/checklist-items`. A board you do not own answers 404, not 403. The auth endpoints are written by
hand, without the scaffolded Identity UI, so the frontend keeps its own accessible forms and needs no
build step.

The frontend is in `Wend.Api/wwwroot/js`, with one folder per screen: a model, a view and a controller.
`js/main.js` decides which screen shows. `design-system/` is a copy, refreshed with
`sync-design-system.ps1`, and is never edited here.

## Database

Wend stores data in **PostgreSQL**, as a normal Windows service without Docker. EF Core migrations
create and update the schema on startup.

## Configuration

Wend reads the connection string from user secrets, and only in the Development environment. It
**refuses to start outside it** until a real email provider is configured, because an auth system that
can't send mail should not start. `Wend.Api/Properties/launchSettings.json` sets that environment for
`dotnet run --project Wend.Api`.

The profile sets no `applicationUrl` on purpose. The address comes from `Wend:Port` in `Program.cs` and
is `127.0.0.1:5174`. If you start the app any other way (the built binary, your own profile), set the
environment yourself:

```
$env:ASPNETCORE_ENVIRONMENT = "Development"   # PowerShell
```

Without it you get `ConnectionStrings:WendDb is not configured`. That looks like a missing secret and is
a missing environment variable.

In Development, static files are served with `Cache-Control: no-cache`. An ordinary reload picks up
edited JavaScript and CSS.

## Making an account locally

There is no email provider in development. Wend writes every link it would have sent to a file:

```
%LOCALAPPDATA%\Wend\auth-emails.log
```

Register at `/register`, open that file, and follow the newest `/verify?...` link to confirm the
address. Then sign in. `/forgot-password` works the same way. Confirmation links last 24 hours, reset
links one hour. A completed reset signs out every other session of that account.

## Tests

```
dotnet test
```

The API integration tests need the local PostgreSQL server running. Each creates a throwaway database
on it. The repository unit tests run on in-memory SQLite. Stop the app first, and never run two
`dotnet test` at the same time: each one starts by dropping the test databases of the other.

The JavaScript tests need Node 26 and no packages. In Git Bash:

```
node --test Wend.Tests/js/*.test.js
```

CI runs both on every pull request.
````

- [ ] **Step 3: Check the links, the text and the quick start**

```bash
for f in README.md docs/development.md; do
  grep -oE '(\]\(|src="|srcset=")[^)"]+' "$f" | sed -E 's/^(\]\(|src="|srcset=")//' | grep -v '^http' |
    while read -r p; do [ -e "$(dirname "$f")/$p" ] || echo "MISSING in $f: $p"; done
  grep -nE $'\xe2\x80\x94|[0-9]+ tests|Still to come|sign-in screen' "$f" && echo "STALE in $f"
done; echo checked
git show HEAD:README.md | grep -F 'Wend is localhost only' | grep -Fxf - README.md
```

Expected: `checked` with no `MISSING` or `STALE` line, and then the first line of the warning. That line is unchanged.

Then follow the quick start myself, from the README alone and with a new address: to a signed-in, empty boards page. 5 minutes.

- [ ] **Step 4: Stage**

`git add README.md docs/development.md`

---

### Task 17: `backlog.md`, and the commit

**Files:**
- Modify: `docs/backlog.md`

**Interfaces:**
- Consumes: nothing.
- Produces: a "Not doing" section that the README's launch-gate link leads to.

- [ ] **Step 1: Add the "Not doing" section**

Right above `## Deferred decisions`:

```md
## Not doing

### Plans 7, 8 and 9: account deletion, security hardening and deploy

- **Now:** Wend is finished as something to show, on localhost. Plan 7 (account deletion), Plan 8
  (security hardening) and Plan 9 (deploy) are not planned.
- **The launch gates stay open.** Many entries below say "Plan 8 must close this" or "Plan 9 must not
  deploy before it". They now block **any** hosting, whichever plan does it, a demo included:
  - rate limiting on `/api/auth/*`, and the lockout that anyone can trigger
  - equal timing for the answers that would give away whether an account exists
  - the current password before an email change
  - no query strings from the emailed links in any access log
  - a privacy policy and terms, linked from the registration form and from the landing page's footer
  - a decision on how long inactive accounts are kept
  - account deletion, before anyone outside the two of us can sign up
  - a trademark and app-name search for "Wend" (new, 2026-12-28)
- **Revisit when:** we want to host Wend, for a demo or for real.
- **Decided:** 2026-11-18 (Malin & Henry). Written down 2026-12-28.
```

The account deletion line is my reading of "public sign-up", not something the older entries say. I confirm it or take it out at the stop below.

- [ ] **Step 2: Extend the entry "A mid-session 401 discards unsaved input"**

Add under its **Decided** line:

```md
- **Extended 2026-12-28 (frontend pass):** a save that answers 401 on the board, card or boards screen
  now goes to the sign-in form too. Before, it said "please try again", which could never work. The
  typed text is lost there as well, so this entry covers more than it did. An unfinished title in "Add
  card", "Add list" or "Add board" and unsaved notes on a card are the ones to keep first.
```

- [ ] **Step 3: Offer the British spellings**

My rule is US spelling, but existing British spellings are offered and not changed silently. This list goes to me at the stop. Nothing here is edited in this pull request.

| Where | What |
|---|---|
| `js/card/labels.js` | "Colour" as the legend of the label form. The only one on a screen besides the next. |
| `js/settings/view.js` | "brand colours" in the hint under Theme |
| `js/card/labels.js`, `js/settings/view.js`, `js/boards/view.js`, `js/text.js`, `css/app.css` | comments: "colour swatches", "labelled", "normalisation", "text colour", "colours" |
| `docs/backlog.md` | "colour bars", "behaviour", "equalise", "equalised", "judgement" |
| 18 C# files | "colour", "behaviour" and similar, in comments and in names |

Steps 3 to 6 rewrote some of these files, so list what is left before the stop:

```bash
git grep -n -i -E 'colours?\b|behaviour|labelled\b|normalis|equalis|judgement' -- '*.js' '*.css' '*.html' docs/backlog.md ':!*design-system*' | grep -v 'aria-labelledby'
```

Not offered, because they are names that other code or the database depends on: the API field `colour`, `LabelColours`, `LABEL_COLOURS`, `capitaliseFirst` and `label-chip--*`.

- [ ] **Step 4: Run the tests**

Nothing in this step touches code, but every commit passes the tests. Stop the app, then:

```bash
node --test Wend.Tests/js/*.test.js
dotnet test
```

Expected: `pass 24`, and 318 passed, 0 failed.

- [ ] **Step 5: Commit**

```bash
git add README.md docs
git status --short
git commit -m "Show the finished app in the README" -m "Screenshots, a GIF and a short quick start. Projects, configuration, accounts and tests move to docs/development.md. The backlog says that account deletion, hardening and deploy are not planned, and that their launch gates block any hosting. It adds a name search for Wend as a gate."
```

`git status` shows only README and docs files.

- [ ] **Step 6: Browser check, on GitHub: STOP, I look**

There is no app screen in this step, so the check is the page GitHub makes of it.

```bash
git push
gh browse --branch feat/frontend-pass
```

I look at the README at about 400 px and at full width, in GitHub's dark and light theme: all three pictures and the GIF load, the light board shows in the light theme, and the table in `docs/development.md` is a table. The GIF moves for more than 5 seconds, so I check that GitHub offers a pause button on it. If it does not, `-loop 0` in `gif.mjs` becomes `-loop -1`, which plays it once.

Changes after this push are new commits, not amends.

---

# The pull request

### Task 18: The last check, the review and the pull request

**Files:** none planned. Fixes from the review go in their own commits after the eight.

- [ ] **Step 1: Check the finished branch as a whole**

Steps 1 to 7 each checked their own screen. This is the part of "How I check it" that only makes sense at the end.

```bash
node --test Wend.Tests/js/*.test.js
for n in 1 2 3 4 5 6 7; do echo "== step $n"; node "$LOCALAPPDATA/Wend/frontend-pass/checks/step-$n.mjs" | grep -v '^ok'; done
git diff --stat main...HEAD -- '*.cs' '*.csproj' 'Wend.Core' | tail -1
git log --oneline main..HEAD
git log main..HEAD --format=%B | grep -iE 'co-authored|generated with' || echo "no attribution lines"
```

Expected: `pass 24`, seven times `all ok`, no line from the `--stat` (no C# changed), eight step commits after the design and plan commits, `no attribution lines`. Then stop the app and run `dotnet test` once: 318 passed.

By hand, by me, in one go, about 45 minutes:

- [ ] The whole flow with the keyboard only: landing page, "Sign in", a new board, three lists, four cards, a label, a due date, a checklist, every kind of move, mark as done, delete, Undo, rename and delete a list and a board, both settings, sign out. I go through every row of the spec's focus table on the way. Focus never lands on `<body>`: `document.activeElement` in the console shows it when I am unsure.
- [ ] The same flow at 200 % text, 1280 px wide: nothing is cut off, and nothing lies on top of something else.
- [ ] Reduced motion and forced colors, once per screen.
- [ ] Drag in Chrome or Brave, and in Firefox 147 or newer (the list is in part 2, Task 9). Firefox is not on this machine. If I have not done it, the pull request says so.
- [ ] The NVDA results from steps 4 and 7 are written down.

- [ ] **Step 2: Review the branch**

Give me the cost first and wait for my yes. Then run `/code-review xhigh` on the branch diff. `xhigh`, because the change touches sign-in and `ci.yml`. A bug or security finding blocks the pull request until it is fixed or shown to be false. Three rounds at most. After each round of fixes: Node tests, `dotnet test`, and the checks for the screens it touched.

- [ ] **Step 3: Show me the text, then open the pull request**

Fill in every `<...>` from what really happened, and leave no claim in that did not. Title: `Frontend pass: landing page, new board, card and boards screens`

````md
Wend now looks and works like a finished app. There is a landing page, and the board, card screen and boards page match it. No API, database or package changes.

## What is new

- **Landing page:** `/` shows it when nobody is signed in. It has a small board to play with, which uses the same code and the same words as the real one.
- **Board:** lists are panels, and every card, list and board has one menu. Cards move by mouse drag, by menu, or with the arrow keys.
- **Card screen and boards page:** a side rail with list, due date, labels and "Mark as done", and tiles for boards.
- **Errors you can see:** a failed load says so and has "Try again". A failed save shows a message and never replaces a running Undo. A save after the session has ended goes to the sign-in form.
- **Light mode:** label text is readable now, at least 4.5:1.
- **Dates** show as `05.01.2027`.
- **Tests:** the frontend has its first unit tests, in `Wend.Tests/js`. They run in CI with Node 26 and no packages.

## How to review it, one commit at a time

Henry, it is big, so I made one commit per step. Each passes the tests on its own. In this order:

1. **Design system sync:** a copy of 3.15.2 from workbench, nothing else. Skim it.
2. **Shared pieces:** start with `js/board/arrange.js` and its tests. It decides where a card lands. Then `main.js`, where every failed load and save is handled.
3. **Board:** `js/board/view.js` and `controller.js`.
4. **Moving cards:** `move-mode.js` and `drag.js`.
5. **Card screen**
6. **Boards page**
7. **Landing page:** `js/landing/` and `showLanding` in `main.js`.
8. **README and backlog:** the README is yours too. Please read "What we would build next" and "Not doing" in `docs/backlog.md`, and say if you see it differently.

On GitHub: the Commits tab, then the first commit, then "Next". To try it, check out the branch and run it as before. The spec is in `docs/2026-12-28-wend-frontend-pass-design.md`.

## How it was tested

- `dotnet test`: <318> passed. `node --test`: <24> passed.
- The CI step for JavaScript was proven red twice: with a <failing test (link)> and with a <wrong path (link)>.
- Every screen in Chromium at 320, 768, 1024, 1280, 1600 and 1920 px, dark and light, with 20 lists, 100 cards in one list and a 200-character title.
- Keyboard only: <result>
- NVDA: <result, from steps 4 and 7>
- Firefox: <result, or "not tested">
- 200 % text, reduced motion, forced colors: <result>

## Review

`/code-review xhigh` on the whole branch, <n> rounds.

- <Finding that stays, and one line on why, with a file or a decision>
````

Save the filled-in text as `%LOCALAPPDATA%/Wend/frontend-pass/pr.md`, then:

```bash
git push
gh pr create --base main --title "Frontend pass: landing page, new board, card and boards screens" --body-file "$LOCALAPPDATA/Wend/frontend-pass/pr.md"
gh pr checks --watch
```

Expected: `Build & test` is green. I ask Henry for a review on the pull request myself.

- [ ] **Step 4: Wait for Henry**

**Nothing merges before Henry's review.** Merging also needs my own yes. His requested changes go in as new commits, so he can see what changed since he looked.

> Stress-tested 2026-12-28 (skill f9d7844): 13 applied, 2 adapted, 2 decided by me.
