import { OverlayController } from "./overlay";
import { AsrBridge, MtBridge } from "./workerBridge";
import { YouTubeCaptionTracker } from "./youtubeCaptions";
import { NetflixCaptionTracker } from "./netflixCaptions";

export class PlayerSession {
  private cueSequence = 0;
  private currentTrack: TextTrack | null = null;
  private asrSubscribed = false;
  private youtubeTracker: YouTubeCaptionTracker | null = null;
  private netflixTracker: NetflixCaptionTracker | null = null;

  constructor(
    private readonly media: HTMLMediaElement,
    private readonly overlay: OverlayController,
    private readonly asrBridge: AsrBridge,
    private readonly mtBridge: MtBridge
  ) {}

  public initialize() {
    this.overlay.setStatus("Scanning for Italian subtitles…");
    this.overlay.setVisible(false);

    this.attachTrackListeners();
    this.useBestTrack();
  }

  private attachTrackListeners() {
    this.media.addEventListener("loadedmetadata", () => this.useBestTrack());
    this.media.addEventListener("emptied", () => this.detachTrack());
    this.media.textTracks.addEventListener?.("addtrack", () => this.useBestTrack());
  }

  private useBestTrack() {
    const tracks = Array.from(this.media.textTracks ?? []);
    const italian = tracks.find((track) => this.isItalianTrack(track));
    if (italian) {
      this.overlay.setPlatform(null);
      this.startTrack(italian);
      return;
    }

    if (tracks.length > 0) {
      this.overlay.setStatus("No Italian track found; waiting for audio transcription…");
      this.overlay.setVisible(false);
      this.stopYoutubeTracker();
      this.beginAsrFallback();
      return;
    }

    if (this.isYouTube()) {
      this.ensureYoutubeTracker();
      this.overlay.setVisible(false);
      return;
    }

    if (this.isNetflix()) {
      this.ensureNetflixTracker();
      this.overlay.setVisible(false);
      return;
    }

    this.overlay.setStatus("Waiting for subtitles or audio…");
    this.overlay.setVisible(false);
    this.overlay.setPlatform(null);
  }

  private isItalianTrack(track: TextTrack) {
    const lang = (track.language || track.label || "").toLowerCase();
    return lang.startsWith("it") || lang.includes("italian");
  }

  private startTrack(track: TextTrack) {
    if (this.currentTrack === track) {
      return;
    }

    this.detachTrack();
    this.stopYoutubeTracker();
    this.stopNetflixTracker();
    this.overlay.setPlatform(null);
    this.currentTrack = track;
    track.mode = "hidden";
    track.addEventListener("cuechange", this.handleCueChange);

    this.overlay.setStatus("Native Italian subtitles");
    this.cueSequence = 0;
  }

  private detachTrack() {
    if (!this.currentTrack) {
      return;
    }
    this.currentTrack.removeEventListener("cuechange", this.handleCueChange);
    this.currentTrack = null;
    this.overlay.setVisible(false);
  }

  private handleCueChange = () => {
    if (!this.currentTrack) {
      return;
    }

    const cues = Array.from(this.currentTrack.activeCues ?? []);
    if (cues.length === 0) {
      this.overlay.setItalianLine("");
      this.overlay.setEnglishLine("");
      this.overlay.setStatus("");
      this.overlay.setVisible(false);
      return;
    }

    const text = cues.map((cue) => {
      if ("text" in cue) {
        return cue.text;
      }
      return String((cue as VTTCue).text ?? "");
    }).join(" ").trim();

    if (!text) {
      return;
    }

    const sequence = ++this.cueSequence;
    this.overlay.setItalianLine(text);
    this.overlay.setStatus("Native Italian subtitles");
    const cached = this.mtBridge.getCached(text);
    this.overlay.setEnglishLine(cached);
    this.overlay.setVisible(true);

    this.mtBridge.translate(text).then((translation) => {
      if (sequence !== this.cueSequence) {
        return;
      }
      this.overlay.setEnglishLine(translation.trim());
    }).catch((error) => {
      console.error("Translation failed", error);
      if (sequence === this.cueSequence) {
        this.overlay.setEnglishLine("");
      }
    });
  };

  private beginAsrFallback() {
    // Placeholder hook. The Whisper integration will live here.
    this.overlay.setItalianLine("");
    this.overlay.setEnglishLine("");
    this.overlay.setStatus("ASR fallback (stub)");
    this.overlay.setVisible(false);

    if (this.asrSubscribed) {
      return;
    }

    this.asrSubscribed = true;
    this.asrBridge.onTranscription((response) => {
      if (response.type === "transcription") {
        this.overlay.setItalianLine(response.text);
        this.overlay.setEnglishLine("");
        this.overlay.setVisible(true);
      }
      if (response.type === "error") {
        this.overlay.setStatus(`ASR error: ${response.message}`);
      }
    });
  }

  private ensureYoutubeTracker() {
    if (!this.youtubeTracker) {
      this.youtubeTracker = new YouTubeCaptionTracker(this.overlay, this.mtBridge);
    }
    this.overlay.setPlatform("youtube");
    this.youtubeTracker.start();
  }

  private stopYoutubeTracker() {
    this.youtubeTracker?.stop();
  }

  private isYouTube() {
    return /(?:^|\.)youtube\.com$/i.test(window.location.hostname);
  }

  private ensureNetflixTracker() {
    if (!this.netflixTracker) {
      this.netflixTracker = new NetflixCaptionTracker(this.overlay, this.mtBridge);
    }
    this.overlay.setPlatform("netflix");
    this.netflixTracker.start();
  }

  private stopNetflixTracker() {
    this.netflixTracker?.stop();
  }

  private isNetflix() {
    return /(?:^|\.)netflix\.com$/i.test(window.location.hostname);
  }
}
