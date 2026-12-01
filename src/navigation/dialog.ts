// A dialog on screen: a modal, an open popover note, or the kiosk's countdown. A closed popover
// stays in the page with its dialog role, so the role alone does not mean open.
export const dialogOpen = () => {
  if (document.querySelector("dialog[open]")) return true;
  return [...document.querySelectorAll("[role=dialog]:not(dialog)")].some((el) => el.getClientRects().length > 0);
};
