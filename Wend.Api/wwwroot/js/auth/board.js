import { icon } from "/design-system/components/icons.js";

// The board beside the sign-in, register and password forms: a picture, drawn with the real board's
// classes so it always looks like Wend. Nothing here comes from a user or the server, so nothing is
// escaped. No due dates, because they would go stale. On a wide screen a picture of the landing page
// stands beside it, set in app.css.
const CONTENT = ["lilac", "Content"];
const CODE = ["cyan", "Code"];
const DESIGN = ["rose", "Design"];
const WAITING = ["amber", "Waiting"];
const SETUP = ["mint", "Setup"];

// steps: [done, all] of a checklist. moving: drawn like a card that is moved with the arrow keys.
const LISTS = [
  ["To do", [
    { title: "Write the menu", labels: [CONTENT] },
    { title: "Book the photographer", labels: [WAITING, CONTENT] },
    { title: "Ask for two quotes" },
    { title: "Check the old links", labels: [CODE], steps: [1, 4] },
    { title: "Find a photo of the kitchen", labels: [DESIGN] },
    { title: "Write the page about us", labels: [CONTENT], steps: [0, 3] },
    { title: "Parking and bus stops" },
  ]],
  ["Doing", [
    { title: "Pick the photos", labels: [DESIGN], moving: true },
    { title: "Choose fonts", labels: [DESIGN], steps: [2, 3] },
    { title: "Build the contact page", labels: [CODE] },
    { title: "Table bookings by email", labels: [CODE, WAITING], steps: [3, 5] },
  ]],
  ["Review", [
    { title: "Opening hours", labels: [CONTENT] },
    { title: "Header on a phone", labels: [CODE, DESIGN], steps: [5, 6] },
    { title: "Allergy list next to every dish", labels: [CONTENT] },
  ]],
  ["Done", [
    { title: "Buy the domain", labels: [SETUP] },
    { title: "Draw the logo", labels: [DESIGN] },
    { title: "Plan the pages", steps: [4, 4] },
    { title: "Set up email", labels: [SETUP] },
    { title: "Pick the colors", labels: [DESIGN] },
  ]],
  ["Ideas", [
    { title: "A page for the regulars" },
    { title: "Gift cards", labels: [WAITING] },
    { title: "Map of the street", labels: [CODE] },
    { title: "Recipe of the month", labels: [CONTENT] },
  ]],
  ["Later", [
    { title: "Translate the menu", labels: [CONTENT] },
    { title: "Newsletter" },
  ]],
];

const renderLabels = (labels) => `
  <div class="card-chip-labels">${labels
    .map(([color, name]) => `<span class="label-chip label-chip--${color}">${name}</span>`).join("")}</div>`;

const renderSteps = ([done, all]) => `
  <div class="card-facts">
    <span class="card-checklist">${icon("check", { size: 14 })}${done}/${all}</span>
    <span class="card-progress"><span class="card-progress-fill" style="width:${Math.round((done / all) * 100)}%"></span></span>
  </div>`;

const renderCard = ({ title, labels, steps, moving }) => `
  <div class="card-item${moving ? " is-moving" : ""}">
    <div class="card-chip">
      ${labels ? renderLabels(labels) : ""}
      <span class="card-title">${title}</span>
      ${steps ? renderSteps(steps) : ""}
    </div>
  </div>`;

const renderList = ([title, cards]) => `
  <div class="list-card">
    <div class="list-head"><span class="list-title">${title}</span><span class="list-count">${cards.length}</span></div>
    <div class="card-list">${cards.map(renderCard).join("")}</div>
  </div>`;

export function createAuthBoard() {
  const board = document.createElement("div");
  board.className = "auth-board label-chip--lilac"; // the tint, like the tiles on the boards page
  board.inert = true; // out of reach for screen readers, Tab, clicks and the browser's search
  board.innerHTML = `<div class="auth-board-lists">${LISTS.map(renderList).join("")}</div>
    <div class="auth-board-landing"></div>`;
  return board;
}
