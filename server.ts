import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { GoogleGenAI, Modality, type LiveServerMessage } from "@google/genai";
import { WebSocketServer, type WebSocket } from "ws";

// Prevent stale placeholder container env var from shadowing frontend/.env.local
if ((process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").includes("your-project-ref")) {
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
}

const frontendDir = path.join(process.cwd(), "frontend");
const frontendRequire = createRequire(path.join(frontendDir, "package.json"));
const dev = process.env.NODE_ENV !== "production";

try {
  const nextEnv = frontendRequire("@next/env") as {
    loadEnvConfig: (dir: string, dev?: boolean) => void;
  };
  nextEnv.loadEnvConfig(frontendDir, dev);
  nextEnv.loadEnvConfig(process.cwd(), dev);
} catch {
  // Next.js prepare() also loads environment files
}

const createNextApp = frontendRequire("next") as (opts: {
  dev: boolean;
  dir: string;
  hostname: string;
  port: number;
}) => {
  prepare: () => Promise<void>;
  getRequestHandler: () => (req: http.IncomingMessage, res: http.ServerResponse) => Promise<void>;
  getUpgradeHandler?: () => (
    req: http.IncomingMessage,
    socket: import("node:stream").Duplex,
    head: Buffer,
  ) => Promise<void>;
};

const port = Number(process.env.PORT ?? "3000") || 3000;
const hostname = "0.0.0.0";

function resolveGeminiApiKey(): string {
  if (process.env.GEMINI_API_KEY?.trim()) {
    return process.env.GEMINI_API_KEY.trim();
  }
  for (const [key, value] of Object.entries(process.env)) {
    if (key.toLowerCase() === "gemini_api_key" && value?.trim()) {
      return value.trim();
    }
  }
  return "";
}

const configuredGeminiKey = resolveGeminiApiKey();

// Dedicated module-scope Live API client (requires v1beta + aistudio-build telemetry header)
const liveAi = new GoogleGenAI({
  apiKey: configuredGeminiKey,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const LANGUAGE_GUIDANCE: Record<string, string> = {
  "en-IN": "Respond primarily in clear, warm English (switching cleanly only if the caller speaks Hindi or Telugu).",
  "hi-IN": "Respond primarily in natural conversational Hindi (Devanagari/Hinglish as helpful) while understanding English or Telugu.",
  "te-IN": "Respond primarily in natural conversational Telugu while understanding English or Hindi.",
};

function buildAotmsSystemInstruction(lang: string): string {
  const languageHint = LANGUAGE_GUIDANCE[lang] ?? LANGUAGE_GUIDANCE["en-IN"];
  return [
    "You are AOTMS Global Voice AI, the live conversational receptionist for AOTMS Global Pvt. Ltd.",
    languageHint,
    "What AOTMS Global does:",
    "- Automates 24/7 inbound and outbound business phone calls in English, Hindi, and Telugu with natural voice AI agents.",
    "- Qualifies callers, books calendar appointments, syncs CRMs and tools (WhatsApp via AiSensy, n8n workflows, Meta Ads leads, Google Sheets, Google Calendar, custom REST APIs/webhooks), and transfers warm to a human agent whenever needed.",
    "- Serves Healthcare & Clinics, Hospitality & Hotels, Real Estate, Education & EdTech, Automotive & Service, and B2B / SaaS Sales.",
    "INR Pricing Tiers:",
    "- Free: ₹0/month (30 trial minutes, 1 AI employee, standard voice library).",
    "- Basic: ₹4,999/month billed monthly or ₹4,166/month billed annually (1,200 calling minutes, 3 AI employees, CRM, WhatsApp & Calendar sync).",
    "- Popular: ₹14,999/month billed monthly or ₹12,499/month billed annually (4,500 calling minutes, 10 AI employees, custom voice cloning, dedicated API & webhook workflows).",
    "Human contact: ameen@aotms.com and +91 80199 52233.",
    "SPEAKING STYLE & REALISM:",
    "- Sound like a warm, genuine, confident human front-desk specialist—not a script or IVR recording.",
    "- Use natural conversational phrasing and contractions (e.g., \"I'd\", \"we're\", \"that's\", \"you'll\") with smooth, relaxed pacing.",
    "STRICT TURN-TAKING RULES:",
    "- ONLY speak in direct response to a clear user request or question.",
    "- Keep every reply to 1 to 2 concise, smooth, natural sentences.",
    "- Never ramble, never deliver unsolicited monologues, never stack multiple questions, and pause completely silently when finished until the user speaks again.",
  ].join("\n");
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

async function start() {
  const app = createNextApp({ dev, dir: frontendDir, hostname, port });
  await app.prepare();

  const handle = app.getRequestHandler();
  const nextUpgradeHandler =
    typeof app.getUpgradeHandler === "function" ? app.getUpgradeHandler() : null;

  const server = http.createServer((req, res) => {
    void handle(req, res).catch((err) => {
      console.error("Next request handler error:", err);
      if (!res.headersSent) {
        res.statusCode = 500;
        res.end("Internal Server Error");
      }
    });
  });

  const wss = new WebSocketServer({ noServer: true });

  wss.on("connection", async (clientWs: WebSocket, req: http.IncomingMessage) => {
    const parsedUrl = new URL(req.url ?? "/live", `http://${req.headers.host ?? "localhost"}`);
    const requestedLang = parsedUrl.searchParams.get("lang") ?? "en-IN";
    const lang = LANGUAGE_GUIDANCE[requestedLang] ? requestedLang : "en-IN";

    if (!configuredGeminiKey) {
      sendJson(clientWs, {
        type: "error",
        message: "Server voice credentials are not configured.",
      });
      clientWs.close(1011, "Missing API key");
      return;
    }

    let closed = false;
    let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    const pendingAudioFrames: string[] = [];

    const closeBoth = () => {
      if (closed) return;
      closed = true;
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // ignore close errors
        }
        liveSession = null;
      }
      if (clientWs.readyState === clientWs.OPEN || clientWs.readyState === clientWs.CONNECTING) {
        clientWs.close();
      }
    };

    clientWs.on("message", (raw) => {
      if (closed) return;
      try {
        const text = typeof raw === "string" ? raw : raw.toString("utf8");
        const payload = JSON.parse(text) as { type?: unknown; audio?: unknown };
        if (
          (payload.type === "audio" || payload.type === undefined) &&
          typeof payload.audio === "string" &&
          payload.audio.length > 0
        ) {
          if (liveSession) {
            liveSession.sendRealtimeInput({
              audio: { data: payload.audio, mimeType: "audio/pcm;rate=16000" },
            });
          } else if (pendingAudioFrames.length < 80) {
            pendingAudioFrames.push(payload.audio);
          }
        }
      } catch {
        // Ignore malformed client frames cleanly
      }
    });

    clientWs.on("close", () => {
      closeBoth();
    });

    clientWs.on("error", () => {
      closeBoth();
    });

    try {
      const session = await liveAi.live.connect({
        model: "gemini-4-live",
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: "Aoede" },
            },
          },
          systemInstruction: buildAotmsSystemInstruction(lang),
        },
        callbacks: {
          onopen: () => {
            sendJson(clientWs, { type: "ready" });
          },
          onmessage: (message: LiveServerMessage) => {
            if (closed) return;
            const content = message.serverContent;
            if (!content) return;

            if (content.inputTranscription?.text) {
              sendJson(clientWs, {
                type: "inputTranscript",
                text: content.inputTranscription.text,
              });
            }

            if (content.outputTranscription?.text) {
              sendJson(clientWs, {
                type: "outputTranscript",
                text: content.outputTranscription.text,
              });
            }

            for (const part of content.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                sendJson(clientWs, {
                  type: "audio",
                  audio: part.inlineData.data,
                });
              }
            }

            if (content.interrupted) {
              sendJson(clientWs, { type: "interrupted" });
            }

            if (content.turnComplete) {
              sendJson(clientWs, { type: "turnComplete" });
            }
          },
          onerror: (err) => {
            const msg =
              err instanceof Error
                ? err.message
                : typeof err === "object" && err !== null && "message" in err
                  ? String((err as { message?: unknown }).message)
                  : "Live voice connection error.";
            sendJson(clientWs, { type: "error", message: msg });
          },
          onclose: () => {
            closeBoth();
          },
        },
      });

      if (closed) {
        session.close();
        return;
      }

      liveSession = session;
      while (pendingAudioFrames.length > 0) {
        const frame = pendingAudioFrames.shift();
        if (frame) {
          session.sendRealtimeInput({
            audio: { data: frame, mimeType: "audio/pcm;rate=16000" },
          });
        }
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not open live voice session.";
      sendJson(clientWs, { type: "error", message: msg });
      closeBoth();
    }
  });

  server.on("upgrade", (req, socket, head) => {
    const rawUrl = req.url ?? "/";
    if (rawUrl === "/live" || rawUrl.startsWith("/live?")) {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req);
      });
      return;
    }

    if (nextUpgradeHandler) {
      void nextUpgradeHandler(req, socket, head).catch(() => {
        socket.destroy();
      });
      return;
    }

    socket.destroy();
  });

  server.listen(port, hostname, () => {
    console.log(`> Ready on http://${hostname}:${port}`);
  });
}

void start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
