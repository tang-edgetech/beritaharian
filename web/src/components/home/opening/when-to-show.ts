/*
  When the opening scene of Home shows: once at the start of a visit (a visit lasts until the reader closes the tab), and
  not at all for the rest of the day after "Hide for Today". It is in the page but hidden; OPENING_SCRIPT runs while the
  page is still being read, so nothing jumps. The same rule is used when Home is opened from another page of the site.
*/
const SEEN_KEY = "cs-opening-seen";
const HIDDEN_KEY = "cs-opening-hidden";

/** Whether to show it now. Saying yes counts as this visit's time. */
export function takeOpening(): boolean {
  try {
    if (window.location.hash || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    if (sessionStorage.getItem(SEEN_KEY) || localStorage.getItem(HIDDEN_KEY) === new Date().toDateString()) return false;
    sessionStorage.setItem(SEEN_KEY, "1");
    return true;
  } catch {
    return false; // storage is blocked: we couldn't remember it, so don't show it every time
  }
}

/** "Hide for Today": not again before tomorrow, on this device. */
export function hideOpeningToday() {
  try {
    localStorage.setItem(HIDDEN_KEY, new Date().toDateString());
  } catch {
    // storage is blocked: then it never shows by itself either
  }
}

/** The tick was taken off again. */
export function showOpeningToday() {
  try {
    localStorage.removeItem(HIDDEN_KEY);
  } catch {
    // nothing was kept
  }
}

/** takeOpening() for the element right before the script. Keep the two the same. */
export const OPENING_SCRIPT = `(function(){try{if(location.hash||matchMedia("(prefers-reduced-motion: reduce)").matches||sessionStorage.getItem("${SEEN_KEY}")||localStorage.getItem("${HIDDEN_KEY}")===new Date().toDateString())return;sessionStorage.setItem("${SEEN_KEY}","1");document.currentScript.previousElementSibling.setAttribute("data-show","")}catch(e){}})()`;
