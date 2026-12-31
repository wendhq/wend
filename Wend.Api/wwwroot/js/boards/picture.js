import { formatDate } from "../text.js";

// What a board tile shows, worked out from GET /api/boards. No HTML here.

// The label color used most, for the area behind the lists. The first one wins a tie.
export function pictureTint(lists) {
  const counts = new Map();
  for (const colour of lists.flatMap((list) => list.cards).flatMap((card) => card.labelColours)) {
    counts.set(colour, (counts.get(colour) ?? 0) + 1);
  }
  const most = Math.max(0, ...counts.values());
  return [...counts.keys()].find((colour) => counts.get(colour) === most) ?? "slate";
}

// A title as a line, in percent of the card. 25 letters fill it.
export function lineWidth(titleLength) {
  return Math.min(100, Math.max(16, titleLength * 4));
}

const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function countFacts({ listCount, cardCount }) {
  return [count(listCount, "list"), count(cardCount, "card")];
}

// The picture is hidden from screen readers, so the facts are in the button's name.
export function openName(board) {
  const due = board.nextDue ? [`due ${formatDate(board.nextDue)}`] : [];
  return [`Open board: ${board.title}`, ...countFacts(board), ...due].join(", ");
}
