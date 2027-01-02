import { escapeHtml } from "../escape.js";
import { wendIcon } from "../icons.js";
import { CARD_ID } from "./model.js";

const REPO = "https://github.com/wendhq/wend";
const ARROWS = { ArrowLeft: "left", ArrowUp: "up", ArrowDown: "down", ArrowRight: "right" };

// The real size of the two files in /img, so the page doesn't jump when they arrive.
const BOARD = { src: "/img/board.webp", width: 2480, height: 1440 };
const PHONE = { src: "/img/phone.webp", width: 720, height: 1280 };
const size = ({ width, height }) => `width="${width}" height="${height}"`;

const FACTS = [
  ["No mouse needed", "Every move, edit and delete works from the keyboard."],
  ["Every change is read out", "A screen reader hears what happened, and focus stays on the card you moved."],
  ["Undo for deleted cards", "A deleted card or checklist item comes back with one press."],
  ["Yours to read and change", "MIT license. No tracking, and no paid tier."],
];

function renderCard(card) {
  const title = escapeHtml(card.title);
  return `
    <li data-landing-card="${card.id}">${card.id === CARD_ID
      ? `<button type="button" class="landing-card landing-card-yours" data-action="pick" aria-describedby="landing-how">${title}</button>`
      : `<div class="landing-card">${title}</div>`}</li>`;
}

function renderList(list) {
  return `
    <div class="landing-list">
      <h2 class="landing-list-title" id="landing-list-${list.id}">${escapeHtml(list.title)}</h2>
      <ul class="landing-cards" data-landing-list="${list.id}" aria-labelledby="landing-list-${list.id}">${list.cards.map(renderCard).join("")}</ul>
    </div>`;
}

const renderArrow = (direction) => `
  <button type="button" class="btn btn-secondary" data-action="step" data-direction="${direction}"
    aria-label="Move ${direction}">${wendIcon(`arrow-${direction}`)}</button>`;

// Below 640 px the picture element shows the phone and the second image is display: none, so only the
// phone file is downloaded. The first alt text has to be true for both files.
function renderPage(lists) {
  return `
    <div class="landing">
      <div class="landing-wrap">
        <section class="landing-hero">
          <h1 class="landing-heading" tabindex="-1">A kanban board you can run from the keyboard</h1>
          <p class="landing-sub">Wend is free and open source. Mouse, keyboard and screen reader all get the same board.</p>
          <div class="landing-actions">
            <button type="button" class="btn btn-primary" data-action="try">Try the board</button>
            <a class="btn btn-secondary" href="${REPO}">View the code</a>
          </div>
        </section>

        <section class="landing-play" aria-label="Playable board">
          <p class="landing-how" id="landing-how">Pick the outlined card and press an arrow key, or use the buttons.</p>
          <div class="landing-lists">${lists.map(renderList).join("")}</div>
          <p class="landing-say-label">What a screen reader hears</p>
          <p class="landing-say"></p>
          <div class="landing-keys" role="group" aria-label="Move the outlined card">${Object.values(ARROWS).map(renderArrow).join("")}</div>
        </section>

        <section class="landing-pictures">
          <h2 class="landing-pictures-heading">Plan the whole project on one screen</h2>
          <p class="landing-pictures-text">Lists, cards, labels, due dates and checklists. On a phone you see one list at a time.</p>
          <div class="landing-shots">
            <picture>
              <source media="(min-width: 640px)" srcset="${BOARD.src}" ${size(BOARD)}>
              <img class="landing-shot" src="${PHONE.src}" ${size(PHONE)} loading="lazy"
                alt="A Wend board called Website relaunch. The cards show labels, due dates and checklist progress.">
            </picture>
            <img class="landing-shot-phone" src="${PHONE.src}" ${size(PHONE)} loading="lazy"
              alt="The same board on a phone, one list at a time">
          </div>
        </section>

        <dl class="landing-facts">${FACTS.map(([name, text]) => `<div><dt>${name}</dt><dd>${text}</dd></div>`).join("")}</dl>
      </div>

      <footer class="landing-footer">
        <span>Built by Malin Fossum and Henry Elendheim</span>
        <a href="${REPO}">Code on GitHub</a>
        <a href="${REPO}/blob/main/LICENSE">MIT license</a>
      </footer>
    </div>`;
}

export function createLandingView(root) {
  let handlers = {};
  const yours = () => root.querySelector(".landing-card-yours");

  // Only the first call draws the page. After that the moved card's <li> is put in its new place, so
  // focus stays on the card or on the arrow button, and a screen reader hears the new line and not
  // the whole button again.
  function render({ lists, line }) {
    if (!root.querySelector(".landing")) root.innerHTML = renderPage(lists);
    const focused = document.activeElement;
    for (const list of lists) {
      const ul = root.querySelector(`[data-landing-list="${list.id}"]`);
      list.cards.forEach((card, index) => {
        const item = root.querySelector(`[data-landing-card="${card.id}"]`);
        // moveBefore keeps focus. A browser without it loses it, and the last line brings it back.
        if (ul.children[index] !== item) {
          ul[ul.moveBefore ? "moveBefore" : "insertBefore"](item, ul.children[index] ?? null);
        }
      });
    }
    root.querySelector(".landing-say").textContent = line;
    if (focused !== document.activeElement && focused === yours()) focused.focus({ preventScroll: true });
  }

  function bindActions(landingHandlers) {
    handlers = landingHandlers;

    root.addEventListener("click", (e) => {
      const el = e.target.closest("[data-action]");
      if (!el) return;
      if (el.dataset.action === "try") handlers.tryBoard();
      if (el.dataset.action === "pick") handlers.pick();
      if (el.dataset.action === "step") handlers.step(el.dataset.direction);
    });

    root.addEventListener("keydown", (e) => {
      const direction = ARROWS[e.key];
      // Alt and an arrow is the browser's own Back, so only plain arrows count.
      if (!direction || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      // The buttons show arrows, so the arrow keys work on them too.
      if (e.target !== yours() && !e.target.closest(".landing-keys")) return;
      e.preventDefault();
      handlers.step(direction);
    });
  }

  function focusCard() {
    yours().focus({ preventScroll: true });
  }

  // For "Try the board": bring the card to the middle of the window first.
  function showCard() {
    yours().scrollIntoView({ block: "center" });
    focusCard();
  }

  return { render, bindActions, focusCard, showCard };
}
