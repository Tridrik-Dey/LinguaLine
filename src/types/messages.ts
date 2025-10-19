export type AsrWorkerRequest =
  | { type: "configure"; sampleRate: number }
  | { type: "accept-audio"; id: string; audio: ArrayBuffer; sampleRate: number; timestamp: number }
  | { type: "flush" }
  | { type: "cancel"; id: string };

export type AsrWorkerResponse =
  | { type: "ready"; implementation: "stub" | "whisper" }
  | { type: "transcription"; id: string; text: string; isFinal: boolean; startTime: number; endTime: number }
  | { type: "error"; message: string };

export type MtWorkerRequest =
  | { type: "configure"; source: string; target: string }
  | { type: "translate"; id: string; text: string };

export type MtWorkerResponse =
  | { type: "ready"; implementation: "stub" | "argos" | "bergamot" }
  | { type: "translation"; id: string; text: string }
  | { type: "error"; message: string };
