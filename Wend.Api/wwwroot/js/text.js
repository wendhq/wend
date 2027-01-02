// Shared text normalisation for user-entered content.

/**
 * Upper-cases the first character and leaves the rest of the string exactly as typed, so a card
 * called "buy milk" is stored as "Buy milk".
 *
 * Applied to titles, names and checklist text only — never to an email address, never to a
 * password, and not to card notes, which are prose the writer is free to start however they like.
 *
 * The one guard: a word whose SECOND letter is a capital was deliberate — iOS, eBay, iPhone — and
 * "IOS crash" is worse than the lowercase it replaced. Everything else is left to the simple rule,
 * because guessing at proper nouns is a bigger promise than this is worth.
 */
export function capitaliseFirst(value) {
  const text = value ?? "";
  if (/^[a-z][A-Z]/.test(text)) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "1 card", "2 cards". */
export const countOf = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * "2027-01-05" becomes "05.01.2027". Splits the string and never goes through Date, so no time zone
 * can shift the day. No date, or something that isn't one, gives an empty string.
 */
export function formatDate(iso) {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "");
  return parts ? `${parts[3]}.${parts[2]}.${parts[1]}` : "";
}
