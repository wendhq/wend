import { api, reloadAfterWrite } from "../api.js";
import { capitaliseFirst } from "../text.js";

// State + data for a single board's lists. Re-fetches the board detail after each change
// so positions always come straight from the server. No DOM. Subscribers notified on change.
export function createBoardModel(boardId) {
    let board = null; // null until the first load, so an empty board is never shown by mistake
    let newest = null; // the load that counts, when several are on their way
    const subscribers = [];
    const notify = () => subscribers.forEach((fn) => fn(board));

    return {
        subscribe(fn) {
            subscribers.push(fn);
            if (board) fn(board);
        },
        load() {
            const mine = (async () => {
                try {
                    const next = await api(`/api/boards/${boardId}`);
                    if (newest !== mine) return newest;
                    board = next;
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
            const list = await api(`/api/boards/${boardId}/lists`, { method: "POST", body: JSON.stringify({ title: capitaliseFirst(title) }) });
            await reloadAfterWrite(() => this.load());
            return list.id;
        },
        async rename(id, title) {
            await api(`/api/lists/${id}`, { method: "PUT", body: JSON.stringify({ title: capitaliseFirst(title) }) });
            await reloadAfterWrite(() => this.load());
        },
        async remove(id) {
            await api(`/api/lists/${id}`, { method: "DELETE" });
            await reloadAfterWrite(() => this.load());
        },
        async move(id, position) {
            await api(`/api/lists/${id}/move`, { method: "PUT", body: JSON.stringify({ position }) });
            await reloadAfterWrite(() => this.load());
        },
        async createCard(listId, title) {
            const card = await api(`/api/lists/${listId}/cards`, { method: "POST", body: JSON.stringify({ title: capitaliseFirst(title) }) });
            await reloadAfterWrite(() => this.load());
            return card.id;
        },
        async moveCard(id, listId, position) {
            await api(`/api/cards/${id}/move`, { method: "PUT", body: JSON.stringify({ listId, position }) });
            await reloadAfterWrite(() => this.load());
        },
        async setCardDone(id, completed) {
            await api(`/api/cards/${id}/complete`, { method: "PUT", body: JSON.stringify({ completed }) });
            await reloadAfterWrite(() => this.load());
        },
    };
}
