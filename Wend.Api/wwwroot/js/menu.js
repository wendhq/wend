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
