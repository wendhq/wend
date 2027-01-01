import { escapeHtml } from "../escape.js";
import { formatDate } from "../text.js";
import { icon } from "/design-system/components/icons.js";
import { pictureTint, lineWidth, countFacts, openName } from "./picture.js";
import { renderMenu, bindMenus, isMenuOpen } from "../menu.js";
import { renderAddForm, bindAddForms, focusAddForm, isTyping, oneAtATime, takeDrafts, putDrafts } from "../add-form.js";

// The boards page: a tile per board, with the board in miniature, and "Add board" as the last tile.
// No fetch, no logic. Holds only which board is being renamed.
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
      <div class="boards-view" style="--cells:${lastBoards.length + 1}">
      <h1 class="boards-heading" tabindex="-1">Boards</h1>
      ${lastBoards.length ? "" : `<p class="empty boards-empty">A board holds one project: lists, and the cards you move between them. Add your first one here.</p>`}
      <ul class="board-tiles">
        ${lastBoards.map(renderTile).join("")}
        <li class="board-tile board-tile-add">
          ${renderAddForm({ key: "board", action: "create", buttonText: "Add board", buttonName: "Add board", inputName: "New board name" })}
        </li>
      </ul>
      </div>`;
    putDrafts(root, drafts);
  }

  function renderPicture(lists) {
    const labels = (colours) => colours.length
      ? `<span class="picture-labels">${colours.map((c) => `<span class="label-chip--${c}"></span>`).join("")}</span>` : "";
    const card = ({ titleLength, done, labelColours }) =>
      `<span class="picture-card${done ? " is-done" : ""}">${labels(labelColours)}<span class="picture-line" style="inline-size:${lineWidth(titleLength)}%"></span></span>`;
    const columns = lists.map(({ cards }) => `<span class="picture-list">${cards.map(card).join("")}</span>`).join("");
    return `<span class="board-picture label-chip--${pictureTint(lists)}" aria-hidden="true">${columns || `<span class="picture-empty">No lists yet</span>`}</span>`;
  }

  function renderTile(board) {
    const { id, title, nextDue, lists } = board;
    const name = escapeHtml(title);
    if (ui.renamingId === id) {
      return `
        <li class="board-tile is-renaming">
          ${renderPicture(lists)}
          <form class="rename-form" data-action="save-rename" data-id="${id}">
            <input class="input" name="text" data-draft="rename-${id}" value="${name}" aria-label="Board name" maxlength="200" required />
            <button type="submit" class="btn btn-primary">Save</button>
          </form>
        </li>`;
    }
    return `
        <li class="board-tile">
          <button type="button" class="board-open" data-action="open" data-id="${id}" aria-label="${escapeHtml(openName(board))}">
            ${renderPicture(lists)}
            <span class="board-text">
              <span class="board-name">${name}</span>
              <span class="board-facts">
                ${countFacts(board).map((fact) => `<span>${fact}</span>`).join("")}
                ${nextDue ? `<span class="board-due">${icon("calendar", { size: 14 })}Due ${formatDate(nextDue)}</span>` : ""}
              </span>
            </span>
          </button>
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

  function focusOn(selector) {
    if (isTyping()) return;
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
  function cancelRename(id) {
    ui.renamingId = null;
    paint();
    focusBoardMenu(id);
  }
  // The form stays until its name is saved, so a redraw or a failed save keeps the typed text. Call this
  // between the save and the reload, and the redraw shows the name again. typed is what was sent: text
  // typed after that keeps the form open.
  function closeRename(id, typed) {
    const input = root.querySelector(`[data-draft="rename-${id}"]`);
    if (ui.renamingId === id && (!input || input.value === typed)) ui.renamingId = null;
  }
  // After a failed save. Without the form, Escape closed it.
  function focusRename(id) {
    const input = root.querySelector(`[data-draft="rename-${id}"]`);
    if (input) focusOn(`[data-draft="rename-${id}"]`);
    else focusBoardMenu(id);
  }

  // ---- Events ----

  function bindActions(handlers) {
    const once = oneAtATime();
    bindMenus(root);
    bindAddForms(root, (form, title) => handlers.create(title));

    root.addEventListener("submit", (e) => {
      if (e.target.dataset.action !== "save-rename") return;
      e.preventDefault();
      const typed = e.target.elements.text.value;
      const id = Number(e.target.dataset.id);
      if (typed.trim()) once(id, () => handlers.rename(id, typed));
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
      const form = e.target.closest(".rename-form");
      if (form) cancelRename(Number(form.dataset.id));
    });
  }

  return { render, bindActions, focusHeading, focusOpen, focusBoardMenu, focusAddBoard, closeRename, focusRename };
}
