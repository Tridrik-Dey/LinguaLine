import { OverlayController } from "./overlay";
import { MediaTracker } from "./mediaTracker";
import { PlayerSession } from "./playerSession";
import { AsrBridge, MtBridge } from "./workerBridge";

const overlay = new OverlayController();
const mtBridge = new MtBridge();
const asrBridge = new AsrBridge();
let overlayEnabled = true;

chrome.storage?.local.get({ overlayEnabled: true }, (items) => {
  overlayEnabled = items.overlayEnabled;
  overlay.setEnabled(overlayEnabled);
});

mtBridge.configure().catch((error) => {
  console.error("Failed to configure translation worker", error);
  overlay.setStatus("Translation worker error");
  overlay.setVisible(true);
});

asrBridge.configure(16_000).catch((error: unknown) => {
  console.error("Failed to configure ASR worker", error);
});

chrome.runtime?.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "lingualine-toggle-overlay") {
    overlayEnabled = Boolean(message.enabled);
    overlay.setEnabled(overlayEnabled);
    sendResponse({ ok: true });
    return;
  }
});

const sessions = new WeakMap<HTMLMediaElement, PlayerSession>();

const tracker = new MediaTracker({
  onMediaDiscovered: (media) => {
    if (sessions.has(media)) {
      return;
    }
    const session = new PlayerSession(media, overlay, asrBridge, mtBridge);
    sessions.set(media, session);
    session.initialize();
  }
});

tracker.start();
