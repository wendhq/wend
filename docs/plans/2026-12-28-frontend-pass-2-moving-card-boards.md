# Wend Frontend Pass Implementation Plan (part 2 of 3: moving cards, card screen, boards page)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cards move with the mouse and with the arrow keys, and the card screen and the boards page match the new board.

**Spec:** [`docs/2026-12-28-wend-frontend-pass-design.md`](../2026-12-28-wend-frontend-pass-design.md)

**Before this:** [part 1](2026-12-28-frontend-pass-1-shared-board.md), build steps 1 to 3. **After this:** [part 3](2026-12-28-frontend-pass-3-landing-readme.md), build steps 7 and 8.

**Global Constraints are in part 1** and count here too. So does its paths rule: `js/`, `css/` and `index.html` are under `Wend.Api/wwwroot/`, and `checks/` is `%LOCALAPPDATA%/Wend/frontend-pass/checks/`.

## Review Focus

For steps 4 to 6. Each line is pinned by a check in the task named at the end.

1. Enter held down on "Move with arrow keys": the mode starts, and the key repeat neither saves the move nor opens the card. (Task 8)
2. A click on another card's button while a card is being moved: the card goes back and the click still lands, although the page shifts. (Task 8)
3. The board redraws during move mode, because an earlier save finishes: the card stays where I moved it to, and focus stays on it. (Task 8)
4. A file, or a card from another tab, dropped on the board after a drag that ended strangely: nothing happens. (Task 9)
5. Ticking a label while the edit form has unsaved notes: the notes stay. The label picker now sits next to that form. (Task 10)

## Where this part differs from the spec

Part 1 lists the differences that count for the whole plan. These are new:

| Spec says | Plan does | Why |
|---|---|---|
| "Escape puts it back", and a click elsewhere does too | Both do. Below 768 px Escape also goes back to the card's own list. A click elsewhere stays on the list that shows. | The click landed on something in that list. Hiding it would drop focus. |
| Nothing about Enter on a card that hasn't moved | It ends the mode with "Move canceled. Back in To do." | No request is sent, so "Moved to" would be wrong. |
| A menu item for move mode on every card | Left out when the board has one list and one card | "A move that isn't possible ... is left out of the menu." |
| "Editing ... work[s] as today" | Unsaved notes and due date survive a redraw. "Stop editing" and Escape ask before they drop them. | Today a ticked label wipes them, and the picker is now beside the form. "Stop editing" sounds harmless. Leaving the screen with "← Board" still drops them without asking, as today. |
| "Edit" / "Editing…" is a pressed button today | "Edit card" becomes "Stop editing" | The name says what the button does next. A pressed state on top of a changing name is read twice. |

## What has been run, and what has not

I rebuilt the state after part 1 in a throwaway copy, from the code blocks in part 1, with a small fake API. The code blocks below were applied to that copy and run in Playwright's Chromium. The copy is deleted.

- **Run:** the Node test for `dropIndex`, and `step-4.mjs` (98 checks), `step-5.mjs` (78) and `step-6.mjs` (53), each to `all ok` in under 20 seconds. `step-3.mjs` from part 1 still ends with `all ok` on the finished copy. `step-4.mjs` also passed with `moveBefore` removed from the browser, which is the path for browsers without it.
- **Partly run:** the edited lines in `step-2.mjs` passed. Its checks of the sign-in screens did not count, because the copy has no real sign-in.
- **Not run:** `dotnet test`, anything against the real API, `signIn` in the check helpers, Firefox, a screen reader, 200 % text, forced colors, a real touch screen.
- The layout was measured, but nobody has looked at it. I judge the look at the stop after each step.

## File map for steps 4 to 6

| File | Change | Job |
|---|---|---|
| `js/after-click.js` | new | Wait until a mouse click has been handled |
| `js/board/move-mode.js` | new | Outline, keys and the card's place on the page |
| `js/board/drag.js` | new | Mouse drag and the drop line |
| `js/board/{arrange,view,controller}.js`, `js/add-form.js`, `js/main.js` | edit | Wire them in |
| `js/card/{view,checklist}.js` rewritten, `js/card/{labels,controller}.js` and `js/settings/view.js` edited | edit | Card screen with a rail |
| `js/boards/{view,controller}.js` | rewrite | Tiles |
| `css/app.css`, `Wend.Tests/js/arrange.test.js` | edit | Styles, one test |

---

# Build step 4: mouse drag and move mode

### Task 8: Move mode

**Files:**
- Create: `js/after-click.js`, `js/board/move-mode.js`; outside the repo `checks/step-4.mjs`
- Modify: `js/add-form.js`, `js/board/view.js`, `js/board/controller.js`, `css/app.css`, `checks/step-3.mjs`

**Interfaces:**
- Consumes: `stepPlace`, `withCardAt`, `serverPosition`, `placeOf`, `activeCards`, `moveText` from `arrange.js`; the private `moveCard(cardId, place)` in the board controller.
- Produces:
  - `afterClick(run)`: runs `run` when the mouse button is up and the click is handled, or right after the current event when no button is down.
  - `createMoveMode(root, { showOnly }) => { bind, begin, place, stop, putBack }`
  - Board view: `beginMove(cardId)`, `showCardAt(cardId, place)`, `endMove()`, `putCardBack(cardId, place, follow)`. New handlers: `startMove(cardId)`, `stepMove(direction)`, `saveMove()`, `cancelMove(byKey)`.
  - Menu action `card-arrows`, class `.is-moving`.

The split: the controller knows where the card is and what is said. `move-mode.js` moves the `<li>` in the page and listens for keys. Nothing is redrawn during the mode, so typed text, the scroll position and the button someone is about to click all survive.

- [ ] **Step 1: Write the check and see it fail**

`checks/step-4.mjs`. Task 9 adds the drag part where the comment says so.

```js
import { WIDTHS, THEMES, base, openBrowser, newPage, signIn, audit, check, finish, seedBoards, removeBoards } from "./lib.mjs";

const browser = await openBrowser();
const page = await newPage(browser);
await signIn(page);
await page.locator(".boards-heading").waitFor();
await removeBoards(page);
let ids = await seedBoards(page);

const open = async (id) => {
  await page.goto(base);
  await page.locator(`[data-action=open][data-id="${id}"]`).click();
  await page.locator(".board-heading").waitFor();
};
const fresh = async () => { await removeBoards(page); ids = await seedBoards(page); await open(ids.small); };
const button = (name) => page.getByRole("button", { name, exact: true });
const start = async (title) => {
  await button(`More actions: ${title}`).click();
  await button("Move with arrow keys").click();
};
const board = () => page.evaluate(() => [...document.querySelectorAll(".list-card")]
  .map((l) => [...l.querySelectorAll(".card-title")].map((c) => c.textContent.split(" ")[0]).join("|")).join(" / "));
const expectBoard = async (want, name) => { const got = await board(); check(got === want, name, got); };
const status = async (want) => {
  await page.waitForFunction((w) => document.getElementById("status").textContent === w, want, { timeout: 3000 }).catch(() => {});
  const got = await page.locator("#status").textContent();
  check(got === want, `announced: ${want}`, got);
};
const focusIs = async (want, name) => {
  const read = () => page.evaluate(() => document.activeElement.getAttribute("aria-label") ?? document.activeElement.tagName);
  await page.waitForFunction((w) => (document.activeElement.getAttribute("aria-label") ?? "").startsWith(w), want, { timeout: 2000 }).catch(() => {});
  const got = await read();
  check(got.startsWith(want), name, got);
};
const moving = () => page.locator(".is-moving").count();
let sent = [];
page.on("request", (r) => { if (r.url().endsWith("/move")) sent.push(r.postData()); });

const HOME = "Book|Write|Choose / Draft / ";
try {
  await fresh();

  // Every announcement in the spec's table, the edges, and one request per save.
  await start("Book the photographer");
  await status("Moving Book the photographer. Arrow keys move it, Enter saves, Escape cancels.");
  await focusIs("Open card: Book", "started: the title button");
  check((await moving()) === 1, "one outlined card");
  await page.keyboard.press("ArrowUp"); await status("Already first");
  await page.keyboard.press("ArrowLeft"); await status("No list to the left");
  await page.keyboard.press("ArrowDown"); await status("To do, 2 of 3");
  await page.keyboard.press("ArrowDown"); await status("To do, 3 of 3");
  await page.keyboard.press("ArrowDown"); await status("Already last");
  await page.keyboard.press("ArrowRight"); await status("Doing, 2 of 2"); // shorter list: the end
  await page.keyboard.press("ArrowRight"); await status("Review, 1 of 1"); // empty list
  await page.keyboard.press("ArrowRight"); await status("No list to the right");
  await focusIs("Open card: Book", "focus follows the card");
  const counts = await page.locator(".list-count").allTextContents();
  check(counts.join() === "2 cards,1 card,1 card", "counts follow the card", counts);
  await page.keyboard.press("Escape"); await status("Move canceled. Back in To do.");
  await expectBoard(HOME, "Escape puts it back");
  await focusIs("Open card: Book", "canceled: the title button");
  check(sent.length === 0, "nothing sent before Enter", sent);
  await start("Book the photographer");
  await page.keyboard.press("ArrowRight"); await status("Doing, 1 of 2");
  await page.keyboard.press("Enter"); await status("Moved to Doing, 1 of 2");
  await focusIs("More actions: Book", "saved: its menu button");
  await expectBoard("Write|Choose / Book|Draft / ", "saved order");
  check(sent.length === 1 && (await moving()) === 0, "one request", sent);
  await start("Book the photographer");
  await page.keyboard.press("Enter"); await status("Move canceled. Back in Doing.");
  check(sent.length === 1, "Enter without a move sends nothing");
  check(await page.locator(".board-heading").isVisible(), "and does not open the card");

  // Held keys. A second down() without up() is a key repeat.
  await fresh(); sent = [];
  await button("More actions: Write the menu").click();
  await button("Move with arrow keys").focus();
  await page.keyboard.down("Enter"); await page.keyboard.down("Enter"); await page.keyboard.down("Enter");
  check((await moving()) === 1 && sent.length === 0, "held Enter starts the mode and does not save");
  await page.keyboard.up("Enter");
  for (const combo of ["Alt+ArrowDown", "Control+ArrowDown", "Shift+ArrowDown"]) await page.keyboard.press(combo);
  await expectBoard(HOME, "arrows with a modifier do nothing");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.down("Space"); await page.keyboard.down("Space");
  await status("Moved to To do, 1 of 3");
  await page.keyboard.down("Space");
  await page.keyboard.up("Space");
  check(sent.length === 1 && await page.locator(".board-heading").isVisible(), "held Space saves once and opens nothing", sent);
  check((await page.locator(".menu:popover-open").count()) === 0, "and does not open the menu it lands on");

  // Leaving with the mouse: the click still lands, on another menu, the card's own menu, the title.
  await fresh(); sent = [];
  await start("Book the photographer"); await page.keyboard.press("ArrowRight");
  await button("More actions: Draft copy").click(); // this button shifts when the card leaves
  check((await page.locator("[id^=menu-card]:popover-open").count()) === 1, "a click elsewhere lands");
  await page.waitForTimeout(50);
  await expectBoard(HOME, "and puts the card back");
  await focusIs("More actions: Draft", "focus stays where I clicked");
  await page.keyboard.press("Escape");
  await start("Book the photographer"); await page.keyboard.press("ArrowRight");
  await button("More actions: Book the photographer").click();
  await page.waitForTimeout(50);
  await expectBoard(HOME, "its own menu puts it back");
  check(await button("Move with arrow keys").isVisible(), "with the menu open");
  await page.keyboard.press("Escape");
  await start("Book the photographer"); await page.keyboard.press("ArrowRight");
  await page.locator(".is-moving .card-title").click();
  check((await moving()) === 1 && await page.locator(".board-heading").isVisible(), "a click on the title does nothing");
  await page.keyboard.press("Tab");
  await page.waitForTimeout(50);
  await expectBoard(HOME, "Tab puts it back");
  await focusIs("More actions: Book", "Tab goes on to the next control");
  await start("Book the photographer"); await page.keyboard.press("ArrowDown");
  await page.locator(".board-heading").click();
  await page.waitForTimeout(50);
  await expectBoard(HOME, "a click on plain page puts it back");
  check(sent.length === 0, "none of that sent anything", sent);

  // Typed text, and a redraw in the middle.
  await button("Add card to Review").click(); await page.keyboard.type("Draft text");
  await page.route("**/api/lists/*/cards", async (r) => { await new Promise((d) => setTimeout(d, 700)); await r.continue(); });
  await page.keyboard.press("Enter");
  await start("Book the photographer"); await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(1200);
  await expectBoard("Write|Choose / Book|Draft / Draft", "a redraw keeps the preview");
  await focusIs("Open card: Book", "and the focus");
  await page.keyboard.press("Escape");
  await expectBoard("Book|Write|Choose / Draft / Draft", "and Escape still works");
  await page.unroute("**/api/lists/*/cards");

  // A failed save, and leaving the screen in the middle.
  await page.route("**/api/cards/*/move", (r) => r.fulfill({ status: 500, body: "" }));
  await start("Book the photographer"); await page.keyboard.press("ArrowRight"); await page.keyboard.press("Enter");
  await status("Couldn't move the card. It is back where it was.");
  await focusIs("Open card: Book", "failed: the card");
  await expectBoard("Book|Write|Choose / Draft / Draft", "failed: back where it was");
  await page.unroute("**/api/cards/*/move");
  await start("Book the photographer"); await page.keyboard.press("ArrowRight");
  await button("← Boards").click();
  await page.locator(".boards-heading").waitFor();
  await page.keyboard.press("Tab");
  check(await page.locator(".boards-heading").isVisible(), "leaving during a move breaks nothing");

  // DRAG (Task 9)

  // Phone: the view follows the card.
  await page.setViewportSize({ width: 320, height: 568 });
  await fresh();
  const shown = () => page.locator("#list-switcher").evaluate((s) => s.selectedOptions[0].textContent);
  await start("Write the menu"); await page.keyboard.press("ArrowRight");
  check((await shown()) === "Doing" && await page.locator(".is-moving").isVisible(), "phone: the view follows the card");
  await focusIs("Open card: Write", "phone: focus follows");
  await page.keyboard.press("Escape");
  check((await shown()) === "To do", "phone: Escape goes back to its list");
  await focusIs("Open card: Write", "phone: canceled, the title button");
  await start("Write the menu"); await page.keyboard.press("ArrowRight");
  await button("Add card to Doing").click();
  await page.waitForTimeout(50);
  check((await shown()) === "Doing", "phone: a click elsewhere stays on that list");
  await page.keyboard.press("Escape");
  await page.locator("#list-switcher").selectOption({ label: "To do" });
  await start("Write the menu"); await page.keyboard.press("ArrowRight"); await page.keyboard.press("Enter");
  await status("Moved to Doing, 2 of 2");
  await focusIs("More actions: Write", "phone: saved, its menu button");
  await open(ids.small);
  check((await shown()) === "Doing", "phone: the list is remembered");

  // The outline and the page width, everywhere.
  for (const theme of THEMES) {
    await page.evaluate((t) => localStorage.setItem("theme", t), theme);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      await open(ids.rough);
      await page.locator(".card-item:visible .menu-button").nth(1).click();
      await page.locator(".menu:popover-open [data-action=card-arrows]").click();
      await page.keyboard.press("ArrowRight");
      const now = await audit(page);
      const box = await page.locator(".is-moving").evaluate((el) => {
        const b = el.getBoundingClientRect();
        return { on: b.left >= 0 && b.right <= innerWidth && b.top < innerHeight && b.bottom > 0, line: getComputedStyle(el).outlineWidth };
      });
      check(now.sideways <= 0 && !now.small.length && box.on && box.line === "2px", `move mode ${width} ${theme}`, { now, box });
      await page.keyboard.press("Escape");
    }
  }
} finally {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(base);
  await removeBoards(page);
  await finish(browser);
}
```

In `checks/step-3.mjs`, the expected menu gets the new item first: `"Move with arrow keys,Move down,Move to Doing,Move to Review,Mark as done"`.

Run `node "$LOCALAPPDATA/Wend/frontend-pass/checks/step-4.mjs"` with the app started. Expected: it stops at "Move with arrow keys", which is not there yet.

- [ ] **Step 2: Write `js/after-click.js`**

`add-form.js` already has this wait inside it. Move mode needs the same one, so it gets its own file. New here: a `mouseup` over a scrollbar never arrives, so a move with no button down counts too.

```js
// With a mouse, focus moves on mousedown and the click comes on mouseup. Changing the page in between
// moves things under the pointer, and the click misses. afterClick(run) waits until the button is up
// and the click has been handled. With no button down, run comes right after the current event.
//
// A drag ends with dragend and no mouseup. A press on a scrollbar may end with neither, so a mouse
// that moves with no button down counts as well.
const ENDS = ["mouseup", "dragend", "mousemove"];

// One set of listeners for the whole app, so there is nothing to clean up per screen.
let mouseIsDown = false;
document.addEventListener("mousedown", () => { mouseIsDown = true; }, { capture: true });
for (const type of ENDS) {
  document.addEventListener(type, (e) => {
    if (type !== "mousemove" || e.buttons === 0) mouseIsDown = false;
  }, { capture: true });
}

export function afterClick(run) {
  if (!mouseIsDown) {
    setTimeout(run);
    return;
  }
  const done = new AbortController();
  for (const type of ENDS) {
    document.addEventListener(type, () => {
      if (mouseIsDown) return;
      done.abort();
      setTimeout(run);
    }, { capture: true, signal: done.signal });
  }
}
```

In `js/add-form.js`, add `import { afterClick } from "./after-click.js";`. In the `focusout` listener, replace everything from `if (!mouseIsDown) {` to the end of the `for` loop with:

```js
    afterClick(closeIfEmpty);
```

Shorten the comment above that listener to "An empty input closes when it loses focus, after the click that took the focus. See after-click.js." Delete the block "One pair of listeners for the whole app", with `let mouseIsDown` and its listeners.

- [ ] **Step 3: Write `js/board/move-mode.js`**

```js
import { isMenuOpen } from "../menu.js";
import { afterClick } from "../after-click.js";

const DIRECTIONS = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };

// Moves one card around the page with the arrow keys. This file knows the page: the outline, the keys,
// and the card's <li>, which is moved without redrawing anything. The controller knows where the card
// is and what is announced. showOnly(listId) switches the list on a small screen.
export function createMoveMode(root, { showOnly }) {
  let handlers = {};
  let moving = null; // { cardId, listening }

  const itemOf = (cardId) => root.querySelector(`.card-item[data-card-id="${cardId}"]`);
  const titleOf = (cardId) => root.querySelector(`.card-chip[data-card-id="${cardId}"]`);

  // Also called after a redraw, which takes the outline and the focus with it.
  function begin(cardId) {
    stop();
    moving = { cardId, listening: new AbortController() };
    itemOf(cardId)?.classList.add("is-moving");
    titleOf(cardId)?.focus();
    const { signal } = moving.listening;
    // Not the card's own focusout: moving the card in the page can cause one.
    for (const type of ["mousedown", "focusin"]) {
      document.addEventListener(type, onElsewhere, { capture: true, signal });
    }
  }

  function onElsewhere(e) {
    if (!root.isConnected) return stop(); // the user left this screen, and there is no hook for that
    if (!titleOf(moving.cardId)?.contains(e.target)) handlers.cancelMove(false);
  }

  function stop() {
    if (!moving) return;
    moving.listening.abort();
    itemOf(moving.cardId)?.classList.remove("is-moving");
    moving = null;
  }

  // Shows the card at { listId, index }, index among the other active cards.
  function place(cardId, { listId, index }) {
    const item = itemOf(cardId);
    const list = root.querySelector(`.list-card[data-list-id="${listId}"] .card-list`);
    if (!item || !list) return;
    const from = item.closest(".list-card");
    const focused = item.contains(document.activeElement) ? document.activeElement : null;
    const menu = item.querySelector(".menu:popover-open");
    const others = [...list.children].filter((el) => el !== item);

    // moveBefore keeps focus and an open menu, so a screen reader doesn't read the button again at
    // every step. A browser without it loses both, and the two lines below bring them back.
    list[list.moveBefore ? "moveBefore" : "insertBefore"](item, others[index] ?? null);
    item.dataset.listId = listId;
    if (menu && !menu.matches(":popover-open")) item.querySelector(".menu-button").click();
    if (focused && focused !== document.activeElement) focused.focus({ preventScroll: true });

    updateCount(from);
    updateCount(list.closest(".list-card"));
    item.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  function updateCount(list) {
    const count = list.querySelector(".list-count");
    if (!count) return; // this list is being renamed
    const n = list.querySelectorAll(".card-item").length;
    count.firstChild.data = n;
    count.lastChild.textContent = n === 1 ? " card" : " cards";
  }

  // follow: also show the card's own list, which only matters on a small screen. A click elsewhere
  // stays on the list it landed in, unless it landed on the card itself.
  function putBack(cardId, home, follow) {
    stop();
    const item = itemOf(cardId);
    const run = () => {
      if (!item?.isConnected) return; // the click redrew the board or left it
      if (follow || item.contains(document.activeElement)) showOnly(home.listId);
      place(cardId, home);
    };
    if (follow) run();
    else afterClick(run);
  }

  function bind(boardHandlers) {
    handlers = boardHandlers;

    root.addEventListener("keydown", (e) => {
      // A held Enter or Space repeats. Focus moves when a move starts and when it is saved, so the
      // repeat would land on another button of the card and press it.
      const confirms = e.key === "Enter" || e.key === " ";
      if (confirms && e.repeat && e.target.closest(".card-item")) e.preventDefault();

      if (!moving || e.target !== titleOf(moving.cardId) || isMenuOpen()) return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return; // Alt+Left is Back
      const direction = DIRECTIONS[e.key];
      if (direction) {
        e.preventDefault(); // no scrolling
        handlers.stepMove(direction);
      } else if (confirms) {
        e.preventDefault(); // no click, which would open the card
        if (!e.repeat) handlers.saveMove();
      } else if (e.key === "Escape") {
        handlers.cancelMove(true);
      }
    });
  }

  return { bind, begin, place, stop, putBack };
}
```

- [ ] **Step 4: Wire it into `js/board/view.js`**

Import it: `import { createMoveMode } from "./move-mode.js";`. Then five edits.

1. Under `const wide = matchMedia(...)`:

```js
  const moveMode = createMoveMode(root, { showOnly });
```

2. In `renderCard`, the menu's `items` start with the new one:

```js
                  (lists.length > 1 || cards.length > 1) && { action: "card-arrows", label: "Move with arrow keys", data },
```

3. Replace `focusListHeading`. On a small screen the list can be hidden, and a hidden heading can't take focus:

```js
  function focusListHeading(listId) {
    if (find(`#list-${listId}-title`) && !isListShown(listId)) showList(listId);
    moveFocus(find(`#list-${listId}-title`)) || focusHeading();
  }
```

4. Under `showList`:

```js
  // The same without a redraw, for a card that is being moved.
  function showOnly(listId) {
    if (wide.matches) return; // every list shows
    ui.selectedListId = listId;
    for (const list of root.querySelectorAll(".list-card")) {
      list.classList.toggle("is-current", Number(list.dataset.listId) === listId);
    }
    find(".list-switcher").value = listId;
  }

  function beginMove(cardId) {
    reveal(cardId);
    moveMode.begin(cardId);
  }
  function showCardAt(cardId, place) {
    showOnly(place.listId);
    moveMode.place(cardId, place);
  }
```

5. In `bindActions`: `moveMode.bind(handlers);` right under `bindMenus(root);`, and `case "card-arrows": return handlers.startMove(cardId);` above `case "card-up"`. In the returned object, add:

```js
    beginMove, showCardAt, endMove: moveMode.stop, putCardBack: moveMode.putBack,
```

- [ ] **Step 5: Wire it into `js/board/controller.js`**

Import `withCardAt` too. Replace the line `let moving = false; ...` with:

```js
  let savingId = null; // the card whose move is being saved. One at a time, however it was started.
  let mode = null; // move mode: { cardId, home, place }, both as in arrange.js
```

In `moveCard`, `if (moving) {` becomes `if (savingId !== null) {`, `moving = true;` becomes `savingId = cardId;`, and `moving = false;` becomes `savingId = null;`.

Replace the `openCard` handler. In Firefox a Space that saved the move can still click the button on its way up:

```js
    openCard: (cardId) => {
      if (cardId !== mode?.cardId && cardId !== savingId) onOpenCard?.(cardId);
    },
```

Add these handlers above `stepCard`:

```js
    startMove: (cardId) => {
      const home = placeOf(lists, cardId);
      if (!home) return;
      if (savingId !== null) return announce("Still saving the last move.");
      mode = { cardId, home, place: home };
      view.beginMove(cardId);
      announce(moveText.started(cardAt(home).title));
    },
    stepMove: (direction) => {
      const preview = withCardAt(lists, mode.cardId, mode.place);
      const step = stepPlace(preview, mode.cardId, direction);
      if (step.edge) return announce(moveText.edge(step.edge));
      mode.place = step.place;
      view.showCardAt(mode.cardId, step.place);
      const list = withCardAt(lists, mode.cardId, step.place).find((l) => l.id === step.place.listId);
      announce(moveText.step(list.title, step.place.index + 1, activeCards(list).length));
    },
    saveMove: async () => {
      const { cardId, home, place } = mode;
      if (serverPosition(lists, cardId, place) === null) return cancelMove(true);
      mode = null;
      view.endMove(); // the card stays where it is shown until the reload lands
      const saved = await moveCard(cardId, place);
      // On a small screen the view followed the card. Remember that list, as the select does.
      if (saved && !view.isListShown(home.listId)) setSelectedListId(boardId, place.listId);
    },
    cancelMove,
```

Add under `listOf`:

```js
  const cardAt = (place) => activeCards(lists.find((l) => l.id === place.listId))[place.index];

  // byKey: Escape. Otherwise focus or a click went somewhere else, and stays there.
  function cancelMove(byKey) {
    const { cardId, home } = mode;
    mode = null;
    view.putCardBack(cardId, home, byKey);
    announce(moveText.canceled(lists.find((l) => l.id === home.listId).title));
  }

  // An earlier save can finish during move mode, and its reload redraws the board.
  function resumeMove() {
    const home = placeOf(lists, mode.cardId);
    if (!home) {
      const { listId } = mode.home;
      mode = null;
      view.endMove();
      view.focusListHeading(listId);
      announce(CARD_GONE);
      return;
    }
    const target = lists.find((l) => l.id === mode.place.listId);
    const room = target ? activeCards(target).filter((c) => c.id !== mode.cardId).length : 0;
    mode.home = home;
    mode.place = target ? { listId: target.id, index: Math.min(mode.place.index, room) } : home;
    view.showCardAt(mode.cardId, mode.place);
    view.beginMove(mode.cardId);
  }
```

In `model.subscribe`, add `if (mode) resumeMove();` under `view.render(board);`.

- [ ] **Step 6: Style it**

In `css/app.css`, replace `.card-list:empty { display: none; }`. A list that lost its last card during a move keeps some white space, so `:empty` no longer matches:

```css
.card-list:not(:has(.card-item)) { display: none; }
```

Under `.card-item:hover { ... }`:

```css
/* Being moved with the arrow keys. A real outline, so forced colors shows it too. */
.card-item.is-moving {
  outline: 2px solid var(--accent-strong);
  outline-offset: 1px;
  background: color-mix(in srgb, var(--accent) 14%, var(--surface-3));
}
```

- [ ] **Step 7: Run the checks and stage**

```bash
for f in $(find Wend.Api/wwwroot/js -name '*.js'); do node --check "$f" || echo "BAD $f"; done
grep -n 'mouseIsDown' Wend.Api/wwwroot/js/add-form.js || echo "moved out"
node "$LOCALAPPDATA/Wend/frontend-pass/checks/step-3.mjs"
node "$LOCALAPPDATA/Wend/frontend-pass/checks/step-4.mjs"
git add Wend.Api/wwwroot
```

Expected: no `BAD` line, `moved out`, and `all ok` twice.

### Task 9: Mouse drag

**Files:**
- Create: `js/board/drag.js`
- Modify: `js/board/arrange.js`, `js/board/view.js`, `js/board/controller.js`, `js/main.js`, `css/app.css`, `Wend.Tests/js/arrange.test.js`, `checks/step-4.mjs`

**Interfaces:**
- Consumes: `placeOf`, the private `moveCard(cardId, place)`, `savingId`.
- Produces: `dropIndex(middles, y) => number` in `arrange.js`; `bindDrag(root, { isHome, onDrop })`; board handler `dropCard(cardId, place)`; `li.card-item[draggable=true]` with a mouse or trackpad; `data-drop="before|after"` on the element that carries the drop line; class `.is-dragging`.

- [ ] **Step 1: Write the test and see it fail**

Append to `Wend.Tests/js/arrange.test.js`, and add `dropIndex` to its import:

```js
test("a drop lands before the first card whose middle is below the pointer", () => {
  const middles = [100, 160, 220];
  assert.equal(dropIndex(middles, 40), 0); // above them all, for example over the list's name
  assert.equal(dropIndex(middles, 99), 0);
  assert.equal(dropIndex(middles, 101), 1);
  assert.equal(dropIndex(middles, 200), 2);
  assert.equal(dropIndex(middles, 900), 3); // over "Add card", or below the list's last card
  assert.equal(dropIndex([], 50), 0); // an empty list
});
```

Run: `node --test Wend.Tests/js/*.test.js`
Expected: FAIL, `arrange.js` has no export named `dropIndex`.

- [ ] **Step 2: Append to `js/board/arrange.js`**

```js

// Where a card dropped at height y lands. middles: the vertical middle of each active card in the
// list, top to bottom, without the card being dragged.
export function dropIndex(middles, y) {
  return middles.filter((middle) => middle < y).length;
}
```

Run the tests again. Expected: `pass 19`.

- [ ] **Step 3: Add the drag checks and see them fail**

In `checks/step-4.mjs`, replace the line `// DRAG (Task 9)` with:

```js
  // Drag. The mouse goes down on the card's title, inside the button.
  const grab = async (title, selector = ".card-title") => {
    const box = await page.locator(".card-item", { hasText: title }).locator(selector).first().boundingBox();
    await page.mouse.move(box.x + 12, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + 24, box.y + box.height / 2 + 4, { steps: 3 });
  };
  const over = async (selector, part = 0.5) => {
    const box = await page.locator(selector).first().boundingBox();
    const [x, y] = [box.x + box.width / 2, box.y + box.height * part];
    await page.mouse.move(x, y, { steps: 4 });
    await page.mouse.move(x + 1, y); // the first move onto an element only enters it, the next one is a dragover
    await page.waitForTimeout(50);
  };
  const line = () => page.evaluate(() => {
    const el = document.querySelector("[data-drop]");
    if (!el) return "none";
    const drawn = getComputedStyle(el, "::after");
    return `${el.dataset.drop} ${el.querySelector(".card-title, .list-title").textContent.split(" ")[0]} ${drawn.height}`;
  });
  const cardAt = (title) => `.card-item:has(.card-chip[aria-label*="${title}"])`;
  const list = (name) => `.list-card[aria-label="${name}"]`;

  await fresh(); sent = [];
  await grab("Book the photographer"); await over(cardAt("Write"), 0.2);
  check((await line()) === "none", "no line where the card already is", await line());
  await over(cardAt("Choose"), 0.2);
  check((await line()) === "before Choose 3px", "line above the card it lands before", await line());
  await over(cardAt("Choose"), 0.8);
  check((await line()) === "after Choose 3px", "line under the last card", await line());
  await over(`${list("Review")} .add-button`);
  check((await line()) === "after Review 3px", "line in an empty list", await line());
  await over(".board-heading");
  check((await line()) === "none", "no line outside the lists", await line());
  await over(cardAt("Draft"), 0.2); await page.mouse.up();
  await status("Moved to Doing, 1 of 2");
  await expectBoard("Write|Choose / Book|Draft / ", "dropped above a card in another list");
  await focusIs("More actions: Book", "dropped: its menu button");
  check((await line()) === "none" && (await page.locator(".is-dragging").count()) === 0, "nothing left behind");
  check(await page.locator(".board-heading").isVisible(), "the drop did not open the card");
  await grab("Write the menu"); await over(`${list("To do")} .add-button`); await page.mouse.up();
  await status("Moved to To do, 2 of 2");
  await expectBoard("Choose|Write / Book|Draft / ", "dropped at the end of its own list");
  sent = [];
  await grab("Choose fonts"); await over(cardAt("Write"), 0.2); await page.mouse.up();
  await page.waitForTimeout(200);
  check(sent.length === 0, "dropped where it was: nothing sent", sent);

  // Done cards between, and the Done strip.
  await fresh();
  await button("More actions: Write the menu").click();
  await button("Mark as done").click();
  await page.locator(".done-strip").waitFor();
  sent = [];
  await grab("Book the photographer"); await over(".done-toggle");
  check((await line()) === "none", "the Done strip is no target", await line());
  await page.mouse.up(); await page.waitForTimeout(200);
  check(sent.length === 0, "a drop on it does nothing", sent);
  await page.locator(".done-toggle").click();
  check((await page.locator(".done-item-row[draggable]").count()) === 0, "a done card can't be dragged");
  await grab("Book the photographer"); await over(cardAt("Choose"), 0.8); await page.mouse.up();
  await status("Moved to To do, 2 of 2");
  check(sent.at(-1)?.endsWith('"position":2}'), "the done card is counted in what is sent", sent);

  // Drags that must not start: menu button, inside the menu, the card in move mode.
  await fresh(); sent = [];
  await grab("Book the photographer", ".menu-button"); await over(cardAt("Draft"));
  check((await line()) === "none", "no drag from the menu button"); await page.mouse.up();
  await button("More actions: Book the photographer").click();
  const item = await page.locator(".menu:popover-open .menu-item").nth(2).boundingBox();
  await page.mouse.move(item.x + 10, item.y + 10); await page.mouse.down();
  await over(cardAt("Draft"));
  check((await line()) === "none", "no drag from inside the menu"); await page.mouse.up();
  await page.keyboard.press("Escape");
  await start("Book the photographer");
  await grab("Book the photographer"); await over(cardAt("Draft"));
  check((await line()) === "none", "no drag of the card in move mode"); await page.mouse.up();
  await page.locator(".board-heading").click();
  await page.waitForTimeout(100);
  check(sent.length === 0, "none of that sent anything", sent);

  // Another card dragged during move mode: the mode ends, the drag works.
  await start("Book the photographer"); await page.keyboard.press("ArrowDown");
  await grab("Choose fonts"); await over(cardAt("Draft"), 0.2); await page.mouse.up();
  await status("Moved to Doing, 1 of 2");
  await expectBoard("Book|Write / Choose|Draft / ", "a drag ends move mode and still works");

  // Foreign drops: a file, text, a card from another tab.
  const foreign = (kind) => page.evaluate((k) => {
    const data = new DataTransfer();
    if (k === "file") data.items.add(new File(["x"], "x.txt"));
    if (k === "text") data.setData("text/plain", "hello");
    if (k === "card") data.setData("application/x-wend-card", "1");
    const target = document.querySelector(".card-item");
    const { x, y } = target.getBoundingClientRect();
    const fire = (type) => !target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data, clientX: x + 5, clientY: y + 5 }));
    return [fire("dragover"), fire("drop")].join();
  }, kind);
  sent = [];
  check((await foreign("file")) === "true,true", "a file is refused, so the browser doesn't open it");
  check((await foreign("text")) === "false,false" && (await foreign("card")) === "false,false", "text and foreign cards are left alone");
  // The board redraws during a drag, which removes the card that is being dragged.
  await grab("Book the photographer");
  await page.evaluate(() => document.querySelector("[data-action=list-rename]").click());
  await over(cardAt("Draft"), 0.9); await page.mouse.up();
  await page.waitForTimeout(300);
  sent = [];
  await page.mouse.move(600, 500);
  await foreign("card");
  check(sent.length === 0, "a drag that lost its card leaves nothing behind", sent);

  // One move at a time, across the three ways.
  await fresh(); sent = [];
  await page.route("**/api/cards/*/move", async (r) => { await new Promise((d) => setTimeout(d, 600)); await r.continue(); });
  await grab("Book the photographer"); await over(cardAt("Draft"), 0.2); await page.mouse.up();
  await grab("Write the menu"); await over(cardAt("Draft"), 0.2); await page.mouse.up();
  await status("Still saving the last move.");
  await start("Choose fonts");
  check((await moving()) === 0, "move mode does not start during a save");
  await status("Moved to Doing, 1 of 2");
  check(sent.length === 1, "two quick drags: one request", sent);
  await page.unroute("**/api/cards/*/move");
  const touch = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 800 }, storageState: await page.context().storageState() });
  const phone = await touch.newPage();
  await phone.goto(base);
  await phone.locator(`[data-action=open][data-id="${ids.small}"]`).click();
  await phone.locator(".card-item").first().waitFor();
  check((await phone.locator(".card-item[draggable]").count()) === 0, "touch: cards are not draggable");
  await touch.close();
```

Run it. Expected: the drag checks fail, everything above them still passes.

- [ ] **Step 4: Write `js/board/drag.js`**

```js
import { dropIndex } from "./arrange.js";

// A private type. As text/plain, the browser would type the card's title into an open "Add card" input.
const CARD_TYPE = "application/x-wend-card";

// A press on one of these is meant for the control, not for the card around it.
const CONTROLS = ".menu-button, [popover], input, label";

// Mouse drag with the browser's built-in drag and drop. The whole card is draggable and not its title
// button, because Firefox before 147 can't drag a button.
//   isHome(cardId, place)  true when the card is already there: no line, and the drop sends nothing
//   onDrop(cardId, place)
export function bindDrag(root, { isHome, onDrop }) {
  let cardId = null; // remembered here, so a file, text or a card from another tab is never a card
  let pressed = null; // dragstart only names the <li>, so remember what the mouse went down on

  function clearLine() {
    root.querySelector("[data-drop]")?.removeAttribute("data-drop");
  }
  function clear() {
    clearLine();
    root.querySelector(".is-dragging")?.classList.remove("is-dragging");
    cardId = null;
  }

  // { listId, index, mark } under the pointer, or null where a card can't land.
  function placeUnder(e) {
    if (cardId === null || !e.dataTransfer.types.includes(CARD_TYPE)) return null;
    const list = e.target.closest?.(".list-card");
    if (!list || e.target.closest(".done-strip")) return null;
    const cards = [...list.querySelectorAll(".card-item")].filter((el) => Number(el.dataset.cardId) !== cardId);
    const index = dropIndex(cards.map((el) => {
      const { top, height } = el.getBoundingClientRect();
      return top + height / 2;
    }), e.clientY);
    // The line sits above the next card, under the last one, or under the name of an empty list.
    const mark = cards[index] ? [cards[index], "before"] : [cards.at(-1) ?? list.querySelector(".list-head"), "after"];
    return { listId: Number(list.dataset.listId), index, mark };
  }

  root.addEventListener("mousedown", (e) => {
    pressed = e.target;
    clear(); // a redraw can remove the card during a drag, and then dragend never gets here
  }, { capture: true });

  root.addEventListener("dragstart", (e) => {
    if (!e.target.matches?.(".card-item")) return; // selected text or a link: the browser's own drag
    if (pressed?.closest(CONTROLS) || e.target.classList.contains("is-moving")) {
      e.preventDefault();
      return;
    }
    const item = e.target;
    cardId = Number(item.dataset.cardId);
    e.dataTransfer.setData(CARD_TYPE, String(cardId));
    e.dataTransfer.effectAllowed = "move";
    requestAnimationFrame(() => { if (cardId !== null) item.classList.add("is-dragging"); }); // after the drag image is taken
  });

  root.addEventListener("dragover", (e) => {
    const place = placeUnder(e);
    clearLine();
    if (!place) return;
    e.preventDefault(); // this is what allows the drop
    e.dataTransfer.dropEffect = "move";
    if (!isHome(cardId, place)) place.mark[0].dataset.drop = place.mark[1];
  });

  root.addEventListener("dragleave", (e) => {
    if (!root.contains(e.relatedTarget)) clearLine();
  });

  root.addEventListener("drop", (e) => {
    const place = placeUnder(e);
    if (!place) return;
    e.preventDefault();
    const dropped = cardId;
    clear();
    onDrop(dropped, { listId: place.listId, index: place.index });
  });

  root.addEventListener("dragend", clear);
  // The drag is over when the mouse moves again. Same reason as in mousedown.
  root.addEventListener("mousemove", () => { if (cardId !== null) clear(); });
}
```

- [ ] **Step 5: Wire it in**

`js/board/view.js`: import `bindDrag` from `./drag.js`, and `placeOf` next to `activeCards`. Under `const moveMode = ...`:

```js
  // Not for touch: a long press on a card would start a drag.
  const mouse = matchMedia("(hover: hover) and (pointer: fine)");
```

In `renderCard`, the `<li>` line becomes:

```js
            <li class="card-item" data-card-id="${card.id}" data-list-id="${list.id}"${mouse.matches ? ' draggable="true"' : ""}>
```

In `bindActions`, under `moveMode.bind(handlers);`:

```js
    bindDrag(root, {
      isHome: (cardId, place) => {
        const home = placeOf(lastBoard.lists, cardId);
        return home?.listId === place.listId && home.index === place.index;
      },
      onDrop: handlers.dropCard,
    });
```

`js/board/controller.js`, above `startMove`. The card changes place when the reload lands, not before, so a failed save has nothing to undo:

```js
    dropCard: (cardId, place) => moveCard(cardId, place),
```

`js/main.js`, right above `function mount(`. It counts for every screen, because the browser replaces Wend with the file wherever it is dropped:

```js
// The browser opens a file that is dropped on the page. Refuse it on every screen.
for (const type of ["dragover", "drop"]) {
  window.addEventListener(type, (e) => {
    if (!e.dataTransfer?.types.includes("Files")) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "none";
  });
}
```

`css/app.css`, under `.card-item.is-moving { ... }`:

```css
.card-item.is-dragging { opacity: 0.5; }

/* Where a dragged card lands. Drawn in the gap between two cards, so nothing moves. */
[data-drop] { position: relative; }
[data-drop]::after {
  content: "";
  position: absolute;
  inset-inline: 0;
  block-size: 3px;
  border-radius: var(--radius-pill);
  background: var(--accent-strong);
}
[data-drop="before"]::after { inset-block-start: -7px; }
[data-drop="after"]::after { inset-block-end: -7px; }
@media (forced-colors: active) {
  [data-drop]::after { background: Highlight; forced-color-adjust: none; }
}
```

- [ ] **Step 6: Run everything**

```bash
for f in $(find Wend.Api/wwwroot/js -name '*.js'); do node --check "$f" || echo "BAD $f"; done
node --test Wend.Tests/js/*.test.js
node "$LOCALAPPDATA/Wend/frontend-pass/checks/step-3.mjs"
node "$LOCALAPPDATA/Wend/frontend-pass/checks/step-4.mjs"
```

Expected: no `BAD` line, `pass 19`, and `all ok` twice. What `step-4.mjs` covers:

| Checked | Expected |
|---|---|
| All six kinds of announcement, all four edges | the spec's exact words |
| Counts in the list heads during a move | follow the card |
| Escape; Enter without a move | back in place, nothing sent |
| Held Enter, held Space, arrows with Alt, Ctrl, Shift | one start, one save, no effect |
| A click on another menu, on its own menu, on the title, on plain page; Tab | the card goes back and the click lands; the title does nothing |
| An "Add card" save that lands during move mode | the preview and the focus stay |
| Save answers 500; leaving the screen in the middle | back where it was with focus on the card; no error |
| 320 px | the view follows; Escape goes back; a click elsewhere stays; a save is remembered |
| Drop line | 3 px above, under, in an empty list; none at home, on the Done strip or outside |
| Drop in another list, at the end, at home, around a done card | right order; at home sends nothing; the done card is counted |
| Drag from the menu button, the open menu, the card in move mode | no drag |
| File, text, card from another tab, redraw during a drag | nothing happens |
| Two quick drags and a move mode on a slow connection | one request |
| Touch screen | no `draggable` |
| Move mode at 320, 768, 1024, 1280, 1600 and 1920 px, dark and light, 20 lists | card on screen, 2 px outline, no sideways page scroll, controls 44 px |

- [ ] **Step 7: Run the .NET tests**

Stop the app. Run: `dotnet test`, as one process.
Expected: 318 passed, 0 failed.

- [ ] **Step 8: Commit**

```bash
git add Wend.Api/wwwroot Wend.Tests/js
git commit -m "Move cards with the mouse and with the arrow keys" -m "Move with arrow keys outlines a card, shows each step on the board and saves once with Enter. Escape or a click elsewhere puts it back. With a mouse or trackpad a card can be dragged, and a line shows where it lands. Both use the position rule and the move endpoint the menu already uses, and one move saves at a time."
```

- [ ] **Step 9: STOP. I look, and I test by hand**

Start the app and show the board at 320 and 1280 px, in dark and light: a card in move mode, and a drag with the line showing. Build step 5 does not start before I say yes. Changes go into this commit with `git commit --amend`, as long as it is not pushed.

**With NVDA, by me,** in browse mode and in focus mode:

1. Open a card's menu. NVDA says the button's name with the card's title, and that it is collapsed or expanded.
2. "Move with arrow keys" from the menu. The start text is read. In browse mode NVDA should switch to focus mode on the title button by itself. If it does not, the arrows belong to NVDA, and the menu moves are the way: that is by design, but I write it down.
3. Every arrow step, both edges and the save are read out once. Nothing is read twice.
4. Escape, and Tab away: "Move canceled" is read.
5. All menu moves work without move mode.
6. A move with the network off (F12, Offline): the load error is read. A move that answers 500 can't be made by hand, the script covers it.
7. Add a card, delete one from its card screen, and Undo.

The result goes in the pull request.

**In Firefox 147 or newer, by me.** There is none on this machine, so none of this has been tested:

1. Drag a card from its title, from its edge, and from its menu button (that one must not start).
2. Drop a text file on the board: Firefox must not open it.
3. Save a move with Space: the card must not open.
4. Open a card menu and press Escape: the menu closes and focus is on its button.
5. Click another card's button during move mode: the click lands.

**Decided 2026-12-28:** "Move with arrow keys" also shows on phones. A page can't tell whether a keyboard is connected, the other menu moves always work, and a tap elsewhere cancels it.

---

# Build step 5: card screen

### Task 10: The card screen

**Files:**
- Modify: `js/card/view.js` (whole file), `js/card/checklist.js` (whole file), `js/card/labels.js`, `js/card/controller.js`, `js/add-form.js` (one line), `js/settings/view.js` (one line), `css/app.css`
- Create, outside the repo: `checks/step-5.mjs`; edit `checks/step-2.mjs`

**Interfaces:**
- Consumes: `takeDrafts(root)`, `putDrafts(root, drafts)`, `wendIcon`, `icon`, `formatDate`. The controller keeps the `onSaveFailed` calls from part 1.
- Produces, unchanged for `main.js`: `view.focusHeading()`, `view.focusItem(id)`, `.item-form input`. New: `view.focusSaveNotes()`. `focusEditToggle`, `focusDoneToggle` and the rest keep their names, and none of them uses `this`.
- DOM: `.card-view > .back-link, .card-top, aside.card-rail, .card-main`. That is also the reading order, the tab order and the order on a phone.

What the redesign must hold on to: the card response has no board title, so the back button keeps saying "← Board". Editing stays one form with both fields in the left column, and the rail hides its due date meanwhile, so it never shows an old date beside the field.

- [ ] **Step 1: Write the check and see it fail**

`checks/step-5.mjs`:

```js
import { WIDTHS, THEMES, base, openBrowser, newPage, signIn, audit, check, finish, seedBoards, removeBoards } from "./lib.mjs";

const browser = await openBrowser();
const page = await newPage(browser);
await signIn(page);
await page.locator(".boards-heading").waitFor();
await removeBoards(page);
const ids = await seedBoards(page);
await page.evaluate(async (boardId) => {
  const send = (method, path, body) => fetch(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const board = await (await fetch(`/api/boards/${boardId}`)).json();
  const [card] = board.lists[0].cards;
  for (const [name, colour] of [["Ceremony", "mint"], ["x\" onfocus=\"alert(1)", "rose"]]) await send("POST", `/api/boards/${boardId}/labels`, { name, colour });
  await send("PUT", `/api/cards/${card.id}`, { title: card.title, description: "First line\nSecond line", dueDate: "2027-01-05" });
  for (const text of ["Ask for prices", "B".repeat(120), "Sign"]) await send("POST", `/api/cards/${card.id}/checklist-items`, { text });
}, ids.small);

const button = (name) => page.getByRole("button", { name, exact: true });
const open = async (title = "Book the photographer") => {
  await page.goto(base);
  await page.locator(`[data-action=open][data-id="${ids.small}"]`).click();
  await page.locator(`.card-chip[aria-label^="Open card: ${title}"]`).click();
  await page.locator(".card-heading").waitFor();
};
const focusIs = async (want, name) => {
  const read = () => page.evaluate(() => {
    const el = document.activeElement;
    return el.getAttribute("aria-label") ?? el.labels?.[0]?.innerText.trim() ?? (el.matches("button") ? el.textContent.trim() : el.className || el.tagName);
  });
  let got = await read();
  for (let i = 0; i < 20 && !got.startsWith(want); i += 1) { await page.waitForTimeout(50); got = await read(); }
  check(got.startsWith(want), name, got);
};

try {
  await open();
  await focusIs("card-heading", "opened: the heading");
  const rail = () => page.locator(".card-rail").innerText();
  check(/List\s+To do\s+Due\s+05\.01\.2027\s+Labels[\s\S]+Mark as done\s+Edit card$/i.test(await rail()), "the rail, in order", await rail());

  // Done is a button without its setting. Delete only shows in edit mode, last.
  await button("Mark as done").click();
  await focusIs("Mark as not done", "marked as done: the same button");
  await button("Mark as not done").click();
  await focusIs("Mark as done", "and back");
  check((await button("Delete card").count()) === 0, "no Delete card outside edit mode");
  await button("Edit card").click();
  await focusIs("Stop editing", "edit mode: the same button");
  check(/Stop editing\s+Delete card$/.test(await rail()) && !/05\.01\.2027/.test(await rail()), "Delete card is last, and the due date has left the rail", await rail());

  // Unsaved text survives what happens beside it.
  const notes = page.getByRole("textbox", { name: "Notes" });
  await notes.fill("Typed, not saved");
  await page.getByLabel("Due date").fill("2027-02-01");
  await button("Choose labels").click();
  await page.getByRole("checkbox", { name: "Ceremony" }).click();
  await page.locator(".labels-attached .label-chip").waitFor();
  check((await notes.inputValue()) === "Typed, not saved" && (await page.getByLabel("Due date").inputValue()) === "2027-02-01", "ticking a label keeps the typed text");
  await focusIs("Ceremony", "ticked label: the same checkbox");
  await button("Create a new label").click();
  await focusIs("Label name", "new label: its name");
  await page.keyboard.type("Venue"); await page.keyboard.press("Enter");
  await page.getByRole("checkbox", { name: "Venue" }).waitFor();
  await focusIs("Ceremony", "created label: back in the picker");
  await button("Delete label Venue").click();
  await page.getByRole("checkbox", { name: "Venue" }).waitFor({ state: "detached" });
  await focusIs("Ceremony", "deleted label: the picker");
  await page.keyboard.press("Escape");
  await focusIs("Choose labels", "Escape closes the picker first");
  check(await notes.isVisible(), "and only the picker");

  // Leaving edit mode with unsaved text asks first. A "no" keeps everything.
  let asked = "";
  page.removeAllListeners("dialog"); // newPage() says yes to every question
  page.once("dialog", (d) => { asked = d.message(); d.dismiss(); });
  await button("Stop editing").click();
  page.on("dialog", (d) => d.accept());
  check(asked === "Discard your changes to this card?" && (await notes.inputValue()) === "Typed, not saved", "unsaved notes: asks, and no keeps them", asked);

  // A label name survives a redraw.
  await page.route("**/complete", async (r) => { await new Promise((d) => setTimeout(d, 500)); await r.continue(); });
  await button("Choose labels").click();
  await button("Mark as done").click();
  await button("Create a new label").click();
  await page.keyboard.type("Half a name", { delay: 60 });
  await page.waitForTimeout(300);
  check((await page.getByRole("textbox", { name: "Label name" }).inputValue()) === "Half a name", "a redraw keeps the label name");
  await focusIs("Label name", "and the focus");
  await page.unroute("**/complete");
  await page.keyboard.press("Escape");
  await button("Mark as not done").click();
  await focusIs("Mark as done", "not done again");

  // Saving: a failure keeps text and focus, a success keeps focus.
  await page.route("**/api/cards/*", (r) => (r.request().method() === "PUT" ? r.abort() : r.continue()));
  await button("Save changes").click();
  await page.locator(".toast-danger").waitFor();
  check((await notes.inputValue()) === "Typed, not saved", "failed save keeps the text");
  await focusIs("Save changes", "failed save: the button");
  await page.unroute("**/api/cards/*");
  await button("Save changes").click();
  await page.waitForTimeout(300);
  await focusIs("Save changes", "saved: the button");
  await page.getByLabel("Due date").focus();
  await page.keyboard.press("Enter"); // Enter in a date field redraws while it has focus
  await page.waitForTimeout(300);
  await focusIs("Due date", "saved from the date field: still there");
  await page.locator(".card-heading").press("Escape").catch(() => {});
  await page.waitForTimeout(100);
  await focusIs("Edit card", "Escape leaves edit mode");
  check(/01\.02\.2027/.test(await rail()) && (await page.locator(".card-notes").textContent()) === "Typed, not saved", "both were saved");

  // Title.
  await button("Rename: Book the photographer").click();
  await page.keyboard.press("Escape");
  await focusIs("Rename: Book", "title, Escape: its button");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Book a photographer"); await page.keyboard.press("Enter");
  await focusIs("Rename: Book a", "title renamed: its button");

  // Checklist: add twice in a row with a slow save, rename, check, move, delete, undo.
  const add = page.getByRole("textbox", { name: "Add a checklist item" });
  await page.route("**/checklist-items", async (r) => { await new Promise((d) => setTimeout(d, 300)); await r.continue(); });
  await add.click(); await page.keyboard.type("Once");
  await page.keyboard.press("Enter"); await page.keyboard.press("Enter"); await page.keyboard.type(" more");
  await page.waitForTimeout(800);
  const texts = () => page.locator(".checklist-row .rename-trigger").allTextContents();
  check((await texts()).filter((t) => t === "Once").length === 1, "Enter twice adds one item", await texts());
  check((await add.inputValue()) === "Once more", "text typed during the save stays", await add.inputValue());
  await page.unroute("**/checklist-items");
  await page.keyboard.press("Enter");
  await button("Rename: Once more").waitFor();
  check((await add.inputValue()) === "", "a saved item clears the input");
  await focusIs("Add a checklist item", "added: the input");
  await button("Rename: Sign").click(); await page.keyboard.type("Sign it"); await page.keyboard.press("Enter");
  await focusIs("Rename: Sign it", "item renamed: its button");
  await page.getByRole("checkbox", { name: "Mark done: Sign it" }).click();
  await focusIs("✓ Done (1)", "item checked: the Done strip's button");
  check((await page.locator(".checklist-title").innerText()).replace(/\s+/g, " ") === "Checklist, 1 of 5", "the count", await page.locator(".checklist-title").innerText());
  await button("Edit card").click();
  await button("Move down: Ask for prices").click();
  await focusIs("Move down: Ask", "item moved: the same button");
  await button("Delete: Once").click();
  await focusIs("Add a checklist item", "item deleted: the input");
  await button("Undo").click();
  await focusIs("Mark done: Once", "undo: the item");

  // Delete the card, and undo.
  await button("Edit card").click();
  await button("Delete card").click();
  await focusIs("board-heading", "card deleted: the board heading");
  await button("Undo").click();
  await focusIs("Open card: Book a", "undo: the card on the board");

  // Layout: every width and theme, plain and with everything open.
  for (const theme of THEMES) {
    await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await open("Book a");
      const plain = await audit(page);
      await button("Edit card").click();
      await button("Choose labels").click();
      const picker = await audit(page);
      await button("Edit label Ceremony").click();
      const full = await audit(page);
      const m = await page.evaluate(() => {
        const box = (s) => document.querySelector(s).getBoundingClientRect();
        const [top, rail, main] = [".card-top", ".card-rail", ".card-main"].map(box);
        const rows = [".item-form", ".label-form-actions"].map((s) => [...document.querySelector(s).children].map((el) => el.getBoundingClientRect()));
        return {
          stacked: top.bottom <= rail.top && rail.bottom <= main.top,
          beside: rail.left >= main.right && Math.abs(rail.top - top.top) < 1 && top.bottom <= main.top,
          dom: [...document.querySelector(".card-view").children].map((el) => el.classList[0] === "btn" ? "back" : el.className).join(),
          rows: rows.every(([a, b]) => a.height === b.height && a.bottom === b.bottom),
          railWidth: rail.width, width: document.querySelector(".card-view").getBoundingClientRect().width,
        };
      });
      check([plain, picker, full].every((a) => a.sideways <= 0 && a.h1 === 1 && !a.small.length), `card ${width} ${theme}`, { plain, picker, full });
      check(width < 768 ? m.stacked : m.beside, `  rail ${width < 768 ? "under the title, above the notes" : "to the right"}`, m);
      check(m.dom === "back,card-top,card-rail,card-main" && m.rows, "  DOM order, and rows share height and bottom edge", m);
      if (width >= 1024) check(m.railWidth === 240 && m.width <= 960, "  rail 15 rem, page 60 rem at most", m);
    }
  }

  // Double clicks on both deletes: one request each, no false failure.
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const path of ["**/api/checklist-items/*", "**/api/cards/*"]) {
    await page.route(path, async (r) => {
      if (r.request().method() === "DELETE") await new Promise((d) => setTimeout(d, 150));
      await r.continue();
    });
  }
  await open("Book a");
  await button("Edit card").click();
  await page.locator("[data-action=delete-item]").first().dblclick();
  await page.waitForTimeout(500);
  check((await page.locator(".toast-danger").count()) === 0, "double click on an item's X: no failure");
  await button("Delete card").dblclick();
  await page.locator(".toast-info", { hasText: "Deleted: Book a" }).waitFor();
  await page.waitForTimeout(400);
  check((await page.locator(".toast-danger").count()) === 0, "double click on Delete card: no failure");
  await button("Undo").click();
  await page.waitForTimeout(400);

  // A card deleted in another tab, then a save.
  await open("Book a");
  await button("Edit card").click();
  await page.evaluate(async (boardId) => {
    const board = await (await fetch(`/api/boards/${boardId}`)).json();
    const card = board.lists.flatMap((l) => l.cards).find((c) => c.title.startsWith("Book a"));
    await fetch(`/api/cards/${card.id}`, { method: "DELETE" });
  }, ids.small);
  await button("Save changes").click();
  await page.locator(".toast-danger", { hasText: "That card no longer exists." }).waitFor();
  check(await page.locator(".board-heading").isVisible(), "a card that is gone: back on the board");
} finally {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(base);
  await removeBoards(page);
  await finish(browser);
}
```

Run it. Expected: it fails at "the rail, in order", because there is no rail.

- [ ] **Step 2: Replace `js/card/view.js`**

New against today: the rail, "Mark as done" as a button, drafts around the redraw, and one guard per form instead of a disabled button. A disabled button drops focus to `<body>`.

```js
import { escapeHtml } from "../escape.js";
import { formatDate } from "../text.js";
import { getPrefs } from "../prefs.js";
import { takeDrafts, putDrafts } from "../add-form.js";
import { renderLabels } from "./labels.js";
import { renderChecklist } from "./checklist.js";

// One card: the title, a rail with its facts and actions, then notes and checklist. The rail comes
// second in the page on every screen, so tab order and visual order match on a phone. From 768 px the
// grid puts it to the right.
//
// The view owns the visual changes (picker, rename, edit mode). The controller owns everything that
// touches the server. Every change redraws the screen, and inputs with data-draft keep their text.
export function createCardView(root) {
  let lastCard = null;
  let lastPalette = [];
  const ui = { pickerOpen: false, mode: "list", editingId: null, editMode: false, doneOpen: false, renamingId: null };

  function render(card, palette) {
    lastCard = card;
    lastPalette = palette ?? [];
    paint();
  }

  function paint() {
    const card = lastCard;
    const drafts = takeDrafts(root);
    root.innerHTML = `
      <div class="card-view">
        <button type="button" class="btn btn-ghost back-link" data-action="back">← Board</button>
        <div class="card-top">${renderTitle(card)}</div>
        <aside class="card-rail" aria-label="Card details">${renderRail(card)}</aside>
        <div class="card-main">
          ${ui.editMode ? renderNotesForm(card) : renderNotes(card)}
          ${renderChecklist(card, ui)}
        </div>
      </div>`;
    putDrafts(root, drafts);
  }

  function renderTitle(card) {
    const title = escapeHtml(card.title);
    if (ui.renamingId !== "title") {
      return `<h1 class="card-heading" tabindex="-1"><button type="button" class="rename-trigger"
            data-action="rename-title" aria-label="Rename: ${title}">${title}</button></h1>`;
    }
    return `<h1 class="card-heading" tabindex="-1">${title}</h1>
          <form class="rename-form" data-action="save-title">
            <input class="input" name="text" data-draft="title" value="${title}" aria-label="Card title" maxlength="200" required />
            <button type="submit" class="btn btn-primary">Save</button>
          </form>`;
  }

  function renderRail(card) {
    // In edit mode the due date is in the form, so it isn't shown twice.
    const due = card.dueDate && !ui.editMode
      ? `<div><dt class="rail-label">Due</dt><dd>${formatDate(card.dueDate)}</dd></div>` : "";
    const canDelete = ui.editMode || getPrefs().alwaysShowDeleteCard;
    return `
          <dl class="rail-facts">
            <div><dt class="rail-label">List</dt><dd>${escapeHtml(card.listTitle)}</dd></div>
            ${due}
          </dl>
          ${renderLabels(card, lastPalette, ui)}
          <div class="rail-actions">
            <button type="button" class="btn btn-secondary btn-full" data-action="toggle-done">${card.completedAt ? "Mark as not done" : "Mark as done"}</button>
            <button type="button" class="btn btn-ghost btn-full" data-action="toggle-edit">${ui.editMode ? "Stop editing" : "Edit card"}</button>
            ${canDelete ? `<button type="button" class="btn btn-danger btn-full" data-action="delete">Delete card</button>` : ""}
          </div>`;
  }

  function renderNotes(card) {
    if (!card.description) return "";
    return `<section aria-label="Notes">
            <h2 class="card-section-heading">Notes</h2>
            <p class="card-notes">${escapeHtml(card.description)}</p>
          </section>`;
  }

  function renderNotesForm(card) {
    return `<form class="card-detail" data-action="save">
            <label class="card-field">
              <span class="card-field-name">Due date</span>
              <input class="input" name="dueDate" type="date" data-draft="due" value="${card.dueDate ?? ""}" />
            </label>
            <label class="card-field">
              <span class="card-field-name">Notes</span>
              <textarea class="textarea" name="description" data-draft="notes" maxlength="5000">${escapeHtml(card.description ?? "")}</textarea>
            </label>
            <button type="submit" class="btn btn-primary">Save changes</button>
          </form>`;
  }

  // ---- Focus ----

  // A save that lands while the user types in another input must not take the caret away.
  function focusOn(selector) {
    if (document.activeElement?.closest("[data-draft]")) return;
    root.querySelector(selector)?.focus();
  }
  function focusHeading() { focusOn(".card-heading"); }
  function focusTitleTrigger() { focusOn('[data-action="rename-title"]'); }
  function focusDoneToggle() { focusOn('[data-action="toggle-done"]'); }
  function focusEditToggle() { focusOn('[data-action="toggle-edit"]'); }
  function focusSaveNotes() { focusOn(".card-detail [type=submit]"); }
  function focusPickerTrigger() { focusOn(".labels-toggle"); }
  function focusPicker() { focusOn(".label-picker input, .label-picker button"); }
  function focusToggle(labelId) { focusOn(`input[data-action="toggle-label"][data-label-id="${labelId}"]`); }
  function focusLabelName() { focusOn(".label-form input[name=name]"); }
  function focusAddInput() { focusOn(".item-form input"); }
  function focusDoneStripToggle() { focusOn(".done-strip .done-toggle"); }
  function focusRenameTrigger(id) { focusOn(`[data-action="rename-item"][data-item-id="${id}"]`); }
  function focusItem(id) {
    const item = (lastCard.items ?? []).find((i) => i.id === id);
    if (item?.checkedAt && !ui.doneOpen) { ui.doneOpen = true; paint(); } // open the strip first
    focusOn(`input[data-action="toggle-item"][data-item-id="${id}"]`);
  }
  // After a move: the pressed button, or its opposite when the item reached an end.
  function focusItemAction(id, action) {
    const other = action === "item-up" ? "item-down" : "item-up";
    const row = `.checklist-row[data-item-id="${id}"]`;
    const enabled = (a) => root.querySelector(`${row} [data-action="${a}"]:not(:disabled)`);
    focusOn(`${row} [data-action="${enabled(action) ? action : other}"]`);
  }

  // ---- Visual changes: set ui, redraw, place focus ----

  function startRename(id) {
    ui.renamingId = id;
    paint();
    root.querySelector(".rename-form input")?.select();
  }
  function cancelRename() {
    const id = ui.renamingId;
    ui.renamingId = null;
    paint();
    if (id === "title") focusTitleTrigger();
    else focusRenameTrigger(id);
  }
  // Answers the new state, for the announcement.
  function toggleEditMode() {
    ui.editMode = !ui.editMode;
    paint();
    focusEditToggle();
    return ui.editMode;
  }
  function setPicker(open, mode = "list", editingId = null) {
    Object.assign(ui, { pickerOpen: open, mode, editingId });
    paint();
    if (!open) focusPickerTrigger();
    else if (mode === "list") focusPicker();
    else focusLabelName();
  }

  // ---- Events ----

  function bindActions(handlers) {
    const h = handlers;
    const saving = new Set();
    // One save at a time per form. The button isn't disabled for that: it would drop its focus.
    async function once(action, save) {
      if (saving.has(action)) return;
      saving.add(action);
      try { await save(); } finally { saving.delete(action); }
    }

    // "Stop editing" and Escape drop what isn't saved, so they ask first. defaultValue is what the
    // last redraw got from the server, and a kept draft only changes value.
    function leaveOrEnterEditMode() {
      const fields = [...root.querySelectorAll('[data-draft="notes"], [data-draft="due"]')];
      const unsaved = ui.editMode && fields.some((el) => el.value !== el.defaultValue);
      if (unsaved && !confirm("Discard your changes to this card?")) return;
      h.toggleEditMode();
    }

    root.addEventListener("submit", (e) => {
      e.preventDefault();
      const { action, labelId, itemId } = e.target.dataset;
      const { elements } = e.target; // form.name would be the form's own attribute
      const text = elements.text?.value.trim();
      switch (action) {
        case "save":
          return once(action, () => h.save({
            title: lastCard.title, description: elements.description.value, dueDate: elements.dueDate.value || null,
          }));
        case "add-label":
        case "save-label": {
          const name = elements.name.value.trim();
          const colour = elements.colour.value;
          if (!name) return;
          return once(action, async () => {
            const saved = action === "add-label"
              ? await h.createLabel(name, colour)
              : await h.editLabel(Number(labelId), name, colour);
            if (saved) setPicker(true); // on a failure the form keeps its text, or the load error is showing
          });
        }
        case "add-item": {
          const typed = elements.text.value;
          if (!text) return;
          return once(action, async () => {
            if (!(await h.addItem(text))) return;
            const input = root.querySelector(".item-form input"); // a new one, after the redraw
            if (input?.value === typed) input.value = ""; // text typed during the save stays
          });
        }
        case "save-item-rename":
        case "save-title":
          if (!text) return;
          ui.renamingId = null; // the next redraw, after the save or after a failure, shows the name again
          return action === "save-title" ? h.saveTitle(text) : h.renameItem(Number(itemId), text);
      }
    });

    root.addEventListener("change", (e) => {
      const { action, itemId, labelId } = e.target.dataset;
      if (action === "toggle-item") return h.toggleItem(Number(itemId), e.target.checked);
      if (action !== "toggle-label") return;
      if (e.target.checked) h.attachLabel(Number(labelId));
      else h.detachLabel(Number(labelId));
    });

    // The innermost open thing closes, and only that one. This screen has no menu.
    root.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (ui.renamingId !== null) cancelRename();
      else if (ui.pickerOpen) setPicker(false);
      else if (ui.editMode) leaveOrEnterEditMode();
    });

    root.addEventListener("click", (e) => {
      const button = e.target.closest("button[data-action]");
      if (!button) return;
      const itemId = Number(button.dataset.itemId);
      const labelId = Number(button.dataset.labelId);
      switch (button.dataset.action) {
        case "back": return h.back();
        case "rename-title": return startRename("title");
        case "toggle-done": return h.toggleDone(!lastCard.completedAt);
        case "toggle-edit": return leaveOrEnterEditMode();
        case "delete": return once("delete", h.delete);
        case "toggle-picker": return setPicker(!ui.pickerOpen);
        case "create-label-open": return setPicker(true, "create");
        case "edit-label": return setPicker(true, "edit", labelId);
        case "cancel-label": return setPicker(true);
        case "delete-label": return h.deleteLabel(labelId, lastPalette.find((l) => l.id === labelId)?.name ?? "");
        case "rename-item": return startRename(itemId);
        case "item-up": return h.moveItemUp(itemId);
        case "item-down": return h.moveItemDown(itemId);
        case "delete-item": return once(`delete-${itemId}`, () => h.deleteItem(itemId));
        case "toggle-item-done-section":
          ui.doneOpen = !ui.doneOpen;
          paint();
          return focusDoneStripToggle();
      }
    });
  }

  return {
    render, bindActions, toggleEditMode,
    focusHeading, focusTitleTrigger, focusDoneToggle, focusEditToggle, focusSaveNotes,
    focusPickerTrigger, focusPicker, focusToggle,
    focusAddInput, focusDoneStripToggle, focusRenameTrigger, focusItem, focusItemAction,
  };
}
```

`js/add-form.js`, last line of `putDrafts`. A date field has no caret, and asking for one throws:

```js
    if (start !== null) input.setSelectionRange(start, end);
```

- [ ] **Step 3: Two lines in `js/card/controller.js`**

- In `save`, add `view.focusSaveNotes();` after `announce("Card saved.");`. The redraw replaced the button that was pressed.
- In `addItem`, add `return true;` after `view.focusAddInput();`.

- [ ] **Step 4: Replace `js/card/checklist.js`**

```js
import { escapeHtml } from "../escape.js";
import { icon } from "/design-system/components/icons.js";
import { wendIcon } from "../icons.js";

// Returns the Checklist section from (card, ui). Pure: no state, no fetch.
// ui = { editMode, doneOpen, renamingId }, where renamingId is an item id, "title" or null.
// Unchecked items keep their stored order. Checked items sit in a collapsible Done strip and share the
// same order, so an item that is unchecked goes back to where it was.
export function renderChecklist(card, ui) {
  const items = card.items ?? [];
  const unchecked = items.filter((i) => !i.checkedAt);
  const done = items.filter((i) => i.checkedAt);
  const total = items.length;
  const progress = total ? `
      <span class="card-progress" aria-hidden="true"><span class="card-progress-fill" style="width:${Math.round((done.length / total) * 100)}%"></span></span>` : "";
  return `
    <section class="checklist-section" aria-label="Checklist">
      <h2 class="card-section-heading checklist-title">Checklist${total ? `<span class="checklist-count">, ${done.length} of ${total}</span>` : ""}</h2>${progress}
      <ul class="checklist-items">${unchecked.map((item, i) => row(item, i, unchecked.length, ui)).join("")}</ul>
      ${done.length ? doneStrip(done, ui) : ""}
      <form class="item-form" data-action="add-item">
        <input class="input" name="text" data-draft="new-item" aria-label="Add a checklist item"
          placeholder="Add an item" maxlength="200" autocomplete="off" required />
        <button type="submit" class="btn btn-secondary">Add</button>
      </form>
    </section>`;
}

function row(item, index, count, ui) {
  const text = escapeHtml(item.text);
  const name = ui.renamingId === item.id
    ? `<form class="rename-form" data-action="save-item-rename" data-item-id="${item.id}">
          <input class="input" name="text" data-draft="item-${item.id}" value="${text}" aria-label="Item text" maxlength="200" required />
          <button type="submit" class="btn btn-primary">Save</button>
        </form>`
    : `<button type="button" class="rename-trigger" data-action="rename-item" data-item-id="${item.id}"
          aria-label="Rename: ${text}">${text}</button>`;
  const action = (name, label, svg, disabled = false) => `
          <button type="button" class="btn btn-ghost icon-btn" data-action="${name}" data-item-id="${item.id}"
            aria-label="${label}: ${text}"${disabled ? " disabled" : ""}>${svg}</button>`;
  return `
      <li class="checklist-row" data-item-id="${item.id}">
        <label class="checklist-check"><input type="checkbox" data-action="toggle-item" data-item-id="${item.id}"
          aria-label="Mark done: ${text}" /></label>
        ${name}
        ${ui.editMode ? `<span class="item-actions">
          ${action("item-up", "Move up", wendIcon("arrow-up"), index === 0)}
          ${action("item-down", "Move down", wendIcon("arrow-down"), index === count - 1)}
          ${action("delete-item", "Delete", icon("close"))}
        </span>` : ""}
      </li>`;
}

function doneStrip(done, ui) {
  const rows = done.map((item) => {
    const text = escapeHtml(item.text);
    return `
        <li class="done-item-row" data-item-id="${item.id}">
          <label class="checklist-done-label">
            <input type="checkbox" data-action="toggle-item" data-item-id="${item.id}" checked aria-label="Mark not done: ${text}" />
            <span class="done-item-text">${text}</span>
          </label>
          ${ui.editMode ? `<button type="button" class="btn btn-ghost icon-btn" data-action="delete-item" data-item-id="${item.id}"
            aria-label="Delete: ${text}">${icon("close")}</button>` : ""}
        </li>`;
  }).join("");
  return `
    <div class="done-strip">
      <button type="button" class="done-toggle" data-action="toggle-item-done-section"
        aria-expanded="${ui.doneOpen}">✓ Done (${done.length})</button>
      ${ui.doneOpen ? `<ul class="done-items">${rows}</ul>` : ""}
    </div>`;
}
```

- [ ] **Step 5: Edit `js/card/labels.js` and the setting's hint**

In `renderLabels`, the returned template becomes:

```js
  return `
    <section class="labels-section" aria-label="Labels">
      <h2 class="rail-label">Labels</h2>
      <div class="labels-attached">${attachedChips}</div>
      <button type="button" class="btn btn-ghost btn-full labels-toggle" data-action="toggle-picker"
        aria-expanded="${ui.pickerOpen}">Choose labels</button>
      ${ui.pickerOpen ? `<div class="label-picker" role="group" aria-label="Choose labels">${body}</div>` : ""}
    </section>`;
```

Then, in the same file:

| Element | Change |
|---|---|
| Edit and Delete buttons in a row | add `class="btn btn-ghost"` |
| `li.labels-empty` text | `No labels on this board yet. Create one.` (the em dash goes) |
| `.label-create-open` button | class `btn btn-ghost btn-full label-create-open`, text `Create a new label` without the "＋" |
| Name field in `labelForm` | `label` gets class `card-field` instead of `field`, its `span` gets class `card-field-name`, the input gets `class="input"` and `data-draft="label-${editing?.id ?? "new"}"`, and loses its `aria-label`. The id keeps one label's text out of another label's form. |
| Submit and Cancel in `labelForm` | `class="btn btn-primary"` and `class="btn btn-ghost"` |

The word "Colour" in the legend stays. Part 3 lists the British spellings as an offer.

In `js/settings/view.js`, the hint `hint-showCardDone` becomes `Adds a done checkbox to every card on the board, so cards can be tucked into the board's Done area.` The card screen no longer follows that setting.

- [ ] **Step 6: Replace the card styles in `css/app.css`**

Delete: from the comment `/* Task view (one card). */` through `.card-delete { ... }`; `.labels-section`; `.label-row`; the rule for `.labels-toggle, .label-create-open, .label-row-actions button`; `.label-form .field`; the "Card-detail done toggle" comment with its two rules; `.checklist-section`, `.checklist-header` and `.checklist-title`; the `.checklist-row .rename-trigger` rule; `.rename-form` and `.rename-form input`; `.item-form` and `.item-form input`; from the comment `/* Task-view header row + edit toggle. */` through `.card-notes { ... }`. Then add under "Cards on the board":

```css
/* ---- Card screen --------------------------------------------------------- */

/* One column on a phone, in page order: title, rail, notes and checklist. */
.card-view { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-4); }
.card-view > * { min-inline-size: 0; }
.card-view .back-link { justify-self: start; margin-block-end: 0; }

.card-heading { overflow-wrap: anywhere; }
.rename-trigger {
  inline-size: 100%;
  min-block-size: var(--control-height);
  color: inherit;
  font: inherit;
  letter-spacing: inherit;
  text-align: start;
  overflow-wrap: anywhere;
}
.rename-form { flex: 1; min-inline-size: 0; display: flex; gap: var(--space-2); }
.rename-form .input { flex: 1; min-inline-size: 0; }
.card-top .rename-form { margin-block-start: var(--space-2); }

.card-rail {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  padding: 0.875rem;
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface-2);
}
.rail-facts { display: flex; flex-direction: column; gap: var(--space-3); }
.rail-facts dd { color: var(--text); overflow-wrap: anywhere; }
/* Names of facts stand off from the facts. */
.rail-label { color: var(--text-muted); font-size: 0.8125rem; font-weight: 600; letter-spacing: 0; line-height: 1.5; }
.rail-actions { display: flex; flex-direction: column; gap: var(--space-2); }

.card-main { display: flex; flex-direction: column; gap: var(--space-5); }
.card-section-heading { margin-block-end: var(--space-2); font-size: var(--text-lg); }
.card-notes { white-space: pre-wrap; overflow-wrap: anywhere; } /* keeps the user's line breaks */
.card-detail { display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-3); }
.card-field { display: flex; flex-direction: column; gap: var(--space-1); inline-size: 100%; }
.card-field-name { font-size: var(--text-sm); font-weight: 600; }
.card-detail [type="date"] { max-inline-size: 12rem; }
.card-detail .textarea { min-block-size: 8rem; resize: vertical; }

/* The rail is narrow: a label's buttons go under it when there is no room beside it. */
.label-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 var(--space-2); }
.label-toggle { min-inline-size: 0; max-inline-size: 100%; }
.label-form .card-field { margin-block-end: var(--space-2); }
.swatch { min-block-size: var(--control-height); justify-content: center; }

.checklist-section { display: flex; flex-direction: column; gap: var(--space-2); }
.checklist-section .card-section-heading { margin-block-end: 0; }
.checklist-count { color: var(--text-muted); font-weight: 400; }
.checklist-row { flex-wrap: wrap; }
.checklist-row .rename-trigger { flex: 1 1 8rem; inline-size: auto; }
.checklist-check { flex: none; display: grid; place-items: center start; inline-size: 2rem; min-block-size: var(--control-height); cursor: pointer; }
.item-actions { margin-inline-start: auto; }
.item-form { display: flex; gap: var(--space-2); }
.item-form .input { flex: 1; min-inline-size: 0; }

@media (min-width: 768px) {
  #app:has(.card-view) { max-width: 60rem; }
  .card-view {
    grid-template: "back back" auto "title rail" auto "main rail" 1fr / minmax(0, 1fr) 15rem;
    column-gap: var(--space-5);
  }
  .card-view .back-link { grid-area: back; }
  .card-top { grid-area: title; }
  .card-rail { grid-area: rail; align-self: start; }
  .card-main { grid-area: main; }
}
```

- [ ] **Step 7: Run everything**

`checks/step-2.mjs` looks for the class `.card-delete`, which is gone. Change that one locator to `[data-action=delete]`.

```bash
for f in $(find Wend.Api/wwwroot/js -name '*.js'); do node --check "$f" || echo "BAD $f"; done
node --test Wend.Tests/js/*.test.js
grep -rnE 'card-view-top|card-done-label|edit-toggle|card-list-name|card-delete|checklist-header' Wend.Api/wwwroot/js Wend.Api/wwwroot/css || echo "no leftovers"
for n in 2 3 4 5; do node "$LOCALAPPDATA/Wend/frontend-pass/checks/step-$n.mjs"; done
```

Expected: no `BAD` line, `pass 19`, `no leftovers`, and `all ok` four times. What `step-5.mjs` covers:

| Checked | Expected |
|---|---|
| Rail | List, Due, Labels, "Mark as done", "Edit card", and "Delete card" last in edit mode |
| Focus after done, edit, label ticked, created, deleted, save, failed save, title, item added, renamed, checked, moved, deleted, undone, card deleted, undone | the control named in the script, never `<body>` |
| Label ticked with unsaved notes and date | the text stays |
| Escape with the picker open in edit mode | only the picker closes |
| Enter twice on a slow "Add" | one item, and text typed meanwhile stays |
| 320 px | title, rail, notes, checklist from top to bottom, the same as the HTML |
| 768, 1024, 1280, 1600, 1920 px | rail 15 rem to the right, top edge in line with the title, page 60 rem at most |
| Every width, dark and light, with the picker and the label form open | no sideways scroll, controls at least 44 px, one `h1`, rows on one bottom edge |

By hand, 10 minutes, keyboard only: the whole screen from top to bottom, 200 % text, and forced colors. Turn on "Always show Delete card" in Settings: it is last in the rail without edit mode.

- [ ] **Step 8: Run the .NET tests**

Stop the app. Run: `dotnet test`, as one process.
Expected: 318 passed, 0 failed.

- [ ] **Step 9: Commit**

```bash
git add Wend.Api/wwwroot
git commit -m "Give the card screen a rail with its facts and actions" -m "List, due date, labels, Mark as done and Edit card sit in a rail to the right, and under the title on a phone. Mark as done is a button that always shows. Unsaved notes stay when a label is ticked, and a failed save keeps focus on its button."
```

- [ ] **Step 10: STOP. I look at the card screen**

Start the app and show it at 320, 768 and 1280 px, in dark and light: plain, in edit mode, and with the label picker open in the rail. The picker in a 15 rem rail is the part I am least sure about. Build step 6 does not start before I say yes. Changes go into this commit with `git commit --amend`, as long as it is not pushed.

---

# Build step 6: boards page

### Task 11: Tiles for boards

**Files:**
- Modify: `js/boards/view.js` (whole file), `js/boards/controller.js` (whole file), `css/app.css`, `checks/step-2.mjs`
- Create, outside the repo: `checks/step-6.mjs`

**Interfaces:**
- Consumes: `renderMenu`, `bindMenus`, `isMenuOpen`, `renderAddForm`, `bindAddForms`, `focusAddForm`, `takeDrafts`, `putDrafts`. The model from part 1: `create(title) => id`, `rename(id, title)`, `remove(id)`.
- Produces, for `main.js` and part 3: `view.focusHeading()` and `view.focusOpen(id)` as before; new `view.focusBoardMenu(id)` and `view.focusAddBoard()`. `focusNewBoardInput` and `focusRenameTrigger` are gone.
- DOM: `h1.boards-heading`, `p.boards-empty` without boards, `ul.board-tiles > li.board-tile > button.board-open[data-action=open][data-id] + menu #menu-board-ID`, and last `li.board-tile.board-tile-add > .add-slot[data-add-key=board]`.

- [ ] **Step 1: Write the check and see it fail**

`checks/step-6.mjs`. The demo account has boards of its own, so the empty page is checked by answering the first load with an empty list.

```js
import { WIDTHS, THEMES, base, openBrowser, newPage, signIn, audit, check, finish, seedBoards, removeBoards } from "./lib.mjs";

const browser = await openBrowser();
const page = await newPage(browser);
let asked = "";
page.on("dialog", (d) => { asked = d.message(); });
await signIn(page);
await page.locator(".boards-heading").waitFor();
await removeBoards(page);
const ids = await seedBoards(page);
await page.evaluate(() => fetch("/api/boards", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: `Check: ${"A".repeat(190)}` }),
}));

const button = (name) => page.getByRole("button", { name, exact: true });
const act = async (board, item) => {
  await button(`More actions: ${board}`).click();
  await page.locator(".menu:popover-open").getByRole("button", { name: item, exact: true }).click();
};
const focusIs = async (want, name) => {
  const read = () => page.evaluate(() => document.activeElement.getAttribute("aria-label") ?? (document.activeElement.className || document.activeElement.tagName));
  let got = await read();
  for (let i = 0; i < 20 && !got.startsWith(want); i += 1) { await page.waitForTimeout(50); got = await read(); }
  check(got.startsWith(want), name, got);
};
const load = async () => { await page.goto(base); await page.locator(".board-tiles").waitFor(); };

try {
  await load();
  const last = await page.locator(".board-tiles > li").last().locator(".add-button").count();
  check(last === 1 && (await page.locator(".boards-empty").count()) === 0, "Add board is the last tile, no empty line");
  await button("More actions: Check: small").click();
  const items = await page.locator(".menu:popover-open .menu-item").allTextContents();
  check(items.join() === "Rename,Delete", "tile menu", items);
  await page.keyboard.press("Escape");

  // Add: two in a row, a failure, Escape.
  await button("Add board").click();
  await focusIs("New board name", "Add board opens its input");
  await page.keyboard.type("Check: first"); await page.keyboard.press("Enter");
  await button("Open board: Check: first").waitFor();
  await focusIs("New board name", "added: the input stays open");
  check((await page.getByRole("textbox", { name: "New board name" }).inputValue()) === "", "and is empty");
  await page.route("**/api/boards", (r) => (r.request().method() === "POST" ? r.abort() : r.continue()));
  await page.keyboard.type("Check: kept"); await page.keyboard.press("Enter");
  await page.locator(".toast-danger").waitFor();
  check((await page.getByRole("textbox", { name: "New board name" }).inputValue()) === "Check: kept", "failed add keeps the text");
  await page.unroute("**/api/boards");
  await act("Check: first", "Rename"); // a redraw with an open draft
  check((await page.getByRole("textbox", { name: "New board name" }).inputValue()) === "Check: kept", "a redraw keeps the draft");
  await page.keyboard.press("Escape");
  await focusIs("More actions: Check: first", "rename, Escape: its menu button");
  await page.getByRole("textbox", { name: "New board name" }).focus();
  await page.keyboard.press("Escape");
  await focusIs("Add board", "Escape: back to the button");

  // Rename, delete, open and back.
  await act("Check: first", "Rename");
  await page.keyboard.type("Check: second"); await page.keyboard.press("Enter");
  await focusIs("More actions: Check: second", "renamed: its menu button");
  await page.route("**/api/boards/*", (r) => (r.request().method() === "GET" ? r.continue() : r.fulfill({ status: 500, body: "" })));
  await act("Check: second", "Rename");
  await page.keyboard.type("Check: third"); await page.keyboard.press("Enter");
  await focusIs("More actions: Check: second", "failed rename: its menu button, the old name");
  await act("Check: second", "Delete");
  await focusIs("More actions: Check: second", "failed delete: its menu button");
  await page.unroute("**/api/boards/*");
  await act("Check: second", "Delete");
  await focusIs("Add board", "deleted: Add board");
  check(asked === 'Delete "Check: second" and everything in it?', "the question names the board", asked);
  await button("Open board: Check: small").click();
  await page.locator(".board-heading").waitFor();
  await button("← Boards").click();
  await focusIs("Open board: Check: small", "back from a board: its tile");

  // Layout.
  for (const theme of THEMES) {
    await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await load();
      const plain = await audit(page);
      const m = await page.evaluate(() => {
        const tiles = [...document.querySelectorAll(".board-tile")].map((el) => el.getBoundingClientRect());
        const rows = Map.groupBy(tiles, (t) => Math.round(t.top));
        const tile = document.querySelector(".board-tile").getBoundingClientRect();
        const dots = document.querySelector(".board-tile .menu-button").getBoundingClientRect();
        return {
          columns: rows.values().next().value.length,
          even: [...rows.values()].every((row) => row.every((t) => t.height === row[0].height)),
          low: Math.min(...tiles.map((t) => t.height)),
          gap: [tile.right - dots.right, tile.bottom - dots.bottom],
          page: document.querySelector(".board-tiles").getBoundingClientRect().width,
        };
      });
      await button("Add board").click(); await page.keyboard.type("Draft");
      await act("Check: small", "Rename");
      const full = await audit(page);
      const rows = await page.evaluate(() => [".board-tile .rename-form", ".board-tile-add .control-row"]
        .map((s) => [...document.querySelector(s).children].map((el) => el.getBoundingClientRect()))
        .every(([a, b]) => a.height === b.height && a.bottom === b.bottom));
      check([plain, full].every((a) => a.sideways <= 0 && a.h1 === 1 && !a.small.length) && rows, `boards ${width} ${theme}`, { plain, full, rows });
      const columns = { 320: 1, 768: 2, 1024: 3, 1280: 4, 1600: 4, 1920: 4 }[width];
      check(m.columns === columns && m.even && m.low >= 112 && m.page <= 1200, `  ${columns} columns, even rows`, m);
      check(m.gap.every((g) => Math.abs(g - 9) < 1), "  the dots sit in the lower right corner", m.gap);
    }
  }

  // No boards yet.
  await page.route("**/api/boards", (r) => r.fulfill({ json: [] }));
  await load();
  check(await page.locator(".boards-empty").isVisible() && (await page.locator(".board-tile").count()) === 1, "no boards: one line and the Add board tile");
  const above = await page.evaluate(() => document.querySelector(".boards-empty").getBoundingClientRect().bottom <= document.querySelector(".board-tiles").getBoundingClientRect().top);
  check(above, "the line is above the tile");
  await page.unroute("**/api/boards");
} finally {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(base);
  await removeBoards(page);
  await finish(browser);
}
```

`checks/step-2.mjs` drives the old page. Change these lines:

- `.board-form input` becomes `.board-tile-add input`, three times. Before each `page.fill(...)` on it, add `await page.locator(".board-tile-add .add-button").click();`.
- `[data-action=rename]` on the `late` page becomes `.board-tile .menu-button`, followed by `await late.locator(".menu:popover-open [data-action=rename]").click();`.

Run `step-6.mjs`. Expected: it stops waiting for `.board-tiles`.

- [ ] **Step 2: Replace `js/boards/view.js`**

```js
import { escapeHtml } from "../escape.js";
import { renderMenu, bindMenus, isMenuOpen } from "../menu.js";
import { renderAddForm, bindAddForms, focusAddForm, takeDrafts, putDrafts } from "../add-form.js";

// The boards page: a tile per board, and "Add board" as the last tile. No fetch, no logic. Holds only
// which board is being renamed.
export function createBoardsView(root) {
  let lastBoards = [];
  const ui = { renamingId: null };

  function render(boards) {
    lastBoards = boards;
    paint();
  }

  function paint() {
    const drafts = takeDrafts(root);
    root.innerHTML = `
      <h1 class="boards-heading" tabindex="-1">Boards</h1>
      ${lastBoards.length ? "" : `<p class="empty boards-empty">A board holds one project: lists, and the cards you move between them. Add your first one here.</p>`}
      <ul class="board-tiles">
        ${lastBoards.map(renderTile).join("")}
        <li class="board-tile board-tile-add">
          ${renderAddForm({ key: "board", action: "create", buttonText: "Add board", buttonName: "Add board", inputName: "New board name" })}
        </li>
      </ul>`;
    putDrafts(root, drafts);
  }

  function renderTile({ id, title }) {
    const name = escapeHtml(title);
    if (ui.renamingId === id) {
      return `
        <li class="board-tile">
          <form class="rename-form" data-action="save-rename" data-id="${id}">
            <input class="input" name="text" data-draft="rename-${id}" value="${name}" aria-label="Board name" maxlength="200" required />
            <button type="submit" class="btn btn-primary">Save</button>
          </form>
        </li>`;
    }
    return `
        <li class="board-tile">
          <button type="button" class="board-open" data-action="open" data-id="${id}" aria-label="Open board: ${name}">${name}</button>
          ${renderMenu({
            id: `menu-board-${id}`,
            name: `More actions: ${title}`,
            items: [
              { action: "rename", label: "Rename", data: { id } },
              { action: "delete", label: "Delete", data: { id } },
            ],
          })}
        </li>`;
  }

  // ---- Focus ----

  // A save that lands while the user types in another input must not take the caret away.
  function focusOn(selector) {
    if (document.activeElement?.closest("[data-draft]")) return;
    (root.querySelector(selector) ?? root.querySelector(".boards-heading"))?.focus();
  }
  function focusHeading() { focusOn(".boards-heading"); }
  function focusOpen(id) { focusOn(`[data-action="open"][data-id="${id}"]`); } // the heading when it is deleted
  function focusBoardMenu(id) { focusOn(`[popovertarget="menu-board-${id}"]`); }
  function focusAddBoard() { focusAddForm(root, "board"); }

  function startRename(id) {
    ui.renamingId = id;
    paint();
    root.querySelector(`[data-draft="rename-${id}"]`)?.select();
  }
  function cancelRename() {
    const id = ui.renamingId;
    ui.renamingId = null;
    paint();
    focusBoardMenu(id);
  }

  // ---- Events ----

  function bindActions(handlers) {
    bindMenus(root);
    bindAddForms(root, (form, title) => handlers.create(title));

    root.addEventListener("submit", (e) => {
      if (e.target.dataset.action !== "save-rename") return;
      e.preventDefault();
      const text = e.target.elements.text.value.trim();
      if (!text) return;
      ui.renamingId = null; // the next redraw, after the save or after a failure, shows the name again
      handlers.rename(Number(e.target.dataset.id), text);
    });

    root.addEventListener("click", (e) => {
      const button = e.target.closest("button[data-action]");
      const id = Number(button?.dataset.id);
      switch (button?.dataset.action) {
        case "open": return handlers.open(id);
        case "rename": return startRename(id);
        case "delete": return handlers.delete(id);
      }
    });

    root.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || isMenuOpen()) return; // the browser closes the menu by itself
      if (e.target.closest(".rename-form")) cancelRename();
    });
  }

  return { render, bindActions, focusHeading, focusOpen, focusBoardMenu, focusAddBoard };
}
```

- [ ] **Step 3: Replace `js/boards/controller.js`**

```js
// Wires board actions to the model, announces results and returns focus. onOpen(boardId) goes to a
// board. onSaveFailed(error, message, afterReload) is main.js's screenLoader().saveFailed.
export function createBoardsController(model, view, announce, { onOpen, onSaveFailed } = {}) {
  let boards = [];

  view.bindActions({
    open: (id) => onOpen?.(id),
    create: async (title) => {
      try {
        await model.create(title);
        announce("Board added.");
        return true;
      } catch (error) {
        // No reload: it could take the typed text with it.
        await onSaveFailed(error, "Couldn't add the board. Please try again.");
        return false;
      }
    },
    rename: async (id, text) => {
      try {
        await model.rename(id, text);
        announce("Board renamed.");
        view.focusBoardMenu(id);
      } catch (error) {
        await onSaveFailed(error, "Couldn't rename the board. Please try again.", () => { view.focusBoardMenu(id); });
      }
    },
    delete: async (id) => {
      const title = boards.find((b) => b.id === id)?.title ?? "this board";
      if (!confirm(`Delete "${title}" and everything in it?`)) return;
      try {
        await model.remove(id);
        announce("Board deleted.");
        view.focusAddBoard();
      } catch (error) {
        await onSaveFailed(error, "Couldn't delete the board. Please try again.", () => { view.focusBoardMenu(id); });
      }
    },
  });

  model.subscribe((next) => {
    boards = next;
    view.render(next);
  });
}
```

- [ ] **Step 4: Replace the tile styles in `css/app.css`**

Delete `.board-form`, `.board-form input`, `.board-list`, `.board-list li`, and `.board-open` with its comment "Board overview". Put this above "Card screen":

```css
/* ---- Boards page --------------------------------------------------------- */

.boards-empty { max-inline-size: 60ch; margin-block-end: var(--space-4); }

/* auto-fill and not auto-fit, so two boards don't stretch across a wide screen. */
.board-tiles {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 16rem), 1fr));
  gap: var(--space-3);
}
.board-tile {
  display: flex;
  min-inline-size: 0;
  min-block-size: 7rem;
  padding: var(--space-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface-2);
}
.board-tile:hover { border-color: var(--control-border); }
/* The name fills the tile, so all of it opens the board. The dots stay in the lower right corner. */
.board-open {
  flex: 1;
  min-inline-size: 0;
  padding: var(--space-1) var(--space-2);
  border-radius: var(--radius-md);
  color: var(--text);
  font-weight: 600;
  text-align: start;
  overflow-wrap: anywhere;
  display: flex;
  align-items: flex-start;
}
.board-tile .menu-button { align-self: flex-end; }
.board-tile .rename-form { align-items: flex-start; }

.board-tile-add { border: 1px dashed var(--control-border); background: none; }
.board-tile-add .add-slot { flex: 1; min-inline-size: 0; display: flex; flex-direction: column; }
.board-tile-add .add-button { flex: 1; border-color: transparent; }

@media (min-width: 768px) {
  #app:has(.board-tiles) { max-width: 75rem; }
}
```

- [ ] **Step 5: Run everything**

```bash
for f in $(find Wend.Api/wwwroot/js -name '*.js'); do node --check "$f" || echo "BAD $f"; done
node --test Wend.Tests/js/*.test.js
grep -rnE 'board-form|board-list|focusNewBoardInput' Wend.Api/wwwroot || echo "no leftovers"
for n in 2 3 4 5 6; do node "$LOCALAPPDATA/Wend/frontend-pass/checks/step-$n.mjs"; done
```

Expected: no `BAD` line, `pass 19`, `no leftovers`, and `all ok` five times. What `step-6.mjs` covers:

| Checked | Expected |
|---|---|
| Tiles | "Add board" last; the menu holds Rename and Delete |
| Add, twice in a row | the input stays open and is emptied |
| Failed add, a redraw with an open draft | the text stays |
| Escape in rename, in the add input | its menu button; "Add board" |
| Renamed, failed rename, failed delete, deleted, back from a board | menu button, menu button, menu button, "Add board", the tile's name |
| Delete question | `Delete "Check: second" and everything in it?` |
| No boards | one line above the "Add board" tile |
| 320, 768, 1024, 1280, 1600 and 1920 px, dark and light, one tile in rename and the add input open | 1, 2, 3, 4, 4, 4 columns; tiles in a row equally high and at least 112 px; page 75 rem at most; no sideways scroll, with a 197-character name in one tile; controls at least 44 px; rows on one bottom edge |

By hand, 5 minutes, keyboard only: every focus row above, 200 % text, forced colors.

- [ ] **Step 6: Run the .NET tests**

Stop the app. Run: `dotnet test`, as one process.
Expected: 318 passed, 0 failed.

- [ ] **Step 7: Commit**

```bash
git add Wend.Api/wwwroot
git commit -m "Show boards as tiles with a menu" -m "Each tile opens its board and has Rename and Delete in a menu. The delete question names the board. Add board is the last tile and opens an input in place, with the same rules as Add card. Without boards, a line explains what a board is."
```

- [ ] **Step 8: STOP. I look at the boards page**

Start the app and show it at 320, 1024 and 1920 px, in dark and light: with boards, with none, and with "Add board" open. Build step 7 is in part 3 and does not start before I say yes. Changes go into this commit with `git commit --amend`, as long as it is not pushed.

---

## Interfaces for part 3

Everything in part 1's list still holds, except what is named here.

**Board**

- `index` in a place, `withCardAt` and `stepPlace` are used by move mode the way the landing board needs them: `const step = stepPlace(lists, cardId, direction)`, then `lists = withCardAt(lists, cardId, step.place)`. For the landing board that result is the new state, since nothing is sent.
- `moveText.step(listTitle, n, total)` and `moveText.edge(which)` are the words for each arrow. `n` is `index + 1`, `total` is `activeCards(list).length` after the move.
- Keys, for the landing board to match: arrows with Alt, Ctrl, Meta or Shift are ignored, and `preventDefault()` comes only on the plain ones. A held arrow repeats.
- `.card-item.is-moving` is the outline: `2px solid var(--accent-strong)`, offset 1 px, background `color-mix(in srgb, var(--accent) 14%, var(--surface-3))`. The landing card can use the same three values.
- `arrange.js` also exports `dropIndex(middles, y)`. The landing board has no drag.
- `main.js` refuses dropped files on `window`, so the landing page is covered.

**Shared**

- `js/after-click.js`: `afterClick(run)`.
- Card screen: `.card-view > .back-link, .card-top, aside.card-rail, .card-main`. `#app` is 60 rem there and 75 rem on the boards page, both from 768 px.
- Boards page: `ul.board-tiles > li.board-tile`, `[data-action=open][data-id]`, `view.focusHeading()`, `view.focusOpen(id)`, `view.focusBoardMenu(id)`, `view.focusAddBoard()`.
- `[data-draft]` inputs keep their text across a redraw on all three screens. In a date field, `putDrafts` skips the caret.

**For step 8**

- Screenshots: a card in move mode shows the outline best. Start it with the menu item, then one arrow key, and take the picture before Enter.
- The GIF can show a real drag: Playwright's `page.mouse` drives it in Chromium. The first move onto an element only enters it, so move one more pixel before reading the drop line.
- British spellings left alone in files this part touched: "Colour" in the label form's legend, and the comments and names around `LABEL_COLOURS` in `js/card/labels.js`.

> Stress-tested 2026-12-28 (skill f9d7844): 13 applied, 2 adapted, 2 decided by me.
