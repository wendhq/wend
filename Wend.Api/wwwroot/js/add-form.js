import { escapeHtml } from "./escape.js";
import { icon } from "/design-system/components/icons.js";
import { isMenuOpen } from "./menu.js";
import { afterClick } from "./after-click.js";

// A button that opens an input in place: "Add card", "Add list", "Add board". The button and the form
// are both in the page and trade places through `hidden`, so opening and closing never redraws
// anything. Whether a form is open is read from the page, which is why the view needs no state for it.
//
// Also keeps typed text across a repaint, for these inputs and for any other with data-draft.

// key is unique on the screen, for example "list" or "card-12". action and data go on the form, so the
// view's own submit handler picks it up. buttonName is the spoken name and must contain buttonText.
// inputName is only spoken, unless showName puts it above the input as well.
export function renderAddForm({ key, action, data = "", buttonText, buttonName, inputName, showName = false }) {
  const name = escapeHtml(inputName);
  const input = `<input class="input" name="title" data-draft="${key}"${showName ? "" : ` aria-label="${name}"`}
          maxlength="200" autocomplete="off" required />`;
  return `
    <div class="add-slot" data-add-key="${key}">
      <button type="button" class="btn btn-ghost add-button" data-action="open-add"
        aria-label="${escapeHtml(buttonName)}">${icon("plus", { size: 18 })}${escapeHtml(buttonText)}</button>
      <form class="add-form" data-action="${action}" ${data} hidden>
        ${showName ? `<label class="card-field"><span class="card-field-name">${name}</span>${input}</label>` : input}
        <div class="control-row">
          <button type="submit" class="btn btn-primary">Add</button>
          <button type="button" class="btn" data-action="cancel-add">Cancel</button>
        </div>
      </form>
    </div>`;
}

function parts(root, key) {
  const slot = root.querySelector(`[data-add-key="${key}"]`);
  return slot && {
    button: slot.querySelector(".add-button"),
    form: slot.querySelector(".add-form"),
    input: slot.querySelector(".add-form input"),
  };
}

function setOpen({ button, form }, open) {
  form.hidden = !open;
  button.hidden = open;
}

// Focus only brings the input into view. The buttons under it should be there too.
function showForm({ form }) {
  form.scrollIntoView({ block: "nearest", inline: "nearest" });
}

function openAddForm(root, key) {
  const slot = parts(root, key);
  if (!slot) return;
  setOpen(slot, true);
  slot.input.focus();
  showForm(slot);
}

function closeAddForm(root, key) {
  const slot = parts(root, key);
  if (!slot) return;
  slot.input.value = "";
  setOpen(slot, false);
}

// A save that lands while the user types in another input must not take the caret away.
export const isTyping = () => Boolean(document.activeElement?.closest("[data-draft]"));

// Focus the open input, or the button when the form is closed.
export function focusAddForm(root, key) {
  const slot = parts(root, key);
  if (!slot || isTyping()) return;
  (slot.form.hidden ? slot.button : slot.input).focus();
}

// One save at a time per key. A second try during the save does nothing. The button isn't disabled for
// that: it would drop its focus.
export function oneAtATime() {
  const saving = new Set();
  return async (key, save) => {
    if (saving.has(key)) return;
    saving.add(key);
    try { await save(); } finally { saving.delete(key); }
  };
}

// onAdd(form, title) does the save and answers true when it went through, also if the reload after it failed.
export function bindAddForms(root, onAdd) {
  const keyOf = (el) => el.closest("[data-add-key]")?.dataset.addKey;
  const saving = new Set();

  function cancel(key) {
    closeAddForm(root, key);
    parts(root, key)?.button.focus();
  }

  root.addEventListener("click", (e) => {
    const action = e.target.closest("button[data-action]")?.dataset.action;
    if (action === "open-add") openAddForm(root, keyOf(e.target));
    if (action === "cancel-add") cancel(keyOf(e.target));
  });

  root.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || isMenuOpen() || !e.target.closest(".add-form")) return;
    cancel(keyOf(e.target));
  });

  root.addEventListener("submit", async (e) => {
    const form = e.target.closest(".add-form");
    if (!form) return;
    e.preventDefault();
    const key = keyOf(form);
    const typed = parts(root, key).input.value;
    if (!typed.trim() || saving.has(key)) return; // one save at a time per input
    saving.add(key);
    try {
      if (!(await onAdd(form, typed.trim()))) return;
    } finally {
      saving.delete(key);
    }
    settleDraft(root, key, typed);
    const slot = parts(root, key); // a new one, after the redraw
    if (!slot) return;
    if (document.activeElement === document.body) focusAddForm(root, key);
    if (document.activeElement === slot.input) showForm(slot); // what was added has pushed it along
  });

  // An empty input closes when it loses focus, after the click that took the focus. See after-click.js.
  root.addEventListener("focusout", (e) => {
    const form = e.target.closest(".add-form");
    if (!form || form.contains(e.relatedTarget)) return;
    const key = keyOf(form);
    const closeIfEmpty = () => {
      const slot = parts(root, key);
      if (!slot || slot.form.hidden || saving.has(key)) return;
      if (slot.input.value.trim() || slot.form.contains(document.activeElement)) return;
      closeAddForm(root, key);
    };
    afterClick(closeIfEmpty);
  });
}

// The load error takes the whole screen. What was typed waits here, per root, for the next repaint.
const kept = new WeakMap();
export function keepDrafts(root) {
  kept.set(root, takeDrafts(root));
}

// The data-draft of every input with text that isn't saved, also behind the load error.
export function unsavedDrafts(root) {
  return [...(kept.get(root) ?? []), ...readDrafts(root)].filter((d) => d.changed).map((d) => d.key);
}

// After a save: the input shows what the server has. Text typed during the save stays.
export function settleDraft(root, key, typed) {
  const input = root.querySelector(`[data-draft="${key}"]`);
  if (input?.value === typed) input.value = input.defaultValue;
  if (kept.has(root)) kept.set(root, kept.get(root).filter((d) => d.key !== key || d.value !== typed));
}

// Text that was typed is put back. An input that was only open gets the server's newest value, so an old
// one is never saved over it. Around a repaint: const drafts = takeDrafts(root); root.innerHTML = ...; putDrafts(root, drafts);
export function takeDrafts(root) {
  const drafts = kept.get(root) ?? readDrafts(root);
  kept.delete(root);
  return drafts;
}

function readDrafts(root) {
  return [...root.querySelectorAll("[data-draft]")]
    .filter((input) => !input.closest("[hidden]"))
    .map((input) => ({
      key: input.dataset.draft,
      value: input.value,
      changed: input.value !== input.defaultValue,
      start: input.selectionStart,
      end: input.selectionEnd,
      focused: input === document.activeElement,
    }));
}

export function putDrafts(root, drafts) {
  for (const { key, value, changed, start, end, focused } of drafts) {
    const input = root.querySelector(`[data-draft="${key}"]`);
    if (!input) continue; // its list is gone, or the rename was saved
    const slot = parts(root, key);
    if (slot) setOpen(slot, true);
    if (changed) input.value = value;
    if (!focused) continue;
    input.focus({ preventScroll: true });
    if (start !== null) input.setSelectionRange(start, end);
  }
}
