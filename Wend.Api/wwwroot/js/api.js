export async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(30_000), // no answer counts as a failure, or one hung save blocks every move
    ...options,
  });
  if (!res.ok) {
    // Callers need the code to tell "not signed in" apart from a genuine failure.
    const error = new Error(`${res.status} ${res.statusText}`);
    error.status = res.status;
    // Some failures carry a machine-readable reason. The reset screen has to tell "your password
    // is too short" apart from "your link is dead", and both are 400. Every other caller reads only
    // .status; an empty or non-JSON body leaves this null instead of throwing.
    error.body = await res.json().catch(() => null);
    throw error;
  }
  return res.status === 204 ? null : res.json();
}

// Several loads can be on their way at once. Only the newest one counts, and the older ones follow it.
// fetchNext() gets the data, apply(data) puts it on screen.
export function latestLoad(fetchNext, apply) {
  let newest = null;
  return () => {
    const mine = (async () => {
      let next;
      try {
        next = await fetchNext();
      } catch (error) {
        if (newest !== mine) return newest;
        throw error;
      }
      if (newest !== mine) return newest;
      apply(next);
    })();
    newest = mine;
    return mine;
  };
}

// Reloads after a saved write. A failed reload is marked, because the write itself went through: the
// screen then shows the load error instead of saying the save failed.
export async function reloadAfterWrite(load) {
  try {
    await load();
  } catch (error) {
    error.reload = true;
    throw error;
  }
}
