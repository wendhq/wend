import { dropIndex } from "./arrange.js";

// A private type. As text/plain, the browser would type the card's title into an open "Add card" input.
const CARD_TYPE = "application/x-wend-card";

// A press on one of these is meant for the control, not for the card around it.
const CONTROLS = ".menu-button, [popover], input, label";

// Mouse drag with the browser's built-in drag and drop. The whole card is draggable and not its title
// button, because Firefox before 147 can't drag a button.
//   isHome(cardId, place)  true when the card is already there: no line, and the drop sends nothing
//   onDrop(cardId, place)
//   onStart()              before the first line is drawn
export function bindDrag(root, { isHome, onDrop, onStart }) {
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
    requestAnimationFrame(() => { // after the drag image is taken
      if (cardId === null) return;
      onStart();
      item.classList.add("is-dragging");
    });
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
