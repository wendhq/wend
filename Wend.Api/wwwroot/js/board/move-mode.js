import { isMenuOpen } from "../menu.js";
import { afterClick } from "../after-click.js";

const DIRECTIONS = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };

// Moves one card around the page with the arrow keys. This file knows the page: the outline, the keys,
// and the card's <li>, which is moved without redrawing anything. The controller knows where the card
// is and what is announced. showOnly(listId) switches the list on a small screen.
export function createMoveMode(root, { showOnly }) {
  let handlers = {};
  let moving = null; // { cardId, listening }
  let waiting = null; // the card that goes back when the click is over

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
  function place(cardId, { listId, index }, scroll = true) {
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
    if (scroll) item.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  function updateCount(list) {
    const count = list.querySelector(".list-count");
    if (!count) return; // this list is being renamed
    const n = list.querySelectorAll(".card-item").length;
    count.firstChild.data = n;
    count.lastChild.textContent = n === 1 ? " card" : " cards";
  }

  // follow: also show the card's own list, which only matters on a small screen. A click elsewhere
  // stays where it landed, on its list and in the window, unless it landed on the card itself.
  function putBack(cardId, home, follow) {
    stop();
    const item = itemOf(cardId);
    const run = (scroll) => {
      if (!item?.isConnected) return; // the click redrew the board or left it
      const withCard = follow || item.contains(document.activeElement);
      if (withCard) showOnly(home.listId);
      place(cardId, home, scroll && withCard);
    };
    if (follow) return run(true);
    waiting = run;
    afterClick(() => putBackNow(true));
  }

  // A drag can't wait for the end of the click: it counts the cards on the page. It doesn't scroll
  // either, because the list must not move under the pointer.
  function putBackNow(scroll = false) {
    const run = waiting;
    waiting = null;
    run?.(scroll);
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

  const isMoving = () => moving !== null;

  return { bind, begin, isMoving, place, stop, putBack, putBackNow };
}
