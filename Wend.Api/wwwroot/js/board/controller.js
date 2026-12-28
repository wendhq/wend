import { setSelectedListId } from "../prefs.js";
import { activeCards, placeOf, stepPlace, serverPosition, moveText } from "./arrange.js";

const CARD_GONE = "Couldn't move the card. It no longer exists.";

// Wires the board view to the model: announces results, places focus, confirms list deletes and sends
// card moves. onBack() returns to the overview; onOpenCard(cardId) opens a card. onSaveFailed(error,
// message, afterReload) is main.js's screenLoader().saveFailed.
export function createBoardController(model, view, announce, { onBack, onOpenCard, onSaveFailed } = {}) {
  let lists = [];
  let boardId = null;
  let moving = false; // one card move at a time, however it was started

  const listOf = (cardId) => lists.find((l) => (l.cards ?? []).some((c) => c.id === cardId));

  view.bindActions({
    back: () => onBack?.(),
    openCard: (cardId) => onOpenCard?.(cardId),
    selectList: (listId) => {
      const list = lists.find((l) => l.id === listId);
      if (!list) return;
      setSelectedListId(boardId, listId);
      const count = activeCards(list).length;
      announce(`Showing ${list.title}, ${count} ${count === 1 ? "card" : "cards"}.`);
    },
    create: async (title) => {
      try {
        const listId = await model.create(title);
        setSelectedListId(boardId, listId);
        view.showList(listId);
        announce("List added.");
        return true;
      } catch (error) {
        // No reload: it could take the typed text with it.
        await onSaveFailed(error, "Couldn't add the list. Please try again.");
        return false;
      }
    },
    createCard: async (listId, title) => {
      try {
        await model.createCard(listId, title);
        announce("Card added.");
        return true;
      } catch (error) {
        if (error?.status === 404) {
          await onSaveFailed(error, "Couldn't add the card. That list no longer exists.", () => { view.focusHeading(); });
        } else {
          await onSaveFailed(error, "Couldn't add the card. Please try again.");
        }
        return false;
      }
    },
    rename: async (listId, text) => {
      try {
        await model.rename(listId, text);
        announce("List renamed.");
        view.focusListMenu(listId);
      } catch (error) {
        await onSaveFailed(error, "Couldn't rename the list. Please try again.", () => { view.focusListMenu(listId); });
      }
    },
    delete: async (listId) => {
      if (!confirm("Delete this list?")) return;
      try {
        await model.remove(listId);
        announce("List deleted.");
        view.focusAddList();
      } catch (error) {
        await onSaveFailed(error, "Couldn't delete the list. Please try again.", () => { view.focusListMenu(listId); });
      }
    },
    moveList: async (listId, delta) => {
      const target = lists.findIndex((l) => l.id === listId) + delta;
      if (target < 0 || target >= lists.length) return;
      try {
        await model.move(listId, target);
        announce(delta < 0 ? "List moved left." : "List moved right.");
        view.focusListMenu(listId);
      } catch (error) {
        await onSaveFailed(error, "Couldn't move the list. Please try again.", () => { view.focusListMenu(listId); });
      }
    },
    stepCard: (cardId, direction) => {
      const step = stepPlace(lists, cardId, direction);
      if (step?.place) return moveCard(cardId, step.place);
    },
    moveCardTo: (cardId, listId) => {
      const target = lists.find((l) => l.id === listId);
      if (target) return moveCard(cardId, { listId, index: activeCards(target).length });
    },
    toggleDone: async (cardId, completed) => {
      const list = listOf(cardId);
      const title = list?.cards.find((c) => c.id === cardId).title ?? "the card";
      try {
        await model.setCardDone(cardId, completed);
        announce(completed ? `Marked done: ${title}.` : `Restored: ${title}.`);
        if (completed) view.focusListDoneToggle(list?.id);
        else view.focusCard(cardId);
      } catch (error) {
        await onSaveFailed(error, "Couldn't update the card. Please try again.", () => {
          if (completed) view.focusCard(cardId);
          else view.focusListDoneToggle(list?.id);
        });
      }
    },
  });

  // Every card move goes through here: menu, drag and arrow keys. place is { listId, index }, see
  // arrange.js. Answers true when the move was saved.
  async function moveCard(cardId, place) {
    if (moving) {
      announce("Still saving the last move.");
      return false;
    }
    const position = serverPosition(lists, cardId, place);
    if (position === null) return false;
    const from = placeOf(lists, cardId);
    const left = activeCards(lists.find((l) => l.id === from.listId));
    const neighbor = left[from.index + 1] ?? left[from.index - 1];

    moving = true;
    try {
      await model.moveCard(cardId, place.listId, position);
      const now = placeOf(lists, cardId); // as the reload shows it, another tab may have changed more
      if (!now) {
        view.focusListHeading(place.listId);
        return true;
      }
      const list = lists.find((l) => l.id === now.listId);
      announce(moveText.saved(list.title, now.index + 1, activeCards(list).length));
      // Below 768 px the board stays on the list the card left, so several can be sorted in a row.
      if (view.isListShown(now.listId)) view.focusCardMenu(cardId);
      else if (neighbor && placeOf(lists, neighbor.id)) view.focusCardMenu(neighbor.id);
      else view.focusAddCard(from.listId);
      return true;
    } catch (error) {
      await onSaveFailed(error, moveText.failed(), () => {
        if (placeOf(lists, cardId)) {
          view.focusCard(cardId);
          return undefined;
        }
        view.focusListHeading(from.listId);
        return listOf(cardId) ? undefined : CARD_GONE;
      });
      return false;
    } finally {
      moving = false;
    }
  }

  model.subscribe((board) => {
    lists = board.lists;
    boardId = board.id;
    view.render(board);
  });
}
