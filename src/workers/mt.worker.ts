import type { MtWorkerRequest, MtWorkerResponse } from "../types/messages";

declare const self: DedicatedWorkerGlobalScope;

self.postMessage({
  type: "ready",
  implementation: "stub"
} satisfies MtWorkerResponse);

self.addEventListener("message", (event: MessageEvent<MtWorkerRequest>) => {
  const message = event.data;

  switch (message.type) {
    case "configure": {
      break;
    }

    case "translate": {
      const placeholder = `[en stub] ${message.text}`;
      self.postMessage({
        type: "translation",
        id: message.id,
        text: placeholder
      } satisfies MtWorkerResponse);
      break;
    }

    default:
      break;
  }
});

export {};
