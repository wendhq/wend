import { escapeHtml } from "../escape.js";
import { formatDate } from "../text.js";
import { getPrefs, getSelectedListId } from "../prefs.js";
import { icon } from "/design-system/components/icons.js";
import { renderMenu, bindMenus, isMenuOpen } from "../menu.js";
import { renderAddForm, bindAddForms, focusAddForm, isTyping, oneAtATime, takeDrafts, putDrafts } from "../add-form.js";
import { activeCards, placeOf } from "./arrange.js";
import { createMoveMode } from "./move-mode.js";
import { bindDrag } from "./drag.js";

const wide = matchMedia("(min-width: 768px)"); // the same step as in app.css
// One listener for the whole app, so there is nothing to clean up per visit.
let onWidthChange = null; // set by the board that was opened last
wide.addEventListener("change", () => onWidthChange?.());

// Renders one board: back link, title, the list switcher for small screens, and the lists with "Add
// list" after the last one. Small screens have "Add list" beside the title. Each list has a menu, its
// active cards (each with a menu), a collapsible Done strip and "Add card". The whole board is redrawn
// after every change, so paint() carries over what a redraw would lose: typed text and the caret.
export function createBoardView(root) {
  let lastBoard = null;
  const ui = { doneOpenLists: new Set(), renamingId: null, selectedListId: null };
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

    root.innerHTML = `
      <div class="board-view" style="--cells:${lists.length + 1}">
        <button type="button" class="btn back-link" data-action="back">← Boards</button>
        <div class="board-top">
          <h1 class="board-heading" tabindex="-1">${escapeHtml(title)}</h1>
        </div>
        ${lists.length ? renderSwitcher(lists) : `<p class="empty">No lists yet. Add one to get started, for example "To do".</p>`}
        <ul class="list-columns">
          ${lists.map(renderList).join("")}
          <li class="list-add" role="none">
            ${renderAddForm({ key: "list", action: "create", buttonText: "Add list", buttonName: "Add list", inputName: "List name", showName: true })}
          </li>
        </ul>
      </div>`;

    placeAddList();
    putDrafts(root, drafts);
  }

  // After the last list from 768 px, beside the title below that, where one list shows at a time.
  function placeAddList() {
    const slot = root.querySelector('[data-add-key="list"]');
    const home = root.querySelector(wide.matches ? ".list-add" : ".board-top");
    if (slot.parentElement !== home) {
      const { activeElement } = document;
      home.append(slot);
      if (slot.contains(activeElement)) activeElement.focus(); // moving an element drops its focus
    }
  }

  onWidthChange = () => {
    if (root.querySelector(".board-view")) placeAddList(); // not when the load error is showing
  };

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

  // Every helper goes through here. Answers false when there is nothing to focus. A save that lands must
  // not cancel a move by taking focus from the card that is being moved.
  function moveFocus(target) {
    if (!target) return false;
    if (!moveMode.isMoving() && !isTyping()) target.focus();
    return true;
  }
  const find = (selector) => root.querySelector(selector);

  function focusHeading() { moveFocus(find(".board-heading")); }
  // On a small screen the target can be in a list that isn't shown: show that list first.
  function focusInList(selector) {
    const target = find(selector);
    const listId = Number(target?.closest(".list-card").dataset.listId);
    if (target && !isListShown(listId)) showList(listId);
    moveFocus(target) || focusHeading();
  }
  function focusListHeading(listId) { focusInList(`#list-${listId}-title`); }
  function focusListMenu(listId) { focusInList(`[popovertarget="menu-list-${listId}"]`); }
  function focusCard(cardId) { focusInList(`.card-chip[data-card-id="${cardId}"]`); }
  function focusCardMenu(cardId) { focusInList(`[popovertarget="menu-card-${cardId}"]`); }
  function focusListDoneToggle(listId) { focusInList(`.list-card[data-list-id="${listId}"] .done-toggle`); }
  // Only on screen below 768 px.
  function focusSwitcher() { moveFocus(find(".list-switcher")) || focusHeading(); }
  function focusAddList() { if (!moveMode.isMoving()) focusAddForm(root, "list"); }
  function focusAddCard(listId) { if (!moveMode.isMoving()) focusAddForm(root, `card-${listId}`); }

  // False when the list is there but hidden, which only happens below 768 px.
  function isListShown(listId) {
    return find(`.list-card[data-list-id="${listId}"]`)?.checkVisibility() ?? false;
  }
  function showList(listId) {
    if (moveMode.isMoving()) return; // the view follows the card
    if (isTyping() && document.activeElement.closest(".list-card")) return; // it would hide that input
    markCurrent(listId);
  }
  // For a card that is being moved.
  function showOnly(listId) {
    if (!wide.matches) markCurrent(listId); // else every list shows
  }
  function markCurrent(listId) {
    if (!find(`.list-card[data-list-id="${listId}"]`)) return; // deleted in another tab
    ui.selectedListId = listId;
    for (const list of root.querySelectorAll(".list-card")) {
      list.classList.toggle("is-current", Number(list.dataset.listId) === listId);
    }
    find(".list-switcher").value = listId;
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
  function cancelListRename(listId) {
    ui.renamingId = null;
    paint();
    focusListMenu(listId);
  }
  // The form stays until its name is saved, so a redraw or a failed save keeps the typed text. Call this
  // between the save and the reload, and the redraw shows the name again. typed is what was sent: text
  // typed after that keeps the form open.
  function closeRename(listId, typed) {
    const input = find(`[data-draft="rename-${listId}"]`);
    if (ui.renamingId === listId && (!input || input.value === typed)) ui.renamingId = null;
  }
  // After a failed save. Without the form, Escape closed it.
  function focusRename(listId) {
    const input = `[data-draft="rename-${listId}"]`;
    if (find(input)) focusInList(input);
    else focusListMenu(listId);
  }

  // ---- Events ----

  function bindActions(handlers) {
    const once = oneAtATime();
    bindMenus(root);
    moveMode.bind(handlers);
    bindDrag(root, {
      isHome: (cardId, place) => {
        const home = placeOf(lastBoard.lists, cardId);
        return home?.listId === place.listId && home.index === place.index;
      },
      onDrop: handlers.dropCard,
      onStart: () => moveMode.putBackNow(),
    });
    bindAddForms(root, (form, title) => (form.dataset.action === "create"
      ? handlers.create(title)
      : handlers.createCard(Number(form.dataset.listId), title)));

    root.addEventListener("submit", (e) => {
      if (e.target.dataset.action !== "save-list-rename") return;
      e.preventDefault();
      const typed = e.target.elements.text.value;
      const listId = Number(e.target.dataset.listId);
      if (typed.trim()) once(listId, () => handlers.rename(listId, typed));
    });

    root.addEventListener("click", (e) => {
      const button = e.target.closest("button[data-action]");
      if (!button) return;
      const cardId = Number(button.dataset.cardId);
      const listId = Number(button.dataset.listId);
      switch (button.dataset.action) {
        case "back": return handlers.back();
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
      markCurrent(Number(e.target.value));
      handlers.selectList(ui.selectedListId);
    });

    root.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || isMenuOpen()) return; // the browser closes the menu by itself
      const form = e.target.closest(".rename-form");
      if (form) cancelListRename(Number(form.dataset.listId));
    });
  }

  return {
    render, bindActions, showList, isListShown,
    focusHeading, focusListHeading, focusListMenu, focusListDoneToggle, closeRename, focusRename,
    focusSwitcher, focusAddList, focusAddCard, focusCard, focusCardMenu,
    beginMove: moveMode.begin, showCardAt, endMove: moveMode.stop, putCardBack: moveMode.putBack,
  };
}
