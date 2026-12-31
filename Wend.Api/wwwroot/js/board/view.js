import { escapeHtml } from "../escape.js";
import { formatDate } from "../text.js";
import { getPrefs, getSelectedListId } from "../prefs.js";
import { icon } from "/design-system/components/icons.js";
import { renderMenu, bindMenus, isMenuOpen } from "../menu.js";
import { renderAddForm, bindAddForms, openAddForm, focusAddForm, takeDrafts, putDrafts } from "../add-form.js";
import { activeCards, placeOf } from "./arrange.js";
import { createMoveMode } from "./move-mode.js";
import { bindDrag } from "./drag.js";

// Renders one board: back link, title, the list switcher for small screens, and the row of lists with
// "Add list" as its last column. Small screens have "Add list" beside the title. Each list has a menu,
// its active cards (each with a menu), a collapsible Done strip and "Add card". The whole board is
// redrawn after every change, so paint() carries over what a redraw would lose: typed text, the caret
// and how far the row of lists is scrolled.
export function createBoardView(root) {
  let lastBoard = null;
  const ui = { doneOpenLists: new Set(), renamingId: null, selectedListId: null };
  const wide = matchMedia("(min-width: 768px)"); // the same step as in app.css
  const moveMode = createMoveMode(root, { showOnly });
  // Not for touch: a long press on a card would start a drag.
  const mouse = matchMedia("(hover: hover) and (pointer: fine)");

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
          <button type="button" class="btn btn-ghost" data-action="go-add-list" hidden>${icon("plus", { size: 18 })}Add list</button>
        </div>
        ${lists.length ? renderSwitcher(lists) : `<p class="empty">No lists yet. Add one to get started, for example "To do".</p>`}
        <div class="board-scroller"><ul class="list-columns">
          ${lists.map(renderList).join("")}
          <li class="list-add" role="none">
            ${renderAddForm({ key: "list", action: "create", buttonText: "Add list", buttonName: "Add list", inputName: "List name", showName: true })}
          </li>
        </ul></div>
      </div>`;

    updateScroller();
    placeAddList();
    root.querySelector(".board-scroller").scrollLeft = scrollLeft;
    putDrafts(root, drafts);
  }

  // The last column from 768 px, beside the title below that, where one list shows at a time.
  function placeAddList() {
    const slot = root.querySelector('[data-add-key="list"]');
    const home = root.querySelector(wide.matches ? ".list-add" : ".board-top");
    if (slot.parentElement !== home) {
      const { activeElement } = document;
      home.append(slot);
      if (slot.contains(activeElement)) activeElement.focus(); // moving an element drops its focus
    }
    updateShortcut();
  }

  // With more lists than fit, the last column is out of sight. Then the title row has a way there.
  function updateShortcut() {
    const scroller = root.querySelector(".board-scroller");
    if (!scroller) return; // the load error is showing
    root.querySelector("[data-action=go-add-list]").hidden = !wide.matches || scroller.scrollWidth <= scroller.clientWidth;
  }
  new ResizeObserver(updateShortcut).observe(root);

  // The row of lists only scrolls from 768 px. There it needs a tab stop and a name, so it can be
  // scrolled with the keyboard. Below that a tab stop would do nothing.
  function updateScroller() {
    const scroller = root.querySelector(".board-scroller");
    const attributes = { tabindex: "0", role: "region", "aria-label": "Lists" };
    for (const [name, value] of Object.entries(attributes)) {
      if (wide.matches) scroller.setAttribute(name, value);
      else scroller.removeAttribute(name);
    }
  }
  function onWidthChange() {
    if (!root.isConnected) return wide.removeEventListener("change", onWidthChange); // the user left this screen
    if (!root.querySelector(".board-scroller")) return; // the load error is showing
    updateScroller();
    placeAddList();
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

  // In the board's own label order: the API sends labelIds in no fixed order, so they would jump around.
  function labelsOf(card) {
    return (lastBoard.labels ?? []).filter((label) => card.labelIds?.includes(label.id));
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
            <li class="card-item" data-card-id="${card.id}" data-list-id="${list.id}"${mouse.matches ? ' draggable="true"' : ""}>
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
                  (lists.length > 1 || cards.length > 1) && { action: "card-arrows", label: "Move with arrow keys", data },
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
  function focusListHeading(listId) {
    if (find(`#list-${listId}-title`) && !isListShown(listId)) showList(listId);
    moveFocus(find(`#list-${listId}-title`)) || focusHeading();
  }
  function focusListMenu(listId) { moveFocus(find(`[popovertarget="menu-list-${listId}"]`)) || focusHeading(); }
  function focusListDoneToggle(listId) {
    moveFocus(find(`.list-card[data-list-id="${listId}"] .done-toggle`)) || focusHeading();
  }
  // The button in the title row when it shows, so the row of lists stays where it is.
  function focusAddList() {
    if (!find(".board-top")) return;
    const shortcut = find("[data-action=go-add-list]");
    if (shortcut.hidden) focusAddForm(root, "list");
    else moveFocus(shortcut);
  }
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
    moveMode.bind(handlers);
    bindDrag(root, {
      isHome: (cardId, place) => {
        const home = placeOf(lastBoard.lists, cardId);
        return home?.listId === place.listId && home.index === place.index;
      },
      onDrop: handlers.dropCard,
    });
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
        case "go-add-list": return openAddForm(root, "list");
        case "open-card": return handlers.openCard(cardId);
        case "card-arrows": return handlers.startMove(cardId);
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

    // The browser leaves a wide button where it is when 32 px of it shows. Keyboard only: with a mouse
    // the row would move between the press and the click.
    root.addEventListener("focusin", (e) => {
      if (e.target.matches(".board-scroller .add-button:focus-visible")) {
        e.target.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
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
    beginMove, showCardAt, endMove: moveMode.stop, putCardBack: moveMode.putBack,
  };
}
