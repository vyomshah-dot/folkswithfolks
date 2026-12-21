// The one place for the contact number: digits with country code, no plus or spaces. All three pages use it.
const WHATSAPP = "919930210405";

// Nothing is stored on this site: WhatsApp opens with the message typed, and the visitor sends it.
function sendToUs(msg) {
  const url = "https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(msg);
  if (!window.open(url, "_blank")) location.href = url;   // some in-app browsers block new tabs
}
