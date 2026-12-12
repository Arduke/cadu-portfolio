/**
 * The email address is put together only when someone asks for it, so it is
 * never in the HTML, where most address harvesters look.
 */
const PARTS = ["carlos.edumart", "outlook.com"];
export const emailAddress = () => PARTS.join("@");
export const gmailUrl = (to: string) => `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}`;

export const EMAIL_COPY_EVENT = "cadu:email-copy";
/** Call it from a click or key press: browsers only let those write to the clipboard. */
export function copyEmail() {
  window.dispatchEvent(new Event(EMAIL_COPY_EVENT));
}
