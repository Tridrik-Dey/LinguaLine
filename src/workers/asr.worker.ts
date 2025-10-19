import type { AsrWorkerRequest, AsrWorkerResponse } from "../types/messages";

declare const self: DedicatedWorkerGlobalScope;

self.postMessage({
  type: "ready",
  implementation: "stub"
} satisfies AsrWorkerResponse);

self.addEventListener("message", (event: MessageEvent<AsrWorkerRequest>) => {
  const message = event.data;

  switch (message.type) {
    case "configure": {
      break;
    }

    case "accept-audio": {
      // Placeholder response. Replace with Whisper integration.
      self.postMessage({
        type: "transcription",
        id: message.id,
        text: "[asr stub] implement whisper.cpp inference",
        isFinal: false,
        startTime: message.timestamp,
        endTime: message.timestamp + message.audio.byteLength / message.sampleRate
      } satisfies AsrWorkerResponse);
      break;
    }

    case "flush": {
      break;
    }

    case "cancel": {
      break;
    }

    default:
      break;
  }
});

export {};
