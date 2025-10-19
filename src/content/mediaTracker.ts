type MediaElement = HTMLVideoElement | HTMLAudioElement;

export type MediaTrackerCallbacks = {
  onMediaDiscovered: (element: MediaElement) => void;
};

export class MediaTracker {
  private readonly handled = new WeakSet<MediaElement>();
  private readonly observer: MutationObserver;

  constructor(private readonly callbacks: MediaTrackerCallbacks) {
    this.observer = new MutationObserver(() => {
      this.scanForMedia();
    });
  }

  public start() {
    this.scanForMedia();
    this.observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });
  }

  private scanForMedia() {
    const candidates = document.querySelectorAll("video, audio");
    candidates.forEach((node) => {
      const element = node as MediaElement;
      if (this.handled.has(element)) {
        return;
      }

      this.handled.add(element);
      this.callbacks.onMediaDiscovered(element);
    });
  }
}
