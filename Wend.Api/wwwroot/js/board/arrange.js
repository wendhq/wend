// Where a card lands, and what is said about it. Used by the board and by the landing page.
// No imports, no DOM, no fetch.
//
// lists: [{ id, title, cards: [{ id, position, completedAt }] }], cards in position order.
// place: { listId, index }. index counts the active cards of that list with the moving card lifted
// out, so it is the number of active cards that end up in front of it.

export function activeCards(list) {
  return (list.cards ?? []).filter((card) => !card.completedAt);
}

// Where an active card is now, or null when it is gone or done.
export function placeOf(lists, cardId) {
  for (const list of lists) {
    const index = activeCards(list).findIndex((card) => card.id === cardId);
    if (index >= 0) return { listId: list.id, index };
  }
  return null;
}

// One step in a direction: { place } or, when there is nowhere to go, { edge }. null when the card
// is not on the board.
export function stepPlace(lists, cardId, direction) {
  const from = placeOf(lists, cardId);
  if (!from) return null;
  const at = lists.findIndex((list) => list.id === from.listId);

  if (direction === "up" || direction === "down") {
    const index = from.index + (direction === "up" ? -1 : 1);
    if (index < 0) return { edge: "first" };
    if (index >= activeCards(lists[at]).length) return { edge: "last" };
    return { place: { listId: from.listId, index } };
  }

  const target = lists[at + (direction === "left" ? -1 : 1)];
  if (!target) return { edge: direction };
  // Same height, or the end when that list is shorter.
  return { place: { listId: target.id, index: Math.min(from.index, activeCards(target).length) } };
}

// The lists as they look with the card at that place. For the preview only: the positions inside
// are the old ones, so never pass the result to serverPosition.
export function withCardAt(lists, cardId, place) {
  const card = lists.flatMap((list) => list.cards ?? []).find((c) => c.id === cardId);
  if (!card) return lists;
  return lists.map((list) => {
    const cards = (list.cards ?? []).filter((c) => c.id !== cardId);
    if (list.id === place.listId) {
      const before = cards.filter((c) => !c.completedAt)[place.index];
      cards.splice(before ? cards.indexOf(before) : cards.length, 0, card);
    }
    return { ...list, cards };
  });
}

// The position to send, or null when nothing changes. The server counts done cards too, and it lifts
// the moving card out before it counts. Takes the lists as last loaded.
export function serverPosition(lists, cardId, place) {
  const from = placeOf(lists, cardId);
  const target = lists.find((list) => list.id === place.listId);
  if (!from || !target) return null;
  const sameList = from.listId === place.listId;
  if (sameList && from.index === place.index) return null;

  const others = (target.cards ?? []).filter((card) => card.id !== cardId);
  const before = others.filter((card) => !card.completedAt)[place.index];
  if (!before) return others.length;
  if (!sameList) return before.position;
  const moving = target.cards.find((card) => card.id === cardId);
  return before.position - (moving.position < before.position ? 1 : 0);
}

const EDGES = {
  first: "Already first",
  last: "Already last",
  left: "No list to the left",
  right: "No list to the right",
};

// n and total count active cards only, since those are the ones on screen.
export const moveText = {
  started: (title) => `Moving ${title}. Arrow keys move it, Enter saves, Escape cancels.`,
  step: (listTitle, n, total) => `${listTitle}, ${n} of ${total}`,
  edge: (which) => EDGES[which],
  saved: (listTitle, n, total) => `Moved to ${listTitle}, ${n} of ${total}`,
  canceled: (listTitle) => `Move canceled. Back in ${listTitle}.`,
  failed: () => "Couldn't move the card. It is back where it was.",
};

// Where a card dropped at height y lands. middles: the vertical middle of each active card in the
// list, top to bottom, without the card being dragged.
export function dropIndex(middles, y) {
  return middles.filter((middle) => middle < y).length;
}
