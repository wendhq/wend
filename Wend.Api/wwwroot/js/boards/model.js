import { api, latestLoad, reloadAfterWrite } from "../api.js";
import { capitaliseFirst } from "../text.js";

export function createBoardsModel() {
  let boards = null; // null until the first load, so "no boards yet" is never shown by mistake
  const subscribers = [];
  const notify = () => subscribers.forEach((fn) => fn(boards));

  return {
    subscribe(fn) {
      subscribers.push(fn);
      if (boards) fn(boards);
    },
    load: latestLoad(() => api("/api/boards"), (next) => {
      boards = next;
      notify();
    }),
    async create(title) {
      const board = await api("/api/boards", { method: "POST", body: JSON.stringify({ title: capitaliseFirst(title) }) });
      await reloadAfterWrite(() => this.load());
      return board.id;
    },
    async rename(id, title, onSaved) { // onSaved() runs before the reload
      await api(`/api/boards/${id}`, { method: "PUT", body: JSON.stringify({ title: capitaliseFirst(title) }) });
      onSaved?.();
      await reloadAfterWrite(() => this.load());
    },
    async remove(id) {
      await api(`/api/boards/${id}`, { method: "DELETE" });
      await reloadAfterWrite(() => this.load());
    },
  };
}
