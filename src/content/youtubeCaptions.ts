import { OverlayController } from "./overlay";
import { MtBridge } from "./workerBridge";

const CAPTION_POLL_INTERVAL = 250; // ms fallback when mutation observer misses change

export class YouTubeCaptionTracker {
  private readonly overlay: OverlayController;
  private readonly translator: MtBridge;
  private observer: MutationObserver | null = null;
  private lastCaption = "";
  private lastTranslation = "";
  private pollingHandle: number | null = null;
  private styleElement: HTMLStyleElement | null = null;

  constructor(overlay: OverlayController, translator: MtBridge) {
    this.overlay = overlay;
    this.translator = translator;
  }

  public start() {
    this.overlay.setStatus("Captions enabled");
    this.overlay.setVisible(false);
    this.syncOnce();

    const container = this.findCaptionContainer();
    if (container) {
      this.ensureNativeHidden();
      this.attachObserver(container);
    } else {
      this.installPolling();
      this.ensureNativeHidden();
    }
  }

  public stop() {
    this.observer?.disconnect();
    this.observer = null;
    if (this.pollingHandle !== null) {
      window.clearInterval(this.pollingHandle);
      this.pollingHandle = null;
    }
    this.overlay.setVisible(false);
    this.removeNativeHider();
  }

  private attachObserver(container: Element) {
    this.observer = new MutationObserver(() => {
      this.syncOnce();
    });
    this.observer.observe(container, {
      subtree: true,
      childList: true,
      characterData: true
    });
  }

  private installPolling() {
    if (this.pollingHandle !== null) {
      return;
    }
    this.pollingHandle = window.setInterval(() => {
      this.syncOnce();
    }, CAPTION_POLL_INTERVAL);
  }

  private findCaptionContainer() {
    const container = document.querySelector(".ytp-caption-window-container");
    if (container instanceof HTMLElement) {
      return container;
    }
    return null;
  }

  private async syncOnce() {
    const caption = this.extractCaption();
    if (!caption) {
      if (this.lastCaption || this.lastTranslation) {
        this.overlay.setItalianLine("");
        this.overlay.setEnglishLine("");
        this.overlay.setStatus("");
      }
      this.lastCaption = "";
      this.lastTranslation = "";
      this.overlay.setVisible(false);
      return;
    }

    if (caption === this.lastCaption) {
      return;
    }

    this.lastCaption = caption;
    this.overlay.setItalianLine(caption);
    this.overlay.setStatus("");
    const cached = this.translator.getCached(caption);
    this.lastTranslation = cached;
    this.overlay.setEnglishLine(cached);
    this.overlay.setVisible(true);

    try {
      const translation = await this.translator.translate(caption);
      if (this.lastCaption === caption) {
        this.lastTranslation = translation.trim();
        this.overlay.setEnglishLine(this.lastTranslation);
      }
    } catch (error) {
      console.error("LinguaLine YouTube caption translation failed", error);
      if (this.lastCaption === caption) {
        this.lastTranslation = "";
        this.overlay.setEnglishLine("");
      }
    }
  }

  private extractCaption() {
    const rawSegments = Array.from(document.querySelectorAll<HTMLElement>(".ytp-caption-segment"));
    const normalized: string[] = [];
    const output: string[] = [];

    for (const segment of rawSegments) {
      if (segment.classList.contains("ytp-caption-segment-bg")) {
        continue;
      }
      const windowEl = segment.closest<HTMLElement>(".ytp-caption-window");
      if (windowEl?.getAttribute("aria-hidden") === "true") {
        continue;
      }

      const original = (segment.textContent ?? "").replace(/\s+/g, " ").trim();
      if (!original) {
        continue;
      }
      const key = original.normalize("NFKC");
      if (normalized.length === 0 || normalized[normalized.length - 1] !== key) {
        normalized.push(key);
        output.push(original);
      }
    }

    return output.join(" ").trim();
  }

  private ensureNativeHidden() {
    if (this.styleElement) {
      return;
    }
    const style = document.createElement("style");
    style.id = "lingualine-hide-youtube-captions";
    style.textContent = `
      .ytp-caption-window-container { opacity: 0 !important; }
    `;
    document.head.appendChild(style);
    this.styleElement = style;
  }

  private removeNativeHider() {
    if (this.styleElement) {
      this.styleElement.remove();
      this.styleElement = null;
    }
  }
}
