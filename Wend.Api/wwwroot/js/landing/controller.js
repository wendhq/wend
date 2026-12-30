// Wires the landing page. The model answers with the exact text that is on the page, and that text
// goes to the live region. The line on the page is plain text, so nothing is read twice.
export function createLandingController(model, view, announce) {
  view.bindActions({
    tryBoard: () => view.showCard(),
    pick: () => {
      view.focusCard(); // Safari does not focus a button that is clicked
      announce(model.pick());
    },
    step: (direction) => announce(model.step(direction)),
  });
  model.subscribe(view.render);
}
