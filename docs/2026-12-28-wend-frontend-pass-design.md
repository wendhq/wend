# Wend: frontend pass design

- **Date:** 2026-12-28
- **Status:** Draft. Look and scope approved from rendered mockups. Stress test and sign-off still to come.
- **Owners:** Malin & Henry (equal ownership). Malin builds it, Henry reviews at the end.
- **Goal:** Wend looks and works like a finished product, so it can be shown to people: a landing page, and a board, card screen and boards page that match it.

## Scope

**In:** landing page, board, card screen, boards page, mouse drag, keyboard move mode, dates as `05.01.2027`, readable labels in light mode, design system sync.

**Out:** hosting the demo (the launch gates in [`backlog.md`](backlog.md) still apply), sharing, new API endpoints, database changes, URLs per board, a restyle of the sign-in and settings screens beyond what the sync and the shared header bring.

## Shared pieces

| Piece | What it does |
|---|---|
| Design system sync | 3.7.1 to the current version (3.15.2 today) through `sync-design-system.ps1`. Brings `--control-height`, `.control-row` and `.card-grid`. First code commit, nothing else in it. |
| `js/menu.js` | One "more actions" menu used by cards, lists and board tiles. |
| `js/board/arrange.js` | Pure functions that work out where a card lands. Used by the board and by the landing page. No DOM, no fetch. |
| `formatDate` in `js/text.js` | `2027-01-05` becomes `05.01.2027`. It splits the string and never goes through `Date`, so no time zone can shift the day. The date field in the edit form stays the browser's own. |

**The menu** is a button with `aria-expanded` that opens a list of ordinary buttons. It does not use `role="menu"`, which promises arrow-key behavior I would then have to rebuild. It uses the browser's `popover`, so the scrolling board can't clip it, a click outside closes it, and Escape closes it and returns focus to the button. The button's name includes its item: "More actions: Book the photographer".

**Headings.** The header's "Wend" becomes a link to `/` instead of the `h1`. Each screen's own heading becomes the `h1`, sign-in and settings included, and list titles become `h2`. Without this the landing page would have two `h1`s. Each screen also sets `document.title`, for example "Website relaunch | Wend".

**Controls.** Every button, input and select is at least 44 px high. Controls on one row share one height and one bottom edge.

## Landing page

A new `js/landing/` with model, view and controller, like every other feature.

1. **Header:** wordmark and "Sign in".
2. **Hero, centered:** "A kanban board you can run from the keyboard", one sentence, then "Try the board" and "View the code". "Try the board" scrolls to the playable board and focuses the outlined card. It becomes "Try the demo" when a demo is hosted.
3. **Playable board:** three lists with one outlined card. Arrow keys move the card, and four arrow buttons below do the same. The line "What a screen reader hears" shows the exact text sent to the live region.
4. **Picture:** a real screenshot of the finished board, with a phone screenshot over its lower right corner. The phone never covers a card. Below 640 px only the phone picture shows.
5. **Four facts:** no mouse needed, every change is read out, undo for deleted cards, MIT license and no tracking.
6. **Footer:** who built it, the code, the license.

The playable board runs in memory: it calls no API and saves nothing. The page loads nothing from other sites. Both pictures are WebP files in the repo, with `width` and `height` set so the page doesn't jump, and they load lazily.

**What `/` shows**

| `/api/auth/me` answers | Screen |
|---|---|
| 200 | Boards |
| 401 | Landing page |
| Anything else | A visible error with a "Try again" button. Today this case is a blank page that only a screen reader explains. |

Signing out and an expired session still go to the sign-in form. The landing page hides Settings and Sign out, like the sign-in screens do.

## Board

- **Lists** are filled panels with a name, a count of active cards and one menu: Rename, Move left, Move right, Delete.
- **Cards** show labels, title, due date and checklist progress. The two arrows and the "Move to…" select become one menu: Move with arrow keys, Move up, Move down, one "Move to" button per other list, and Mark as done.
- **The done checkbox** on cards still follows its setting.
- **"Add card" and "Add list"** are buttons that open an input in place. Enter adds and keeps the input open for the next one. Escape closes it and returns focus to the button. An input with text in it stays open when it loses focus.
- **Width:** from 1024 px the board uses the full window, and each list is 16 to 24 rem wide. "Add list" sits in the heading row. Below 768 px one list shows at a time with the existing select.
- **Unchanged:** the Done strip per list, `confirm()` before deleting a list, and undo for deleted cards.

### Moving cards

There are three ways to move a card, and one function decides the position.

**The position rule.** The server counts every card in a list, done cards included, and it lifts the card out before it counts. So:

- Dropping before card X sends X's position, minus one when the moved card sits earlier in the same list.
- Dropping at the end sends the list's full card count.
- Dropping a card where it already is sends nothing.

**Mouse drag** uses the browser's built-in drag and the existing move endpoint. It is only on for a mouse or trackpad (`hover: hover` and `pointer: fine`), so a long press on a phone never starts one. A line shows where the card will land. Firefox may refuse to start a drag from inside a button, so I test that first. If it does, the card itself takes the mouse click and the drag, and the title button stays for keyboard and screen reader.

**Move mode** is new and comes from the landing page: the page shows arrow keys moving a card, and the app has to do the same or the page is misleading. "Move with arrow keys" outlines the card. Arrows move it on screen, Enter saves with one request, and Escape or losing focus puts it back. Each step is announced: "In progress, 2 of 3". The landing page uses the same functions.

**Menu moves** always work. A screen reader in browse mode keeps the arrow keys for itself, so nothing may depend on move mode alone.

After a move, focus lands on the moved card's menu button. When a save fails, the board reloads from the server, the failure is announced and shown in a toast, and focus stays on the card.

## Card screen

A full page. Title, notes and checklist on the left, and a side rail on the right with list, due date, labels, "Mark as done" and "Edit card". Below 768 px the rail stacks under the title and above the notes, in the same order as in the HTML, so tab order and visual order match. Editing, label picking and undo work as they do today, with 44 px controls.

## Boards page

A heading, then a grid of tiles. Each tile has the board name, which opens the board, and a menu with Rename and Delete. "Add board" is the last tile and opens an input in place. With no boards yet, a short line explains what a board is above that tile. After sign-in, focus goes to the page heading, because the input it used today is no longer open.

## Labels in light mode

The label text colors are made for dark backgrounds. Measured on white they reach 1.42:1 to 2.01:1, and WCAG asks for 4.5:1. Dark mode is fine at 6.10:1 or more and does not change.

| Label | Dark (unchanged) | Light (new) |
|---|---|---|
| Mint | `#6fe9c6` | `#095c45` |
| Cyan | `#3fd0dc` | `#0a626b` |
| Amber | `#f2b84b` | `#7a4f00` |
| Rose | `#ff8fa3` | `#a3213d` |
| Lilac | `#c3acff` | `#5b3bb0` |
| Slate | `#aab6c6` | `#475569` |

## How I check it

- **Unit tests** for `arrange.js`, `formatDate` and the landing model with Node's built-in runner (`node --test`). No packages and no `package.json`. The cases include done cards between active ones, a move down in the same list, an empty list and a drop in place. This adds one step to `ci.yml`.
- **`dotnet test`** stays green. No C# behavior changes.
- **Browser check** of every screen at 320, 768, 1024, 1280, 1600 and 1920 px, in dark and light: no sideways scroll, 44 px controls, shared bottom edges, label contrast.
- **By hand:** the whole flow with keyboard only, drag in Chrome and Firefox, 200 % text, reduced motion, forced colors.

## Build order

One branch, one pull request, one commit per step. Malin looks at each finished screen before the next one starts.

1. Design system sync
2. Shared pieces: menu, dates, headings, label colors
3. Board, with menu moves
4. Mouse drag and move mode
5. Card screen
6. Boards page
7. Landing page and what `/` shows
8. Screenshots, GIF, README and a "not doing" note in `backlog.md` for the frozen plans

Nothing merges before Henry's review.

## Risks

- **The pull request is big.** The commits match the steps above, so it can be reviewed one commit at a time.
- **A full repaint drops focus.** The board redraws all its HTML after each change. Every new control needs a named place for focus to land, and that is part of each step's check.
- **Escape has several jobs:** menu, move mode, add input, rename. The innermost open one closes, and only that one.
