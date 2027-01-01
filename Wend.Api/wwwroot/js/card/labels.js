import { escapeHtml } from "../escape.js";
import { icon } from "/design-system/components/icons.js";
import { wendIcon } from "../icons.js";

export const LABEL_COLOURS = ["mint", "cyan", "amber", "rose", "lilac", "slate"];

// Returns the Labels-section HTML from (card, palette, ui). Pure: no state, no fetch.
// ui = { pickerOpen, mode: "list" | "create" | "edit", editingId, color }. color is the one chosen in the
// open form, and null until then.
export function renderLabels(card, palette, ui) {
  const attached = card.labels ?? [];
  const attachedChips = attached.length
    ? attached.map((l) => `<span class="label-chip label-chip--${l.colour}">${escapeHtml(l.name)}</span>`).join("")
    : `<span class="labels-empty">No labels yet</span>`;

  let body = "";
  if (ui.pickerOpen) {
    if (ui.mode === "create" || ui.mode === "edit") {
      body = labelForm(ui, palette);
    } else {
      const rows = palette.length
        ? palette
            .map((l) => {
              const on = attached.some((a) => a.id === l.id);
              return `
            <li class="label-row">
              <label class="label-toggle">
                <input type="checkbox" data-action="toggle-label" data-label-id="${l.id}" ${on ? "checked" : ""} />
                <span class="label-chip label-chip--${l.colour}">${escapeHtml(l.name)}</span>
              </label>
              <span class="label-row-actions">
                <button type="button" class="btn btn-ghost icon-btn" data-action="edit-label" data-label-id="${l.id}"
                  aria-label="Edit label ${escapeHtml(l.name)}">${wendIcon("pencil", 18)}</button>
                <button type="button" class="btn btn-ghost icon-btn" data-action="delete-label" data-label-id="${l.id}"
                  aria-label="Delete label ${escapeHtml(l.name)}">${wendIcon("bin", 18)}</button>
              </span>
            </li>`;
            })
            .join("")
        : `<li class="labels-empty">No labels on this board yet. Create one.</li>`;
      body = `
        <ul class="label-list">${rows}</ul>
        <button type="button" class="btn btn-ghost btn-full label-create-open" data-action="create-label-open">${icon("plus")} Create a new label</button>`;
    }
  }

  return `
    <section class="labels-section" aria-label="Labels">
      <h2 class="rail-label">Labels</h2>
      <div class="labels-attached">${attachedChips}</div>
      <button type="button" class="btn btn-full labels-toggle" data-action="toggle-picker"
        aria-expanded="${ui.pickerOpen}">Choose labels</button>
      ${ui.pickerOpen ? `<div class="label-picker" role="group" aria-label="Choose labels">${body}</div>` : ""}
    </section>`;
}

// The create / edit form (name + six color swatches), prefilled when editing.
function labelForm(ui, palette) {
  const editing = ui.mode === "edit" ? palette.find((l) => l.id === ui.editingId) : null;
  const name = editing ? editing.name : "";
  const chosen = ui.color ?? editing?.colour ?? LABEL_COLOURS[0];
  const swatches = LABEL_COLOURS
    .map(
      (key) => `
      <label class="swatch">
        <input type="radio" name="colour" value="${key}" ${key === chosen ? "checked" : ""} />
        <span class="swatch-dot label-chip--${key}" aria-hidden="true"></span>
        <span class="swatch-name">${key}</span>
      </label>`
    )
    .join("");
  return `
    <form class="label-form" data-action="${editing ? "save-label" : "add-label"}" ${editing ? `data-label-id="${editing.id}"` : ""}>
      <label class="card-field">
        <span class="card-field-name">Label name</span>
        <input class="input" name="name" data-draft="label-${editing?.id ?? "new"}" value="${escapeHtml(name)}" maxlength="50" required />
      </label>
      <fieldset class="swatches">
        <legend>Color</legend>
        ${swatches}
      </fieldset>
      <div class="label-form-actions">
        <button type="submit" class="btn btn-primary">${editing ? "Save label" : "Add label"}</button>
        <button type="button" class="btn" data-action="cancel-label">Cancel</button>
      </div>
    </form>`;
}
