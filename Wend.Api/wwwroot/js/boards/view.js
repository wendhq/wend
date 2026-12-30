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
