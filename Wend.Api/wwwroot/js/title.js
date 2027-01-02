// The tab title. No name gives plain "Wend", for a screen that has not loaded yet.
export function setTitle(name) {
  document.title = name ? `${name} | Wend` : "Wend";
}
