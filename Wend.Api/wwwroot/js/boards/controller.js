// Wires board actions to the model, announces results and returns focus. onOpen(boardId) goes to a
// board. onSaveFailed(error, message, afterReload) is main.js's screenLoader().saveFailed.
export function createBoardsController(model, view, announce, { onOpen, onSaveFailed } = {}) {
  let boards = [];

  view.bindActions({
    open: (id) => onOpen?.(id),
    create: async (title) => {
      try {
        await model.create(title);
        announce("Board added.");
        return true;
      } catch (error) {
        // No reload: it could take the typed text with it.
        await onSaveFailed(error, "Couldn't add the board. Please try again.");
        return Boolean(error?.reload); // saved, only the reload failed
      }
    },
    rename: async (id, text) => {
      try {
        await model.rename(id, text);
        announce("Board renamed.");
        view.focusBoardMenu(id);
      } catch (error) {
        if (!error?.reload) view.keepRename(id);
        await onSaveFailed(error, "Couldn't rename the board. Please try again.", () => { view.focusRename(id); });
      }
    },
    delete: async (id) => {
      const title = boards.find((b) => b.id === id)?.title ?? "this board";
      if (!confirm(`Delete "${title}" and everything in it?`)) return;
      try {
        await model.remove(id);
        announce("Board deleted.");
        view.focusAddBoard();
      } catch (error) {
        await onSaveFailed(error, "Couldn't delete the board. Please try again.", () => { view.focusBoardMenu(id); });
      }
    },
  });

  model.subscribe((next) => {
    boards = next;
    view.render(next);
  });
}
