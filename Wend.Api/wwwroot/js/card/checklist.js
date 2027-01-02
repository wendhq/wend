import { escapeHtml } from "../escape.js";
import { icon } from "/design-system/components/icons.js";
import { wendIcon } from "../icons.js";

// Returns the Checklist section from (card, ui). Pure: no state, no fetch.
// ui = { editMode, doneOpen, renamingId }, where renamingId is an item id, "title" or null.
// Unchecked items keep their stored order. Checked items sit in a collapsible Done strip and share the
// same order, so an item that is unchecked goes back to where it was.
export function renderChecklist(card, ui) {
  const items = card.items ?? [];
  const unchecked = items.filter((i) => !i.checkedAt);
  const done = items.filter((i) => i.checkedAt);
  const total = items.length;
  const progress = total ? `
      <span class="card-progress" aria-hidden="true"><span class="card-progress-fill" style="width:${Math.round((done.length / total) * 100)}%"></span></span>` : "";
  return `
    <section class="checklist-section" aria-label="Checklist">
      <h2 class="card-section-heading checklist-title">Checklist${total ? `<span class="checklist-count">, ${done.length} of ${total}</span>` : ""}</h2>${progress}
      <form class="item-form" data-action="add-item">
        <input class="input" name="text" data-draft="new-item" aria-label="Add a checklist item"
          placeholder="Add an item" maxlength="200" autocomplete="off" required />
        <button type="submit" class="btn btn-secondary">Add</button>
      </form>
      <ul class="checklist-items">${unchecked.map((item, i) => row(item, i, unchecked.length, ui)).join("")}</ul>
      ${done.length ? doneStrip(done, ui) : ""}
    </section>`;
}

function row(item, index, count, ui) {
  const text = escapeHtml(item.text);
  const name = ui.renamingId === item.id
    ? `<form class="rename-form" data-action="save-item-rename" data-item-id="${item.id}">
          <input class="input" name="text" data-draft="item-${item.id}" value="${text}" aria-label="Item text" maxlength="200" required />
          <button type="submit" class="btn btn-primary">Save</button>
        </form>`
    : `<button type="button" class="rename-trigger" data-action="rename-item" data-item-id="${item.id}"
          aria-label="Rename: ${text}">${text}</button>`;
  const action = (name, label, svg, disabled = false) => `
          <button type="button" class="btn btn-ghost icon-btn" data-action="${name}" data-item-id="${item.id}"
            aria-label="${label}: ${text}"${disabled ? " disabled" : ""}>${svg}</button>`;
  return `
      <li class="checklist-row" data-item-id="${item.id}">
        <label class="checklist-check"><input type="checkbox" data-action="toggle-item" data-item-id="${item.id}"
          aria-label="Mark done: ${text}" /></label>
        ${name}
        ${ui.editMode ? `<span class="item-actions">
          ${action("item-up", "Move up", wendIcon("arrow-up"), index === 0)}
          ${action("item-down", "Move down", wendIcon("arrow-down"), index === count - 1)}
          ${action("delete-item", "Delete", icon("close"))}
        </span>` : ""}
      </li>`;
}

function doneStrip(done, ui) {
  const rows = done.map((item) => {
    const text = escapeHtml(item.text);
    return `
        <li class="done-item-row" data-item-id="${item.id}">
          <label class="checklist-done-label">
            <input type="checkbox" data-action="toggle-item" data-item-id="${item.id}" checked aria-label="Mark not done: ${text}" />
            <span class="done-item-text">${text}</span>
          </label>
          ${ui.editMode ? `<button type="button" class="btn btn-ghost icon-btn" data-action="delete-item" data-item-id="${item.id}"
            aria-label="Delete: ${text}">${icon("close")}</button>` : ""}
        </li>`;
  }).join("");
  return `
    <div class="done-strip">
      <button type="button" class="done-toggle" data-action="toggle-item-done-section"
        aria-expanded="${ui.doneOpen}">✓ Done (${done.length})</button>
      ${ui.doneOpen ? `<ul class="done-items">${rows}</ul>` : ""}
    </div>`;
}
