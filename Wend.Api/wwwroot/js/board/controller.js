import { setSelectedListId } from "../prefs.js";
import { countOf } from "../text.js";
import { activeCards, placeOf, stepPlace, withCardAt, serverPosition, moveText } from "./arrange.js";

const CARD_GONE = "Couldn't move the card. It no longer exists.";
const CARD_DONE = "Couldn't move the card. It is marked as done.";
const STILL_SAVING = "Still saving the last move. Try again in a moment.";

// Wires the board view to the model: announces results, places focus, confirms list deletes and sends
// card moves. onBack() returns to the overview; onOpenCard(cardId) opens a card. onSaveFailed(error,
// message, afterReload) is main.js's screenLoader().saveFailed. onRefused(message) is heard and seen.
// onNotDone(cardId): the card was taken out of Done.
export function createBoardController(model, view, announce, { onBack, onOpenCard, onSaveFailed, onRefused, onNotDone } = {}) {
  let lists = [];
  let boardId = null;
  let savingId = null; // the card whose move is being saved. One at a time, however it was started.
  let mode = null; // move mode: { cardId, home, place }, both as in arrange.js

  let picks = 0; // how many times the user has picked a list, which only happens below 768 px

  // Call it before a save. The answer places focus after the save, which can show another list. When the
  // user has picked a list since, the board stays on that one.
  function keepPick() {
    const before = picks;
    return (place) => (picks === before ? place() : view.focusSwitcher());
  }

  const listOf = (cardId) => lists.find((l) => (l.cards ?? []).some((c) => c.id === cardId));
  const cardAt = (place) => activeCards(lists.find((l) => l.id === place.listId))[place.index];

  // byKey: Escape. Otherwise focus or a click went somewhere else, and stays there.
  function cancelMove(byKey) {
    const { cardId, home } = mode;
    mode = null;
    view.putCardBack(cardId, home, byKey);
    announce(moveText.canceled(lists.find((l) => l.id === home.listId).title));
  }

  // An earlier save can finish during move mode, and its reload redraws the board.
  function resumeMove() {
    const home = placeOf(lists, mode.cardId);
    if (!home) {
      const { cardId, home: { listId } } = mode;
      mode = null;
      view.endMove();
      view.focusListHeading(listId);
      announce(listOf(cardId) ? CARD_DONE : CARD_GONE);
      return;
    }
    const target = lists.find((l) => l.id === mode.place.listId);
    const room = target ? activeCards(target).filter((c) => c.id !== mode.cardId).length : 0;
    mode.home = home;
    mode.place = target ? { listId: target.id, index: Math.min(mode.place.index, room) } : home;
    view.showCardAt(mode.cardId, mode.place);
    view.beginMove(mode.cardId);
  }

  view.bindActions({
    back: () => onBack?.(),
    openCard: (cardId) => {
      if (cardId !== mode?.cardId && cardId !== savingId) onOpenCard?.(cardId);
    },
    selectList: (listId) => {
      const list = lists.find((l) => l.id === listId);
      if (!list) return;
      picks += 1;
      setSelectedListId(boardId, listId);
      announce(`Showing ${list.title}, ${countOf(activeCards(list).length, "card")}.`);
    },
    create: async (title) => {
      const before = picks;
      try {
        const listId = await model.create(title);
        if (picks === before) {
          setSelectedListId(boardId, listId);
          view.showList(listId);
        }
        announce("List added.");
        return true;
      } catch (error) {
        // No reload: it could take the typed text with it.
        return onSaveFailed(error, "Couldn't add the list. Please try again.");
      }
    },
    createCard: async (listId, title) => {
      try {
        await model.createCard(listId, title);
        announce("Card added.");
        return true;
      } catch (error) {
        if (error?.status === 404) {
          return onSaveFailed(error, "Couldn't add the card. That list no longer exists.", () => { view.focusHeading(); });
        }
        return onSaveFailed(error, "Couldn't add the card. Please try again.");
      }
    },
    rename: async (listId, typed) => {
      const focusAfter = keepPick();
      try {
        await model.rename(listId, typed.trim(), () => view.closeRename(listId, typed));
        announce("List renamed.");
        focusAfter(() => view.focusListMenu(listId));
      } catch (error) {
        await onSaveFailed(error, "Couldn't rename the list. Please try again.", () => { focusAfter(() => view.focusRename(listId)); });
      }
    },
    delete: async (listId) => {
      if (!confirm("Delete this list?")) return;
      const at = lists.findIndex((l) => l.id === listId);
      const neighbor = lists[at + 1] ?? lists[at - 1];
      const focusAfter = keepPick();
      try {
        await model.remove(listId);
        announce("List deleted.");
        // Not "Add list" when there are others: it can be many rows down.
        if (!neighbor) return view.focusAddList();
        focusAfter(() => {
          setSelectedListId(boardId, neighbor.id);
          view.focusListMenu(neighbor.id);
        });
      } catch (error) {
        await onSaveFailed(error, "Couldn't delete the list. Please try again.", () => { focusAfter(() => view.focusListMenu(listId)); });
      }
    },
    moveList: async (listId, delta) => {
      const target = lists.findIndex((l) => l.id === listId) + delta;
      if (target < 0 || target >= lists.length) return;
      const focusAfter = keepPick();
      try {
        await model.move(listId, target);
        announce(delta < 0 ? "List moved left." : "List moved right.");
        focusAfter(() => view.focusListMenu(listId));
      } catch (error) {
        await onSaveFailed(error, "Couldn't move the list. Please try again.", () => { focusAfter(() => view.focusListMenu(listId)); });
      }
    },
    dropCard: (cardId, place) => moveCard(cardId, place),
    startMove: (cardId) => {
      const home = placeOf(lists, cardId);
      if (!home) return;
      if (savingId !== null) return onRefused?.(STILL_SAVING);
      mode = { cardId, home, place: home };
      view.beginMove(cardId);
      announce(moveText.started(cardAt(home).title));
    },
    stepMove: (direction) => {
      const preview = withCardAt(lists, mode.cardId, mode.place);
      const step = stepPlace(preview, mode.cardId, direction);
      if (step.edge) return announce(moveText.edge(step.edge));
      mode.place = step.place;
      view.showCardAt(mode.cardId, step.place);
      const list = withCardAt(lists, mode.cardId, step.place).find((l) => l.id === step.place.listId);
      announce(moveText.step(list.title, step.place.index + 1, activeCards(list).length));
    },
    saveMove: async () => {
      const { cardId, home, place } = mode;
      if (serverPosition(lists, cardId, place) === null) return cancelMove(true);
      mode = null;
      view.endMove(); // the card stays where it is shown until the reload lands
      const before = picks;
      const saved = await moveCard(cardId, place);
      // On a small screen the view followed the card. Remember that list, as the select does.
      if (saved && picks === before && !view.isListShown(home.listId)) setSelectedListId(boardId, place.listId);
    },
    cancelMove,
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
      const focusAfter = keepPick();
      const focusCard = () => view.focusCard(cardId);
      const focusStrip = () => view.focusListDoneToggle(list?.id);
      try {
        await model.setCardDone(cardId, completed);
        announce(completed ? `Marked done: ${title}.` : `Restored: ${title}.`);
        if (!completed) onNotDone?.(cardId);
        focusAfter(completed ? focusStrip : focusCard);
      } catch (error) {
        await onSaveFailed(error, "Couldn't update the card. Please try again.", () => { focusAfter(completed ? focusCard : focusStrip); });
      }
    },
  });

  // Every card move goes through here: menu, drag and arrow keys. place is { listId, index }, see
  // arrange.js. Answers true when the move was saved.
  async function moveCard(cardId, place) {
    if (savingId !== null) {
      onRefused?.(STILL_SAVING);
      return false;
    }
    const position = serverPosition(lists, cardId, place);
    if (position === null) return false;
    const from = placeOf(lists, cardId);
    const left = activeCards(lists.find((l) => l.id === from.listId));
    const neighbor = left[from.index + 1] ?? left[from.index - 1];
    const focusAfter = keepPick();

    savingId = cardId;
    try {
      await model.moveCard(cardId, place.listId, position);
      const now = placeOf(lists, cardId); // as the reload shows it, another tab may have changed more
      if (!now) {
        focusAfter(() => view.focusListHeading(place.listId));
        return true;
      }
      const list = lists.find((l) => l.id === now.listId);
      announce(moveText.saved(list.title, now.index + 1, activeCards(list).length));
      // Below 768 px the board stays on the list the card left, so several can be sorted in a row.
      focusAfter(() => {
        if (view.isListShown(now.listId)) view.focusCardMenu(cardId);
        else if (neighbor && placeOf(lists, neighbor.id)) view.focusCardMenu(neighbor.id);
        else view.focusAddCard(from.listId);
      });
      return true;
    } catch (error) {
      await onSaveFailed(error, moveText.failed(), () => {
        if (placeOf(lists, cardId)) {
          focusAfter(() => view.focusCard(cardId));
          return undefined;
        }
        focusAfter(() => view.focusListHeading(from.listId));
        return listOf(cardId) ? CARD_DONE : CARD_GONE;
      });
      return false;
    } finally {
      savingId = null;
    }
  }

  model.subscribe((board) => {
    lists = board.lists;
    boardId = board.id;
    view.render(board);
    if (mode) resumeMove();
  });
}
