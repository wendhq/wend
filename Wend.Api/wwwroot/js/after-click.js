// With a mouse, focus moves on mousedown and the click comes on mouseup. Changing the page in between
// moves things under the pointer, and the click misses. afterClick(run) waits until the button is up
// and the click has been handled. With no button down, run comes right after the current event.
//
// A drag ends with dragend and no mouseup. A press on a scrollbar may end with neither, so a mouse
// that moves with no button down counts as well.
const ENDS = ["mouseup", "dragend", "mousemove"];

// One set of listeners for the whole app, so there is nothing to clean up per screen.
let mouseIsDown = false;
document.addEventListener("mousedown", () => { mouseIsDown = true; }, { capture: true });
for (const type of ENDS) {
  document.addEventListener(type, (e) => {
    if (type !== "mousemove" || e.buttons === 0) mouseIsDown = false;
  }, { capture: true });
}

export function afterClick(run) {
  if (!mouseIsDown) {
    setTimeout(run);
    return;
  }
  const done = new AbortController();
  for (const type of ENDS) {
    document.addEventListener(type, () => {
      if (mouseIsDown) return;
      done.abort();
      setTimeout(run);
    }, { capture: true, signal: done.signal });
  }
}
