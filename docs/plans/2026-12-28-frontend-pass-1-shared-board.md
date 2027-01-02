# Wend Frontend Pass Implementation Plan (part 1 of 3: shared pieces and board)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wend looks and works like a finished product: a landing page, and a board, card screen and boards page that match it.

**Architecture:** The frontend stays vanilla ES modules with a model, view and controller per screen, no build step and no packages. New shared modules (menu, add form, load error, toast, `arrange.js`) carry the behavior that several screens need, and `main.js` gets one loader that handles every failed load and failed save. The API and the database do not change.

**Tech Stack:** HTML, CSS and JavaScript modules in the browser, served by ASP.NET Core on .NET 10. Tests: Node 26's built-in runner for pure modules, NUnit for the API, Playwright from the workbench scaffold for browser checks.

**Spec:** [`docs/2026-12-28-wend-frontend-pass-design.md`](../2026-12-28-wend-frontend-pass-design.md). Read it before Task 1.

**The three parts, in build order**

| Part | Build steps |
|---|---|
| 1, this file | 1 design system sync, 2 shared pieces, 3 board with menu moves |
| 2, [`2026-12-28-frontend-pass-2-moving-card-boards.md`](2026-12-28-frontend-pass-2-moving-card-boards.md) | 4 mouse drag and move mode, 5 card screen, 6 boards page |
| 3, [`2026-12-28-frontend-pass-3-landing-readme.md`](2026-12-28-frontend-pass-3-landing-readme.md) | 7 landing page and what `/` shows, 8 README and `backlog.md` |

## Global Constraints

- One branch (`feat/frontend-pass`), one pull request, one commit per build step, 8 in total. Tasks inside a step stage their files, and the last task of the step commits. A reviewer of a single task reads `git diff --cached`.
- No `Co-Authored-By` and no AI attribution in commits or the pull request. Nothing merges before Henry's review.
- I look at each finished screen before the next build step starts (steps 3 to 7).
- "Every commit passes the tests and has no control that does nothing."
- No new API endpoints, no database changes, no C# behavior changes, no new packages and no `package.json`.
- Must not change: "the Done strip per list, `confirm()` before deleting a list, a board or a label, undo for deleted cards and checklist items, the two settings, and the screens behind emailed links."
- User text always goes through `escapeHtml` or is set with `textContent`.
- "Every button, input and select is at least 44 px high. Controls on one row share one height and one bottom edge."
- The page never scrolls sideways, at 320, 768, 1024, 1280, 1600 and 1920 px, in dark and light.
- Mobile-first CSS with `min-width` queries. The step to several columns is 768 px.
- Dates show as `05.01.2027`. Text is American English, with no em dashes in any string a step touches. The API field `colour`, the class `label-chip--*` and `capitaliseFirst` keep their names.
- `Wend.Api/wwwroot/design-system/` is a copy. Never edit it by hand. Its class names `.card`, `.panel`, `.field`, `.label`, `.picker`, `.tab`, `.nav` and `.hero` are taken.
- `dotnet test` runs as ONE process. Every test process drops all `wend_test_*` databases when it starts, so two at a time destroy each other. PostgreSQL must be running and `Wend.Api` must be stopped.
- Browser-check scripts live in `%LOCALAPPDATA%/Wend/frontend-pass/checks/`, never in the repo. A script reads the demo password itself and never prints it. Nobody opens that file.
- Never touch the repo's two other git worktrees.

## Review Focus

For steps 1 to 3. Each line is pinned by a check in the task named at the end.

1. Enter pressed twice on "Add card" over a slow connection: one card is added, and text typed meanwhile stays. (Task 7)
2. A save that finishes while I type in another input: the caret stays where I type. (Task 7)
3. The list is deleted in another tab while I add a card to it: the message says the list is gone, instead of "try again" forever. (Task 7)
4. A proxy or a hotel network answers `/api/auth/me` with an HTML page and status 200: the load error shows, not a blank page. (Task 5)
5. Signing out while an Undo is on its way: the sign-in screen stays, and no card title is left on it. (Task 5)

## Where this plan differs from the spec

| Spec says | Plan does | Why |
|---|---|---|
| Sync "through `sync-design-system.ps1`" | Runs `extract.mjs --force` once, then the script | The script stops: the 3.7.1 copy has no lock file. That copy equals the 3.7.1 source, so nothing is lost. |
| Full window "from 1024 px" | Full window from 768 px | Between 768 and 1023 px the 40 rem column would waste up to 380 px beside a row that scrolls. |
| Test a button drag in Firefox first, then choose | Part 2 makes the card's `<li>` draggable from the start | There is no Firefox on this machine. The spec's own fallback works either way. Firefox stays a hand check for me. |
| Nothing about a 404 on load | A missing board goes to the boards page, a missing card to its board, with a message | "Check your connection" would be wrong, and "Try again" would fail forever. |
| "When a save fails, the board reloads" | It reloads, except after a failed add or a failed save of a form with typed text | With the network off the reload fails too, and the load error would take the text with it. The spec also says the text stays. |
| Card, list and tile menus come from `menu.js` | Same, plus one new shared file, `js/add-form.js` | "Add board" follows the same rules as "Add card", so the code for it is shared. |
| Each screen sets the tab title | The auth screens use one fixed title each | Their headings change, and one contains the new email address, which should not end up in the browser history. |
| The boards page is step 6 | Its heading and the focus on it arrive in step 2 | Step 2 takes the `h1` out of the header, so the page needs its own at once. |

## What has been run, and what has not

The stress test ran the app code of all three parts together against a fake API in Chromium. Its fixes are folded in below. The new check code it brought (in `step-2.mjs`, `step-3.mjs`, `step-4.mjs` and `step-5.mjs`), the item half of the Undo fix, the 30 second limit and the question before unsaved notes are dropped have not been run.

Steps 2 and 3 were built in a throwaway copy of `wwwroot` with design system 3.15.2 and a small fake API, and run in Playwright's Chromium. The code blocks below are pasted from that copy. The copy is deleted.

- **Run:** all three Node test files (18 tests), the CI script with a right and a wrong path, and every row in the check tables of Tasks 5 and 7 that is marked "ran".
- **Not run:** the sync itself, `signIn` in the check helpers, `dotnet test`, anything against the real API, the CI workflow on GitHub, Firefox, a screen reader, 200 % text, forced colors.
- The layout was measured, but nobody has looked at it. I judge the look at the stop in Task 7.

## File map for steps 1 to 3

| File | Change | Job |
|---|---|---|
| `Wend.Api/wwwroot/design-system/**` | sync | 3.15.2 |
| `Wend.Tests/js/{arrange,text,escape}.test.js` | new | Node tests |
| `.github/workflows/ci.yml` | edit | Node steps |
| `js/board/arrange.js` | new | Where a card lands and what is said |
| `js/text.js`, `js/api.js` | edit | `formatDate`, `reloadAfterWrite` |
| `js/icons.js`, `js/menu.js`, `js/title.js`, `js/load-error.js` | new | Shared pieces |
| `js/toast.js` | rewrite | Undo and failure side by side |
| `js/add-form.js` | new | Button that opens an input in place, and drafts |
| `js/main.js` | edit | Loader, failures, titles |
| `js/{boards,board,card}/model.js` | edit | No data until loaded, marked reload errors |
| `js/boards/*`, `js/card/*`, auth and settings views | small edits | Headings, dates, failures |
| `js/board/view.js`, `js/board/controller.js` | rewrite in step 3 | The new board |
| `index.html`, `css/app.css` | edit | Wordmark, styles |

Paths that start with `js/`, `css/` or `index.html` are under `Wend.Api/wwwroot/`.

---

# Build step 1: design system sync

### Task 1: Sync the design system from 3.7.1 to 3.15.2

This brings `--control-height` and `.control-row`, which every later step uses. Nothing else goes in this commit.

**Files:**
- Modify: `Wend.Api/wwwroot/design-system/**` (by the tool only)
- Create, outside the repo: `%LOCALAPPDATA%/Wend/frontend-pass/checks/lib.mjs`, `step-1.mjs`

**Interfaces:**
- Consumes: nothing.
- Produces: tokens `--control-height` (2.75rem), `--surface-1..5`, `--z-toast`; classes `.btn`, `.input`, `.select`, `.control-row`; `icon(name, { size })` from `/design-system/components/icons.js`. Check helpers from `lib.mjs`: `openBrowser()`, `newPage(browser, { width, height, theme })`, `signIn(page)`, `audit(page)`, `check(ok, name, detail)`, `finish(browser)`, `seedBoards(page)`, `removeBoards(page)`.

- [ ] **Step 1: Write the check helpers**

`%LOCALAPPDATA%/Wend/frontend-pass/checks/lib.mjs`. The account file was never opened for this plan, so `signIn` guesses its shape. If the guess is wrong it stops with a message and prints nothing from the file. Then ask me how the password line starts.

```js
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const require = createRequire("C:/Users/Nugget/Documents/Development/GitHub/repos/workbench/scaffolds/web-react-ts/package.json");
const { chromium } = require("playwright");

export const base = "http://127.0.0.1:5174";
export const WIDTHS = [320, 768, 1024, 1280, 1600, 1920];
export const THEMES = ["dark", "light"];

let failed = 0;
export function check(ok, name, detail = "") {
  if (!ok) failed += 1;
  console.log(ok ? "ok  " : "FAIL", name, ok ? "" : JSON.stringify(detail));
}

export const openBrowser = () => chromium.launch();

export async function newPage(browser, { width = 1280, height = 800, theme = "dark" } = {}) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
  page.on("pageerror", (e) => check(false, "no page error", e.message));
  page.on("response", (r) => {
    if (r.status() >= 400 && /\.(css|js)$/.test(new URL(r.url()).pathname)) check(false, "file loads", r.url());
  });
  page.on("dialog", (d) => d.accept());
  return page;
}

// Signs in through the API. The password is never logged. Five wrong tries lock the account for
// fifteen minutes, so this throws at the first one.
export async function signIn(page) {
  const file = readFileSync(join(process.env.LOCALAPPDATA, "Wend/demo-account.txt"), "utf8");
  const password = /password\s*[:=]\s*(\S+)/i.exec(file)?.[1];
  if (!password) throw new Error("No password line found in the demo account file. Ask Malin for its format.");
  await page.goto(`${base}/login`);
  await page.locator(".auth-heading").waitFor();
  await page.locator('input[type="email"]').fill("demo@example.test");
  // Playwright's own error text holds the value it tried to type, so it must never get out.
  await page.locator('input[type="password"]').fill(password)
    .catch(() => { throw new Error("The password field could not be filled in."); });
  await page.locator('.auth-form button[type="submit"]').click();
  await page.locator("#settings-link").waitFor({ state: "visible", timeout: 5000 });
}

// sideways > 0 means the page scrolls. small: controls under 44 px.
export const audit = (page) => page.evaluate(() => {
  const controls = "button, select, input:not([type=checkbox], [type=radio]), .app-logo, .card-done-hit";
  const small = [...document.querySelectorAll(controls)]
    .filter((el) => el.checkVisibility())
    .filter((el) => el.getBoundingClientRect().height < 43.9)
    .map((el) => `${el.className || el.dataset.action} ${el.getBoundingClientRect().height}`);
  return {
    sideways: document.documentElement.scrollWidth - innerWidth,
    small: [...new Set(small)],
    h1: [...document.querySelectorAll("h1")].filter((el) => el.checkVisibility()).length,
  };
});

// Rough data, made through the API in the signed-in page. removeBoards deletes it again.
const PREFIX = "Check:";
export const seedBoards = (page) => page.evaluate(async (prefix) => {
  const post = async (path, body) => (await fetch(path, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  })).json();
  const nasty = 'x" onfocus="alert(1)';
  const empty = await post("/api/boards", { title: `${prefix} empty` });
  const rough = await post("/api/boards", { title: `${prefix} ${nasty}` });
  const lists = [];
  for (let i = 0; i < 20; i += 1) {
    lists.push(await post(`/api/boards/${rough.id}/lists`, { title: i === 1 ? nasty : `List ${i}` }));
  }
  for (const title of ["A".repeat(200), nasty, "🎉 Party"]) await post(`/api/lists/${lists[0].id}/cards`, { title });
  for (let i = 0; i < 97; i += 1) await post(`/api/lists/${lists[0].id}/cards`, { title: `Card ${i}` });
  const small = await post("/api/boards", { title: `${prefix} small` });
  const names = { "To do": ["Book the photographer", "Write the menu", "Choose fonts"], Doing: ["Draft copy"], Review: [] };
  for (const [title, cards] of Object.entries(names)) {
    const list = await post(`/api/boards/${small.id}/lists`, { title });
    for (const card of cards) await post(`/api/lists/${list.id}/cards`, { title: card });
  }
  return { empty: empty.id, rough: rough.id, small: small.id };
}, PREFIX);

export const removeBoards = (page) => page.evaluate(async (prefix) => {
  const boards = await (await fetch("/api/boards")).json();
  for (const b of boards.filter((x) => x.title.startsWith(prefix))) await fetch(`/api/boards/${b.id}`, { method: "DELETE" });
}, PREFIX);

export async function finish(browser) {
  await browser.close();
  console.log(failed ? `${failed} failed` : "all ok");
  process.exitCode = failed ? 1 : 0;
}
```

- [ ] **Step 2: Write the check for this step and run it on the old version**

`checks/step-1.mjs`:

```js
import { base, WIDTHS, THEMES, openBrowser, newPage, signIn, audit, check, finish } from "./lib.mjs";

const browser = await openBrowser();
// The sync stamps the version on the first line of this file. /VERSION itself has no extension, so the
// server would answer with the app shell.
const tokens = await (await fetch(`${base}/design-system/tokens/index.css`)).text();
check(tokens.slice(0, 300).includes("3.15.2"), "version is 3.15.2", tokens.slice(0, 80));

for (const theme of THEMES) {
  const page = await newPage(browser, { theme });
  await signIn(page);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(base);
    await page.getByRole("button", { name: "Open board: Website relaunch" }).waitFor();
    check((await audit(page)).sideways <= 0, `boards ${width} ${theme}`);
    await page.getByRole("button", { name: "Open board: Website relaunch" }).click();
    await page.locator(".card-chip").first().waitFor({ state: "attached" });
    check((await audit(page)).sideways <= 0, `board ${width} ${theme}`);
    await page.locator(".card-chip:visible").first().click();
    await page.locator(".card-heading").waitFor();
    check((await audit(page)).sideways <= 0, `card ${width} ${theme}`);
  }
  await page.close();
}
await finish(browser);
```

Start the app in its own terminal (`dotnet run --project Wend.Api`), then run `node "$LOCALAPPDATA/Wend/frontend-pass/checks/step-1.mjs"` in Git Bash.
Expected: `FAIL version is 3.15.2`, and the other lines `ok`. If a side-scroll line fails already, write it down: that is the state before the sync.

- [ ] **Step 3: Ask me before `--force`**

`./sync-design-system.ps1` alone stops with `halted-unverified` and copies nothing, because the old copy has no `extract-lock.json`. The tool wants `--force` once. The old copy was compared with the workbench commit for 3.7.1 (`51ed1e7`) and is unedited, so nothing is lost.

Ask: "The sync needs `extract.mjs --force` once. OK to run it?" **Without a yes, or if the command is blocked, stop here.** I can run it myself. Do not work around it.

- [ ] **Step 4: Sync, prune and verify**

From the repo root in Git Bash:

```bash
node C:/Users/Nugget/Documents/Development/GitHub/repos/workbench/tools/extract.mjs design-system Wend.Api/wwwroot --force
pwsh -NoProfile -File ./sync-design-system.ps1
pwsh -NoProfile -File ./sync-design-system.ps1 -Check; echo "exit $?"
cat Wend.Api/wwwroot/design-system/VERSION
git add Wend.Api/wwwroot/design-system
git diff --cached --stat | tail -1
git status --short | grep -v 'wwwroot/design-system' || echo "nothing else changed"
```

Expected: `synced v3.15.2`; the script prunes `extract-lock.json`; `exit 0`; `3.15.2`; `nothing else changed`. Stage before reading the diff, otherwise line endings make every file look changed.

- [ ] **Step 5: Run the check again**

Run: `node "$LOCALAPPDATA/Wend/frontend-pass/checks/step-1.mjs"`
Expected: every line `ok`, at 320, 768, 1024, 1280, 1600 and 1920 px in dark and light. It measures: no sideways page scroll, no failed stylesheet or script, no page error.

- [ ] **Step 6: Run the .NET tests**

Stop the app you started. Run: `dotnet test` (one process, about 3 minutes).
Expected: 318 passed, 0 failed. There are no Node tests yet.

- [ ] **Step 7: Commit**

```bash
git commit -m "Sync the design system to 3.15.2" -m "The 3.7.1 copy had no lock file, so extract.mjs needed --force once. The copy matched the 3.7.1 source, so nothing was overwritten. It brings --control-height and .control-row for the frontend pass."
```

---

# Build step 2: shared pieces

Four tasks, one commit at the end of Task 5. After this step every screen looks almost the same as before, but it has its own `h1`, a tab title and a visible error.

### Task 2: Where a card lands, dates, and the JavaScript tests in CI

**Files:**
- Create: `js/board/arrange.js`
- Modify: `js/text.js` (append), `.github/workflows/ci.yml` (between "Set up .NET" and "Restore")
- Test: `Wend.Tests/js/arrange.test.js`, `Wend.Tests/js/text.test.js`, `Wend.Tests/js/escape.test.js`

**Interfaces:**
- Consumes: `escapeHtml(s)`, `capitaliseFirst(value)`.
- Produces:
  - `formatDate(iso: string | null) => string`
  - `activeCards(list) => card[]`
  - `placeOf(lists, cardId) => { listId, index } | null` (null for a done card)
  - `stepPlace(lists, cardId, "up" | "down" | "left" | "right") => { place } | { edge: "first" | "last" | "left" | "right" } | null`
  - `withCardAt(lists, cardId, place) => lists` (a preview; positions inside are the old ones)
  - `serverPosition(lists, cardId, place) => number | null` (takes the lists as last loaded, never a preview)
  - `moveText.started(title)`, `.step(listTitle, n, total)`, `.edge(which)`, `.saved(listTitle, n, total)`, `.canceled(listTitle)`, `.failed()`

- [ ] **Step 1: Write the tests**

`Wend.Tests/js/arrange.test.js`:

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  activeCards, placeOf, stepPlace, withCardAt, serverPosition, moveText,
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

// The server's own algorithm (EfCardRepository.MoveAsync), so a test shows where the card ends up.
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
```

`Wend.Tests/js/text.test.js`:

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { formatDate, capitaliseFirst } from "../../Wend.Api/wwwroot/js/text.js";

test("formatDate turns an ISO date around", () => {
  assert.equal(formatDate("2027-01-05"), "05.01.2027");
  assert.equal(formatDate("2026-12-31"), "31.12.2026");
});

test("formatDate gives an empty string when there is no date", () => {
  for (const value of [null, undefined, "", "tomorrow", "2027-1-5"]) {
    assert.equal(formatDate(value), "");
  }
});

test("capitaliseFirst leaves a deliberate second capital alone", () => {
  assert.equal(capitaliseFirst("buy milk"), "Buy milk");
  assert.equal(capitaliseFirst("iOS crash"), "iOS crash");
});
```

`Wend.Tests/js/escape.test.js`:

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { escapeHtml } from "../../Wend.Api/wwwroot/js/escape.js";

test("escapeHtml covers the five characters, quotes included", () => {
  assert.equal(escapeHtml(`<b title="x">Tom & 'Ann'</b>`),
    "&lt;b title=&quot;x&quot;&gt;Tom &amp; &#39;Ann&#39;&lt;/b&gt;");
});

test("a name can't break out of an attribute", () => {
  assert.equal(escapeHtml(`x" onfocus="alert(1)`), "x&quot; onfocus=&quot;alert(1)");
});
```

- [ ] **Step 2: Run them to see them fail**

Run in Git Bash from the repo root: `node --test Wend.Tests/js/*.test.js`
Expected: FAIL. `arrange.test.js` can't find `arrange.js`, and `text.test.js` says there is no export named `formatDate`. `escape.test.js` passes, because it pins what is already there.

- [ ] **Step 3: Write `js/board/arrange.js`**

```js
// Where a card lands, and what is said about it. Used by the board and by the landing page.
// No imports, no DOM, no fetch.
//
// lists: [{ id, title, cards: [{ id, position, completedAt }] }], cards in position order.
// place: { listId, index }. index counts the active cards of that list with the moving card lifted
// out, so it is the number of active cards that end up in front of it.

export function activeCards(list) {
  return (list.cards ?? []).filter((card) => !card.completedAt);
}

// Where an active card is now, or null when it is gone or done.
export function placeOf(lists, cardId) {
  for (const list of lists) {
    const index = activeCards(list).findIndex((card) => card.id === cardId);
    if (index >= 0) return { listId: list.id, index };
  }
  return null;
}

// One step in a direction: { place } or, when there is nowhere to go, { edge }. null when the card
// is not on the board.
export function stepPlace(lists, cardId, direction) {
  const from = placeOf(lists, cardId);
  if (!from) return null;
  const at = lists.findIndex((list) => list.id === from.listId);

  if (direction === "up" || direction === "down") {
    const index = from.index + (direction === "up" ? -1 : 1);
    if (index < 0) return { edge: "first" };
    if (index >= activeCards(lists[at]).length) return { edge: "last" };
    return { place: { listId: from.listId, index } };
  }

  const target = lists[at + (direction === "left" ? -1 : 1)];
  if (!target) return { edge: direction };
  // Same height, or the end when that list is shorter.
  return { place: { listId: target.id, index: Math.min(from.index, activeCards(target).length) } };
}

// The lists as they look with the card at that place. For the preview only: the positions inside
// are the old ones, so never pass the result to serverPosition.
export function withCardAt(lists, cardId, place) {
  const card = lists.flatMap((list) => list.cards ?? []).find((c) => c.id === cardId);
  if (!card) return lists;
  return lists.map((list) => {
    const cards = (list.cards ?? []).filter((c) => c.id !== cardId);
    if (list.id === place.listId) {
      const before = cards.filter((c) => !c.completedAt)[place.index];
      cards.splice(before ? cards.indexOf(before) : cards.length, 0, card);
    }
    return { ...list, cards };
  });
}

// The position to send, or null when nothing changes. The server counts done cards too, and it lifts
// the moving card out before it counts. Takes the lists as last loaded.
export function serverPosition(lists, cardId, place) {
  const from = placeOf(lists, cardId);
  const target = lists.find((list) => list.id === place.listId);
  if (!from || !target) return null;
  const sameList = from.listId === place.listId;
  if (sameList && from.index === place.index) return null;

  const others = (target.cards ?? []).filter((card) => card.id !== cardId);
  const before = others.filter((card) => !card.completedAt)[place.index];
  if (!before) return others.length;
  if (!sameList) return before.position;
  const moving = target.cards.find((card) => card.id === cardId);
  return before.position - (moving.position < before.position ? 1 : 0);
}

const EDGES = {
  first: "Already first",
  last: "Already last",
  left: "No list to the left",
  right: "No list to the right",
};

// n and total count active cards only, since those are the ones on screen.
export const moveText = {
  started: (title) => `Moving ${title}. Arrow keys move it, Enter saves, Escape cancels.`,
  step: (listTitle, n, total) => `${listTitle}, ${n} of ${total}`,
  edge: (which) => EDGES[which],
  saved: (listTitle, n, total) => `Moved to ${listTitle}, ${n} of ${total}`,
  canceled: (listTitle) => `Move canceled. Back in ${listTitle}.`,
  failed: () => "Couldn't move the card. It is back where it was.",
};
```

- [ ] **Step 4: Append `formatDate` to `js/text.js`**

```js
/**
 * "2027-01-05" becomes "05.01.2027". Splits the string and never goes through Date, so no time zone
 * can shift the day. No date, or something that isn't one, gives an empty string.
 */
export function formatDate(iso) {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "");
  return parts ? `${parts[3]}.${parts[2]}.${parts[1]}` : "";
}
```

- [ ] **Step 5: Run the tests**

Run: `node --test Wend.Tests/js/*.test.js`
Expected: `tests 18`, `pass 18`, `fail 0`.

- [ ] **Step 6: Add the Node steps to `ci.yml`**

Put them right after the "Set up .NET" step and before "Restore", so a broken test shows within seconds:

```yaml
      - name: Set up Node
        uses: actions/setup-node@v7
        with:
          node-version: '26'

      # node --test passes when it finds no files, so an unmatched pattern has to fail in the shell.
      # The pattern must stay unquoted, or the shell never expands it.
      - name: Test JavaScript
        run: |
          shopt -s failglob
          node --test Wend.Tests/js/*.test.js
```

- [ ] **Step 7: Prove the script red here first**

```bash
printf 'shopt -s failglob\nnode --test Wend.Tests/js/*.test.js\n' > /tmp/js-ok.sh
printf 'shopt -s failglob\nnode --test Wend.Tests/nope/*.test.js\n' > /tmp/js-bad.sh
bash -e /tmp/js-ok.sh > /dev/null; echo "right path: $?"
bash -e /tmp/js-bad.sh; echo "wrong path: $?"
rm /tmp/js-ok.sh /tmp/js-bad.sh
```

Expected: `right path: 0`, then `no match: Wend.Tests/nope/*.test.js` and `wrong path: 1`. The proof on GitHub itself comes in Task 5, when there is a commit to push.

- [ ] **Step 8: Stage**

```bash
git add Wend.Tests/js Wend.Api/wwwroot/js/board/arrange.js Wend.Api/wwwroot/js/text.js .github/workflows/ci.yml
```

### Task 3: The "more actions" menu

No screen uses it yet. The board does in step 3, which is also where it is checked in the browser.

**Files:**
- Create: `js/icons.js`, `js/menu.js`
- Modify: `css/app.css` (append)

**Interfaces:**
- Consumes: `escapeHtml(s)`.
- Produces:
  - `wendIcon(name, size = 20) => string`, names `dots`, `arrow-left`, `arrow-up`, `arrow-down`, `arrow-right`
  - `renderMenu({ id, name, items }) => string`, items `{ action, label, data }`, falsy items skipped. `data: { cardId: 5 }` becomes `data-card-id="5"`.
  - `bindMenus(root)`: call it once per view root, before the view's own listeners. It closes the menu before an item's action runs, so no handler has to.
  - `closeMenu(root)`, `isMenuOpen() => boolean`
  - Ids: `menu-card-${id}`, `menu-list-${id}`, `menu-board-${id}`. The button is found with `[popovertarget="${id}"]`.
  - Classes: `.menu-button`, `.menu`, `.menu-list`, `.menu-item`

- [ ] **Step 1: Write `js/icons.js`**

```js
// The icons the design system does not have. Same 24-unit grid, same rules: decorative, because the
// control around the icon carries the name.
const PATHS = {
  dots: '<path stroke-width="3" d="M5 12h.01M12 12h.01M19 12h.01"/>',
  "arrow-left": '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  "arrow-up": '<path d="M12 19V5M6 11l6-6 6 6"/>',
  "arrow-down": '<path d="M12 5v14M6 13l6 6 6-6"/>',
  "arrow-right": '<path d="M5 12h14M13 6l6 6-6 6"/>',
};

export function wendIcon(name, size = 20) {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${PATHS[name] ?? ""}</svg>`;
}
```

- [ ] **Step 2: Write `js/menu.js`**

The traps it handles, all measured: a popover stays open when Tab walks out of it; the `toggle` event is queued and a quick Tab gets there first, so the code uses `beforetoggle`; clicking the button of an open menu must not close and reopen it; and a repaint of an open popover drops focus to `<body>`.

```js
import { escapeHtml } from "./escape.js";
import { wendIcon } from "./icons.js";

// One "more actions" menu for cards, lists and board tiles: a button that opens a list of ordinary
// buttons. The browser's popover does the opening, Escape, the outside click and the expanded state.
// No role="menu", because that promises arrow keys I would have to build.

// { cardId: 5 } becomes data-card-id="5".
function dataAttributes(data) {
  return Object.entries(data)
    .map(([key, value]) =>
      ` data-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}="${escapeHtml(String(value))}"`)
    .join("");
}

// items: [{ action, label, data }]. Falsy items are skipped, so a move that isn't possible can be
// written as `canMove && { ... }`.
export function renderMenu({ id, name, items }) {
  const buttons = items
    .filter(Boolean)
    .map(({ action, label, data = {} }) =>
      `<li><button type="button" class="menu-item" data-action="${action}"${dataAttributes(data)}>${escapeHtml(label)}</button></li>`)
    .join("");
  return `<button type="button" class="menu-button" popovertarget="${id}" aria-label="${escapeHtml(name)}">${wendIcon("dots")}</button>
    <div class="menu" id="${id}" popover><ul class="menu-list">${buttons}</ul></div>`;
}

export function isMenuOpen() {
  return document.querySelector(".menu:popover-open") !== null;
}

export function closeMenu(root) {
  root.querySelector(".menu:popover-open")?.hidePopover();
}

// Call once per view root, before the view adds its own listeners.
export function bindMenus(root) {
  // Close before the action runs: a repaint removes an open popover without an event and drops focus.
  root.addEventListener("click", (e) => {
    if (e.target.closest(".menu-item")) closeMenu(root);
  }, { capture: true });

  // The browser leaves a popover open when Tab walks out of it. beforetoggle does not bubble, so it is
  // caught on the way down. Not toggle: that one is queued, and a quick Tab gets there first. The
  // listener on document removes itself: a repaint closes the menu without any event, and there is no
  // hook for when the view goes away.
  root.addEventListener("beforetoggle", (e) => {
    const menu = e.target;
    if (!menu.classList.contains("menu") || e.newState !== "open") return;
    const button = root.querySelector(`[popovertarget="${menu.id}"]`);
    const listening = new AbortController();
    document.addEventListener("focusin", ({ target }) => {
      const open = menu.matches(":popover-open");
      if (open && (menu.contains(target) || target === button)) return;
      listening.abort();
      if (open) menu.hidePopover();
    }, { signal: listening.signal });
  }, { capture: true });
}
```

- [ ] **Step 3: Append the menu styles to `css/app.css`**

```css
/* ---- The "more actions" menu (js/menu.js) -------------------------------- */

.menu-button {
  flex: none;
  display: inline-grid;
  place-items: center;
  inline-size: var(--control-height);
  block-size: var(--control-height);
  border-radius: var(--radius-sm);
  color: var(--text-muted);
}
.menu-button:hover { color: var(--text); background: var(--surface-4); }

/* No display here: it would show the menu while it is closed. The margin puts back what the reset
   removes, so a browser without anchor positioning shows the menu centered. */
.menu {
  inset: 0;
  margin: auto;
  inline-size: max-content;
  min-inline-size: 11rem;
  max-inline-size: min(20rem, calc(100vw - 2rem));
  max-block-size: min(24rem, calc(100dvh - 2rem));
  overflow-y: auto;
  padding: var(--space-1);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-md);
  background: var(--elevated-bg);
  color: var(--text);
  box-shadow: var(--shadow-md);
}
/* popovertarget makes the button the anchor. When the menu fits on no side, it is centered. */
@position-try --menu-centered {
  position-area: none;
  inset: 0;
  margin: auto;
}
@supports (position-area: block-end) {
  .menu {
    inset: auto;
    margin: 0;
    position-area: block-end span-inline-start;
    position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline, --menu-centered;
  }
}
.menu-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}
.menu-item {
  inline-size: 100%;
  min-block-size: var(--control-height);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-sm);
  color: var(--text);
  text-align: start;
  overflow-wrap: anywhere;
}
.menu-item:hover { background: var(--surface-5); }
```

- [ ] **Step 4: Check the syntax and stage**

```bash
node --check Wend.Api/wwwroot/js/menu.js && node --check Wend.Api/wwwroot/js/icons.js
git add Wend.Api/wwwroot/js/menu.js Wend.Api/wwwroot/js/icons.js Wend.Api/wwwroot/css/app.css
```

Expected: no output from `node --check`.

### Task 4: One `h1` per screen, the wordmark, dates and label colors

**Files:**
- Modify: `index.html:37`, `js/auth/{login,register,forgot,reset,verify,confirm-email,account}/view.js`, `js/settings/view.js:10`, `js/card/view.js:32,37,65`, `js/board/view.js:68,106,144`, `js/boards/view.js`, `css/app.css`

**Interfaces:**
- Consumes: `formatDate(iso)` from Task 2.
- Produces: every screen has exactly one `h1[tabindex="-1"]` inside `#app`. Classes `.app-logo` and `.boards-heading`. Boards view: `focusHeading()`, and `focusOpen(id)` falls back to the heading.

- [ ] **Step 1: Change the heading levels**

In `js/settings/view.js:9`, the back button is 28 px high and becomes `<button type="button" class="btn btn-ghost back-link" data-action="back">`.

All `h2` tags in these files are screen headings, so a plain replace is safe. From the repo root in Git Bash:

```bash
cd Wend.Api/wwwroot/js
sed -i 's/<h2 /<h1 /; s/<\/h2>/<\/h1>/' auth/{login,register,forgot,reset,verify,confirm-email}/view.js auth/account/view.js settings/view.js card/view.js
sed -i 's/<h3 /<h2 /; s/<\/h3>/<\/h2>/' auth/account/view.js
sed -i 's/<h2 class="board-heading"\(.*\)<\/h2>/<h1 class="board-heading"\1<\/h1>/; s/<h3 id="list-\(.*\)<\/h3>/<h2 id="list-\1<\/h2>/' board/view.js
grep -rhoE '<h[1-6]' auth settings card board | sort | uniq -c
cd -
```

Expected: `24 <h1` and `3 <h2`, no `h3`. (Twenty auth headings, account, settings, card and board; then two account sections and the list title.)

- [ ] **Step 2: Give the boards page its heading**

In `js/boards/view.js`, `paint()`: put this line first in the `root.innerHTML` template, above `<form class="board-form"`:

```html
      <h1 class="boards-heading" tabindex="-1">Boards</h1>
```

In the `li.empty` line, the text becomes `No boards yet. Add one above.`

Add above `focusNewBoardInput`, replace `focusOpen`, and add `focusHeading` to the returned object:

```js
  function focusHeading() {
    root.querySelector(".boards-heading")?.focus();
  }

  // Send focus to a specific board's Open button (used when returning from its view).
  function focusOpen(id) {
    const open = root.querySelector(`[data-action="open"][data-id="${id}"]`);
    if (open) open.focus();
    else focusHeading(); // deleted in another tab meanwhile
  }
```

- [ ] **Step 3: Show dates the Norwegian way**

In `js/card/view.js` and `js/board/view.js`, add `import { formatDate } from "../text.js";` under the `escapeHtml` import. Then:

- `card/view.js`, the `card-meta` line: `${escapeHtml(card.dueDate)}` becomes `${formatDate(card.dueDate)}`. The date input keeps the ISO value.
- `board/view.js`, the `card-due` line: `${escapeHtml(c.dueDate)}` becomes `${formatDate(c.dueDate)}`.

- [ ] **Step 4: Turn the header's `h1` into a link**

`index.html:37`, replace `<h1>Wend</h1>` with:

```html
    <a class="app-logo" href="/">Wend</a>
```

- [ ] **Step 5: Style them**

In `css/app.css`, replace the comment "The auto end-margin takes the free space…" and the `.app-header h1` rule (89 to 95) with the block below. Delete the comment above `.app-header` too (59 to 60), which says the same about a heading that is gone.

```css
/* The auto end-margin takes the free space, so the chrome controls stay grouped at the end of the
   bar. A link and not a heading: each screen has its own h1. */
.app-logo {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-block-size: var(--control-height);
  margin-inline-end: auto;
  color: var(--text);
  font-size: var(--text-xl);
  font-weight: 700;
  text-decoration: none;
}
.app-logo::before {
  content: "";
  inline-size: 18px;
  block-size: 6px;
  border-radius: var(--radius-pill);
  background: var(--wend-gradient);
}
@media (forced-colors: active) {
  .app-logo::before { background: LinkText; forced-color-adjust: none; }
}
```

Add right after `.label-chip--slate { --chip: #aab6c6; }` (275). The dark values stay as they are:

```css
/* The colors above are made for dark backgrounds: on white they reach 2:1 at best. These reach at
   least 5.4:1 on a chip on a card. */
[data-theme="light"] .label-chip { --chip: #475569; }
[data-theme="light"] .label-chip--mint  { --chip: #095c45; }
[data-theme="light"] .label-chip--cyan  { --chip: #0a626b; }
[data-theme="light"] .label-chip--amber { --chip: #7a4f00; }
[data-theme="light"] .label-chip--rose  { --chip: #a3213d; }
[data-theme="light"] .label-chip--lilac { --chip: #5b3bb0; }
[data-theme="light"] .label-chip--slate { --chip: #475569; }
```

Append at the end of the file:

```css
/* ---- Screen headings ----------------------------------------------------- */

/* Each screen's heading is an h1, which the design system makes 40 to 60 px. These are app screens. */
.auth-heading,
.account-heading,
.boards-heading,
.card-heading,
.load-error-heading { font-size: var(--text-2xl); }
.boards-heading { margin-block-end: var(--space-4); }
.account-section-heading { font-size: var(--text-xl); }
```

- [ ] **Step 6: Look for leftovers and stage**

```bash
grep -rn 'app-header h1' Wend.Api/wwwroot/css/app.css || echo "no old header rule"
git add Wend.Api/wwwroot
```

### Task 5: Loading, failures and tab titles

**Files:**
- Create: `js/title.js`, `js/load-error.js`
- Modify: `js/toast.js` (whole file), `js/api.js` (append), `js/main.js`, `js/{boards,board,card}/model.js`, `js/boards/controller.js`, `js/card/controller.js`, `js/card/view.js`, `css/app.css`
- Create, outside the repo: `checks/step-2.mjs`

**Interfaces:**
- Consumes: the `h1` of every screen and `focusHeading()` on the boards view (Task 4).
- Produces:
  - `setTitle(name?)`: `"Boards"` gives `Boards | Wend`, nothing gives `Wend`.
  - `renderLoadError(root, onRetry)`
  - `reloadAfterWrite(load)` in `api.js`: marks a failed reload with `error.reload = true`.
  - `toast.show({ message, actionLabel, onAction, onDismissFocus, ariaLabel })`, `toast.fail(message, { onDismissFocus })`, `toast.dismissAll()`. The old `toast.dismiss()` had no callers and is gone.
  - Models: `subscribe(fn)` calls `fn` only when there is data. `create` and `createCard` answer the new id.
  - In `main.js`: `mount((root, isCurrent) => ...)`, `screenLoader(model, root, isCurrent, { onLoaded, onMissing, onSignedOut }) => { load, saveFailed }`, `reportFailure(message)`, `reportSaveFailure(error, message)`, `focusScreenHeading()`, `showHome()`, `showOverview(focusBoardId, focusHeading)`.
  - Controllers take `onSaveFailed(error, message, afterReload)`. **With** `afterReload` the screen reloads and redraws first, then `afterReload()` places focus and may return a better message. **Without** it nothing is redrawn, so typed text stays. 401 and a failed reload are handled inside.

- [ ] **Step 1: Write the check and see it fail**

`checks/step-2.mjs`:

```js
import { base, WIDTHS, THEMES, openBrowser, newPage, signIn, audit, check, finish } from "./lib.mjs";

const browser = await openBrowser();
const focused = (page) => page.evaluate(() => {
  const el = document.activeElement;
  return el.getAttribute("aria-label") || el.className || el.tagName;
});
const reply = (status, body = "", contentType = "application/json") => (route) => route.fulfill({ status, body, contentType });
const boards = (page) => page.locator(".boards-heading").waitFor();

// Signed-out screens: one h1, a title, nothing wider than the page.
for (const theme of THEMES) {
  const page = await newPage(browser, { theme });
  for (const path of ["/login", "/register", "/verify", "/forgot-password", "/reset-password", "/confirm-email-change"]) {
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(base + path);
      await page.locator("#app h1").waitFor();
      const { h1, sideways, small } = await audit(page);
      const title = await page.title();
      check(h1 === 1 && sideways <= 0 && small.length === 0 && title.endsWith(" | Wend"), `${path} ${width} ${theme}`, { h1, sideways, small, title });
    }
  }
  await page.close();
}

const page = await newPage(browser);
await signIn(page);
await boards(page);
check((await focused(page)) === "boards-heading", "signing in focuses the heading", await focused(page));
check((await page.title()) === "Boards | Wend", "boards title");

// /me: a 500, a 200 with HTML, no network. Never a blank page.
for (const [name, answer] of [["500", reply(500)], ["HTML", reply(200, "<html></html>", "text/html")], ["offline", (r) => r.abort()]]) {
  await page.route("**/api/auth/me", answer);
  await page.goto(base);
  await page.locator(".load-error").waitFor();
  check((await page.evaluate(() => document.activeElement.textContent)) === "Try again", `/me ${name}: button has focus`);
  check(await page.locator("#settings-link").isHidden(), `/me ${name}: no Settings in the header`);
  await page.unroute("**/api/auth/me");
}
await page.locator(".load-error button").click();
await boards(page);
await page.waitForTimeout(100);
check((await focused(page)) === "boards-heading", "retry lands on the heading", await focused(page));

// A failed list of boards must not say "no boards yet".
await page.route("**/api/boards", reply(500));
await page.goto(base);
await page.locator(".load-error").waitFor();
check((await page.locator(".empty").count()) === 0, "no false empty state");
check((await page.title()) === "Wend", "title is plain while nothing is loaded");
await page.unroute("**/api/boards");
await page.locator(".load-error button").click();
await boards(page);

// A board that is gone.
await page.route("**/api/boards/*", reply(404));
await page.locator("[data-action=open]").first().click();
await page.locator(".toast-danger", { hasText: "That board no longer exists." }).waitFor();
await page.waitForTimeout(200);
check((await focused(page)) === "boards-heading", "missing board: boards page", await focused(page));
await page.unroute("**/api/boards/*");

// A failed add keeps the text and shows a toast. Dismiss sends focus to the heading.
await page.route("**/api/boards", (r) => (r.request().method() === "POST" ? r.abort() : r.continue()));
await page.fill(".board-form input", "Kept text");
await page.keyboard.press("Enter");
await page.locator(".toast-danger").waitFor();
check((await page.inputValue(".board-form input")) === "Kept text", "failed add keeps the text");
await page.locator(".toast-danger .toast-dismiss").click();
check((await focused(page)) === "boards-heading", "dismiss lands on the heading", await focused(page));
await page.unroute("**/api/boards");

// An Undo toast (faked delete, so no demo card is touched) with a failure above it, then sign-out.
await page.evaluate(() => localStorage.setItem("wend.prefs", '{"alwaysShowDeleteCard":true}'));
await page.route("**/api/cards/*", (r) => (r.request().method() === "DELETE" ? reply(204)(r) : r.continue()));
await page.locator("[data-action=open]").first().click();
await page.locator("[data-action=open-card]").first().click();
await page.locator(".card-delete").click();
await page.locator(".toast-info").waitFor();
await page.route("**/api/cards/*/restore", async (r) => {
  await new Promise((done) => setTimeout(done, 600));
  await reply(204)(r);
});
await page.route("**/api/boards", (r) => (r.request().method() === "POST" ? r.abort() : r.continue()));
await page.locator("[data-action=back]").click();
await page.fill(".board-form input", "x");
await page.keyboard.press("Enter");
await page.locator(".toast-danger").waitFor();
const order = await page.locator(".toast").evaluateAll((all) => all.map((el) => el.getAttribute("aria-label")));
check(order.join() === "Error,Deleted card", "failure sits above Undo", order);
await page.locator(".toast-action").click();
await page.locator("#logout-link").click();
await page.locator(".auth-heading").waitFor();
await page.waitForTimeout(900);
check((await page.title()) === "Sign in | Wend" && (await page.locator(".toast").count()) === 0
  && (await page.locator("#status").textContent()) === "You're signed out.",
  "sign-out wins over a late Undo", await page.title());
await page.close();

// Settings and Account: same measure, signed in.
const inside = await newPage(browser);
await signIn(inside);
for (const name of ["Settings", "Account"]) {
  if (name === "Settings") await inside.locator("#settings-link").click();
  else await inside.locator("[data-action=account]").click();
  await inside.waitForFunction((t) => document.title === `${t} | Wend`, name);
  for (const width of WIDTHS) {
    await inside.setViewportSize({ width, height: 800 });
    const { h1, sideways, small } = await audit(inside);
    check(h1 === 1 && sideways <= 0 && small.length === 0, `${name} ${width}`, { h1, sideways, small });
  }
}
await inside.close();

// Undo and signing out. Deletes are faked, so no demo card is touched.
const undo = await newPage(browser);
await signIn(undo);
await boards(undo);
await undo.evaluate(() => localStorage.setItem("wend.prefs", '{"alwaysShowDeleteCard":true}'));
const said = () => undo.locator("#status").textContent();
let deleteDelay = 0;
await undo.route("**/api/cards/*", async (r) => {
  if (r.request().method() !== "DELETE") return r.continue();
  await new Promise((done) => setTimeout(done, deleteDelay));
  await reply(204)(r);
});
await undo.locator("[data-action=open]").first().click();
const openCard = () => undo.locator("[data-action=open-card]").first().click();
const pressDelete = async () => { await openCard(); await undo.getByRole("button", { name: "Delete card" }).click(); };

// A failed Undo offers Undo again. A press that works leaves the full 12 seconds to the next toast.
await undo.route("**/api/cards/*/restore", (r) => r.abort());
await pressDelete();
await undo.locator(".toast-action").click();
await undo.locator(".toast-danger").waitFor();
check((await undo.locator(".toast-action").count()) === 1 && (await focused(undo)).includes("toast-action"), "failed Undo: Undo is back, with focus", await focused(undo));
await undo.unroute("**/api/cards/*/restore");
await undo.route("**/api/cards/*/restore", reply(204));
await undo.locator(".toast-action").focus();
await undo.keyboard.press("Enter");
await undo.waitForTimeout(8000);
await pressDelete();
await undo.locator(".toast-info").waitFor();
await undo.waitForTimeout(6000);
check((await undo.locator(".toast-info").count()) === 1, "the next Undo keeps its full time");

// The wordmark keeps the Undo toast.
await undo.locator(".app-logo").click();
await boards(undo);
check((await undo.locator(".toast-info").count()) === 1 && (await focused(undo)) === "boards-heading", "Wend: boards, and Undo is still there", await focused(undo));

// A sign-out that never arrives, then one with a delete still on its way.
await undo.route("**/api/auth/logout", (r) => r.abort());
await undo.locator("#logout-link").click();
await undo.locator(".toast-danger", { hasText: "Couldn't sign you out" }).waitFor();
check(await undo.locator(".boards-heading").isVisible(), "failed sign-out: still on the boards");
await undo.unroute("**/api/auth/logout");
await undo.locator("[data-action=open]").first().click();
deleteDelay = 600;
await pressDelete();
await undo.locator("#logout-link").click();
await undo.locator(".auth-heading").waitFor();
await undo.waitForTimeout(900);
check((await undo.title()) === "Sign in | Wend" && (await undo.locator(".toast").count()) === 0 && (await said()) === "You're signed out.",
  "sign-out wins over a late delete", await said());
await undo.close();

// An expired session on a save.
const late = await newPage(browser);
await signIn(late);
await boards(late);
await late.route("**/api/boards/*", (r) => (r.request().method() === "PUT" ? reply(401)(r) : r.continue()));
await late.locator("[data-action=rename]").first().click();
await late.keyboard.press("Enter");
await late.locator(".auth-heading").waitFor();
check((await late.title()) === "Sign in | Wend", "401 on a save goes to sign-in");
await late.close();

// Label contrast, read from the running board. Every pair must reach 4.5.
for (const theme of THEMES) {
  const board = await newPage(browser, { theme });
  await signIn(board);
  await board.getByRole("button", { name: "Open board: Website relaunch" }).click();
  await board.locator(".label-chip").first().waitFor();
  const ratios = await board.evaluate(() => {
    const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const paint = (colors) => {
      canvas.clearRect(0, 0, 1, 1);
      for (const color of colors) { canvas.fillStyle = color; canvas.fillRect(0, 0, 1, 1); }
      const light = [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * light[0] + 0.7152 * light[1] + 0.0722 * light[2];
    };
    return [...document.querySelectorAll(".label-chip")].map((chip) => {
      const behind = [];
      for (let el = chip; el; el = el.parentElement) behind.unshift(getComputedStyle(el).backgroundColor);
      const [a, b] = [paint(behind), paint([...behind, getComputedStyle(chip).color])];
      return [chip.className, Number(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(2))];
    });
  });
  check(ratios.every(([, ratio]) => ratio >= 4.5), `label contrast ${theme}`, ratios);
  await board.close();
}
await finish(browser);
```

Run it with the app started. Expected: it stops at the first `.load-error`, because today that case is a blank page.

- [ ] **Step 2: Write the two small modules**

`js/title.js`:

```js
// The tab title. No name gives plain "Wend", for a screen that has not loaded yet.
export function setTitle(name) {
  document.title = name ? `${name} | Wend` : "Wend";
}
```

`js/load-error.js`:

```js
// The one panel every screen shows when it can't load. Focus goes to the button, and the button is
// described by both lines, so a screen reader reads the whole message once.
export function renderLoadError(root, onRetry) {
  root.innerHTML = `
    <div class="load-error">
      <h1 class="load-error-heading" id="load-error-heading" tabindex="-1">Wend didn't load.</h1>
      <p id="load-error-text">Check your connection, then try again.</p>
      <button type="button" class="btn btn-primary"
        aria-describedby="load-error-heading load-error-text">Try again</button>
    </div>`;
  const button = root.querySelector("button");
  button.addEventListener("click", () => {
    // aria-disabled and not disabled: a disabled button would drop focus while the answer is on its way.
    if (button.getAttribute("aria-disabled") === "true") return;
    button.setAttribute("aria-disabled", "true");
    onRetry();
  });
  button.focus();
}
```

- [ ] **Step 3: Give the toast a slot for failures**

Replace the whole of `js/toast.js`:

```js
// Two toasts at most, in the shell's #toast-region: one with an action (Undo) and one for a failure.
// Each has its own slot, so a failure never replaces a running Undo, which is the only way to get a
// deleted card back. A toast dismisses itself after a timeout that PAUSES while the pointer is over it
// or keyboard focus is inside it, so it can't vanish before a keyboard or screen-reader user reaches
// it. No business logic: the caller supplies the message and the callbacks.
const TIMEOUT_MS = 12000; // long enough for a keyboard / screen-reader user to reach Undo

export function createToast(region) {
  const open = { action: null, failure: null };

  function dismiss(slot) {
    const toast = open[slot];
    if (!toast) return;
    clearTimeout(toast.timerId);
    open[slot] = null; // first: removing a focused toast fires focusout, and resume() would start a new timer
    toast.el.remove();
  }

  function startTimer(slot, toast, ms) {
    toast.startedAt = Date.now();
    toast.remaining = ms;
    toast.timerId = setTimeout(() => dismiss(slot), ms);
  }

  function button(className, text, onClick) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = className;
    el.textContent = text;
    el.addEventListener("click", onClick);
    return el;
  }

  function build(slot, { variant, ariaLabel, message, action, onDismissFocus }) {
    const el = document.createElement("div");
    el.className = `toast toast-${variant}`;
    el.setAttribute("role", "group");
    el.setAttribute("aria-label", ariaLabel);

    const text = document.createElement("span");
    text.className = "toast-message";
    text.textContent = message; // user title goes in as text, never as HTML

    const close = button("toast-dismiss", "×", () => { dismiss(slot); onDismissFocus?.(); });
    close.setAttribute("aria-label", "Dismiss");

    el.append(text, ...(action ? [action] : []), close);

    const toast = { el, close, remaining: TIMEOUT_MS, startedAt: 0, timerId: null };
    const pause = () => {
      if (!toast.timerId) return;
      clearTimeout(toast.timerId);
      toast.timerId = null;
      toast.remaining -= Date.now() - toast.startedAt; // bank the elapsed time
    };
    const resume = () => {
      if (toast.timerId || open[slot] !== toast) return;
      startTimer(slot, toast, Math.max(toast.remaining, 0));
    };
    el.addEventListener("mouseenter", pause);
    el.addEventListener("mouseleave", resume);
    el.addEventListener("focusin", pause);
    el.addEventListener("focusout", (e) => { if (!el.contains(e.relatedTarget)) resume(); });

    startTimer(slot, toast, TIMEOUT_MS);
    return toast;
  }

  // The Undo toast. A new one replaces the one before it.
  function show({ message, actionLabel, onAction, onDismissFocus, ariaLabel = "Deleted card" }) {
    dismiss("action");
    const action = button("toast-action", actionLabel, () => { dismiss("action"); onAction?.(); });
    const toast = build("action", { variant: "info", ariaLabel, message, action, onDismissFocus });
    open.action = toast;
    region.append(toast.el);
  }

  // The failure toast. Goes first in the region, so it sits above a running Undo.
  function fail(message, { onDismissFocus } = {}) {
    const hadFocus = open.failure?.el.contains(document.activeElement);
    dismiss("failure");
    const toast = build("failure", { variant: "danger", ariaLabel: "Error", message, onDismissFocus });
    open.failure = toast;
    region.prepend(toast.el);
    if (hadFocus) toast.close.focus();
  }

  function dismissAll() {
    dismiss("action");
    dismiss("failure");
  }

  return { show, fail, dismissAll };
}
```

- [ ] **Step 4: Append to `js/api.js`**

```js
// Reloads after a saved write. A failed reload is marked, because the write itself went through: the
// screen then shows the load error instead of saying the save failed.
export async function reloadAfterWrite(load) {
  try {
    await load();
  } catch (error) {
    error.reload = true;
    throw error;
  }
}
```

In `api()` itself, one line above `...options,`, so `/me` can keep its own 10 seconds:

```js
    signal: AbortSignal.timeout(30_000), // no answer counts as a failure, or one hung save blocks every move
```

- [ ] **Step 5: Let the models hold nothing until they have loaded**

In all three models, import both functions (`import { api, reloadAfterWrite } from "../api.js";`) and replace every `await this.load();` with:

```js
await reloadAfterWrite(() => this.load());
```

There are 7 in `board/model.js`, 3 in `boards/model.js` and 12 in `card/model.js`. Then:

| File | From | To |
|---|---|---|
| `board/model.js` | `let board = { id: boardId, title: "", lists: [] };` | `let board = null; // null until the first load, so an empty board is never shown by mistake` |
| `board/model.js`, `subscribe` | `fn(board);` | `if (board) fn(board);` |
| `boards/model.js` | `let boards = [];` | `let boards = null; // null until the first load, so "no boards yet" is never shown by mistake` |
| `boards/model.js`, `subscribe` | `fn(boards);` | `if (boards) fn(boards);` |
| `card/model.js` | `let card = { id: cardId, ... };` (line 7) | `let card = null; // null until the first load, so an empty card is never shown` |
| `card/model.js`, `subscribe` | `fn(card, palette);` | `if (card) fn(card, palette);` |

Only the line inside `subscribe` changes, never the one in `notify`. The create methods answer the new id. In `board/model.js`:

```js
        async create(title) {
            const list = await api(`/api/boards/${boardId}/lists`, { method: "POST", body: JSON.stringify({ title: capitaliseFirst(title) }) });
            await reloadAfterWrite(() => this.load());
            return list.id;
        },
```

```js
        async createCard(listId, title) {
            const card = await api(`/api/lists/${listId}/cards`, { method: "POST", body: JSON.stringify({ title: capitaliseFirst(title) }) });
            await reloadAfterWrite(() => this.load());
            return card.id;
        },
```

In `boards/model.js`:

```js
    async create(title) {
      const board = await api("/api/boards", { method: "POST", body: JSON.stringify({ title: capitaliseFirst(title) }) });
      await reloadAfterWrite(() => this.load());
      return board.id;
    },
```

Every save reloads, so two loads can run at once, and an older answer must never paint over a newer one. In all three models, add `let newest = null; // the load that counts, when several are on their way` beside the state above, and replace `load()`. An older load waits for the newest one, because `moveCard` reads the lists right after it. In `board/model.js`:

```js
        load() {
            const mine = (async () => {
                try {
                    const next = await api(`/api/boards/${boardId}`);
                    if (newest !== mine) return newest;
                    board = next;
                } catch (error) {
                    if (newest !== mine) return newest;
                    throw error;
                }
                notify();
            })();
            newest = mine;
            return mine;
        },
```

In `boards/model.js`:

```js
    load() {
      const mine = (async () => {
        try {
          const next = await api("/api/boards");
          if (newest !== mine) return newest;
          boards = next;
        } catch (error) {
          if (newest !== mine) return newest;
          throw error;
        }
        notify();
      })();
      newest = mine;
      return mine;
    },
```

In `card/model.js`, which also makes sure a card is never shown with the labels of a failed second request:

```js
    load() {
      const mine = (async () => {
        try {
          const nextCard = await api(`/api/cards/${cardId}`);
          const nextPalette = await api(`/api/boards/${nextCard.boardId}/labels`);
          if (newest !== mine) return newest;
          card = nextCard;
          palette = nextPalette;
        } catch (error) {
          if (newest !== mine) return newest;
          throw error;
        }
        notify();
      })();
      newest = mine;
      return mine;
    },
```

- [ ] **Step 6: Rewrite the top half of `js/main.js`**

Add under the `createToast` import:

```js
import { setTitle } from "./title.js";
import { renderLoadError } from "./load-error.js";
```

Replace everything from `const announce = createAnnouncer(...)` down to the line above `function showSettings()` with:

```js
const announce = createAnnouncer(document.getElementById("status"));
const toast = createToast(document.getElementById("toast-region"));
const app = document.getElementById("app");

const SESSION_EXPIRED = "Your session expired. Please sign in again.";
const ME_TIMEOUT_MS = 10_000;

// Every screen has one h1 that takes focus, so this is a safe place when a toast is dismissed.
function focusScreenHeading() {
  app.querySelector("h1")?.focus();
}

// A failure is both heard and seen.
function reportFailure(message) {
  announce(message);
  toast.fail(message, { onDismissFocus: focusScreenHeading });
}

// 401 means the session ended, so "please try again" could never work.
function reportSaveFailure(error, message) {
  if (error?.status === 401) showLogin(SESSION_EXPIRED);
  else reportFailure(message);
}

// Each navigation mounts its module on a FRESH root element. The previous module's delegated
// listeners are discarded with the old element: no cross-talk, no leaks. isCurrent() turns false
// once another screen is mounted, so a late answer can't replace the screen the user is on.
let screen = 0;
function mount(build) {
  const mine = ++screen;
  setTitle(); // plain "Wend" until the new screen knows its name
  app.replaceChildren();
  const root = document.createElement("div");
  app.append(root);
  build(root, () => mine === screen);
}

// Loads a screen's model and handles everything that can go wrong around it.
//   onLoaded(isRetry)  the data is on screen: place focus
//   onMissing()        404: what the screen shows is gone
//   onSignedOut()      401 on a load; the sign-in form when left out
// Returns load() and saveFailed(error, message, afterReload), which the controller gets as
// onSaveFailed. With afterReload the screen reloads first, so it shows what the server has, and then
// afterReload() puts focus back. It may return a better message. Without it nothing is redrawn, so
// typed text stays.
function screenLoader(model, root, isCurrent, { onLoaded, onMissing, onSignedOut } = {}) {
  async function load(isRetry = false) {
    try {
      await model.load();
    } catch (error) {
      loadFailed(error);
      return;
    }
    if (!isCurrent()) return;
    onLoaded?.(isRetry);
    // The "Try again" button is gone by now. Don't leave focus on <body>.
    if (isRetry && document.activeElement === document.body) focusScreenHeading();
  }

  function loadFailed(error) {
    if (!isCurrent()) return;
    if (error?.status === 401) return onSignedOut ? onSignedOut() : showLogin(SESSION_EXPIRED);
    if (error?.status === 404 && onMissing) return onMissing();
    setTitle();
    renderLoadError(root, () => load(true));
  }

  async function saveFailed(error, message, afterReload) {
    if (!isCurrent()) {
      // The user moved on. The screen they are on finds out about a 401 by itself.
      // A failed reload is no news there either: the save itself went through.
      if (error?.status !== 401 && !error?.reload) reportFailure(message);
      return;
    }
    if (error?.reload) return loadFailed(error); // the write was saved, the reload was not
    // Something is gone. If it is this screen's own card or board, leave the screen and say so.
    if (error?.status === 404 && !afterReload) {
      const reloadError = await model.load().then(() => null, (e) => e);
      if (reloadError?.status === 404) return loadFailed(reloadError);
    }
    if (error?.status === 401 || !afterReload) return reportSaveFailure(error, message);
    try {
      await model.load();
    } catch (reloadError) {
      return loadFailed(reloadError);
    }
    reportFailure((isCurrent() && afterReload()) || message);
  }

  return { load, saveFailed };
}

function showOverview(focusBoardId, focusHeading = false) {
  mount((root, isCurrent) => {
    const model = createBoardsModel();
    const view = createBoardsView(root);
    const loader = screenLoader(model, root, isCurrent, {
      // After (re)load, return focus to the board we came back from, but not on first paint.
      onLoaded: () => {
        if (focusBoardId) view.focusOpen(focusBoardId);
        else if (focusHeading) view.focusHeading();
      },
    });
    createBoardsController(model, view, announce, { onOpen: showBoard, onSaveFailed: loader.saveFailed });
    model.subscribe(() => { if (isCurrent()) setTitle("Boards"); });
    loader.load();
  });
}

function showBoard(boardId, focusCardId) {
  mount((root, isCurrent) => {
    const model = createBoardModel(boardId);
    const view = createBoardView(root);
    const loader = screenLoader(model, root, isCurrent, {
      onLoaded: () => {
        if (focusCardId) view.focusCard(focusCardId);
        else view.focusHeading();
      },
      onMissing: () => {
        showOverview(null, true);
        reportFailure("That board no longer exists.");
      },
    });
    createBoardController(model, view, announce, {
      onBack: () => showOverview(boardId),
      onOpenCard: (cardId) => showCard(cardId, boardId),
      onSaveFailed: loader.saveFailed,
    });
    model.subscribe((board) => { if (isCurrent()) setTitle(board.title); });
    loader.load();
  });
}

function showCard(cardId, boardId, focusItemId) {
  mount((root, isCurrent) => {
    const model = createCardModel(cardId);
    const view = createCardView(root);
    const loader = screenLoader(model, root, isCurrent, {
      onLoaded: () => {
        if (focusItemId) view.focusItem(focusItemId);
        else view.focusHeading();
      },
      onMissing: () => {
        showBoard(boardId);
        reportFailure("That card no longer exists.");
      },
    });
    createCardController(model, view, announce, {
      onBack: () => showBoard(boardId, cardId), // return → focus the card we opened
      onDeleted: (deletedId, title) => {
        if (signedOut()) return; // the title must not show on the sign-in screen
        if (isCurrent()) showBoard(boardId); // card is gone → back to the board, focus the heading
        offerUndo(deletedId, title, boardId);
        announce(`Deleted: ${title}. Undo available.`);
      },
      onItemDeleted: (itemId, text) => {
        if (signedOut()) return;
        offerItemUndo(itemId, text, cardId, boardId);
        announce(`Deleted: ${text}. Undo available.`);
      },
      onSaveFailed: loader.saveFailed,
    });
    model.subscribe((card) => { if (isCurrent()) setTitle(card.title); });
    loader.load();
  });
}

// The toast is the only way back, so a failed Undo offers it again.
function offerUndo(cardId, title, boardId) {
  toast.show({
    message: `Deleted: ${title}`,
    actionLabel: "Undo",
    onAction: () => undoDelete(cardId, title, boardId),
    onDismissFocus: focusScreenHeading,
  });
}

function offerItemUndo(itemId, text, cardId, boardId) {
  toast.show({
    message: `Deleted: ${text}`,
    actionLabel: "Undo",
    onAction: () => undoItemDelete(itemId, text, cardId, boardId),
    onDismissFocus: () => {
      const input = document.querySelector(".item-form input");
      if (input) input.focus();
      else focusScreenHeading();
    },
    ariaLabel: "Deleted checklist item",
  });
}

// what: "card" or "item". offerAgain shows the Undo toast once more, because pressing Undo closed it.
function undoFailed(error, what, offerAgain) {
  if (signedOut()) return;
  const gone = error?.status === 404;
  if (!gone && error?.status !== 401) {
    offerAgain();
    if (document.activeElement === document.body) document.querySelector(".toast-action").focus();
  }
  reportSaveFailure(error, gone
    ? `Couldn't restore the ${what}. It no longer exists.`
    : `Couldn't restore the ${what}. Please try again.`);
}

async function undoDelete(cardId, title, boardId) {
  const startedOn = screen;
  try {
    await api(`/api/cards/${cardId}/restore`, { method: "POST" });
    if (signedOut()) return;
    announce(`Restored: ${title}.`);
    if (screen === startedOn) showBoard(boardId, cardId); // re-mount the board and focus the restored card
  } catch (error) {
    // Signed out or moved on while it was on its way: a 401 is no news there.
    if (screen !== startedOn && error?.status === 401) return;
    undoFailed(error, "card", () => offerUndo(cardId, title, boardId));
  }
}

// The toast outlives navigation, so undo RE-MOUNTS the task view from wherever we are
// (mirrors undoDelete's navigate-on-undo) and focuses the restored item. focusItem opens
// the Done strip first if the item came back checked.
async function undoItemDelete(itemId, text, cardId, boardId) {
  const startedOn = screen;
  try {
    await api(`/api/checklist-items/${itemId}/restore`, { method: "POST" });
    if (signedOut()) return;
    announce(`Restored: ${text}.`);
    if (screen === startedOn) showCard(cardId, boardId, itemId);
  } catch (error) {
    // Signed out or moved on while it was on its way: a 401 is no news there.
    if (screen !== startedOn && error?.status === 401) return;
    undoFailed(error, "item", () => offerItemUndo(itemId, text, cardId, boardId));
  }
}
```

- [ ] **Step 7: Edit the rest of `js/main.js`**

Replace everything from the comment `// The server renders the SPA shell for every non-API path` to the end of the file with:

```js
// The gate: one call decides between the app and the login screen. /me answering 401 here is an
// ordinary expected outcome, not an error to report. Until it answers, only the header shows. No
// answer in ten seconds counts as a failed load.
function showHome() {
  mount((root, isCurrent) => {
    const me = { load: () => api("/api/auth/me", { signal: AbortSignal.timeout(ME_TIMEOUT_MS) }) };
    screenLoader(me, root, isCurrent, {
      onLoaded: (isRetry) => {
        showAppChrome();
        showOverview(null, isRetry); // first paint: no forced focus, the skip link is available
      },
      onSignedOut: () => showLogin(),
    }).load();
  });
}

// The server renders the SPA shell for every non-API path, so the client owns routing. Auth screens
// are reached by URL because an emailed link has to land somewhere, and because /login has to be
// linkable from the register and verify screens.
function boot() {
  switch (location.pathname) {
    case "/register": showRegister(); return;
    case "/verify": showVerify(); return;
    case "/login": showLogin(); return;
    case "/forgot-password": showForgot(); return;
    case "/reset-password": showReset(); return;
    case "/confirm-email-change": showConfirmEmailChange(); return;
  }
  showHome();
}

boot();
```

Part 3 changes only `onSignedOut` here, to show the landing page.

Add above `hideAppChrome`:

```js
// The header has "Sign out" only while someone is signed in.
const signedOut = () => document.getElementById("logout-link").hidden;
```

In `signOut()`, replace `} catch {`, its comment and its closing brace. Today it says "You're signed out." when the request never got there, and a refresh shows the boards again:

```js
  } catch (error) {
    // 401: the session was already gone, which is where we were heading. Anything else means it may
    // still be open, so don't claim otherwise.
    if (error?.status !== 401) {
      reportFailure("Couldn't sign you out. Check your connection, then try again.");
      return;
    }
  }
```

Under the listener for `settings-link`:

```js
// Inside the app the wordmark goes to the boards without a page load, which would take a running Undo
// with it. Signed out, it is an ordinary link.
document.querySelector(".app-logo").addEventListener("click", (e) => {
  if (signedOut() || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  showOverview(null, true);
});
```

`showSettings`: add `setTitle("Settings");` above `view.focusHeading();`.

`showAccount` (keep its comment):

```js
function showAccount() {
  mount((root, isCurrent) => {
    const model = createAccountModel();
    const view = createAccountView(root);
    createAccountController(model, view, announce, { onBack: showSettings });
    model.subscribe(() => { if (isCurrent()) setTitle("Account"); });
    screenLoader(model, root, isCurrent).load();
  });
}
```

`showLogin`, from the top down to the `createLoginView` line. In its `onSignedIn`, keep `showOverview(null, true);` and drop the comment behind it: it now focuses the heading.

```js
function showLogin(reason) {
  hideAppChrome();
  toast.dismissAll(); // a card title in an Undo toast must not stay behind on a shared computer
  mount((root) => {
    setTitle("Sign in");
    const model = createLoginModel();
    const view = createLoginView(root);
```

In the other auth screens, add one line first inside `mount((root) => {`:

| Function | Line |
|---|---|
| `showReset` | `setTitle("Set a new password");` |
| `showForgot` | `setTitle("Reset your password");` |
| `showRegister` | `setTitle("Create your account");` |
| `showVerify` | `setTitle("Confirm your address");` |
| `showConfirmEmailChange` | `setTitle("Confirm your new address");` |

In `showReset`, the text in `onDone` becomes `Your password has been changed. Please sign in.`

- [ ] **Step 8: Route every failed save on the boards and card screens through `onSaveFailed`**

`js/boards/controller.js`: the options become `{ onOpen, onSaveFailed } = {}`. `js/card/controller.js`: they become `{ onBack, onDeleted, onItemDeleted, onSaveFailed } = {}`. Add this line to the header comment of both:

```js
// onSaveFailed(error, message, afterReload) is main.js's screenLoader().saveFailed.
```

Every `catch {` becomes `catch (error) {`, and the `announce(...)` in it becomes `await onSaveFailed(error, message, afterReload);`. A dash means leave the third argument out, so typed text stays.

| Handler | Message | `afterReload` |
|---|---|---|
| boards `create` | `"Couldn't add the board. Please try again."` | - |
| boards `rename` | `"Couldn't rename the board. Please try again."` | `() => view.focusRenameTrigger(id)` |
| boards `delete` | `"Couldn't delete the board. Please try again."` | `() => view.focusOpen(id)` |
| card `moveItem` | `"Couldn't move the item. Please try again."` | `() => view.focusItem(id)` |
| card `save` | `"Couldn't save the card. Please try again."` | - |
| card `delete` | `"Couldn't delete the card. Please try again."` | - |
| card `toggleDone` | `"Couldn't update the card. Please try again."` | `view.focusDoneToggle` |
| card `addItem` | `"Couldn't add the item. Please try again."` | - |
| card `toggleItem` | `"Couldn't update the item. Please try again."` | `() => view.focusItem(id)` |
| card `renameItem` | `"Couldn't rename the item. Please try again."` | `() => view.focusRenameTrigger(id)` |
| card `saveTitle` | `"Couldn't rename the card. Please try again."` | `view.focusTitleTrigger` |
| card `deleteItem` | `"Couldn't delete the item. Please try again."` | `() => view.focusItem(id)` |
| card `attachLabel` | `"Couldn't add the label. Please try again."` | `() => view.focusToggle(id)` |
| card `detachLabel` | `"Couldn't remove the label. Please try again."` | `() => view.focusToggle(id)` |
| card `createLabel` | `"Couldn't create the label. Please try again."` | - |
| card `editLabel` | `"Couldn't update the label. Please try again."` | - |
| card `deleteLabel` | `"Couldn't delete the label. Please try again."` | `view.focusPicker` |

In card `createLabel` and `editLabel`, add `return true;` after the `announce` in the `try`. In `toggleItem`, the announced text loses its dash: `` `${checked ? "Checked" : "Un-checked"}: ${text}, ${doneCount} of ${items.length} done.` ``

In `js/card/view.js`, the submit handler for `add-label` and `save-label` called `toList()` even after a failure. That would now paint over the load error. Replace the three lines in its `try` with:

```js
          const saved = action === "add-label"
            ? await h.createLabel(name, colour)
            : await h.editLabel(Number(f.dataset.labelId), name, colour);
          if (saved) toList(); // on a failure the form keeps its text, or the load error is showing
```

`js/board/controller.js` gets the same treatment in step 3, where the whole file is replaced. Until then `main.js` hands it an `onSaveFailed` it does not read, and it announces failures as it does today.

- [ ] **Step 9: Style the panel and the toasts**

In `css/app.css`, replace the "Undo toast" block (comment and five rules, 329 to 334) with:

```css
/* ---- Toasts (the design-system .toast-region / .toast component) ---- */
/* The region sits before #app in the page, so a positioned part of a screen would cover it. */
.toast-region { z-index: var(--z-toast); }
.toast { align-items: center; }
.toast-message { flex: 1; min-inline-size: 0; overflow-wrap: anywhere; }
.toast-action,
.toast-dismiss { min-block-size: var(--control-height); }
.toast-dismiss { min-inline-size: var(--control-height); }
```

Append:

```css
/* ---- Load error ---------------------------------------------------------- */

.load-error {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-4);
  padding-block: var(--space-6);
}
```

- [ ] **Step 10: Run the tests and the browser check**

```bash
for f in $(find Wend.Api/wwwroot/js -name '*.js'); do node --check "$f" || echo "BAD $f"; done
node --test Wend.Tests/js/*.test.js
node "$LOCALAPPDATA/Wend/frontend-pass/checks/step-2.mjs"
```

Expected: no `BAD` line, `pass 18`, and the check ends with `all ok`. What it covers:

| Checked | Expected | Ran on the copy |
|---|---|---|
| Six signed-out screens at 6 widths, dark and light | one `h1`, a title, no sideways scroll | ran |
| `/me` answers 500, HTML with 200, or nothing | load error, focus on "Try again", no Settings | ran |
| Try again after the network is back | boards page, focus on the heading | ran |
| `/api/boards` answers 500 | load error, never "No boards yet" | ran |
| Board answers 404 | boards page with "That board no longer exists." | ran |
| Failed add of a board | text stays, toast shown, dismiss focuses the heading | ran |
| Failure while Undo shows | both toasts, failure on top | ran |
| Sign-out while Undo is on its way | sign-in screen stays, no toasts | ran |
| 401 on a rename | sign-in screen | ran |
| Label contrast on the board | at least 4.5 in both themes (on the copy: light from 5.66, dark from 7.52) | ran |

By hand, 5 minutes: open Settings, Account and one card, in both themes. Every screen loads and looks like before, except for the wordmark in the header. Check `/me` over 10 seconds once, with the server process paused or the request held in the browser's tools: the load error shows.

- [ ] **Step 11: Run the .NET tests**

Stop the app. Run: `dotnet test`
Expected: 318 passed, 0 failed.

- [ ] **Step 12: Commit**

```bash
git add Wend.Api/wwwroot Wend.Tests/js .github/workflows/ci.yml
git commit -m "Add the shared pieces for the frontend pass" -m "A menu, arrange.js, dates as 05.01.2027, one h1 and a tab title per screen, readable labels in light mode, a visible load error, and failure toasts that never replace an Undo. An expired session on a save on the boards and card screens now goes to sign-in. The JavaScript tests run in CI with Node 26."
```

- [ ] **Step 13: Prove the CI step red twice on GitHub**

This uses a throwaway branch, so the real branch keeps one commit per step. `ci.yml` has `workflow_dispatch`, so no pull request is needed.

```bash
git push -u origin feat/frontend-pass
git switch -c ci/prove-js-step
sed -i 's/"05.01.2027"/"05.01.2028"/' Wend.Tests/js/text.test.js
git commit -am "Break a JavaScript test on purpose"
git push -u origin ci/prove-js-step
gh workflow run ci.yml --ref ci/prove-js-step
```

Wait for it with `gh run list --branch ci/prove-js-step` and `gh run watch <id>`. Expected: red at "Test JavaScript", with the `formatDate` test named.

```bash
git revert --no-edit HEAD
sed -i 's#Wend.Tests/js/\*.test.js#Wend.Tests/nope/*.test.js#' .github/workflows/ci.yml
git commit -am "Point the JavaScript step at a missing folder on purpose"
git push
gh workflow run ci.yml --ref ci/prove-js-step
```

Expected: red at "Test JavaScript", with `no match`. Then clean up, and note both run links for the pull request:

```bash
git switch feat/frontend-pass
git branch -D ci/prove-js-step
git push origin --delete ci/prove-js-step
```

---

# Build step 3: board, with menu moves

### Task 6: A button that opens an input in place

"Add card" and "Add list" use it here, and "Add board" uses it in part 2. It is its own task because its rules can be reviewed without the board.

**Files:**
- Create: `js/add-form.js`

**Interfaces:**
- Consumes: `escapeHtml(s)`, `isMenuOpen()`, `icon(name, { size })`.
- Produces:
  - `renderAddForm({ key, action, data = "", buttonText, buttonName, inputName }) => string`. `key` is unique on the screen: `list`, `card-12`, `board`. `action` and `data` (raw attributes, numbers only) go on the form.
  - `bindAddForms(root, onAdd)`. `onAdd(form, title) => Promise<boolean>`, true when it was saved.
  - `openAddForm(root, key)`, `closeAddForm(root, key)`, `focusAddForm(root, key)`
  - `takeDrafts(root)` and `putDrafts(root, drafts)`, around a repaint. They cover every input with `data-draft`.
  - Classes: `.add-slot[data-add-key]`, `.add-button`, `.add-form`

- [ ] **Step 1: Write `js/add-form.js`**

The rules, from the spec: Enter adds and keeps the input open; Escape and Cancel close it, drop the text and go back to the button; an input with text stays open when it loses focus; an empty one closes without a redraw, so the click that closed it still lands; typed text and the caret survive a redraw; a failed add keeps the text.

```js
import { escapeHtml } from "./escape.js";
import { icon } from "/design-system/components/icons.js";
import { isMenuOpen } from "./menu.js";

// A button that opens an input in place: "Add card", "Add list", "Add board". The button and the form
// are both in the page and trade places through `hidden`, so opening and closing never redraws
// anything. Whether a form is open is read from the page, which is why the view needs no state for it.
//
// Also keeps typed text across a repaint, for these inputs and for any other with data-draft.

// key is unique on the screen, for example "list" or "card-12". action and data go on the form, so the
// view's own submit handler picks it up. buttonName is the spoken name and must contain buttonText.
export function renderAddForm({ key, action, data = "", buttonText, buttonName, inputName }) {
  return `
    <div class="add-slot" data-add-key="${key}">
      <button type="button" class="btn btn-ghost add-button" data-action="open-add"
        aria-label="${escapeHtml(buttonName)}">${icon("plus", { size: 18 })}${escapeHtml(buttonText)}</button>
      <form class="add-form" data-action="${action}" ${data} hidden>
        <input class="input" name="title" data-draft="${key}" aria-label="${escapeHtml(inputName)}"
          maxlength="200" autocomplete="off" required />
        <div class="control-row">
          <button type="submit" class="btn btn-primary">Add</button>
          <button type="button" class="btn btn-ghost" data-action="cancel-add">Cancel</button>
        </div>
      </form>
    </div>`;
}

function parts(root, key) {
  const slot = root.querySelector(`[data-add-key="${key}"]`);
  return slot && {
    button: slot.querySelector(".add-button"),
    form: slot.querySelector(".add-form"),
    input: slot.querySelector(".add-form input"),
  };
}

function setOpen({ button, form }, open) {
  form.hidden = !open;
  button.hidden = open;
}

export function openAddForm(root, key) {
  const slot = parts(root, key);
  if (!slot) return;
  setOpen(slot, true);
  slot.input.focus();
}

export function closeAddForm(root, key) {
  const slot = parts(root, key);
  if (!slot) return;
  slot.input.value = "";
  setOpen(slot, false);
}

// Focus the open input, or the button when the form is closed.
export function focusAddForm(root, key) {
  const slot = parts(root, key);
  // A save that lands while the user types in another input must not take the caret away.
  if (!slot || document.activeElement?.closest("[data-draft]")) return;
  (slot.form.hidden ? slot.button : slot.input).focus();
}

// onAdd(form, title) does the save and answers true when it worked.
export function bindAddForms(root, onAdd) {
  const keyOf = (el) => el.closest("[data-add-key]")?.dataset.addKey;
  const saving = new Set();

  function cancel(key) {
    closeAddForm(root, key);
    parts(root, key)?.button.focus();
  }

  root.addEventListener("click", (e) => {
    const action = e.target.closest("button[data-action]")?.dataset.action;
    if (action === "open-add") openAddForm(root, keyOf(e.target));
    if (action === "cancel-add") cancel(keyOf(e.target));
  });

  root.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || isMenuOpen() || !e.target.closest(".add-form")) return;
    cancel(keyOf(e.target));
  });

  root.addEventListener("submit", async (e) => {
    const form = e.target.closest(".add-form");
    if (!form) return;
    e.preventDefault();
    const key = keyOf(form);
    const typed = parts(root, key).input.value;
    if (!typed.trim() || saving.has(key)) return; // one save at a time per input
    saving.add(key);
    try {
      if (!(await onAdd(form, typed.trim()))) return;
    } finally {
      saving.delete(key);
    }
    // The board was redrawn, so look the input up again. Text typed during the save stays.
    const slot = parts(root, key);
    if (!slot) return;
    if (slot.input.value === typed) slot.input.value = "";
    if (document.activeElement === document.body) focusAddForm(root, key);
  });

  // An empty input closes when it loses focus. With a mouse, focus moves on mousedown and the click
  // comes on mouseup: closing in between would move the page under the pointer and the click would
  // miss. So wait until the button is up and the click has been handled. A drag ends with dragend and
  // no mouseup.
  root.addEventListener("focusout", (e) => {
    const form = e.target.closest(".add-form");
    if (!form || form.contains(e.relatedTarget)) return;
    const key = keyOf(form);
    const closeIfEmpty = () => {
      const slot = parts(root, key);
      if (!slot || slot.form.hidden || saving.has(key)) return;
      if (slot.input.value.trim() || slot.form.contains(document.activeElement)) return;
      closeAddForm(root, key);
    };
    if (!mouseIsDown) {
      setTimeout(closeIfEmpty);
      return;
    }
    const done = new AbortController();
    for (const type of ["mouseup", "dragend"]) {
      document.addEventListener(type, () => {
        done.abort();
        setTimeout(closeIfEmpty);
      }, { capture: true, signal: done.signal });
    }
  });
}

// One pair of listeners for the whole app, so there is nothing to clean up per screen.
let mouseIsDown = false;
document.addEventListener("mousedown", () => { mouseIsDown = true; }, { capture: true });
for (const type of ["mouseup", "dragend"]) {
  document.addEventListener(type, () => { mouseIsDown = false; }, { capture: true });
}

// Around a repaint: const drafts = takeDrafts(root); root.innerHTML = ...; putDrafts(root, drafts);
export function takeDrafts(root) {
  return [...root.querySelectorAll("[data-draft]")]
    .filter((input) => !input.closest("[hidden]"))
    .map((input) => ({
      key: input.dataset.draft,
      value: input.value,
      start: input.selectionStart,
      end: input.selectionEnd,
      focused: input === document.activeElement,
    }));
}

export function putDrafts(root, drafts) {
  for (const { key, value, start, end, focused } of drafts) {
    const input = root.querySelector(`[data-draft="${key}"]`);
    if (!input) continue; // its list is gone, or the rename was saved
    const slot = parts(root, key);
    if (slot) setOpen(slot, true);
    input.value = value;
    if (!focused) continue;
    input.focus({ preventScroll: true });
    input.setSelectionRange(start, end);
  }
}
```

- [ ] **Step 2: Check the syntax and stage**

```bash
node --check Wend.Api/wwwroot/js/add-form.js
git add Wend.Api/wwwroot/js/add-form.js
```

It is checked in the browser in Task 7, on the board.

### Task 7: The board

**Files:**
- Modify: `js/board/view.js` (whole file), `js/board/controller.js` (whole file), `css/app.css`
- Create, outside the repo: `checks/step-3.mjs`

**Interfaces:**
- Consumes: everything above. `model.create(title) => id`, `model.createCard(listId, title) => id`, `model.moveCard(cardId, listId, position)`, `model.move(listId, position)`, `model.setCardDone(cardId, completed)`.
- Produces: see "Interfaces for parts 2 and 3" at the end of this file.

- [ ] **Step 1: Write the check and see it fail**

It makes its own boards, named "Check: ...", and deletes them at the end, so the demo boards are not touched. `checks/step-3.mjs`:

```js
import { base, WIDTHS, THEMES, openBrowser, newPage, signIn, audit, check, finish, seedBoards, removeBoards } from "./lib.mjs";

const browser = await openBrowser();
const page = await newPage(browser);
await signIn(page);
await page.locator(".boards-heading").waitFor();
await removeBoards(page); // left over from a run that crashed
const ids = await seedBoards(page);

const focused = (p) => p.evaluate(() => {
  const el = document.activeElement;
  return el.getAttribute("aria-label") || el.id || el.className || el.tagName;
});
const expectFocus = async (p, want, name) => {
  await p.waitForFunction((w) => {
    const el = document.activeElement;
    return (el.getAttribute("aria-label") || el.id || el.className || el.tagName).startsWith(w);
  }, want, { timeout: 3000 }).catch(() => {});
  const got = await focused(p);
  check(got.startsWith(want), name, got);
};
const open = async (p, id) => {
  await p.goto(base);
  await p.locator(`[data-action=open][data-id="${id}"]`).click();
  await p.locator(".board-heading").waitFor();
};
const act = async (p, item, label) => {
  await p.getByRole("button", { name: `More actions: ${item}`, exact: true }).click();
  await p.locator(".menu:popover-open").getByRole("button", { name: label, exact: true }).click();
};
const titles = (p) => p.evaluate(() => [...document.querySelectorAll(".list-card")]
  .map((l) => [...l.querySelectorAll(".card-title")].map((c) => c.textContent).join("|")));
const status = async (p, want) => {
  await p.waitForFunction((w) => document.getElementById("status").textContent === w, want, { timeout: 3000 }).catch(() => {});
  const got = await p.locator("#status").textContent();
  check(got === want, `announced: ${want}`, got);
};

try {
  await open(page, ids.small);

  // The menu itself.
  const photo = page.getByRole("button", { name: "More actions: Book the photographer" });
  await photo.click();
  const items = await page.locator(".menu:popover-open .menu-item").allTextContents();
  check(items.join() === "Move down,Move to Doing,Move to Review,Mark as done", "menu of the first card", items);
  const gap = await page.evaluate(() => {
    const menu = document.querySelector(".menu:popover-open").getBoundingClientRect();
    const button = document.querySelector(".card-item .menu-button").getBoundingClientRect();
    return [menu.top - button.bottom, menu.right - button.right];
  });
  check(gap.every((v) => Math.abs(v) < 1), "menu touches its button", gap);
  await page.keyboard.press("Escape");
  await expectFocus(page, "More actions: Book", "Escape returns to the button");
  await page.keyboard.press("Enter");
  for (let i = 0; i <= items.length; i += 1) await page.keyboard.press("Tab");
  check((await page.locator(".menu:popover-open").count()) === 0, "Tab past the last item closes the menu");
  await photo.click();
  await photo.click();
  check((await page.locator(".menu:popover-open").count()) === 0, "a second click closes the menu");

  // Moves.
  await act(page, "Book the photographer", "Move down");
  await status(page, "Moved to To do, 2 of 3");
  await expectFocus(page, "More actions: Book", "moved card: its menu button");
  await act(page, "Book the photographer", "Move to Doing");
  await status(page, "Moved to Doing, 2 of 2");
  await expectFocus(page, "More actions: Book", "moved to another list: its menu button");
  check((await titles(page))[1] === "Draft copy|Book the photographer", "order after the moves", await titles(page));

  // Two moves at once: only one request.
  let moves = 0;
  await page.route("**/api/cards/*/move", async (r) => {
    moves += 1;
    await new Promise((done) => setTimeout(done, 400));
    await r.continue();
  });
  await page.evaluate(() => {
    const item = () => document.querySelector(".card-item .menu-item[data-action=card-down]");
    item().click();
    item().click();
  });
  await page.waitForTimeout(1000);
  check(moves === 1, "one move at a time", moves);
  await page.unroute("**/api/cards/*/move");

  // Failures.
  await page.route("**/api/cards/*/move", (r) => r.fulfill({ status: 500, body: "" }));
  await act(page, "Book the photographer", "Move up");
  await status(page, "Couldn't move the card. It is back where it was.");
  await expectFocus(page, "Open card: Book", "failed move: the card");
  await page.unroute("**/api/cards/*/move");
  const gone = await page.locator(".card-item", { hasText: "Draft copy" }).getAttribute("data-card-id");
  await page.evaluate((id) => fetch(`/api/cards/${id}`, { method: "DELETE" }), gone);
  await act(page, "Draft copy", "Move down");
  await status(page, "Couldn't move the card. It no longer exists.");
  await expectFocus(page, "list-", "missing card: the list heading");
  await page.route("**/api/**", (r) => r.abort());
  await act(page, "Book the photographer", "Move to To do");
  await page.locator(".load-error").waitFor();
  check(true, "no network at all: the load error");
  await page.unroute("**/api/**");
  await page.locator(".load-error button").click();
  await expectFocus(page, "board-heading", "Try again brings the board back");

  // Lists.
  await act(page, "Doing", "Move left");
  await expectFocus(page, "More actions: Doing", "moved list: its menu button");
  await act(page, "Doing", "Rename");
  await page.keyboard.type("Busy");
  await page.keyboard.press("Enter");
  await expectFocus(page, "More actions: Busy", "renamed list: its menu button");
  await act(page, "Busy", "Rename");
  await page.keyboard.press("Escape");
  await expectFocus(page, "More actions: Busy", "Escape leaves the rename");
  await act(page, "Busy", "Delete");
  await expectFocus(page, "Add list", "deleted list: Add list");

  // A finished list delete leaves the caret with someone who is typing.
  await page.evaluate((id) => fetch(`/api/boards/${id}/lists`, { method: "POST", headers: { "Content-Type": "application/json" }, body: '{"title":"Short"}' }), ids.small);
  await open(page, ids.small);
  await page.route("**/api/lists/*", async (r) => {
    if (r.request().method() === "DELETE") await new Promise((done) => setTimeout(done, 500));
    await r.continue();
  });
  await act(page, "Short", "Delete");
  await page.getByRole("button", { name: "Add card to To do" }).click();
  await page.keyboard.type("Typing through it", { delay: 60 });
  check((await page.getByRole("textbox", { name: "New card in To do" }).inputValue()) === "Typing through it", "a finished delete leaves the caret");
  await page.keyboard.press("Escape");
  await page.unroute("**/api/lists/*");

  // "Add card", drafts and the click that closes an empty input.
  const add = page.getByRole("button", { name: "Add card to To do" });
  const input = page.getByRole("textbox", { name: "New card in To do" });
  await page.route("**/api/lists/*/cards", async (r) => {
    await new Promise((done) => setTimeout(done, 400));
    await r.continue();
  });
  await add.click();
  await page.keyboard.type("Once");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await page.keyboard.type(" more");
  await page.waitForTimeout(1200);
  check((await titles(page))[0].split("|").filter((t) => t === "Once").length === 1, "Enter twice adds one card", await titles(page));
  check((await input.inputValue()) === "Once more", "text typed during the save stays", await input.inputValue());
  await page.unroute("**/api/lists/*/cards");
  await input.evaluate((el) => el.setSelectionRange(2, 2));
  await page.evaluate(() => document.querySelector(".card-item .menu-item[data-action=card-down]").click());
  await status(page, "Moved to To do, 2 of 3");
  check(await input.evaluate((el) => el === document.activeElement && el.selectionStart === 2), "a save elsewhere leaves the caret");
  await page.route("**/api/lists/*/cards", (r) => r.abort());
  await page.keyboard.press("Enter");
  await status(page, "Couldn't add the card. Please try again.");
  check((await input.inputValue()) === "Once more", "failed add keeps the text");
  await page.unroute("**/api/lists/*/cards");
  await page.keyboard.press("Escape");
  await expectFocus(page, "Add card to To do", "Escape: back to the button");
  await add.click();
  await page.locator(".card-item .menu-button").last().click();
  check((await page.locator(".menu:popover-open").count()) === 1, "the click that closed an empty input lands");
  await page.waitForTimeout(100);
  check(await input.isHidden(), "the empty input closed");
  await page.keyboard.press("Escape");

  // Done, and back.
  await act(page, "Once", "Mark as done");
  await expectFocus(page, "done-toggle", "done: the Done strip's button");
  await page.keyboard.press("Enter");
  await page.locator(".done-items input").click();
  await expectFocus(page, "Open card: Once", "restored: the card");

  // The first of two reloads arrives last. The older answer must not win.
  let first = true;
  await page.route("**/api/boards/*", async (r) => {
    if (r.request().method() === "GET" && first) { first = false; const old = await r.fetch(); await new Promise((done) => setTimeout(done, 800)); return r.fulfill({ response: old }); }
    await r.continue();
  });
  await act(page, "Once", "Move up");
  await page.waitForTimeout(100);
  await act(page, "To do", "Rename");
  await page.keyboard.type("To do now"); await page.keyboard.press("Enter");
  await page.waitForTimeout(1200);
  check(await page.locator('.list-card[aria-label="To do now"]').count() === 1, "an older reload does not win");
  await page.unroute("**/api/boards/*");
  await act(page, "To do now", "Rename");
  await page.keyboard.type("To do"); await page.keyboard.press("Enter");
  await expectFocus(page, "More actions: To do", "renamed back");

  // A list deleted in another tab.
  const review = await page.locator('.list-card[aria-label="Review"]').getAttribute("data-list-id");
  await page.getByRole("button", { name: "Add card to Review" }).click();
  await page.keyboard.type("Too late");
  await page.evaluate((id) => fetch(`/api/lists/${id}`, { method: "DELETE" }), review);
  await page.keyboard.press("Enter");
  await status(page, "Couldn't add the card. That list no longer exists.");
  await expectFocus(page, "board-heading", "missing list: the board heading");

  // The row of lists stays where it was scrolled to.
  await open(page, ids.rough);
  await page.locator(".board-scroller").evaluate((el) => { el.scrollLeft = 100; });
  await page.locator(".card-item .menu-button").nth(1).click();
  await page.locator(".menu:popover-open").getByRole("button", { name: "Move down", exact: true }).click();
  await page.waitForTimeout(600);
  const left = await page.locator(".board-scroller").evaluate((el) => el.scrollLeft);
  check(left === 100, "scroll position survives a redraw", left);

  // Phone: sort several cards in a row.
  await removeBoards(page);
  const again = await seedBoards(page);
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page, again.small);
  await act(page, "Book the photographer", "Move to Doing");
  await expectFocus(page, "More actions: Write", "phone: the next card");
  await act(page, "Choose fonts", "Move to Doing");
  await expectFocus(page, "More actions: Write", "phone: the previous card");
  await act(page, "Write the menu", "Move to Doing");
  await expectFocus(page, "Add card to To do", "phone: Add card");
  await page.getByRole("button", { name: "Add list" }).click();
  await page.keyboard.type("Fresh");
  await page.keyboard.press("Enter");
  await page.locator(".is-current .list-title", { hasText: "Fresh" }).waitFor();
  check(true, "phone: a new list is the one shown");

  // Every width, both themes, all three boards, with the done checkbox on and two inputs open.
  await page.evaluate(() => localStorage.setItem("wend.prefs", '{"showCardDone":true}'));
  for (const theme of THEMES) {
    await page.evaluate((t) => localStorage.setItem("theme", t), theme);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: width === 320 ? 568 : 900 });
      for (const [name, id] of Object.entries(again)) {
        await open(page, id);
        const before = await audit(page);
        await page.getByRole("button", { name: "Add list" }).click();
        await page.keyboard.type("Draft"); // text in it, so it stays open
        if (name !== "empty") {
          await page.locator(".add-button:visible").last().click();
          await page.keyboard.type("Draft");
        }
        const after = await audit(page);
        check([before, after].every((a) => a.sideways <= 0 && a.h1 === 1 && !a.small.length),
          `${name} ${width} ${theme}`, { before, after });
        const rows = await page.evaluate(() => [...document.querySelectorAll(".add-form:not([hidden]) .control-row")]
          .filter((row) => row.checkVisibility())
          .map((row) => [...row.children].map((el) => el.getBoundingClientRect()))
          .every(([a, b]) => a.height === b.height && a.bottom === b.bottom));
        check(rows, `  Add and Cancel share height and bottom edge, ${name} ${width}`);
        if (name === "rough") {
          const first = page.locator(".card-item:visible .menu-button").first();
          await first.click();
          const inside = await page.locator(".menu:popover-open").evaluate((el) => {
            const box = el.getBoundingClientRect();
            return box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight;
          });
          check(inside, `  a menu with 19 lists stays on screen, ${width}`);
        }
        if (name === "small" && width >= 768) {
          const widths = await page.locator(".list-card").evaluateAll((all) => all.map((el) => el.getBoundingClientRect().width));
          check(widths.every((w) => w >= 256 && w <= 384), `  lists are 16 to 24 rem, ${width}`, widths);
        }
      }
    }
  }
} finally {
  await page.setViewportSize({ width: 1280, height: 800 });
  await removeBoards(page);
  await finish(browser);
}
```

Run it with the app started. Expected: it stops at the first menu, because the old board has none.

- [ ] **Step 2: Replace `js/board/view.js`**

The two arrows and the "Move to…" select go away here. "Move with arrow keys" is not in the menu yet: it arrives in step 4 together with the mode it starts.

```js
import { escapeHtml } from "../escape.js";
import { formatDate } from "../text.js";
import { getPrefs, getSelectedListId } from "../prefs.js";
import { icon } from "/design-system/components/icons.js";
import { renderMenu, bindMenus, isMenuOpen } from "../menu.js";
import { renderAddForm, bindAddForms, focusAddForm, takeDrafts, putDrafts } from "../add-form.js";
import { activeCards } from "./arrange.js";

// Renders one board: back link, title and "Add list" on one row, the list switcher for small screens,
// and the row of lists. Each list has a menu, its active cards (each with a menu), a collapsible Done
// strip and "Add card". The whole board is redrawn after every change, so paint() carries over what a
// redraw would lose: typed text, the caret and how far the row of lists is scrolled.
export function createBoardView(root) {
  let lastBoard = null;
  const ui = { doneOpenLists: new Set(), renamingId: null, selectedListId: null };
  const wide = matchMedia("(min-width: 768px)"); // the same step as in app.css

  function render(board) {
    lastBoard = board;
    paint();
  }

  function paint() {
    const { id, title, lists } = lastBoard;
    // Resolve the switcher's current list: keep a valid selection, else the remembered one, else the
    // first list. Self-heals when the selected list is deleted.
    const validIds = new Set(lists.map((l) => l.id));
    if (!validIds.has(ui.selectedListId)) {
      const remembered = getSelectedListId(id);
      ui.selectedListId = validIds.has(remembered) ? remembered : (lists[0]?.id ?? null);
    }

    const drafts = takeDrafts(root);
    const scrollLeft = root.querySelector(".board-scroller")?.scrollLeft ?? 0;

    root.innerHTML = `
      <div class="board-view">
        <button type="button" class="btn btn-ghost back-link" data-action="back">← Boards</button>
        <div class="board-top">
          <h1 class="board-heading" tabindex="-1">${escapeHtml(title)}</h1>
          ${renderAddForm({ key: "list", action: "create", buttonText: "Add list", buttonName: "Add list", inputName: "New list name" })}
        </div>
        ${lists.length ? `${renderSwitcher(lists)}
        <div class="board-scroller"><ul class="list-columns">${lists.map(renderList).join("")}</ul></div>`
          : `<p class="empty">No lists yet. Add one to get started, for example "To do".</p>`}
      </div>`;

    updateScroller();
    const scroller = root.querySelector(".board-scroller");
    if (scroller) scroller.scrollLeft = scrollLeft;
    putDrafts(root, drafts);
  }

  // The row of lists only scrolls from 768 px. There it needs a tab stop and a name, so it can be
  // scrolled with the keyboard. Below that a tab stop would do nothing.
  function updateScroller() {
    const scroller = root.querySelector(".board-scroller");
    if (!scroller) return;
    const attributes = { tabindex: "0", role: "region", "aria-label": "Lists" };
    for (const [name, value] of Object.entries(attributes)) {
      if (wide.matches) scroller.setAttribute(name, value);
      else scroller.removeAttribute(name);
    }
  }
  function onWidthChange() {
    if (root.isConnected) updateScroller();
    else wide.removeEventListener("change", onWidthChange); // the user left this screen
  }
  wide.addEventListener("change", onWidthChange);

  function renderSwitcher(lists) {
    const options = lists
      .map((l) => `<option value="${l.id}"${l.id === ui.selectedListId ? " selected" : ""}>${escapeHtml(l.title)}</option>`)
      .join("");
    return `
        <div class="list-switcher-row">
          <label class="list-switcher-label" for="list-switcher">List</label>
          <select class="select list-switcher" id="list-switcher" data-action="switch-list">${options}</select>
        </div>`;
  }

  function renderList(list, index, lists) {
    const cards = activeCards(list);
    const data = { listId: list.id };
    const head = ui.renamingId === list.id
      ? `<form class="rename-form" data-action="save-list-rename" data-list-id="${list.id}">
              <input class="input" name="text" data-draft="rename-${list.id}" value="${escapeHtml(list.title)}"
                aria-label="List name" maxlength="200" required />
              <button type="submit" class="btn btn-primary">Save</button>
            </form>`
      : `<h2 id="list-${list.id}-title" class="list-title" tabindex="-1">${escapeHtml(list.title)}</h2>
            <span class="list-count">${cards.length}<span class="visually-hidden"> ${cards.length === 1 ? "card" : "cards"}</span></span>
            ${renderMenu({
              id: `menu-list-${list.id}`,
              name: `More actions: ${list.title}`,
              items: [
                { action: "list-rename", label: "Rename", data },
                index > 0 && { action: "list-left", label: "Move left", data },
                index < lists.length - 1 && { action: "list-right", label: "Move right", data },
                { action: "list-delete", label: "Delete", data },
              ],
            })}`;
    return `
        <li class="list-card${list.id === ui.selectedListId ? " is-current" : ""}" data-list-id="${list.id}"
          role="group" aria-label="${escapeHtml(list.title)}">
          <div class="list-head">${head}</div>
          <ul class="card-list">${cards.map((card, i) => renderCard(card, i, cards, list, lists)).join("")}</ul>
          ${renderDoneStrip(list)}
          ${renderAddForm({
            key: `card-${list.id}`,
            action: "create-card",
            data: `data-list-id="${list.id}"`,
            buttonText: "Add card",
            buttonName: `Add card to ${list.title}`,
            inputName: `New card in ${list.title}`,
          })}
        </li>`;
  }

  function labelsOf(card) {
    return (card.labelIds ?? []).map((id) => lastBoard.labels?.find((l) => l.id === id)).filter(Boolean);
  }

  function cardName(card, labels) {
    const due = card.dueDate ? `, due ${formatDate(card.dueDate)}` : "";
    const names = labels.length ? `, labels: ${labels.map((l) => l.name).join(", ")}` : "";
    const progress = card.checklistTotal ? `, ${card.checklistDone} of ${card.checklistTotal} done` : "";
    return `Open card: ${card.title}${due}${names}${progress}`;
  }

  function renderCard(card, index, cards, list, lists) {
    const labels = labelsOf(card);
    const chips = labels
      .map((l) => `<span class="label-chip label-chip--${l.colour}">${escapeHtml(l.name)}</span>`)
      .join("");
    const due = card.dueDate
      ? `<span class="card-due">${icon("calendar", { size: 14 })}${formatDate(card.dueDate)}</span>` : "";
    const progress = card.checklistTotal
      ? `<span class="card-checklist">${icon("check", { size: 14 })}${card.checklistDone}/${card.checklistTotal}</span>
                <span class="card-progress"><span class="card-progress-fill" style="width:${Math.round((card.checklistDone / card.checklistTotal) * 100)}%"></span></span>` : "";
    const data = { cardId: card.id };
    return `
            <li class="card-item" data-card-id="${card.id}" data-list-id="${list.id}">
              ${getPrefs().showCardDone ? `<label class="card-done-hit">
                <input type="checkbox" class="card-done-toggle" data-action="toggle-done" data-card-id="${card.id}"
                  aria-label="Mark done: ${escapeHtml(card.title)}" />
              </label>` : ""}
              <button type="button" class="card-chip" data-action="open-card" data-card-id="${card.id}"
                aria-label="${escapeHtml(cardName(card, labels))}">
                ${chips ? `<span class="card-chip-labels">${chips}</span>` : ""}
                <span class="card-title">${escapeHtml(card.title)}</span>
                ${due || progress ? `<span class="card-facts">${due}${progress}</span>` : ""}
              </button>
              ${renderMenu({
                id: `menu-card-${card.id}`,
                name: `More actions: ${card.title}`,
                items: [
                  index > 0 && { action: "card-up", label: "Move up", data },
                  index < cards.length - 1 && { action: "card-down", label: "Move down", data },
                  ...lists.filter((l) => l.id !== list.id).map((l) => ({
                    action: "card-move-to", label: `Move to ${l.title}`, data: { cardId: card.id, listId: l.id },
                  })),
                  { action: "card-done", label: "Mark as done", data },
                ],
              })}
            </li>`;
  }

  function renderDoneStrip(list) {
    const done = (list.cards ?? []).filter((c) => c.completedAt);
    if (!done.length) return "";
    const open = ui.doneOpenLists.has(list.id);
    const rows = done.map((c) => `
              <li class="done-item-row" data-card-id="${c.id}">
                <label class="checklist-done-label">
                  <input type="checkbox" data-action="toggle-done" data-card-id="${c.id}" checked
                    aria-label="Mark not done: ${escapeHtml(c.title)}" />
                  <span class="done-item-text">${escapeHtml(c.title)}</span>
                </label>
              </li>`).join("");
    return `
          <div class="done-strip">
            <button type="button" class="done-toggle" data-action="toggle-list-done" data-list-id="${list.id}"
              aria-expanded="${open}">✓ Done (${done.length})</button>
            ${open ? `<ul class="done-items">${rows}</ul>` : ""}
          </div>`;
  }

  // ---- Focus ----

  // Every helper goes through here. Answers false when there is nothing to focus. A save that lands
  // while the user types in another input must not take the caret away.
  function moveFocus(target) {
    if (!target) return false;
    if (!document.activeElement?.closest("[data-draft]")) target.focus();
    return true;
  }
  const find = (selector) => root.querySelector(selector);

  function focusHeading() { moveFocus(find(".board-heading")); }
  function focusListHeading(listId) { moveFocus(find(`#list-${listId}-title`)) || focusHeading(); }
  function focusListMenu(listId) { moveFocus(find(`[popovertarget="menu-list-${listId}"]`)) || focusHeading(); }
  function focusListDoneToggle(listId) {
    moveFocus(find(`.list-card[data-list-id="${listId}"] .done-toggle`)) || focusHeading();
  }
  function focusAddList() { if (find(".board-top")) focusAddForm(root, "list"); }
  function focusAddCard(listId) { focusAddForm(root, `card-${listId}`); }

  // On a small screen the card can be in a list that isn't shown: show that list first.
  function reveal(cardId) {
    const item = find(`.card-item[data-card-id="${cardId}"]`);
    if (item && !item.checkVisibility()) showList(Number(item.dataset.listId));
  }
  function focusCard(cardId) {
    reveal(cardId);
    moveFocus(find(`.card-chip[data-card-id="${cardId}"]`)) || focusHeading();
  }
  function focusCardMenu(cardId) {
    reveal(cardId);
    moveFocus(find(`[popovertarget="menu-card-${cardId}"]`)) || focusHeading();
  }

  // False when the list is there but hidden, which only happens below 768 px.
  function isListShown(listId) {
    return find(`.list-card[data-list-id="${listId}"]`)?.checkVisibility() ?? false;
  }
  function showList(listId) {
    ui.selectedListId = listId;
    paint();
  }

  function startListRename(listId) {
    ui.renamingId = listId;
    paint();
    find(`[data-draft="rename-${listId}"]`)?.select();
  }
  function cancelListRename() {
    const listId = ui.renamingId;
    ui.renamingId = null;
    paint();
    focusListMenu(listId);
  }

  // ---- Events ----

  function bindActions(handlers) {
    bindMenus(root);
    bindAddForms(root, (form, title) => (form.dataset.action === "create"
      ? handlers.create(title)
      : handlers.createCard(Number(form.dataset.listId), title)));

    root.addEventListener("submit", (e) => {
      if (e.target.dataset.action !== "save-list-rename") return;
      e.preventDefault();
      const text = e.target.elements.text.value.trim();
      if (!text) return;
      ui.renamingId = null; // the next redraw, after the save or after a failure, shows the name again
      handlers.rename(Number(e.target.dataset.listId), text);
    });

    root.addEventListener("click", (e) => {
      const button = e.target.closest("button[data-action]");
      if (!button) return;
      const cardId = Number(button.dataset.cardId);
      const listId = Number(button.dataset.listId);
      switch (button.dataset.action) {
        case "back": return handlers.back();
        case "open-card": return handlers.openCard(cardId);
        case "card-up": return handlers.stepCard(cardId, "up");
        case "card-down": return handlers.stepCard(cardId, "down");
        case "card-move-to": return handlers.moveCardTo(cardId, listId);
        case "card-done": return handlers.toggleDone(cardId, true);
        case "list-rename": return startListRename(listId);
        case "list-left": return handlers.moveList(listId, -1);
        case "list-right": return handlers.moveList(listId, +1);
        case "list-delete": return handlers.delete(listId);
        case "toggle-list-done":
          if (!ui.doneOpenLists.delete(listId)) ui.doneOpenLists.add(listId);
          paint();
          return focusListDoneToggle(listId);
      }
    });

    root.addEventListener("change", (e) => {
      const { action, cardId } = e.target.dataset;
      if (action === "toggle-done") return handlers.toggleDone(Number(cardId), e.target.checked);
      if (action !== "switch-list") return;
      showList(Number(e.target.value));
      moveFocus(find(".list-switcher")); // the redraw made a new select
      handlers.selectList(ui.selectedListId);
    });

    root.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || isMenuOpen()) return; // the browser closes the menu by itself
      if (e.target.closest(".rename-form")) cancelListRename();
    });
  }

  return {
    render, bindActions, showList, isListShown,
    focusHeading, focusListHeading, focusListMenu, focusListDoneToggle,
    focusAddList, focusAddCard, focusCard, focusCardMenu,
  };
}
```

- [ ] **Step 3: Replace `js/board/controller.js`**

All card moves go through `moveCard`, which asks `serverPosition` for the number to send.

```js
import { setSelectedListId } from "../prefs.js";
import { activeCards, placeOf, stepPlace, serverPosition, moveText } from "./arrange.js";

const CARD_GONE = "Couldn't move the card. It no longer exists.";

// Wires the board view to the model: announces results, places focus, confirms list deletes and sends
// card moves. onBack() returns to the overview; onOpenCard(cardId) opens a card. onSaveFailed(error,
// message, afterReload) is main.js's screenLoader().saveFailed.
export function createBoardController(model, view, announce, { onBack, onOpenCard, onSaveFailed } = {}) {
  let lists = [];
  let boardId = null;
  let moving = false; // one card move at a time, however it was started

  const listOf = (cardId) => lists.find((l) => (l.cards ?? []).some((c) => c.id === cardId));

  view.bindActions({
    back: () => onBack?.(),
    openCard: (cardId) => onOpenCard?.(cardId),
    selectList: (listId) => {
      const list = lists.find((l) => l.id === listId);
      if (!list) return;
      setSelectedListId(boardId, listId);
      const count = activeCards(list).length;
      announce(`Showing ${list.title}, ${count} ${count === 1 ? "card" : "cards"}.`);
    },
    create: async (title) => {
      try {
        const listId = await model.create(title);
        setSelectedListId(boardId, listId);
        view.showList(listId);
        announce("List added.");
        return true;
      } catch (error) {
        // No reload: it could take the typed text with it.
        await onSaveFailed(error, "Couldn't add the list. Please try again.");
        return false;
      }
    },
    createCard: async (listId, title) => {
      try {
        await model.createCard(listId, title);
        announce("Card added.");
        return true;
      } catch (error) {
        if (error?.status === 404) {
          await onSaveFailed(error, "Couldn't add the card. That list no longer exists.", () => { view.focusHeading(); });
        } else {
          await onSaveFailed(error, "Couldn't add the card. Please try again.");
        }
        return false;
      }
    },
    rename: async (listId, text) => {
      try {
        await model.rename(listId, text);
        announce("List renamed.");
        view.focusListMenu(listId);
      } catch (error) {
        await onSaveFailed(error, "Couldn't rename the list. Please try again.", () => { view.focusListMenu(listId); });
      }
    },
    delete: async (listId) => {
      if (!confirm("Delete this list?")) return;
      try {
        await model.remove(listId);
        announce("List deleted.");
        view.focusAddList();
      } catch (error) {
        await onSaveFailed(error, "Couldn't delete the list. Please try again.", () => { view.focusListMenu(listId); });
      }
    },
    moveList: async (listId, delta) => {
      const target = lists.findIndex((l) => l.id === listId) + delta;
      if (target < 0 || target >= lists.length) return;
      try {
        await model.move(listId, target);
        announce(delta < 0 ? "List moved left." : "List moved right.");
        view.focusListMenu(listId);
      } catch (error) {
        await onSaveFailed(error, "Couldn't move the list. Please try again.", () => { view.focusListMenu(listId); });
      }
    },
    stepCard: (cardId, direction) => {
      const step = stepPlace(lists, cardId, direction);
      if (step?.place) return moveCard(cardId, step.place);
    },
    moveCardTo: (cardId, listId) => {
      const target = lists.find((l) => l.id === listId);
      if (target) return moveCard(cardId, { listId, index: activeCards(target).length });
    },
    toggleDone: async (cardId, completed) => {
      const list = listOf(cardId);
      const title = list?.cards.find((c) => c.id === cardId).title ?? "the card";
      try {
        await model.setCardDone(cardId, completed);
        announce(completed ? `Marked done: ${title}.` : `Restored: ${title}.`);
        if (completed) view.focusListDoneToggle(list?.id);
        else view.focusCard(cardId);
      } catch (error) {
        await onSaveFailed(error, "Couldn't update the card. Please try again.", () => {
          if (completed) view.focusCard(cardId);
          else view.focusListDoneToggle(list?.id);
        });
      }
    },
  });

  // Every card move goes through here: menu, drag and arrow keys. place is { listId, index }, see
  // arrange.js. Answers true when the move was saved.
  async function moveCard(cardId, place) {
    if (moving) {
      announce("Still saving the last move.");
      return false;
    }
    const position = serverPosition(lists, cardId, place);
    if (position === null) return false;
    const from = placeOf(lists, cardId);
    const left = activeCards(lists.find((l) => l.id === from.listId));
    const neighbor = left[from.index + 1] ?? left[from.index - 1];

    moving = true;
    try {
      await model.moveCard(cardId, place.listId, position);
      const now = placeOf(lists, cardId); // as the reload shows it, another tab may have changed more
      if (!now) {
        view.focusListHeading(place.listId);
        return true;
      }
      const list = lists.find((l) => l.id === now.listId);
      announce(moveText.saved(list.title, now.index + 1, activeCards(list).length));
      // Below 768 px the board stays on the list the card left, so several can be sorted in a row.
      if (view.isListShown(now.listId)) view.focusCardMenu(cardId);
      else if (neighbor && placeOf(lists, neighbor.id)) view.focusCardMenu(neighbor.id);
      else view.focusAddCard(from.listId);
      return true;
    } catch (error) {
      await onSaveFailed(error, moveText.failed(), () => {
        if (placeOf(lists, cardId)) {
          view.focusCard(cardId);
          return undefined;
        }
        view.focusListHeading(from.listId);
        return listOf(cardId) ? undefined : CARD_GONE;
      });
      return false;
    } finally {
      moving = false;
    }
  }

  model.subscribe((board) => {
    lists = board.lists;
    boardId = board.id;
    view.render(board);
  });
}
```

- [ ] **Step 4: Replace the board styles in `css/app.css`**

Delete these blocks. Everything they style is gone or restyled:

- From `.list-form {` through the end of the first `@media (min-width: 768px)` block (6 to 57 in today's file).
- From the comment `/* Board view (one board's lists). */` through `.card-form input { flex: 1; }` (155 to 221). `.board-open` above it stays, and so does "Task view (one card)" below it.
- `.card-chip-labels` with its comment "Card-front label row" (277 to 278).
- `.card-row`, `.card-row .card-chip` and `.card-done-toggle` with their comment (308 to 311).

Put this where the first block was, right under the header comment:

```css
/* ---- Board --------------------------------------------------------------- */

.board-view { display: flex; flex-direction: column; }

.back-link { align-self: flex-start; margin-block-end: var(--space-4); }

/* The name and "Add list" on one row. An open input wraps under the name when there is no room. */
.board-top {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
  margin-block-end: var(--space-4);
}
.board-heading {
  flex: 1 1 12rem;
  min-inline-size: 0;
  font-size: 1.5rem;
  overflow-wrap: anywhere;
}
.board-top .add-form { inline-size: min(100%, 22rem); }

/* Small screens show one list at a time, picked here. */
.list-switcher-row {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  margin-block-end: var(--space-3);
}
.list-switcher-label { font-weight: 600; }
.list-switcher { flex: 1; min-inline-size: 0; }
.list-card { display: none; }
.list-card.is-current { display: flex; }

.list-columns {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.875rem;
}

.list-card {
  flex-direction: column;
  gap: var(--space-2);
  min-inline-size: 0;
  padding: var(--space-1) var(--space-2) var(--space-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface-2);
}

.list-head { display: flex; align-items: center; gap: var(--space-2); padding-inline-start: var(--space-2); }
.list-title {
  min-inline-size: 0;
  padding-block: var(--space-2);
  font-size: 0.9375rem;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.list-count { margin-inline-end: auto; color: var(--text-faint); font-size: var(--text-sm); }
.list-head .rename-form { align-items: stretch; padding-block: var(--space-1); }
.list-head .rename-form .input { min-inline-size: 0; }

@media (min-width: 768px) {
  /* The board uses the full window. Other screens keep the narrow column. */
  #app:has(.board-view) { max-width: none; }

  /* The lists scroll sideways here, never the page. position: relative keeps the visually hidden text
     inside; without it that text widens the page. The padding leaves room for focus rings, which the
     scroller would clip. */
  .board-scroller {
    position: relative;
    overflow-x: auto;
    margin: -4px;
    padding: 4px 4px var(--space-3);
  }
  .list-columns { flex-direction: row; align-items: flex-start; }
  .list-card,
  .list-card.is-current { display: flex; flex: 1 0 16rem; max-inline-size: 24rem; }
  .list-switcher-row { display: none; }
}

/* ---- Cards on the board -------------------------------------------------- */

.card-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}
.card-list:empty { display: none; }

/* --surface-3 and not --card-bg, which is the same white as the list in light mode. */
.card-item {
  display: flex;
  align-items: flex-start;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-md);
  background: var(--surface-3);
}
.card-item:hover { border-color: var(--control-border); }

/* The whole left part opens the card. */
.card-chip {
  flex: 1;
  min-inline-size: 0;
  min-block-size: var(--control-height);
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: var(--space-2);
  padding: 0.625rem 0 0.625rem 0.75rem;
  border-radius: var(--radius-md);
  color: var(--text);
  text-align: start;
}
.card-chip-labels { display: flex; flex-wrap: wrap; gap: var(--space-1); }
.card-title { font-size: 0.9375rem; font-weight: 500; line-height: 1.4; overflow-wrap: anywhere; }
.card-facts {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1) var(--space-3);
  color: var(--text-muted);
  font-size: 0.8125rem;
}
.card-due,
.card-facts .card-checklist { display: inline-flex; align-items: center; gap: var(--space-1); }
.card-facts .card-checklist { font-size: inherit; opacity: 1; }
.card-facts .card-progress { flex: 1 1 2rem; block-size: 3px; }

/* A 44 px target around a 24 px box. */
.card-done-hit {
  flex: none;
  display: grid;
  place-items: center;
  inline-size: var(--control-height);
  block-size: var(--control-height);
  cursor: pointer;
}
.card-done-toggle { inline-size: 1.5rem; block-size: 1.5rem; }
.card-done-hit + .card-chip { padding-inline-start: 0; }

/* ---- "Add card" and "Add list" (js/add-form.js) --------------------------- */

.add-form { display: flex; flex-direction: column; gap: var(--space-2); }
.list-card .add-button { inline-size: 100%; justify-content: flex-start; border-color: transparent; color: var(--text-muted); }
.list-card .add-button:hover { color: var(--text); }
```

Then change one shared rule, so the rows in a Done strip are 44 px high:

```css
.checklist-done-label { display: flex; gap: 0.5rem; align-items: center; flex: 1; min-block-size: var(--control-height); }
```

`.card-checklist`, `.card-progress*` and the `forced-colors` block stay: the card screen uses them, and the board overrides what it needs through `.card-facts`.

- [ ] **Step 5: Run the tests and the browser check**

```bash
for f in $(find Wend.Api/wwwroot/js -name '*.js'); do node --check "$f" || echo "BAD $f"; done
node --test Wend.Tests/js/*.test.js
node "$LOCALAPPDATA/Wend/frontend-pass/checks/step-2.mjs"
node "$LOCALAPPDATA/Wend/frontend-pass/checks/step-3.mjs"
```

Expected: no `BAD` line, `pass 18`, and both checks end with `all ok`. What `step-3.mjs` covers:

| Checked | Expected | Ran on the copy |
|---|---|---|
| Menu of the first card | Move down, Move to Doing, Move to Review, Mark as done. No "Move up". | ran |
| Menu position | touches its button, right edges in line, within 1 px | ran |
| Escape, Tab past the last item, a second click | closes; Escape returns to the button | ran |
| Move down, move to another list | "Moved to Doing, 2 of 2", focus on the card's menu button | ran |
| Two moves on a slow connection | one request | ran |
| Move answers 500 | message, toast, focus on the card | ran |
| Card deleted in another tab | "It no longer exists.", focus on the list heading | ran |
| No network during a move | load error, and "Try again" brings the board back | ran |
| List moved, renamed, deleted | its menu button, its menu button, "Add list" | ran |
| Enter twice on a slow connection | one card, and text typed meanwhile stays | ran |
| A save elsewhere while typing | caret stays in the input | ran |
| Failed add, Escape, empty input closed by a click | text stays; button; the click lands | ran |
| List deleted in another tab during an add | "That list no longer exists.", board heading | ran |
| Mark as done, then restore | Done strip's button, then the card | ran |
| Scrolled row of lists, then a move | still at 100 px | ran |
| Phone, 320 px | next card, previous card, "Add card"; a new list is the one shown | ran |
| Empty, small and rough board at 320, 768, 1024, 1280, 1600 and 1920 px, dark and light, two inputs open | no sideways scroll, every control at least 44 px, one `h1`, "Add" and "Cancel" on one bottom edge | ran |
| Menu with 19 other lists at every width, 320x568 included | fully on screen | ran |
| List width from 768 px | 256 to 384 px | ran |

- [ ] **Step 6: Check by hand**

About 15 minutes, keyboard only, on "Website relaunch":

- Every row of the spec's focus table that belongs to this step. Focus never lands on `<body>`.
- Tab to the row of lists from 768 px and scroll it with the arrow keys. The focus ring is not cut off.
- 200 % zoom, reduced motion, and forced colors (Windows contrast theme): the dots, the wordmark and the progress bar are visible.
- One checkbox setting on, one off: the board's checkbox follows it, and "Mark as done" is in the menu both ways.
- Firefox, if it is at hand: the menu opens at its button, and Escape closes only the menu.

- [ ] **Step 7: Run the .NET tests**

Stop the app. Run: `dotnet test`
Expected: 318 passed, 0 failed.

- [ ] **Step 8: Commit**

```bash
git add Wend.Api/wwwroot
git commit -m "Rebuild the board with menus for cards and lists" -m "One menu per card and list replaces the arrows and the select. Lists are filled panels with a count, and the board uses the full window from 768 px. Add card and Add list open an input in place and keep typed text across redraws and failed saves. A failed move puts the card back and says so."
```

- [ ] **Step 9: STOP. I look at the board**

Start the app again and show it at 320, 1280 and 1920 px, in dark and light, with a menu open and an input open. Say plainly that the layout is measured and the look is not judged. Build step 4 does not start before I say yes. Changes I ask for go into this commit with `git commit --amend`, as long as it is not pushed.

---

## Interfaces for parts 2 and 3

What the board, `main.js` and the shared modules offer after step 3. Build on these names.

**Changed since the research notes**

| Notes said | It is now |
|---|---|
| `loadScreen(model, root, isCurrent, onLoaded, onMissing)` | `screenLoader(model, root, isCurrent, { onLoaded, onMissing, onSignedOut }) => { load, saveFailed }` |
| Controllers get `onSaveFailed: reportSaveFailure` | They get `onSaveFailed: loader.saveFailed`, `(error, message, afterReload?) => Promise`. `reportSaveFailure(error, message)` is the plain version, for Undo. |
| `toast.dismiss()` | gone, use `toast.dismissAll()` |
| `bindMenus` listens for `toggle` | listens for `beforetoggle`, and also closes the menu before an item's click handler runs |
| Nothing | `js/add-form.js`, and `reloadAfterWrite` in `api.js` |

**Board DOM**

```text
#app > div > .board-view
  button.back-link[data-action=back]
  .board-top > h1.board-heading, .add-slot[data-add-key=list]
  .list-switcher-row > select#list-switcher[data-action=switch-list]      (hidden from 768 px)
  .board-scroller > ul.list-columns                                       (position: relative, scrolls sideways)
    li.list-card[.is-current][data-list-id]
      .list-head > h2.list-title#list-ID-title[tabindex=-1], .list-count, menu #menu-list-ID
      ul.card-list                                                        (display: none while it is empty)
        li.card-item[data-card-id][data-list-id]
          label.card-done-hit > input.card-done-toggle[data-action=toggle-done]   (setting)
          button.card-chip[data-action=open-card][data-card-id]                   (the title button)
            .card-chip-labels, .card-title, .card-facts > .card-due, .card-checklist, .card-progress
          menu #menu-card-ID
      .done-strip > button.done-toggle, ul.done-items > li.done-item-row
      .add-slot[data-add-key=card-LISTID]
```

- `ul.card-list:empty` is hidden, so an empty list has no drop area of its own. Part 2 uses the whole `.list-card` as the drop target, or drops that rule.
- Menu actions on the board: `card-up`, `card-down`, `card-move-to` (`data-list-id` is the target), `card-done`, `list-rename`, `list-left`, `list-right`, `list-delete`. "Move with arrow keys" goes first in the `items` array of `renderCard`.

**Board view** (`createBoardView(root)`)

- State: `ui = { doneOpenLists: Set, renamingId: listId | null, selectedListId }`, and `lastBoard`, the board as last loaded. `paint()` draws `lastBoard`, and carries over drafts and `scrollLeft`.
- Returned: `render(board)`, `bindActions(handlers)`, `showList(listId)`, `isListShown(listId)`, `focusHeading()`, `focusListHeading(listId)`, `focusListMenu(listId)`, `focusListDoneToggle(listId)`, `focusAddList()`, `focusAddCard(listId)`, `focusCard(cardId)`, `focusCardMenu(cardId)`.
- `focusCard` and `focusCardMenu` show the card's list first on a small screen. Every helper falls back to the board heading, and none of them takes the caret out of an input with `data-draft`.
- Handlers it calls: `back()`, `openCard(cardId)`, `selectList(listId)`, `create(title)`, `createCard(listId, title)`, `rename(listId, text)`, `delete(listId)`, `moveList(listId, delta)`, `stepCard(cardId, "up" | "down")`, `moveCardTo(cardId, listId)`, `toggleDone(cardId, completed)`.
- Escape: `if (e.key !== "Escape" || isMenuOpen()) return;` comes first in every handler. After that, whichever form holds focus closes itself.

**Board controller:** `moveCard(cardId, place) => Promise<boolean>` is private to the controller and is the only way to move a card. Drag and move mode call it through new handlers. It holds the `moving` flag until the reload is done, sends nothing when the place is unchanged, announces, and places focus.

**Shared**

- `add-form.js` treats `dragend` like `mouseup`, so an empty input closes after a drag too.
- Boards page: `renderAddForm({ key: "board", action: "create", ... })`, `bindMenus(root)` and then `bindAddForms(root, onAdd)`, ids `menu-board-ID`, and `takeDrafts` and `putDrafts` around its repaint. `focusHeading()` and `focusOpen(id)` exist.
- Card page: its controller already uses `onSaveFailed`. `main.js` calls `view.focusHeading()` and `view.focusItem(id)`, and looks for `.item-form input`. `view.focusDoneToggle` is passed as a bare function, so it must not use `this`.
- Page width: `#app` stays at 40 rem. A screen that needs more says so in the 768 px query, like `#app:has(.board-view) { max-width: none; }`.
- Landing page: `showHome()` has `onSignedOut: () => showLogin()`, which becomes the landing page. `showLogin` calls `toast.dismissAll()`, and the landing page must do the same. `APP_CHROME`, `hideAppChrome()` and `showAppChrome()` are unchanged. `onSignedIn` in `showLogin` is where the address changes to `/`.
- `checks/step-2.mjs` and `step-3.mjs` drive today's boards page (`.board-form`, `[data-action=open]`, `[data-action=rename]`). Step 6 updates those lines when it changes the page.
- `arrange.js` works for the landing board as it is, with cards shaped `{ id, title, position, completedAt: null }`.

> Stress-tested 2026-12-28 (skill f9d7844): 13 applied, 2 adapted, 2 decided by me.
