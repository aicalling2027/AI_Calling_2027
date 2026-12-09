"use client";

import * as React from "react";
import {
  DatabaseZap,
  Headphones,
  PhoneIncoming,
  Sparkles,
  UserCheck,
} from "lucide-react";

import { Container } from "@/components/layout/container";
import { cn } from "@/lib/utils";

type RouteKey = "all" | "crm" | "handover";

const ROUTE_DETAILS: Record<
  RouteKey,
  { title: string; subtitle: string; sla: string; payload: string }
> = {
  all: {
    title: "Real-Time Dual Call Routing",
    subtitle:
      "Every incoming call is answered in under 400ms, qualified in the caller's language, and routed cleanly.",
    sla: "< 400ms Pickup • 24/7 Uptime",
    payload: "intent: detect_caller_need -> crm_sync || warm_transfer",
  },
  crm: {
    title: "CRM & Calendar Sync (Zoho, Salesforce, WhatsApp)",
    subtitle:
      "Qualified bookings, follow-up dates, and structured summaries sync straight into Zoho, Salesforce, Sheets, and WhatsApp.",
    sla: "Zero Manual Data Entry",
    payload: '{ "disposition": "qualified", "slot": "11:00 IST", "whatsapp": "sent" }',
  },
  handover: {
    title: "Instant Warm Human Handover",
    subtitle:
      "High-value buyers or escalations transfer live to a human advisor with full transcript context attached.",
    sla: "Warm Transfer + Context Whisper",
    payload: '{ "transfer": "+918019952233", "summary": "Ready to close 3BHK" }',
  },
};

export function CallRoutingFlow() {
  const [focusRoute, setFocusRoute] = React.useState<RouteKey>("all");
  const info = ROUTE_DETAILS[focusRoute];

  return (
    <section id="call-routing" className="overflow-x-clip bg-[#FAF7F2] py-16 sm:py-20 lg:py-24">
      <Container>
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-mono text-xs font-semibold tracking-[0.2em] text-[#B84A0E] uppercase">
            Call Routing Architecture
          </p>
          <h2 className="font-heading mt-3 text-3xl leading-[1.1] font-bold tracking-[-0.02em] text-balance text-[#141820] sm:text-4xl">
            Every conversation lands in the right place automatically.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-[#525B6C] sm:text-base">
            Hover or click either path to inspect how AOTMS routes qualified callers into your CRM or transfers straight to your team.
          </p>
        </div>

        {/* Interactive Horizontal Node Diagram */}
        <div className="relative mx-auto mt-12 max-w-5xl rounded-3xl border border-[#141820]/10 bg-white/85 p-6 shadow-[0_24px_60px_-28px_rgba(9,30,66,0.22)] backdrop-blur-xl sm:p-9">
          <div className="relative grid items-center gap-6 lg:grid-cols-[1fr_auto_1fr] lg:gap-4">
            {/* Node 1: Incoming Customer Call */}
            <button
              type="button" suppressHydrationWarning
              onMouseEnter={() => setFocusRoute("all")}
              onClick={() => setFocusRoute("all")}
              className={cn(
                "relative z-10 flex cursor-pointer items-start gap-3.5 rounded-2xl border bg-[#FAF7F2] p-5 text-left transition-all",
                focusRoute === "all"
                  ? "border-[#1668E3] shadow-[0_14px_30px_-14px_rgba(22,104,227,0.28)]"
                  : "border-[#141820]/10 hover:border-[#141820]/25",
              )}
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#1668E3]/12 text-[#1668E3]">
                <PhoneIncoming className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-semibold tracking-[0.14em] text-[#525B6C] uppercase">
                  Entry Point
                </p>
                <h3 className="mt-0.5 text-base font-bold text-[#141820]">
                  Incoming Customer Call
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#525B6C]">
                  DID line, toll-free, or outbound trigger picks up instantly with zero hold music.
                </p>
              </div>
            </button>

            {/* Center Node + Animated Glowing SVG Connectors */}
            <div className="relative flex flex-col items-center justify-center lg:px-8">
              {/* Desktop curved connector SVG */}
              <svg
                aria-hidden
                viewBox="0 0 360 180"
                className="pointer-events-none absolute top-1/2 left-1/2 hidden h-[180px] w-[360px] -translate-x-1/2 -translate-y-1/2 lg:block"
                fill="none"
              >
                {/* Incoming path */}
                <path
                  d="M 10 90 C 60 90, 90 90, 140 90"
                  stroke="#1668E3"
                  strokeOpacity="0.28"
                  strokeWidth="2.5"
                  strokeDasharray="6 6"
                />
                {/* Top branch: CRM & Calendar Sync */}
                <path
                  d="M 220 90 C 265 90, 285 40, 350 40"
                  stroke={focusRoute === "handover" ? "#94A3B8" : "#1668E3"}
                  strokeOpacity={focusRoute === "handover" ? "0.25" : "0.7"}
                  strokeWidth={focusRoute === "crm" ? "3.5" : "2.5"}
                />
                {/* Bottom branch: Instant Warm Human Handover */}
                <path
                  d="M 220 90 C 265 90, 285 140, 350 140"
                  stroke={focusRoute === "crm" ? "#94A3B8" : "#E0631E"}
                  strokeOpacity={focusRoute === "crm" ? "0.25" : "0.75"}
                  strokeWidth={focusRoute === "handover" ? "3.5" : "2.5"}
                />

                {/* Animated glowing pulse dots */}
                <circle r="4.5" fill="#38BDF8">
                  <animateMotion
                    dur="2s"
                    repeatCount="indefinite"
                    path="M 10 90 C 60 90, 90 90, 140 90"
                  />
                </circle>
                <circle r="4.5" fill="#1668E3">
                  <animateMotion
                    dur="2.4s"
                    repeatCount="indefinite"
                    path="M 220 90 C 265 90, 285 40, 350 40"
                  />
                </circle>
                <circle r="4.5" fill="#E0631E">
                  <animateMotion
                    dur="2.6s"
                    repeatCount="indefinite"
                    path="M 220 90 C 265 90, 285 140, 350 140"
                  />
                </circle>
              </svg>

              <button
                type="button" suppressHydrationWarning
                onMouseEnter={() => setFocusRoute("all")}
                onClick={() => setFocusRoute("all")}
                className="relative z-10 flex cursor-pointer flex-col items-center rounded-3xl border border-white/15 bg-[#091E42] px-5 py-5 text-center text-white shadow-[0_22px_50px_-16px_rgba(9,30,66,0.65)] transition-transform hover:scale-[1.02]"
              >
                <span className="relative grid size-12 place-items-center rounded-full bg-gradient-to-br from-[#38BDF8] via-[#1668E3] to-[#8B5CF6] text-white shadow-[0_0_24px_rgba(56,189,248,0.55)]">
                  <Sparkles className="size-5" aria-hidden />
                </span>
                <p className="mt-3 text-sm font-bold whitespace-nowrap text-white">
                  AOTMS Multilingual AI Orb
                </p>
                <p className="mt-1 font-mono text-[10px] text-[#38BDF8]">
                  EN • हिन्दी • తెలుగు
                </p>
              </button>
            </div>

            {/* Destination Branches */}
            <div className="relative z-10 grid gap-4">
              <button
                type="button" suppressHydrationWarning
                onMouseEnter={() => setFocusRoute("crm")}
                onClick={() => setFocusRoute("crm")}
                className={cn(
                  "flex cursor-pointer items-start gap-3.5 rounded-2xl border p-4 text-left transition-all",
                  focusRoute === "crm"
                    ? "border-[#1668E3] bg-[#E6EEFE]/60 shadow-[0_14px_30px_-14px_rgba(22,104,227,0.35)] ring-2 ring-[#1668E3]/15"
                    : "border-[#141820]/10 bg-[#FAF7F2] hover:border-[#1668E3]/35",
                )}
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#1668E3] text-white">
                  <DatabaseZap className="size-4.5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#1668E3] uppercase">
                    Automated Outcome
                  </p>
                  <h3 className="mt-0.5 text-sm font-bold text-[#141820]">
                    CRM & Calendar Sync (Zoho, Salesforce, WhatsApp)
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#525B6C]">
                    Writes structured notes, schedules slots, and triggers WhatsApp summaries.
                  </p>
                </div>
              </button>

              <button
                type="button" suppressHydrationWarning
                onMouseEnter={() => setFocusRoute("handover")}
                onClick={() => setFocusRoute("handover")}
                className={cn(
                  "flex cursor-pointer items-start gap-3.5 rounded-2xl border p-4 text-left transition-all",
                  focusRoute === "handover"
                    ? "border-[#E0631E] bg-[#FFF4EE] shadow-[0_14px_30px_-14px_rgba(224,99,30,0.35)] ring-2 ring-[#E0631E]/15"
                    : "border-[#141820]/10 bg-[#FAF7F2] hover:border-[#E0631E]/35",
                )}
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#E0631E] text-white">
                  <Headphones className="size-4.5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#B84A0E] uppercase">
                    Live Escalation
                  </p>
                  <h3 className="mt-0.5 text-sm font-bold text-[#141820]">
                    Instant Warm Human Handover
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#525B6C]">
                    Bridges ready-to-buy callers straight to an advisor with live whisper context.
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Interactive Detail Tooltip / Live Inspector Strip */}
          <div className="mt-6 flex flex-col justify-between gap-4 rounded-2xl border border-[#141820]/10 bg-[#F2ECE1]/70 p-4 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <UserCheck className="size-4 shrink-0 text-[#1668E3]" aria-hidden />
                <p className="text-sm font-bold text-[#141820]">{info.title}</p>
                <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#525B6C]">
                  {info.sla}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#525B6C]">
                {info.subtitle}
              </p>
            </div>

            <code className="max-w-full overflow-x-auto rounded-xl bg-[#091E42] px-3.5 py-2 font-mono text-[11px] text-[#38BDF8] lg:shrink-0">
              {info.payload}
            </code>
          </div>
        </div>
      </Container>
    </section>
  );
}
