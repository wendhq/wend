// Two toasts at most, in the shell's #toast-region: one with an action (Undo) and one for a failure.
// Each has its own slot, so a failure never replaces a running Undo, which is the only way to get a
// deleted card back. A toast dismisses itself after a timeout that PAUSES while the pointer is over it
// or keyboard focus is inside it, so it can't vanish before a keyboard or screen-reader user reaches
// it. No business logic: the caller supplies the message and the callbacks.
const TIMEOUT_MS = 12000; // long enough for a keyboard / screen-reader user to reach Undo

export function createToast(region) {
  const open = { action: null, failure: null };

  function dismiss(slot) {
    const toast = open[slot];
    if (!toast) return;
    clearTimeout(toast.timerId);
    open[slot] = null; // first: removing a focused toast fires focusout, and resume() would start a new timer
    toast.el.remove();
  }

  function startTimer(slot, toast, ms) {
    toast.startedAt = Date.now();
    toast.remaining = ms;
    toast.timerId = setTimeout(() => dismiss(slot), ms);
  }

  function button(className, text, onClick) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = className;
    el.textContent = text;
    el.addEventListener("click", onClick);
    return el;
  }

  function build(slot, { variant, ariaLabel, message, action, onDismissFocus }) {
    const el = document.createElement("div");
    el.className = `toast toast-${variant}`;
    el.setAttribute("role", "group");
    el.setAttribute("aria-label", ariaLabel);

    const text = document.createElement("span");
    text.className = "toast-message";
    text.textContent = message; // user title goes in as text, never as HTML

    const close = button("toast-dismiss", "×", () => { dismiss(slot); onDismissFocus?.(); });
    close.setAttribute("aria-label", "Dismiss");

    el.append(text, ...(action ? [action] : []), close);

    const toast = { el, close, remaining: TIMEOUT_MS, startedAt: 0, timerId: null };
    const pause = () => {
      if (!toast.timerId) return;
      clearTimeout(toast.timerId);
      toast.timerId = null;
      toast.remaining -= Date.now() - toast.startedAt; // bank the elapsed time
    };
    const resume = () => {
      if (toast.timerId || open[slot] !== toast) return;
      startTimer(slot, toast, Math.max(toast.remaining, 0));
    };
    el.addEventListener("mouseenter", pause);
    el.addEventListener("mouseleave", resume);
    el.addEventListener("focusin", pause);
    el.addEventListener("focusout", (e) => { if (!el.contains(e.relatedTarget)) resume(); });

    startTimer(slot, toast, TIMEOUT_MS);
    return toast;
  }

  // The Undo toast. A new one replaces the one before it. Returns a function that closes this one only.
  function show({ message, actionLabel, onAction, onDismissFocus, ariaLabel = "Deleted card" }) {
    dismiss("action");
    const action = button("toast-action", actionLabel, () => { dismiss("action"); onAction?.(); });
    const toast = build("action", { variant: "info", ariaLabel, message, action, onDismissFocus });
    open.action = toast;
    region.append(toast.el);
    return () => { if (open.action === toast) dismiss("action"); };
  }

  // The failure toast. Goes first in the region, so it sits above a running Undo.
  function fail(message, { onDismissFocus } = {}) {
    const hadFocus = open.failure?.el.contains(document.activeElement);
    dismiss("failure");
    const toast = build("failure", { variant: "danger", ariaLabel: "Error", message, onDismissFocus });
    open.failure = toast;
    region.prepend(toast.el);
    if (hadFocus) toast.close.focus();
  }

  function dismissAll() {
    dismiss("action");
    dismiss("failure");
  }

  return { show, fail, dismissAll };
}
