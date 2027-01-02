import { activeCards, placeOf, stepPlace, withCardAt, moveText } from "../board/arrange.js";

// The one card that moves.
export const CARD_ID = "photos";

const card = (id, title, position) => ({ id, title, position, completedAt: null });

function startLists() {
  return [
    { id: "todo", title: "To do", cards: [card(CARD_ID, "Pick the photos", 0), card("menu", "Write the menu", 1)] },
    { id: "doing", title: "Doing", cards: [card("fonts", "Choose fonts", 0)] },
    { id: "done", title: "Done", cards: [] },
  ];
}

// The playable board on the landing page. It lives in memory: no API call, nothing saved. The rules
// and the words come from arrange.js, the same file the real board uses. line is what was said last.
export function createLandingModel() {
  let lists = startLists();
  let line = whereIsIt();
  const subscribers = [];

  function whereIsIt() {
    const { listId, index } = placeOf(lists, CARD_ID);
    const list = lists.find((l) => l.id === listId);
    const { title } = list.cards.find((c) => c.id === CARD_ID);
    return `${title}. ${moveText.step(list.title, index + 1, activeCards(list).length)}.`;
  }

  function say(text) {
    line = text;
    subscribers.forEach((fn) => fn({ lists, line }));
    return line;
  }

  return {
    subscribe(fn) {
      subscribers.push(fn);
      fn({ lists, line });
    },

    // The visitor chose the card: say where it is.
    pick: () => say(whereIsIt()),

    // direction: "up" | "down" | "left" | "right". Answers what to announce.
    step(direction) {
      const { place, edge } = stepPlace(lists, CARD_ID, direction);
      if (edge) return say(moveText.edge(edge));
      lists = withCardAt(lists, CARD_ID, place);
      const list = lists.find((l) => l.id === place.listId);
      return say(moveText.step(list.title, place.index + 1, activeCards(list).length));
    },
  };
}
