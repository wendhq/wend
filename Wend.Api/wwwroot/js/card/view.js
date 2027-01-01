import { escapeHtml } from "../escape.js";
import { formatDate } from "../text.js";
import { getPrefs } from "../prefs.js";
import { takeDrafts, putDrafts, settleDraft, unsavedDrafts } from "../add-form.js";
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
  const ui = { pickerOpen: false, mode: "list", editingId: null, editMode: false, doneOpen: false, renamingId: null, color: null };

  function render(card, palette) {
    lastCard = card;
    lastPalette = palette ?? [];
    // The label being edited was deleted somewhere else: back to the list, not to an empty "Add label".
    if (ui.mode === "edit" && !lastPalette.some((l) => l.id === ui.editingId)) ui.mode = "list";
    paint();
  }

  function paint() {
    const card = lastCard;
    const drafts = takeDrafts(root);
    root.innerHTML = `
      <div class="card-view">
        <button type="button" class="btn back-link" data-action="back">← Board</button>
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
            <button type="button" class="btn btn-full" data-action="toggle-edit">${ui.editMode ? "Stop editing" : "Edit card"}</button>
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
  // What had focus can be gone after a reload. Then the heading gets it, and not <body>.
  function focusOn(selector) {
    if (document.activeElement?.closest("[data-draft]")) return;
    const target = root.querySelector(selector);
    if (target) target.focus();
    else if (document.activeElement === document.body) root.querySelector(".card-heading")?.focus();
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
    focusRenamed(id);
  }
  function focusRenamed(id) {
    if (id === "title") focusTitleTrigger();
    else focusRenameTrigger(id);
  }
  // The save failed: the next redraw shows the form again, with the typed text. Not when Escape closed it.
  // id is an item id or "title".
  const renameInput = (id) => `[data-draft="${id === "title" ? id : `item-${id}`}"]`;
  function keepRename(id) {
    if (root.querySelector(renameInput(id))) ui.renamingId = id;
  }
  function focusRename(id) {
    if (root.querySelector(renameInput(id))) return focusOn(renameInput(id));
    if (ui.renamingId === id) ui.renamingId = null; // the item is gone, and its form with it
    focusRenamed(id);
  }
  // Answers the new state, for the announcement.
  function toggleEditMode() {
    ui.editMode = !ui.editMode;
    paint();
    focusEditToggle();
    return ui.editMode;
  }
  function setPicker(open, mode = "list", editingId = null) {
    Object.assign(ui, { pickerOpen: open, mode, editingId, color: null });
    paint();
    if (!open) focusPickerTrigger();
    else if (mode === "list") focusPicker();
    else focusLabelName();
  }

  function openPicker() { setPicker(true); }

  // ---- Unsaved notes and due date ----

  const hasUnsavedChanges = () => unsavedDrafts(root).some((key) => key === "notes" || key === "due");
  // Everything that drops them asks first. Answers true when it is fine to go on.
  const confirmDiscard = () => !hasUnsavedChanges() || confirm("Discard your changes to this card?");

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

    function leaveOrEnterEditMode() {
      if (confirmDiscard()) h.toggleEditMode();
    }

    root.addEventListener("submit", (e) => {
      e.preventDefault();
      const { action, labelId, itemId } = e.target.dataset;
      const { elements } = e.target; // form.name would be the form's own attribute
      const text = elements.text?.value.trim();
      switch (action) {
        case "save": {
          const notes = elements.description.value;
          const due = elements.dueDate.value;
          return once(action, async () => {
            if (!(await h.save({ description: notes, dueDate: due || null }))) return;
            settleDraft(root, "notes", notes); // the server trims them
            settleDraft(root, "due", due);
          });
        }
        case "add-label":
        case "save-label": {
          const typed = elements.name.value;
          const key = elements.name.dataset.draft;
          const name = typed.trim();
          const colour = elements.colour.value;
          if (!name) return;
          return once(action, async () => {
            const saved = action === "add-label"
              ? await h.createLabel(name, colour)
              : await h.editLabel(Number(labelId), name, colour);
            if (!saved) return; // the form keeps its text
            settleDraft(root, key, typed);
            if (root.querySelector(".card-view")) setPicker(true); // not when the load error is showing
          });
        }
        case "add-item": {
          const typed = elements.text.value;
          const key = elements.text.dataset.draft;
          if (!text) return;
          return once(action, async () => {
            if (await h.addItem(text)) settleDraft(root, key, typed);
          });
        }
        case "save-item-rename":
        case "save-title":
          if (!text) return;
          ui.renamingId = null; // the redraw after the save shows the name again
          return action === "save-title" ? h.saveTitle(text) : h.renameItem(Number(itemId), text);
      }
    });

    root.addEventListener("change", (e) => {
      if (e.target.name === "colour") ui.color = e.target.value;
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
        case "delete": return once("delete", async () => { if (confirmDiscard()) await h.delete(); });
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
    hasUnsavedChanges, confirmDiscard, openPicker, keepRename, focusRename,
    focusPickerTrigger, focusPicker, focusToggle,
    focusAddInput, focusDoneStripToggle, focusRenameTrigger, focusItem, focusItemAction,
  };
}
