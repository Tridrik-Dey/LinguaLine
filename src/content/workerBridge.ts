import type {
  AsrWorkerRequest,
  AsrWorkerResponse
} from "../types/messages";

/**
 * Lightweight in-page stub keeping the ASR bridge API surface until Whisper
 * integration lands.
 */
export class AsrBridge {
  private sampleRate = 16_000;

  public async configure(sampleRate: number) {
    this.sampleRate = sampleRate;
  }

  public async sendChunk(
    _id: string,
    _audio: Float32Array,
    _sampleRate: number,
    _timestamp: number
  ) {
    // Real implementation will forward PCM to Whisper worker.
  }

  public onTranscription(
    callback: (response: Exclude<AsrWorkerResponse, { type: "ready" }>) => void
  ) {
    // Stub keeps API but produces no data yet.
    void callback({
      type: "error",
      message: "ASR worker not yet implemented"
    });
  }
}

/**
 * Translation bridge delegating language conversion to the background service
 * worker (which performs the network fetch). Adds a tiny in-memory cache to
 * avoid redundant lookups for repeated subtitles.
 */
export class MtBridge {
  private readonly cache = new Map<string, string>();
  private readonly inflight = new Map<string, Promise<string>>();

  public async configure() {
    // No local configuration required.
  }

  public async translate(rawText: string) {
    const text = rawText.trim();
    if (!text) {
      return "";
    }

    const cached = this.cache.get(text);
    if (cached) {
      return cached;
    }

    const pending = this.inflight.get(text);
    if (pending) {
      return pending;
    }

    const request = this.requestTranslation(text).then((value) => {
      if (value) {
        this.cache.set(text, value);
      }
      return value;
    }).finally(() => {
      this.inflight.delete(text);
    });

    this.inflight.set(text, request);
    return request;
  }

  public getCached(rawText: string) {
    const text = rawText.trim();
    if (!text) {
      return "";
    }
    return this.cache.get(text) ?? "";
  }

  private async requestTranslation(text: string) {
    try {
      const response = await chrome.runtime.sendMessage<{
        text?: string;
        status?: "ok" | "error";
        error?: string;
      }>({
        type: "lingualine-translate",
        text
      });

      if (response?.status === "ok" && response.text) {
        return response.text;
      }

      if (response?.text) {
        return response.text;
      }

      return "";
    } catch (error) {
      console.error("LinguaLine translate message failed", error);
      throw error;
    }
  }
}
