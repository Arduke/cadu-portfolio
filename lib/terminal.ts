export const TERMINAL_OPEN_EVENT = "cadu:terminal-open";

/** Open the hidden terminal from anywhere (the header logo, for touch screens). */
export function openTerminal() {
  window.dispatchEvent(new Event(TERMINAL_OPEN_EVENT));
}
