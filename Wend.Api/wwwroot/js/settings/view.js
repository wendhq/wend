// Renders the Settings screen: back link, heading, a native theme select and two labelled
// native toggles. No logic; events via data-action.
export function createSettingsView(root) {
  let h = {};

  function render(prefs) {
    root.innerHTML = `
      <div class="settings-view">
        <button type="button" class="btn back-link" data-action="back">← Boards</button>
        <h1 class="settings-heading" tabindex="-1">Settings</h1>
        <!-- A button, not a link: the Account screen has no URL, exactly as this screen has none. -->
        <div class="setting setting-row">
          <span class="setting-label">Your password and sign-in address</span>
          <button type="button" class="btn" data-action="account">Account</button>
        </div>

        <!-- A native <select> rather than a pair of radios or a fancy switch: two options today,
             more when a palette picker lands, and .select carries the 44px floor. -->
        <div class="setting">
        <div class="setting-row">
          <label class="setting-label" for="setting-theme">Theme</label>
          <select class="select setting-select" id="setting-theme" data-action="set-theme"
            aria-describedby="hint-theme">
            <option value="dark"${prefs.theme === "light" ? "" : " selected"}>Dark</option>
            <option value="light"${prefs.theme === "light" ? " selected" : ""}>Light</option>
          </select>
        </div>
        <p class="setting-hint" id="hint-theme">Wend is dark by default. Light keeps the same brand colors on a light ground. Your choice is remembered on this device.</p>
        </div>

        <div class="setting">
        <label class="setting-row">
          <input type="checkbox" data-action="toggle-pref" data-pref="showCardDone"
            aria-describedby="hint-showCardDone" ${prefs.showCardDone ? "checked" : ""} />
          <span>Show card Done checkboxes</span>
        </label>
        <p class="setting-hint" id="hint-showCardDone">Adds a done checkbox to every card on the board, so cards can be tucked into the board's Done area.</p>
        </div>

        <div class="setting">
        <label class="setting-row">
          <input type="checkbox" data-action="toggle-pref" data-pref="alwaysShowDeleteCard"
            aria-describedby="hint-alwaysShowDeleteCard" ${prefs.alwaysShowDeleteCard ? "checked" : ""} />
          <span>Always show the Delete card button</span>
        </label>
        <p class="setting-hint" id="hint-alwaysShowDeleteCard">Otherwise Delete card only appears in a card's Edit mode.</p>
        </div>
      </div>`;
  }

  function focusHeading() { root.querySelector(".settings-heading")?.focus(); }

  function focusTheme() { root.querySelector("#setting-theme")?.focus(); }

  function focusPref(key) {
    const cb = root.querySelector(`input[data-pref="${key}"]`);
    if (cb) cb.focus();
    else focusHeading(); // fallback if the checkbox is somehow absent
  }

  function bindActions(handlers) {
    h = handlers;
    root.addEventListener("click", (e) => {
      if (e.target.closest('[data-action="back"]')) h.back();
      if (e.target.closest('[data-action="account"]')) h.account();
    });
    root.addEventListener("change", (e) => {
      const cb = e.target.closest('input[data-action="toggle-pref"]');
      if (cb) h.toggle(cb.dataset.pref, cb.checked);
      const theme = e.target.closest('select[data-action="set-theme"]');
      if (theme) h.setTheme(theme.value);
    });
  }

  return { render, focusHeading, focusPref, focusTheme, bindActions };
}
