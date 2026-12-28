import { api, reloadAfterWrite } from "../api.js";
import { capitaliseFirst } from "../text.js";

export function createBoardsModel() {
  let boards = null; // null until the first load, so "no boards yet" is never shown by mistake
  let newest = null; // the load that counts, when several are on their way
  const subscribers = [];
  const notify = () => subscribers.forEach((fn) => fn(boards));

  return {
    subscribe(fn) {
      subscribers.push(fn);
      if (boards) fn(boards);
    },
    load() {
      const mine = (async () => {
        try {
          const next = await api("/api/boards");
          if (newest !== mine) return newest;
          boards = next;
        } catch (error) {
          if (newest !== mine) return newest;
          throw error;
        }
        notify();
      })();
      newest = mine;
      return mine;
    },
    async create(title) {
      const board = await api("/api/boards", { method: "POST", body: JSON.stringify({ title: capitaliseFirst(title) }) });
      await reloadAfterWrite(() => this.load());
      return board.id;
    },
    async rename(id, title) {
      await api(`/api/boards/${id}`, { method: "PUT", body: JSON.stringify({ title: capitaliseFirst(title) }) });
      await reloadAfterWrite(() => this.load());
    },
    async remove(id) {
      await api(`/api/boards/${id}`, { method: "DELETE" });
      await reloadAfterWrite(() => this.load());
    },
  };
}
