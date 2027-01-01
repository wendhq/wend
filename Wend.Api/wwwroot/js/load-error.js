import { keepDrafts } from "./add-form.js";

// The one panel every screen shows when it can't load. Focus goes to the button, and the button is
// described by both lines, so a screen reader reads the whole message once.
export function renderLoadError(root, onRetry) {
  keepDrafts(root);
  root.innerHTML = `
    <div class="load-error">
      <h1 class="load-error-heading" id="load-error-heading" tabindex="-1">Wend didn't load.</h1>
      <p id="load-error-text">Check your connection, then try again.</p>
      <button type="button" class="btn btn-primary"
        aria-describedby="load-error-heading load-error-text">Try again</button>
    </div>`;
  const button = root.querySelector("button");
  button.addEventListener("click", () => {
    // aria-disabled and not disabled: a disabled button would drop focus while the answer is on its way.
    if (button.getAttribute("aria-disabled") === "true") return;
    button.setAttribute("aria-disabled", "true");
    onRetry();
  });
  button.focus();
}
