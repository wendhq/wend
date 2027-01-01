import { createBoardsModel } from "./boards/model.js";
import { createBoardsView } from "./boards/view.js";
import { createBoardsController } from "./boards/controller.js";
import { createAnnouncer } from "./announce.js";
import { createBoardModel } from "./board/model.js";
import { createBoardView } from "./board/view.js";
import { createBoardController } from "./board/controller.js";
import { createCardModel } from "./card/model.js";
import { createCardView } from "./card/view.js";
import { createCardController } from "./card/controller.js";
import { api } from "./api.js";
import { createToast } from "./toast.js";
import { setTitle } from "./title.js";
import { renderLoadError } from "./load-error.js";
import { unsavedDrafts } from "./add-form.js";
import { createLandingModel } from "./landing/model.js";
import { createLandingView } from "./landing/view.js";
import { createLandingController } from "./landing/controller.js";
import { createSettingsModel } from "./settings/model.js";
import { createSettingsView } from "./settings/view.js";
import { createSettingsController } from "./settings/controller.js";
import { createAuthBoard } from "./auth/board.js";
import { createRegisterModel } from "./auth/register/model.js";
import { createRegisterView } from "./auth/register/view.js";
import { createRegisterController } from "./auth/register/controller.js";
import { createVerifyModel } from "./auth/verify/model.js";
import { createVerifyView } from "./auth/verify/view.js";
import { createVerifyController } from "./auth/verify/controller.js";
import { createLoginModel } from "./auth/login/model.js";
import { createLoginView } from "./auth/login/view.js";
import { createLoginController } from "./auth/login/controller.js";
import { createForgotModel } from "./auth/forgot/model.js";
import { createForgotView } from "./auth/forgot/view.js";
import { createForgotController } from "./auth/forgot/controller.js";
import { createResetModel } from "./auth/reset/model.js";
import { createResetView } from "./auth/reset/view.js";
import { createResetController } from "./auth/reset/controller.js";
import { createAccountModel } from "./auth/account/model.js";
import { createAccountView } from "./auth/account/view.js";
import { createAccountController } from "./auth/account/controller.js";
import { createConfirmEmailModel } from "./auth/confirm-email/model.js";
import { createConfirmEmailView } from "./auth/confirm-email/view.js";
import { createConfirmEmailController } from "./auth/confirm-email/controller.js";

const announce = createAnnouncer(document.getElementById("status"));
const toast = createToast(document.getElementById("toast-region"));
const app = document.getElementById("app");
const signInLink = document.getElementById("signin-link");

const SESSION_EXPIRED = "Your session expired. Please sign in again.";
const ME_TIMEOUT_MS = 10_000;

// Every screen has one h1 that takes focus, so this is a safe place when a toast is dismissed.
function focusScreenHeading() {
  app.querySelector("h1")?.focus();
}

// A failure is both heard and seen.
function reportFailure(message) {
  announce(message);
  toast.fail(message, { onDismissFocus: focusScreenHeading });
}

// 401 means the session ended, so "please try again" could never work.
function reportSaveFailure(error, message) {
  if (error?.status === 401) showLogin(SESSION_EXPIRED);
  else reportFailure(message);
}

// The browser opens a file that is dropped on the page. Refuse it on every screen.
for (const type of ["dragover", "drop"]) {
  window.addEventListener(type, (e) => {
    if (!e.dataTransfer?.types.includes("Files")) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "none";
  });
}

// Each navigation mounts its module on a FRESH root element. The previous module's delegated
// listeners are discarded with the old element: no cross-talk, no leaks. isCurrent() turns false
// once another screen is mounted, so a late answer can't replace the screen the user is on.
let screen = 0;
let editor = null; // the card screen's view while it is open: it can hold notes that aren't saved
let boardOnScreen = null; // its id, on the board screen only
// refresh({ boardId, cardId }, focusCard) reloads the screen if it shows that board or card. Each screen
// with board data sets its own. It is for changes that land after the user has moved on. An id that is
// left out means any of them can have changed.
let refresh = () => {};
function mount(build) {
  const mine = ++screen;
  editor = null;
  boardOnScreen = null;
  refresh = () => {};
  setTitle(); // plain "Wend" until the new screen knows its name
  signInLink.hidden = true; // only the landing page shows it, and turns it on itself
  app.replaceChildren();
  const root = document.createElement("div");
  app.append(root);
  build(root, () => mine === screen);
}

// For the ways out of a screen that the user picks.
const mayLeave = () => !editor || editor.confirmDiscard();

// After an Undo that finished in the background: show the screen it belongs to, but never over typed
// text or a screen the user has gone to since. Those only reload, which keeps the text. show is left out
// when the right screen is already there.
async function showAfterUndo(startedOn, changed, show) {
  const stayed = () => screen === startedOn;
  if (show && stayed() && !unsavedDrafts(app.firstElementChild).length) return show();
  await refresh(changed, stayed());
  if (stayed() && document.activeElement === document.body) focusScreenHeading();
}

// A save can finish after the user has left its screen. Then the screen they are on reloads.
function followSaves(model, isCurrent, changed, onShown) {
  let shown = false; // before that there was nothing to save
  model.subscribe((data) => {
    if (isCurrent()) {
      shown = true;
      onShown(data);
    } else if (shown) refresh(changed);
  });
}

// A signed-out form. The board stands beside it, outside the root, so redrawing the form leaves it alone.
function mountAuth(build) {
  mount(build);
  app.append(createAuthBoard());
}

// Loads a screen's model and handles everything that can go wrong around it.
//   onLoaded(isRetry)  the data is on screen: place focus
//   onMissing()        404: what the screen shows is gone
//   onSignedOut()      401 on a load; the sign-in form when left out
// Returns load(), refresh(placeFocus) and saveFailed(error, message, afterReload), which the controller gets as
// onSaveFailed. With afterReload the screen reloads first, so it shows what the server has, and then
// afterReload() puts focus back. It may return a better message. Without it nothing is redrawn, so
// typed text stays.
function screenLoader(model, root, isCurrent, { onLoaded, onMissing, onSignedOut } = {}) {
  async function load(isRetry = false) {
    try {
      await model.load();
    } catch (error) {
      loadFailed(error);
      return;
    }
    if (!isCurrent()) return;
    onLoaded?.(isRetry);
    // The "Try again" button is gone by now. Don't leave focus on <body>.
    if (isRetry && document.activeElement === document.body) focusScreenHeading();
  }

  // Something on this screen changed in the background.
  async function refresh(placeFocus) {
    const hadFocus = root.contains(document.activeElement);
    try {
      await model.load();
    } catch (error) {
      loadFailed(error);
      return;
    }
    if (!isCurrent()) return;
    placeFocus?.();
    if (hadFocus && document.activeElement === document.body) focusScreenHeading(); // the redraw took it
  }

  function loadFailed(error) {
    if (!isCurrent()) return;
    if (error?.status === 401) return onSignedOut ? onSignedOut() : showLogin(SESSION_EXPIRED);
    if (error?.status === 404 && onMissing) return onMissing();
    setTitle();
    renderLoadError(root, () => load(true));
  }

  async function saveFailed(error, message, afterReload) {
    if (!isCurrent()) {
      // The user moved on. The screen they are on finds out about a 401 by itself.
      // A failed reload is no news there either: the save itself went through.
      if (error?.status !== 401 && !error?.reload) reportFailure(message);
      return;
    }
    if (error?.reload) return loadFailed(error); // the write was saved, the reload was not
    // Something is gone. If it is this screen's own card or board, leave the screen and say so.
    if (error?.status === 404 && !afterReload) {
      const reloadError = await model.load().then(() => null, (e) => e);
      if (reloadError?.status === 404) return loadFailed(reloadError);
    }
    if (error?.status === 401 || !afterReload) return reportSaveFailure(error, message);
    try {
      await model.load();
    } catch (reloadError) {
      return loadFailed(reloadError);
    }
    reportFailure((isCurrent() && afterReload()) || message);
  }

  return { load, refresh, saveFailed };
}

function showOverview(focusBoardId, focusHeading = false) {
  mount((root, isCurrent) => {
    const model = createBoardsModel();
    const view = createBoardsView(root);
    const loader = screenLoader(model, root, isCurrent, {
      // After (re)load, return focus to the board we came back from, but not on first paint.
      onLoaded: () => {
        if (focusBoardId) view.focusOpen(focusBoardId);
        else if (focusHeading) view.focusHeading();
      },
    });
    createBoardsController(model, view, announce, { onOpen: showBoard, onSaveFailed: loader.saveFailed });
    followSaves(model, isCurrent, {}, () => setTitle("Boards"));
    refresh = () => loader.refresh();
    loader.load();
  });
}

function showBoard(boardId, focusCardId) {
  mount((root, isCurrent) => {
    const model = createBoardModel(boardId);
    const view = createBoardView(root);
    const loader = screenLoader(model, root, isCurrent, {
      onLoaded: () => {
        if (focusCardId) view.focusCard(focusCardId);
        else view.focusHeading();
      },
      onMissing: () => {
        showOverview(null, true);
        reportFailure("That board no longer exists.");
      },
    });
    createBoardController(model, view, announce, {
      onBack: () => showOverview(boardId),
      onOpenCard: (cardId) => showCard(cardId, boardId),
      onSaveFailed: loader.saveFailed,
      onRefused: reportFailure,
      onNotDone: closeDoneToast,
    });
    followSaves(model, isCurrent, { boardId }, (board) => setTitle(board.title));
    boardOnScreen = boardId;
    refresh = (changed, focusCard) => {
      if ((changed.boardId ?? boardId) === boardId) return loader.refresh(() => { if (focusCard) view.focusCard(changed.cardId); });
    };
    loader.load();
  });
}

function showCard(cardId, boardId, focusItemId) {
  mount((root, isCurrent) => {
    const model = createCardModel(cardId);
    const view = createCardView(root);
    editor = view;
    const loader = screenLoader(model, root, isCurrent, {
      onLoaded: () => {
        if (focusItemId) view.focusItem(focusItemId);
        else view.focusHeading();
      },
      onMissing: () => {
        showBoard(boardId);
        reportFailure("That card no longer exists.");
      },
    });
    createCardController(model, view, announce, {
      onBack: () => { if (mayLeave()) showBoard(boardId, cardId); }, // return → focus the card we opened
      onDeleted: (deletedId, title) => {
        if (signedOut()) return; // the title must not show on the sign-in screen
        if (isCurrent()) showBoard(boardId); // card is gone → back to the board, focus the heading
        else refresh({ boardId, cardId });
        offerUndo(deletedId, title, boardId);
        announce(`Deleted: ${title}. Undo available.`);
      },
      onItemDeleted: (itemId, text) => {
        if (signedOut()) return;
        // Still on this card: only the checklist changes, so edit mode and typed text stay.
        const showHere = async () => {
          if (!isCurrent()) return false;
          try {
            await model.load();
            if (isCurrent()) view.focusItem(itemId);
          } catch (error) {
            error.reload = true; // the item is back, only the reload failed
            await loader.saveFailed(error);
          }
          return true;
        };
        offerItemUndo(itemId, text, cardId, boardId, showHere);
        announce(`Deleted: ${text}. Undo available.`);
      },
      onAutoDone: (title) => {
        if (signedOut()) return;
        // Still on this card: only the button changes, so typed text stays.
        const undoHere = async () => {
          if (!isCurrent()) return false;
          try {
            await model.setDone(false);
            if (isCurrent()) view.focusDoneToggle();
          } catch (error) {
            if (!error.reload) throw error;
            await loader.saveFailed(error); // it was saved, only the reload failed
          }
          return true;
        };
        offerDoneUndo(cardId, title, boardId, undoHere);
      },
      onNotDone: () => closeDoneToast(cardId),
      onSaveFailed: loader.saveFailed,
    });
    followSaves(model, isCurrent, { boardId, cardId }, (card) => setTitle(card.title));
    refresh = (changed) => {
      if (changed.boardId === boardId && (changed.cardId ?? cardId) === cardId) return loader.refresh();
    };
    loader.load();
  });
}

// The toast is the only way back, so a failed Undo offers it again.
function offerUndo(cardId, title, boardId) {
  closeDoneToast(cardId); // its Undo has nothing to change on a deleted card
  toast.show({
    message: `Deleted: ${title}`,
    actionLabel: "Undo",
    onAction: () => undoDelete(cardId, title, boardId),
    onDismissFocus: focusScreenHeading,
  });
}

function offerItemUndo(itemId, text, cardId, boardId, showHere) {
  toast.show({
    message: `Deleted: ${text}`,
    actionLabel: "Undo",
    onAction: () => undoItemDelete(itemId, text, cardId, boardId, showHere),
    onDismissFocus: () => {
      const input = document.querySelector(".item-form input");
      if (input) input.focus();
      else focusScreenHeading();
    },
    ariaLabel: "Deleted checklist item",
  });
}

// Undo takes the card out of Done. The items stay checked.
let doneToast = null; // { cardId, close }
function closeDoneToast(cardId) {
  if (doneToast?.cardId === cardId) doneToast.close();
}
function offerDoneUndo(cardId, title, boardId, undoHere) {
  const close = toast.show({
    slot: "done",
    message: `Marked as done: ${title}`,
    actionLabel: "Undo",
    onAction: () => undoDone(cardId, title, boardId, undoHere),
    onDismissFocus: focusScreenHeading,
    ariaLabel: "Card marked as done",
  });
  doneToast = { cardId, close };
}

// what: "card" or "item". offerAgain shows the Undo toast once more, because pressing Undo closed it.
function undoFailed(error, what, offerAgain) {
  if (signedOut()) return;
  const gone = error?.status === 404;
  if (!gone && error?.status !== 401) {
    offerAgain();
    if (document.activeElement === document.body) [...document.querySelectorAll(".toast-action")].at(-1).focus(); // the newest
  }
  if (gone && document.activeElement === document.body) focusScreenHeading(); // no Undo to go back to
  reportSaveFailure(error, gone
    ? `Couldn't restore the ${what}. It no longer exists.`
    : `Couldn't restore the ${what}. Please try again.`);
}

function showCardOnBoard(startedOn, boardId, cardId) {
  return showAfterUndo(startedOn, { boardId, cardId },
    boardOnScreen === boardId ? null : () => showBoard(boardId, cardId));
}

async function undoDelete(cardId, title, boardId) {
  const startedOn = screen;
  try {
    await api(`/api/cards/${cardId}/restore`, { method: "POST" });
    if (signedOut()) return;
    announce(`Restored: ${title}.`);
    showCardOnBoard(startedOn, boardId, cardId);
  } catch (error) {
    // Signed out or moved on while it was on its way: a 401 is no news there.
    if (screen !== startedOn && error?.status === 401) return;
    undoFailed(error, "card", () => offerUndo(cardId, title, boardId));
  }
}

async function undoDone(cardId, title, boardId, undoHere) {
  const startedOn = screen;
  try {
    const here = await undoHere();
    if (!here) await api(`/api/cards/${cardId}/complete`, { method: "PUT", body: JSON.stringify({ completed: false }) });
    if (signedOut()) return;
    announce(`Marked as not done: ${title}.`);
    if (!here) showCardOnBoard(startedOn, boardId, cardId);
  } catch (error) {
    // Signed out or moved on while it was on its way: a 401 is no news there.
    if (screen !== startedOn && error?.status === 401) return;
    undoFailed(error, "card", () => offerDoneUndo(cardId, title, boardId, undoHere));
  }
}

// The toast outlives navigation, so undo from another screen RE-MOUNTS the task view
// (mirrors undoDelete's navigate-on-undo) and focuses the restored item. focusItem opens
// the Done strip first if the item came back checked.
async function undoItemDelete(itemId, text, cardId, boardId, showHere) {
  const startedOn = screen;
  try {
    await api(`/api/checklist-items/${itemId}/restore`, { method: "POST" });
    if (signedOut()) return;
    announce(`Restored: ${text}.`);
    if (!(await showHere())) showAfterUndo(startedOn, { boardId, cardId }, () => showCard(cardId, boardId, itemId));
  } catch (error) {
    // Signed out or moved on while it was on its way: a 401 is no news there.
    if (screen !== startedOn && error?.status === 401) return;
    undoFailed(error, "item", () => offerItemUndo(itemId, text, cardId, boardId, showHere));
  }
}

function showSettings() {
  mount((root) => {
    const model = createSettingsModel();
    const view = createSettingsView(root);
    createSettingsController(model, view, announce, {
      onBack: () => showOverview(null, true),
      onAccount: showAccount,
    });
    setTitle("Settings");
    view.focusHeading(); // house pattern: mounting focuses the screen's heading
  });
}

// No route, on purpose. Settings has none either, so this matches the one precedent that exists,
// and it keeps every route in boot()'s switch anonymous, which is what stops the next person
// adding an authenticated one to it by pattern-match and shipping a screen that renders for a
// signed-out visitor and 401s on first use. The cost is no deep link, and a refresh landing on the
// board overview: the same trade Settings already makes.
function showAccount() {
  mount((root, isCurrent) => {
    const model = createAccountModel();
    const view = createAccountView(root);
    createAccountController(model, view, announce, { onBack: showSettings });
    model.subscribe(() => { if (isCurrent()) setTitle("Account"); });
    screenLoader(model, root, isCurrent).load();
  });
}
document.getElementById("settings-link").addEventListener("click", () => { if (mayLeave()) showSettings(); });

// Inside the app the wordmark goes to the boards without a page load, which would take a running Undo
// with it. Signed out, it is an ordinary link.
document.querySelector(".app-logo").addEventListener("click", (e) => {
  if (signedOut() || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  if (mayLeave()) showOverview(null, true);
});

// index.html's header belongs to the signed-in app. Left visible on an auth screen, Settings is a
// trap: it mounts the boards settings over the auth screen, and its Back goes to the board
// overview, which 401s. Both controls also sit between the skip link and the form the user came
// for. They start hidden in index.html; the gate reveals them and every auth screen re-hides them.
const APP_CHROME = ["settings-link", "logout-link"];

// The header has "Sign out" only while someone is signed in.
const signedOut = () => document.getElementById("logout-link").hidden;

function hideAppChrome() {
  for (const id of APP_CHROME) document.getElementById(id).hidden = true;
}

function showAppChrome() {
  for (const id of APP_CHROME) document.getElementById(id).hidden = false;
}

async function signOut() {
  if (!mayLeave()) return;
  try {
    await api("/api/auth/logout", { method: "POST" });
  } catch (error) {
    // 401: the session was already gone, which is where we were heading. Anything else means it may
    // still be open, so don't claim otherwise.
    if (error?.status !== 401) {
      reportFailure("Couldn't sign you out. Check your connection, then try again.");
      return;
    }
  }
  showLogin("You're signed out.");
}
document.getElementById("logout-link").addEventListener("click", signOut);

function showLogin(reason) {
  hideAppChrome();
  toast.dismissAll(); // a card title in an Undo toast must not stay behind on a shared computer
  mountAuth((root) => {
    setTitle("Sign in");
    const model = createLoginModel();
    const view = createLoginView(root, reason);
    createLoginController(model, view, announce, {
      onSignedIn: () => {
        // Leave /login behind: a refresh there would show the form to someone who is signed in.
        history.replaceState(null, "", "/");
        showAppChrome();
        showOverview(null, true);
      },
    });
    // Focus the screen the user has just been moved to, whether they asked to come here or were
    // bounced. Never left on <body>.
    view.focusHeading();
    if (reason) announce(reason);
  });
}

function showReset() {
  hideAppChrome();
  const params = new URLSearchParams(location.search);
  const userId = params.get("userId") ?? "";
  const code = params.get("code") ?? "";

  // Drop the live token out of the address bar and the history entry as soon as it is read — it
  // still reached the server in the POST body, but it no longer sits in a URL a user might
  // screenshot, bookmark, or paste into a support chat. A reload after this point has no token,
  // which is what the screen's no-link state is for.
  history.replaceState(null, "", "/reset-password");

  mountAuth((root) => {
    setTitle("Set a new password");
    const model = createResetModel();
    const view = createResetView(root);
    createResetController(model, view, announce, {
      userId,
      code,
      onDone: () => showLogin("Your password has been changed. Please sign in."),
    });
  });
}

function showForgot() {
  hideAppChrome();
  mountAuth((root) => {
    setTitle("Reset your password");
    const model = createForgotModel();
    const view = createForgotView(root);
    createForgotController(model, view, announce);
  });
}

function showRegister() {
  hideAppChrome();
  mountAuth((root) => {
    setTitle("Create your account");
    const model = createRegisterModel();
    const view = createRegisterView(root);
    createRegisterController(model, view, announce);
  });
}

function showVerify() {
  hideAppChrome();
  const params = new URLSearchParams(location.search);
  const userId = params.get("userId") ?? "";
  const code = params.get("code") ?? "";

  // Drop the live token out of the address bar and the history entry as soon as it is read. It
  // still reached the server in the POST body, but it no longer sits in the URL a user might
  // screenshot, bookmark, or paste into a support chat.
  history.replaceState(null, "", "/verify");

  mountAuth((root) => {
    setTitle("Confirm your address");
    const model = createVerifyModel();
    const view = createVerifyView(root);
    createVerifyController(model, view, announce, { userId, code });
  });
}

function showConfirmEmailChange() {
  hideAppChrome();
  const params = new URLSearchParams(location.search);
  const userId = params.get("userId") ?? "";
  const newEmail = params.get("newEmail") ?? "";
  const code = params.get("code") ?? "";

  // Drop the live token AND the address out of the address bar and the history entry as soon as
  // they are read. They still reach the server in the POST body, but they no longer sit in a URL a
  // user might screenshot, bookmark, or paste into a support chat, and this URL carries personal
  // data on top of a credential, which is one more reason than /verify has. A reload after this
  // point has nothing, which is what the screen's no-link state is for.
  history.replaceState(null, "", "/confirm-email-change");

  mountAuth((root) => {
    setTitle("Confirm your new address");
    const model = createConfirmEmailModel();
    const view = createConfirmEmailView(root);
    createConfirmEmailController(model, view, announce, { userId, newEmail, code });
  });
}

// The gate: one call decides between the app and the landing page. /me answering 401 here is an
// ordinary expected outcome, not an error to report. Until it answers, only the header shows. No
// answer in ten seconds counts as a failed load.
function showHome() {
  mount((root, isCurrent) => {
    const me = { load: () => api("/api/auth/me", { signal: AbortSignal.timeout(ME_TIMEOUT_MS) }) };
    screenLoader(me, root, isCurrent, {
      onLoaded: (isRetry) => {
        showAppChrome();
        showOverview(null, isRetry); // first paint: no forced focus, the skip link is available
      },
      onSignedOut: showLanding,
    }).load();
  });
}

// What / shows to someone who is not signed in. Signing out and a session that ends while Wend is open
// go to the sign-in form instead.
function showLanding() {
  // After "Try again" focus was on a button that is gone now. On a first visit nothing has focus, and
  // it stays that way, so the skip link comes first.
  const hadFocus = app.contains(document.activeElement);
  hideAppChrome();
  toast.dismissAll();
  mount((root) => {
    const model = createLandingModel();
    const view = createLandingView(root);
    createLandingController(model, view, announce);
  });
  signInLink.hidden = false;
  if (hadFocus && document.activeElement === document.body) focusScreenHeading();
}

// The Back button after signing in can bring the landing page back from the browser's memory, without
// running anything. Ask again who is there.
window.addEventListener("pageshow", (e) => {
  if (e.persisted && app.querySelector(".landing")) showHome();
});

// The server renders the SPA shell for every non-API path, so the client owns routing. Auth screens
// are reached by URL because an emailed link has to land somewhere, and because /login has to be
// linkable from the register and verify screens.
function boot() {
  switch (location.pathname) {
    case "/register": showRegister(); return;
    case "/verify": showVerify(); return;
    case "/login": showLogin(); return;
    case "/forgot-password": showForgot(); return;
    case "/reset-password": showReset(); return;
    case "/confirm-email-change": showConfirmEmailChange(); return;
  }
  showHome();
}

boot();
