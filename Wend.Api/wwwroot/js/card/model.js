import { api, reloadAfterWrite } from "../api.js";
import { capitaliseFirst } from "../text.js";

// State for one card plus its board's label palette. Re-fetches after every change so the view
// always shows server truth. No DOM. Subscribers get (card, palette).
export function createCardModel(cardId) {
  let card = null; // null until the first load, so an empty card is never shown
  let newest = null; // the load that counts, when several are on their way
  let palette = [];
  const subscribers = [];
  const notify = () => subscribers.forEach((fn) => fn(card, palette));

  return {
    subscribe(fn) {
      subscribers.push(fn);
      if (card) fn(card, palette);
    },
    load() {
      const mine = (async () => {
        try {
          const nextCard = await api(`/api/cards/${cardId}`);
          const nextPalette = await api(`/api/boards/${nextCard.boardId}/labels`);
          if (newest !== mine) return newest;
          card = nextCard;
          palette = nextPalette;
        } catch (error) {
          if (newest !== mine) return newest;
          throw error;
        }
        notify();
      })();
      newest = mine;
      return mine;
    },
    // description keeps its first letter as typed: notes are prose, and prose is the writer's business.
    async save({ title, description, dueDate }) {
      await api(`/api/cards/${cardId}`, { method: "PUT", body: JSON.stringify({ title: capitaliseFirst(title), description, dueDate }) });
      await reloadAfterWrite(() => this.load());
    },
    async setDone(completed) {
      await api(`/api/cards/${cardId}/complete`, { method: "PUT", body: JSON.stringify({ completed }) });
      await reloadAfterWrite(() => this.load());
    },
    async addItem(text) {
      await api(`/api/cards/${cardId}/checklist-items`, { method: "POST", body: JSON.stringify({ text: capitaliseFirst(text) }) });
      await reloadAfterWrite(() => this.load());
    },
    async checkItem(id, checked) {
      await api(`/api/checklist-items/${id}/check`, { method: "PUT", body: JSON.stringify({ checked }) });
      await reloadAfterWrite(() => this.load());
    },
    async renameItem(id, text) {
      await api(`/api/checklist-items/${id}`, { method: "PUT", body: JSON.stringify({ text: capitaliseFirst(text) }) });
      await reloadAfterWrite(() => this.load());
    },
    async moveItem(id, position) {
      await api(`/api/checklist-items/${id}/move`, { method: "PUT", body: JSON.stringify({ position }) });
      await reloadAfterWrite(() => this.load());
    },
    async deleteItem(id) {
      await api(`/api/checklist-items/${id}`, { method: "DELETE" });
      await reloadAfterWrite(() => this.load());
    },
    async remove() {
      await api(`/api/cards/${cardId}`, { method: "DELETE" });
    },
    async attachLabel(labelId) {
      await api(`/api/cards/${cardId}/labels`, { method: "POST", body: JSON.stringify({ labelId }) });
      await reloadAfterWrite(() => this.load());
    },
    async detachLabel(labelId) {
      await api(`/api/cards/${cardId}/labels/${labelId}`, { method: "DELETE" });
      await reloadAfterWrite(() => this.load());
    },
    async createLabel(name, colour) {
      const label = await api(`/api/boards/${card.boardId}/labels`, { method: "POST", body: JSON.stringify({ name: capitaliseFirst(name), colour }) });
      try {
        await api(`/api/cards/${cardId}/labels`, { method: "POST", body: JSON.stringify({ labelId: label.id }) }); // auto-attach
      } catch (error) {
        error.labelCreated = true; // trying again would make a second one
        throw error;
      }
      await reloadAfterWrite(() => this.load());
    },
    async editLabel(id, name, colour) {
      await api(`/api/labels/${id}`, { method: "PUT", body: JSON.stringify({ name: capitaliseFirst(name), colour }) });
      await reloadAfterWrite(() => this.load());
    },
    async deleteLabel(id) {
      await api(`/api/labels/${id}`, { method: "DELETE" });
      await reloadAfterWrite(() => this.load());
    },
  };
}
