# Wend: frontend pass design

- **Date:** 2026-12-28
- **Status:** Look and scope approved from rendered mockups. Stress-tested.
- **Owners:** Malin & Henry (equal ownership). I build it, Henry reviews at the end.
- **Goal:** Wend looks and works like a finished product, so it can be shown to people: a landing page, and a board, card screen and boards page that match it.

## Scope

**In:** landing page, board, card screen, boards page, mouse drag, keyboard move mode, dates as `05.01.2027`, readable labels in light mode, a visible error when a screen can't load, design system sync.

**Out:** hosting the demo (the launch gates in [`backlog.md`](backlog.md) still apply), sharing, new API endpoints, database changes, URLs per board, dragging on touch screens, dragging lists, a restyle of the settings screen beyond what the sync and the shared header bring.

**Must not change:** the Done strip per list, `confirm()` before deleting a list, a board or a label, undo for deleted cards and checklist items, the two settings, and the screens behind emailed links.

## Shared pieces

| Piece | What it does |
|---|---|
| Design system sync | 3.7.1 to 3.15.2 through `sync-design-system.ps1`. Brings `--control-height`, `.control-row` and `.card-grid`. First code commit, nothing else in it. Later 3.16.0, for quieter text buttons. |
| Logo | The W from `docs/brand` beside the name in the header, drawn as SVG. Darker colors in light mode. |
| `js/menu.js` | One "more actions" menu used by cards, lists and board tiles. |
| `js/board/arrange.js` | Pure functions that work out where a card lands and what is announced. Used by the board and by the landing page. No DOM, no fetch. |
| `formatDate` in `js/text.js` | `2027-01-05` becomes `05.01.2027`. It splits the string and never goes through `Date`, so no time zone can shift the day. No date gives an empty string. The date field in the edit form stays the browser's own. |
| Load error | One panel used by every screen: "Wend didn't load. Check your connection, then try again." and a "Try again" button that takes focus. |

**User text** always goes through `escapeHtml`, which also escapes quotes, or is set with `textContent`. That includes the new places: menu button names, "Move to" buttons, tiles, toasts and tab titles.

**The menu** is a button that opens a list of ordinary buttons. It does not use `role="menu"`, which promises arrow-key behavior I would then have to rebuild.

- It uses the browser's `popover` with `popovertarget`, so the scrolling board can't clip it. The browser itself reports open or closed, closes it on Escape or an outside click, and returns focus to the button.
- CSS anchor positioning places it beside the button and flips it near an edge. A browser without that support shows it centered on the screen.
- It is never taller than the screen and scrolls inside. It closes when focus leaves it.
- The button's name includes its item: "More actions: Book the photographer".
- A move that isn't possible, such as "Move up" on the first card, is left out of the menu.

**Headings.** The header's "Wend" becomes a link to `/` instead of the `h1`. Each screen's own heading becomes the `h1`, sign-in and settings included, and list titles become `h2`. Without this the landing page would have two `h1`s.

**Tab title.** Each screen sets `document.title`, for example "Website relaunch | Wend". Signing out or an expired session resets it at once. Board names do stay in the browser's own history, which I accept because the title helps people find the right tab.

**Controls.** Every button, input and select is at least 44 px high to click or tap. Text buttons are drawn 36 px high, and 44 px beside an input and on touch screens. Controls on one row share one height and one bottom edge.

**Loading.** The empty states ("no boards yet", "no lists yet") only show after a load has succeeded. Today they are drawn before the answer arrives, so a failed load tells people they have no boards.

**Toasts.** Failures use the existing toast with its own label and no action button. A failure toast stacks above a running Undo toast and never replaces it, because that toast is the only way to restore a deleted card.

**Expired session.** A save that answers 401 on the board, card or boards screen goes to sign-in, like a failed load does. Today it only says "please try again", which can never work.

## Landing page

A new `js/landing/` with model, view and controller, like every other feature.

1. **Header:** wordmark and "Sign in", a link to `/login`.
2. **Hero, centered:** "A kanban board you can run from the keyboard", one sentence, then "Try the board" and "View the code". "Try the board" scrolls to the playable board and focuses the outlined card. It becomes "Try the demo" when a demo is hosted.
3. **Playable board:** three lists with one outlined card, side by side at every width, as in the approved mockup. Arrow keys move the card, and four arrow buttons below do the same. The arrow keys also work while focus is on one of those buttons. The line "What a screen reader hears" shows the exact text sent to the live region. The line itself is plain text, so nothing is read twice.
4. **Picture:** a real screenshot of the finished board, with a phone screenshot over its lower right corner. The phone never covers a card. Below 640 px only the phone picture shows, and only that one is downloaded.
5. **Four facts:** no mouse needed, every change is read out, undo for deleted cards, MIT license and no tracking.
6. **Footer:** who built it (the same two names as the README and the license), the code, the license. Privacy policy and terms get their links here when they exist, which is a launch gate already.

On the playable board each arrow moves the card at once, with no Enter. Focus stays on the card or on the button that was pressed. A button that can't move the card further stays focusable and says so. Tab always leaves the board.

The playable board runs in memory: it calls no API and saves nothing. The page loads nothing from other sites. Both pictures are WebP files in the repo with `alt` text, and with `width` and `height` set so the page doesn't jump. They load lazily and show a demo account with made-up data.

**What `/` shows**

| `/api/auth/me` | Screen |
|---|---|
| Answers 200 | Boards |
| Answers 401 | Landing page |
| Answers anything else, or no answer in 10 seconds | The load error. Today this case is a blank page that only a screen reader explains. |
| Hasn't answered yet | The header, without Settings and Sign out |

- Unknown paths behave like `/`, as today. `/login`, `/register`, `/forgot-password` and the emailed links never ask `/me`, so they never show the landing page.
- Signing out, and a session that expires while Wend is open, still go to the sign-in form. A session that had already expired when the page is opened shows the landing page.
- After signing in, the address changes from `/login` to `/`. Without that, a refresh would show the sign-in form to someone who is signed in, and the landing page's "Sign in" link would send everyone down that path.
- The landing page hides Settings and Sign out, like the sign-in screens do.

## Board

- **Lists** are filled panels with a name, a count of active cards and one menu: Rename, Move left, Move right, Delete.
- **Cards** show labels, title, due date and checklist progress. The spoken name of a card also gains the due date, which is missing today. The two arrows and the "Move to…" select become one menu: Move with arrow keys, Move up, Move down, one "Move to" button per other list, and Mark as done. Deleting a card stays on the card screen.
- **The done checkbox** on cards still follows its setting.
- **Done cards** have no menu, can't be dragged, and the Done strip is not a place to drop. Their checkbox restores them, as today.
- **"Add card" and "Add list"** are buttons that open an input in place, with visible "Add" and "Cancel" buttons. Enter adds and keeps the input open for the next one. Escape and Cancel close it, discard the text and return focus to the button. An input with text in it stays open when it loses focus. An empty one closes without redrawing the board, so the click that closed it still lands.
- **Drafts survive.** An open input keeps its text and caret when the board redraws. If adding fails, the text stays.
- **Width:** from 768 px the board uses the window. The lists share a row, each at least 15.5 rem wide, and the ones that do not fit continue on rows below. Too few lists to fill the window are centered. "Add list" comes after the last list, dashed and as wide as a list. The input has a visible "List name" label. Below 768 px "Add list" sits in the heading row instead, and its form opens at full width under the name. There, one list shows at a time with the existing select, and a new list becomes the one shown.
- **Many lists:** nothing scrolls sideways, the page gets longer. Arrow left and right follow the order of the lists, also from the end of one row to the start of the next.
- **Changed 01.01.2027**, after I used it on a wide screen: the lists used to scroll sideways in one row, and "Add list" could be cut in half.

### Moving cards

There are three ways to move a card, and one function decides the position.

**The position rule.** The server counts every card in a list, done cards included but deleted ones not, and it lifts the card out before it counts. So:

- Dropping before card X sends X's position, minus one when the moved card sits earlier in the same list.
- Dropping at the end sends the number of other cards in that list.
- Dropping a card where it already is among the cards you can see sends nothing.

**Mouse drag** uses the browser's built-in drag and the existing move endpoint. It is only on for a mouse or trackpad (`hover: hover` and `pointer: fine`), so a long press on a phone never starts one. A line shows where the card will land. The dragged card is remembered in memory, so a file, selected text or a card from another tab does nothing when dropped. Firefox may refuse to start a drag from inside a button, so I test that first. If it does, the card itself takes the mouse click and the drag, ignores clicks that start on a control or in the menu, and the title button stays for keyboard and screen reader.

**Move mode** is new and comes from the landing page: the page shows arrow keys moving a card, and the app has to do the same or the page is misleading.

- "Move with arrow keys" closes the menu, outlines the card and focuses its title button.
- Up and Down move it within the list. Left and Right move it to the next list, at the same height or at the end if that list is shorter. Below 768 px the view follows the card.
- Enter or Space saves with one request, and does not open the card. Escape puts it back.
- It also puts the card back when focus or a click lands somewhere else on the page. It does not listen for the card losing focus, because redrawing the card causes that too.

| Event | Announced |
|---|---|
| Started | "Moving Book the photographer. Arrow keys move it, Enter saves, Escape cancels." |
| Step | "In progress, 2 of 3" |
| At an edge | "Already first", "Already last", "No list to the left", "No list to the right" |
| Saved | "Moved to In progress, 2 of 3" |
| Canceled | "Move canceled. Back in To do." |
| Failed | "Couldn't move the card. It is back where it was." |

The numbers count active cards only, since those are the ones on screen. The landing page uses the same functions and the same words.

**Menu moves** always work. A screen reader in browse mode keeps the arrow keys for itself, so nothing may depend on move mode alone. Below 768 px a menu move to another list stays on the current list, so several cards can be sorted in a row.

**One move saves at a time.** A move started while another is saving is ignored. With two tabs open, the last save wins.

**When a save fails,** the board reloads from the server, and the failure is announced and shown in a toast. If the reload fails too, the load error shows. Typed text comes back after "Try again". If the card is gone, focus goes to the list heading and the message says so.

### Where focus goes

| After | Focus lands on |
|---|---|
| Card moved | Its menu button |
| Card moved to another list from the menu, below 768 px | The next card in the current list, then the previous one, then "Add card" |
| Save failed | The card |
| Card marked as done | The Done strip's button, as today |
| Card deleted | The board heading, as today |
| List or board renamed | Its menu button |
| List moved | Its menu button |
| List deleted | The next list's menu button, then the previous one's, then "Add list" |
| Board deleted | "Add board" |
| Signed in, or back from Settings | The boards page heading |

## Card screen

A full page. Title, notes and checklist on the left, and a side rail on the right with list, due date, labels, "Mark as done" and "Edit card". Below 768 px the rail stacks under the title and above the notes, in the same order as in the HTML, so tab order and visual order match. Editing, label picking and undo work as they do today, with 44 px controls.

- "Mark as done" is a button that always shows, and reads "Mark as not done" on a done card. The setting for done checkboxes then only covers the board.
- Checking the last checklist item marks the card as done in the same save, and a toast offers Undo. Undo only takes the card out of Done, the items stay checked. Unchecking an item takes the card out of Done, also when it was marked by hand. Cards that had every item checked before this stay as they are. Adding an item, or bringing one back with Undo, leaves the card where it is: a done card may have open items.
- "Add an item" stands above the checklist items, so it stays in the same place as the list grows.
- The title, notes and checklist are 56 rem wide together with the rail, and 80 rem from 1920 px, where the rail is 20 rem.
- "Delete card" is the last thing in the rail. It shows in edit mode, or always with its setting, as today.

## Back button, Settings and Account

Added 01.01.2027 after a look at the finished screens.

- **Back button:** from 768 px it stands to the left of the title on every screen that has one, centered on the title. On the card screen from 1024 px, and on Settings and Account, it stands alone on the far left and the rest starts to the right of it. On the board the lists keep the full width, so "Add list" stays on the first row. On a phone it stays above the title, with more air.
- **Settings and Account:** 36 rem wide, with a line and more space between the parts. Hints stand under the text they explain.

## Boards page

A heading, then a grid of tiles. Each tile has the board name, which opens the board, and a menu with Rename and Delete. Delete asks first, as today, and now names the board. "Add board" is the last tile and opens an input in place, with the same rules as "Add card". With no boards yet, a short line explains what a board is above that tile.

Changed 31.12.2026, from a rendered mockup: plain tiles looked empty.

- **Picture:** each tile shows its board in miniature. Lists are columns, cards carry their label colors, and done cards are faded and last. It shows at most five lists and six cards per list. Behind it is a tint of the label color the picture uses most, or gray without labels. A board without lists says "No lists yet".
- **Facts:** the number of lists and cards, and "Due 04.01.2027", the earliest due date on a card that isn't done. They are part of the button's name, because the picture is hidden from screen readers.
- **Width:** the page uses the full window, and a wider one gets more tiles in a row. Too few tiles to fill it are centered. Below 768 px a tile is a row with the first three lists.
- **Data:** `GET /api/boards` sends the counts, the date and the picture. It sends the length of a card's title and never the title, and no longer sends the owner's id. No new endpoint and no database change.

## Sign-in pages

Added 01.01.2027, from a rendered mockup: a form alone in a wide window looked empty.

- **Board:** from 1024 px a board stands beside the form, drawn with the real card styles on the tint the tiles use. It is a fixed picture in `js/auth/board.js`, hidden from screen readers and out of reach for the keyboard and the mouse. Nothing in it comes from a user.
- **Wide screens:** from 1440 px the lists go in two columns and a picture of the landing page stands beside them. From 2400 px there are three columns, and the picture shows the page at its wide layout. The form is 30rem wide from 1920 px. The pictures exist in dark and light, and only the one that is shown is loaded.
- **Where:** sign in, create account, forgot and reset password, and both pages behind emailed links.
- **Small screens and large text:** the form alone, as before. The limit follows the browser's text size, so 200 % text at 1280 px also gives the form alone.
- **The form:** fields, autofill, error focus and the help text don't change.

## Labels in light mode

The label text colors are made for dark backgrounds. Measured on the tinted chip on white they reach 1.42:1 to 2.01:1, and WCAG asks for 4.5:1. Dark mode is fine at 6.12:1 or more and does not change. The colors live in Wend's own `app.css`, not in the design system.

| Label | Dark (unchanged) | Light (new) | New contrast, chip on a card |
|---|---|---|---|
| Mint | `#6fe9c6` | `#095c45` | 6.15:1 |
| Cyan | `#3fd0dc` | `#0a626b` | 5.48:1 |
| Amber | `#f2b84b` | `#7a4f00` | 5.54:1 |
| Rose | `#ff8fa3` | `#a3213d` | 5.64:1 |
| Lilac | `#c3acff` | `#5b3bb0` | 6.00:1 |
| Slate | `#aab6c6` | `#475569` | 5.89:1 |

## How I check it

- **Unit tests** for `arrange.js`, `formatDate`, `escapeHtml` and the landing model with Node's built-in runner (`node --test`). No packages and no `package.json`. They live in `Wend.Tests/js/`, outside `wwwroot`, so they are never served. The cases include done cards between active ones, a move down in the same list, the end of the same list and of another list, an empty list, a drop in place, the edges and a missing date.
- **One new step in `ci.yml`**, in the job that is already required. It pins Node 26 and uses `shopt -s failglob`, because `node --test` passes when it finds no test files. I prove it red twice before I trust it: once with a failing test, once with a wrong path.
- **`dotnet test`** stays green. The only C# change is what `GET /api/boards` sends.
- **Browser check** of every screen at 320, 768, 1024, 1280, 1600 and 1920 px, in dark and light: no sideways page scroll, 44 px controls, shared bottom edges, label contrast read from the running app.
- **Rough data** for the same check: an empty board, 20 lists, 100 cards in one list, a 200-character title without spaces, emoji, and a card, list and board named `x" onfocus="alert(1)`.
- **Things going wrong:** API stopped, slow and answering 500 on `/`. Network off during a move and during an add. The card deleted in a second tab. Two quick drags on a slow connection. A file dropped on the board. An error while an Undo toast is showing. A refresh right after signing in. Each emailed link opened signed out.
- **By hand:** the whole flow with keyboard only, with every row of the focus table checked and never landing on `<body>`. Also drag in Chrome and Firefox, 200 % text, reduced motion, forced colors.
- **With NVDA,** by me after steps 4 and 7, in browse mode and focus mode: the landing board, the menu, all three ways to move, add, delete and undo, a failed save, the load error. The landing page only keeps "every change is read out" if this passes. The result goes in the pull request.

## Build order

One branch, one pull request, one commit per step. I look at each finished screen before the next one starts. Every commit passes the tests and has no control that does nothing.

1. Design system sync
2. Shared pieces: menu, dates, headings, tab titles, label colors, load error, toasts, `arrange.js`, the unit tests and the CI step
3. Board, with menu moves
4. Mouse drag, and move mode with its menu item
5. Card screen
6. Boards page
7. Landing page with its two pictures, what `/` shows, and the address after signing in
8. README screenshots, GIF, README, and `backlog.md`

**Step 8 in `backlog.md`:** a "not doing" note for Plan 7 (account deletion), Plan 8 (security hardening) and Plan 9 (deploy). It says that the launch gates tied to those plans stay open and block any hosting, whichever plan does it. One gate is added: a trademark and app-name search for "Wend" before anything is hosted.

Nothing merges before Henry's review.

## Risks

- **The pull request is big.** The commits match the steps above, so it can be reviewed one commit at a time.
- **A full repaint drops focus.** The board redraws all its HTML after each change. The focus table above is the answer, and it is part of each step's check.
- **Escape has several jobs:** menu, move mode, add input, rename, edit mode. The innermost open one closes, and only that one. The browser closes the menu by itself, so the other handlers have to check that no menu was open.

> Stress-tested 2026-12-28 (skill f9d7844): 26 applied, 5 adapted, 1 decided by me.
