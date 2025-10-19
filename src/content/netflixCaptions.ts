import { OverlayController } from "./overlay";
import { MtBridge } from "./workerBridge";

const CAPTION_QUERY = ".player-timedtext-text-container";
const POLL_INTERVAL = 400;

export class NetflixCaptionTracker {
  private readonly overlay: OverlayController;
  private readonly translator: MtBridge;
  private captionContainer: HTMLElement | null = null;
  private captionObserver: MutationObserver | null = null;
  private rootObserver: MutationObserver | null = null;
  private pollingHandle: number | null = null;
  private styleElement: HTMLStyleElement | null = null;
  private lastText = "";

  constructor(overlay: OverlayController, translator: MtBridge) {
    this.overlay = overlay;
    this.translator = translator;
  }

  public start() {
    this.overlay.setVisible(false);
    this.overlay.setStatus("");
    this.attachContainer();
    this.startRootObserver();
    this.ensurePolling();
  }

  public stop() {
    this.captionObserver?.disconnect();
    this.captionObserver = null;
    this.captionContainer = null;
    this.rootObserver?.disconnect();
    this.rootObserver = null;
    if (this.pollingHandle !== null) {
      window.clearInterval(this.pollingHandle);
      this.pollingHandle = null;
    }
    this.overlay.setItalianLine("");
    this.overlay.setEnglishLine("");
    this.overlay.setVisible(false);
    this.removeNativeHidden();
  }

  private attachContainer() {
    const container = document.querySelector<HTMLElement>(CAPTION_QUERY);
    if (!container) {
      this.captionContainer = null;
      this.overlay.setVisible(false);
      this.overlay.setItalianLine("");
      this.overlay.setEnglishLine("");
      return false;
    }

    if (this.captionContainer === container) {
      return true;
    }

    this.captionObserver?.disconnect();
    this.captionContainer = container;
    this.ensureNativeHidden();

    this.captionObserver = new MutationObserver(() => {
      this.syncCaption();
    });
    this.captionObserver.observe(container, {
      subtree: true,
      childList: true,
      characterData: true
    });

    this.syncCaption();
    return true;
  }

  private syncCaption() {
    if (!this.captionContainer) {
      this.attachContainer();
      return;
    }

    const rawSegments = Array.from(this.captionContainer.querySelectorAll("span"));
    const normalized: string[] = [];
    const segments: string[] = [];

    for (const node of rawSegments) {
      const original = (node.textContent ?? "").replace(/\s+/g, " ").trim();
      if (!original) {
        continue;
      }
      const key = original.normalize("NFKC");
      if (normalized.length === 0 || normalized[normalized.length - 1] !== key) {
        normalized.push(key);
        segments.push(original);
      }
    }

    const text = segments.join(" ").trim();

    if (!text) {
      this.lastText = "";
      this.overlay.setItalianLine("");
      this.overlay.setEnglishLine("");
      this.overlay.setVisible(false);
      return;
    }

    if (text === this.lastText) {
      return;
    }

    this.lastText = text;
    this.overlay.setVisible(true);
    this.overlay.setItalianLine(text);
    const cached = this.translator.getCached(text);
    this.overlay.setEnglishLine(cached);

    this.translator.translate(text).then((translation) => {
      if (this.lastText === text) {
        this.overlay.setEnglishLine(translation.trim());
      }
    }).catch((error) => {
      console.error("LinguaLine Netflix translation failed", error);
      if (this.lastText === text) {
        this.overlay.setEnglishLine("");
      }
    });
  }

  private startRootObserver() {
    if (this.rootObserver) {
      return;
    }
    this.rootObserver = new MutationObserver(() => {
      const attached = this.attachContainer();
      if (attached) {
        this.ensureNativeHidden();
      }
      if (!this.captionContainer) {
        this.overlay.setVisible(false);
      }
    });
    this.rootObserver.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  private ensurePolling() {
    if (this.pollingHandle !== null) {
      return;
    }
    this.pollingHandle = window.setInterval(() => {
      this.attachContainer();
    }, POLL_INTERVAL);
  }

  private ensureNativeHidden() {
    if (!document.pictureInPictureElement) {
      if (!this.styleElement) {
        const style = document.createElement("style");
        style.id = "lingualine-hide-netflix-captions";
        style.textContent = `
          ${CAPTION_QUERY} { opacity: 0 !important; }
        `;
        document.head.appendChild(style);
        this.styleElement = style;
      }
    } else {
      this.removeNativeHidden();
    }
  }

  private removeNativeHidden() {
    if (this.styleElement) {
      this.styleElement.remove();
      this.styleElement = null;
    }
  }
}
