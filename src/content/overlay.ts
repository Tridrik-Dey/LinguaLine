import overlayStyles from "./overlay.css";

const HOST_ID = "lingualine-overlay-host";
type Platform = "youtube" | "netflix" | null;
type Placement = "player" | "viewport";

export class OverlayController {
  private readonly host: HTMLDivElement;
  private readonly shadow: ShadowRoot;
  private readonly container: HTMLDivElement;
  private readonly topLine: HTMLDivElement;
  private readonly bottomLine: HTMLDivElement;
  private readonly statusLine: HTMLDivElement;
  private renderAllowed = true;
  private desiredVisible = false;
  private platform: Platform = null;
  private currentPlacement: Placement = "viewport";
  private currentTarget: Element | null = null;
  private originalPositionValue: string | null = null;

  constructor() {
    const existingHost = document.getElementById(HOST_ID) as HTMLDivElement | null;
    if (existingHost) {
      existingHost.remove();
    }

    this.host = document.createElement("div");
    this.host.id = HOST_ID;
    this.host.style.pointerEvents = "none";
    this.host.style.zIndex = "2147483647";

    this.shadow = this.host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = overlayStyles;
    this.shadow.appendChild(style);

    this.container = document.createElement("div");
    this.container.className = "lingualine-overlay hidden";
    this.shadow.appendChild(this.container);

    this.topLine = document.createElement("div");
    this.topLine.className = "lingualine-line";
    this.container.appendChild(this.topLine);

    this.bottomLine = document.createElement("div");
    this.bottomLine.className = "lingualine-line";
    this.container.appendChild(this.bottomLine);

    this.statusLine = document.createElement("div");
    this.statusLine.className = "lingualine-line lingualine-line--status";
    this.container.appendChild(this.statusLine);

    this.refreshPlacement();
    document.addEventListener("fullscreenchange", this.refreshPlacement, { passive: true });
    document.addEventListener("webkitfullscreenchange", this.refreshPlacement);
  }

  public refreshPlacement = () => {
    const { target, placement } = this.findAttachTarget();
    this.mountHost(target, placement);
  };

  public setPlatform(platform: Platform) {
    this.platform = platform;
    if (platform) {
      this.host.dataset.platform = platform;
    } else {
      delete this.host.dataset.platform;
    }
    this.refreshPlacement();
  }

  public setEnabled(enabled: boolean) {
    this.renderAllowed = enabled;
    this.applyVisibility();
  }

  public setVisible(visible: boolean) {
    this.desiredVisible = visible;
    this.applyVisibility();
  }

  public setItalianLine(text: string) {
    this.topLine.textContent = text;
  }

  public setEnglishLine(text: string) {
    this.bottomLine.textContent = text;
  }

  public setStatus(text: string) {
    this.statusLine.textContent = text;
  }

  private applyVisibility() {
    const shouldDisplay = this.renderAllowed && this.desiredVisible;
    this.container.classList.toggle("hidden", !shouldDisplay);
  }

  private mountHost(target: Element, placement: Placement) {
    if (this.host.parentElement !== target) {
      if (this.host.parentElement instanceof HTMLElement && this.originalPositionValue !== null) {
        this.host.parentElement.style.position = this.originalPositionValue;
        this.originalPositionValue = null;
      }

      this.host.parentElement?.removeChild(this.host);

      if (placement === "player" && target instanceof HTMLElement) {
        const computed = window.getComputedStyle(target);
        if (computed.position === "static") {
          this.originalPositionValue = target.style.position;
          target.style.position = "relative";
        }
      }

      target.appendChild(this.host);
      this.currentTarget = target;
    }

    if (placement === "player") {
      this.host.dataset.placement = "player";
      this.host.style.position = "absolute";
      this.host.style.inset = "0";
    } else {
      delete this.host.dataset.placement;
      this.host.style.position = "fixed";
      this.host.style.inset = "0";
    }

    this.currentPlacement = placement;
  }

  private findAttachTarget() {
    const roots: ParentNode[] = [];
    const fullscreen = document.fullscreenElement || (document as any).webkitFullscreenElement;
    if (fullscreen) {
      roots.push(fullscreen);
      if ((fullscreen as HTMLElement).shadowRoot) {
        roots.push((fullscreen as HTMLElement).shadowRoot!);
      }
    }
    roots.push(document);

    for (const root of roots) {
      const youtubePlayer = (root as Document | Element | ShadowRoot).querySelector<HTMLElement>(
        ".html5-video-player, #movie_player"
      );
      if (youtubePlayer) {
        return { target: youtubePlayer, placement: "player" as const };
      }

      const netflixPlayer = (root as Document | Element | ShadowRoot).querySelector<HTMLElement>(
        ".watch-video--player-view, .nf-player-container, .nfp .player-container, .AkiraPlayer .video-container"
      );
      if (netflixPlayer) {
        return { target: netflixPlayer, placement: "player" as const };
      }
    }

    if (fullscreen) {
      return { target: fullscreen, placement: "player" as const };
    }

    return { target: document.documentElement, placement: "viewport" as const };
  }
}
