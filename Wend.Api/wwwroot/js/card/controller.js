// Wires the task view to the model: save, delete, and the full label picker (attach / detach /
// create / edit / delete). Announces each result and restores focus after server round-trips.
// onBack() returns to the board (focusing this card); onDeleted() returns to the board.
// onAutoDone(title): checking the last item marked the card as done. onNotDone(): it is not done anymore.
// onSaveFailed(error, message, afterReload) is main.js's screenLoader().saveFailed.
export function createCardController(model, view, announce, { onBack, onDeleted, onItemDeleted, onAutoDone, onNotDone, onSaveFailed } = {}) {
    let palette = [];
    let current = null;
    const nameOf = (id) => (palette.find((l) => l.id === id) || {}).name || "the label";

    async function moveItem(id, delta, action) {
        const unchecked = (current.items ?? []).filter((i) => !i.checkedAt);
        const index = unchecked.findIndex((i) => i.id === id);
        if (index < 0) return;
        const target = index + delta;
        if (target < 0 || target >= unchecked.length) return; // already at an end (button is disabled)
        const text = unchecked[index].text;
        try {
            await model.moveItem(id, unchecked[target].position);
            announce(`${delta < 0 ? "Moved up" : "Moved down"}: ${text}.`);
            view.focusItemAction(id, action);
        } catch (error) {
            await onSaveFailed(error, "Couldn't move the item. Please try again.", () => view.focusItem(id));
        }
    }

    view.bindActions({
        back: () => onBack?.(),
        save: async ({description, dueDate}) => {
            try {
                await model.save({description, dueDate});
                announce("Card saved.");
                view.focusSaveNotes();
                return true;
            } catch (error) {
                await onSaveFailed(error, "Couldn't save the card. Please try again.");
                return Boolean(error?.reload); // saved, only the reload failed
            }
        },
        delete: async () => {
            try {
                await model.remove();
                onDeleted?.(current.id, current.title);
            } catch (error) {
                await onSaveFailed(error, "Couldn't delete the card. Please try again.");
            }
        },
        toggleDone: async (completed) => {
            try {
                await model.setDone(completed);
                announce(completed ? "Marked done." : "Restored.");
                if (!completed) onNotDone?.();
                view.focusDoneToggle();
            } catch (error) {
                await onSaveFailed(error, "Couldn't update the card. Please try again.", view.focusDoneToggle);
            }
        },
        addItem: async (text) => {
            try {
                await model.addItem(text);
                announce("Item added.");
                view.focusAddInput(); // consecutive adds flow without re-tabbing
                return true;
            } catch (error) {
                await onSaveFailed(error, "Couldn't add the item. Please try again.");
                return Boolean(error?.reload); // saved, only the reload failed
            }
        },
        toggleItem: async (id, checked) => {
            const item = (current.items ?? []).find((i) => i.id === id);
            const text = item ? item.text : "the item";
            const wasDone = Boolean(current.completedAt);
            try {
                await model.checkItem(id, checked);
                const items = current.items ?? [];
                const doneCount = items.filter((i) => i.checkedAt).length;
                // The server marks the card as done with its last item, and takes it out again.
                const isDone = Boolean(current.completedAt);
                const cardNews = isDone === wasDone ? "" : isDone ? " Card marked as done. Undo available." : " Card is not done anymore.";
                announce(`${checked ? "Checked" : "Un-checked"}: ${text}, ${doneCount} of ${items.length} done.${cardNews}`);
                if (isDone && !wasDone) onAutoDone?.(current.title);
                if (!isDone && wasDone) onNotDone?.();
                if (checked) view.focusDoneStripToggle(); // the row left for the (maybe collapsed) strip
                else view.focusItem(id);                  // the row is back among the unchecked
            } catch (error) {
                await onSaveFailed(error, "Couldn't update the item. Please try again.", () => view.focusItem(id));
            }
        },
        renameItem: async (id, text) => {
            try {
                await model.renameItem(id, text);
                announce("Item renamed.");
                view.focusRenameTrigger(id);
            } catch (error) {
                if (!error?.reload) view.keepRename(id);
                await onSaveFailed(error, "Couldn't rename the item. Please try again.", () => { view.focusRename(id); });
            }
        },
        toggleEditMode: () => {
            const on = view.toggleEditMode();
            announce(on ? "Edit mode on." : "Edit mode off.");
        },
        saveTitle: async (text) => {
            try {
                await model.save({ title: text });
                announce("Card renamed.");
                view.focusTitleTrigger();
            } catch (error) {
                if (!error?.reload) view.keepRename("title");
                await onSaveFailed(error, "Couldn't rename the card. Please try again.", () => { view.focusRename("title"); });
            }
        },
        moveItemUp: (id) => moveItem(id, -1, "item-up"),
        moveItemDown: (id) => moveItem(id, +1, "item-down"),
        deleteItem: async (id) => {
            const item = (current.items ?? []).find((i) => i.id === id);
            const text = item ? item.text : "the item";
            try {
                await model.deleteItem(id);
                onItemDeleted?.(id, text); // the coordinator shows the undo toast
                view.focusAddInput();      // the row is gone — park focus on the add input
            } catch (error) {
                await onSaveFailed(error, "Couldn't delete the item. Please try again.", () => view.focusItem(id));
            }
        },
        attachLabel: async (id) => {
            try {
                await model.attachLabel(id);
                announce(`Added label ${nameOf(id)}.`);
                view.focusToggle(id);
            } catch (error) {
                await onSaveFailed(error, "Couldn't add the label. Please try again.", () => view.focusToggle(id));
            }
        },
        detachLabel: async (id) => {
            try {
                await model.detachLabel(id);
                announce(`Removed label ${nameOf(id)}.`);
                view.focusToggle(id);
            } catch (error) {
                await onSaveFailed(error, "Couldn't remove the label. Please try again.", () => view.focusToggle(id));
            }
        },
        createLabel: async (name, colour) => {
            try {
                await model.createLabel(name, colour);
                announce(`Created label ${name}.`);
                return true;
            } catch (error) {
                if (error.labelCreated) {
                    await onSaveFailed(error, "The label was created, but not added to the card. Choose it in the list.", () => { view.openPicker(); });
                } else {
                    await onSaveFailed(error, "Couldn't create the label. Please try again.");
                }
                return Boolean(error?.reload); // saved, only the reload failed
            }
        },
        editLabel: async (id, name, colour) => {
            try {
                await model.editLabel(id, name, colour);
                announce(`Updated label ${name}.`);
                return true;
            } catch (error) {
                if (error?.status === 404) {
                    await onSaveFailed(error, "Couldn't update the label. It no longer exists.", view.openPicker);
                } else {
                    await onSaveFailed(error, "Couldn't update the label. Please try again.");
                }
                return Boolean(error?.reload); // saved, only the reload failed
            }
        },
        deleteLabel: async (id, name) => {
            if (!confirm(`Delete '${name}'? It will be removed from every card that uses it.`)) return;
            try {
                await model.deleteLabel(id);
                announce("Label deleted.");
                view.focusPicker();
            } catch (error) {
                await onSaveFailed(error, "Couldn't delete the label. Please try again.", view.focusPicker);
            }
        },
    });

    model.subscribe((card, p) => {
        current = card;
        palette = p ?? [];
        view.render(card, p);
    });
}
