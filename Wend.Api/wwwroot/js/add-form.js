import { escapeHtml } from "./escape.js";
import { icon } from "/design-system/components/icons.js";
import { isMenuOpen } from "./menu.js";

// A button that opens an input in place: "Add card", "Add list", "Add board". The button and the form
// are both in the page and trade places through `hidden`, so opening and closing never redraws
// anything. Whether a form is open is read from the page, which is why the view needs no state for it.
//
// Also keeps typed text across a repaint, for these inputs and for any other with data-draft.

// key is unique on the screen, for example "list" or "card-12". action and data go on the form, so the
// view's own submit handler picks it up. buttonName is the spoken name and must contain buttonText.
export function renderAddForm({ key, action, data = "", buttonText, buttonName, inputName }) {
  return `
    <div class="add-slot" data-add-key="${key}">
      <button type="button" class="btn btn-ghost add-button" data-action="open-add"
        aria-label="${escapeHtml(buttonName)}">${icon("plus", { size: 18 })}${escapeHtml(buttonText)}</button>
      <form class="add-form" data-action="${action}" ${data} hidden>
        <input class="input" name="title" data-draft="${key}" aria-label="${escapeHtml(inputName)}"
          maxlength="200" autocomplete="off" required />
        <div class="control-row">
          <button type="submit" class="btn btn-primary">Add</button>
          <button type="button" class="btn btn-ghost" data-action="cancel-add">Cancel</button>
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

export function openAddForm(root, key) {
  const slot = parts(root, key);
  if (!slot) return;
  setOpen(slot, true);
  slot.input.focus();
}

export function closeAddForm(root, key) {
  const slot = parts(root, key);
  if (!slot) return;
  slot.input.value = "";
  setOpen(slot, false);
}

// Focus the open input, or the button when the form is closed.
export function focusAddForm(root, key) {
  const slot = parts(root, key);
  // A save that lands while the user types in another input must not take the caret away.
  if (!slot || document.activeElement?.closest("[data-draft]")) return;
  (slot.form.hidden ? slot.button : slot.input).focus();
}

// onAdd(form, title) does the save and answers true when it worked.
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
    // The board was redrawn, so look the input up again. Text typed during the save stays.
    const slot = parts(root, key);
    if (!slot) return;
    if (slot.input.value === typed) slot.input.value = "";
    if (document.activeElement === document.body) focusAddForm(root, key);
  });

  // An empty input closes when it loses focus. With a mouse, focus moves on mousedown and the click
  // comes on mouseup: closing in between would move the page under the pointer and the click would
  // miss. So wait until the button is up and the click has been handled. A drag ends with dragend and
  // no mouseup.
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
    if (!mouseIsDown) {
      setTimeout(closeIfEmpty);
      return;
    }
    const done = new AbortController();
    for (const type of ["mouseup", "dragend"]) {
      document.addEventListener(type, () => {
        done.abort();
        setTimeout(closeIfEmpty);
      }, { capture: true, signal: done.signal });
    }
  });
}

// One pair of listeners for the whole app, so there is nothing to clean up per screen.
let mouseIsDown = false;
document.addEventListener("mousedown", () => { mouseIsDown = true; }, { capture: true });
for (const type of ["mouseup", "dragend"]) {
  document.addEventListener(type, () => { mouseIsDown = false; }, { capture: true });
}

// Around a repaint: const drafts = takeDrafts(root); root.innerHTML = ...; putDrafts(root, drafts);
export function takeDrafts(root) {
  return [...root.querySelectorAll("[data-draft]")]
    .filter((input) => !input.closest("[hidden]"))
    .map((input) => ({
      key: input.dataset.draft,
      value: input.value,
      start: input.selectionStart,
      end: input.selectionEnd,
      focused: input === document.activeElement,
    }));
}

export function putDrafts(root, drafts) {
  for (const { key, value, start, end, focused } of drafts) {
    const input = root.querySelector(`[data-draft="${key}"]`);
    if (!input) continue; // its list is gone, or the rename was saved
    const slot = parts(root, key);
    if (slot) setOpen(slot, true);
    input.value = value;
    if (!focused) continue;
    input.focus({ preventScroll: true });
    input.setSelectionRange(start, end);
  }
}
