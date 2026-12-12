"use client";

import * as React from "react";
import { ArrowRight, Sparkles } from "lucide-react";

import { Container } from "@/components/layout/container";
import { useMarketingModals } from "@/components/modals/marketing-modals";
import { ToolGlyph, toolMarks } from "@/components/ui/tool-marks";
import { integrations } from "@/content/home";
import { cn } from "@/lib/utils";

const FLOW_METADATA: Record<
  string,
  { direction: string; latency: string; detail: string }
> = {
  whatsapp: {
    direction: "Inbound + Follow-up",
    latency: "< 2s trigger",
    detail: "Receives ad/click-to-WhatsApp leads and sends booking confirmations.",
  },
  n8n: {
    direction: "Workflow Automation",
    latency: "Webhook Event",
    detail: "Triggers outbound calls from any node and branches on call dispositions.",
  },
  meta: {
    direction: "Lead Ad Capture",
    latency: "Instant Dial",
    detail: "Calls Meta Instant Form leads seconds after submit while intent is warm.",
  },
  aisensy: {
    direction: "Campaign Broadcasts",
    latency: "Bi-directional",
    detail: "Syncs WhatsApp template replies directly with AI calling queues.",
  },
  "google-sheets": {
    direction: "Two-way Sync",
    latency: "Live Row Write",
    detail: "Reads target contact rows and logs transcript summaries automatically.",
  },
  "google-calendar": {
    direction: "Live Scheduling",
    latency: "In-call Booking",
    detail: "Checks team availability mid-call and books confirmed slots.",
  },
  "custom-api": {
    direction: "REST & Webhooks",
    latency: "99.9% Delivery",
    detail: "Connect any internal CRM, ERP, or backend endpoint with signed payloads.",
  },
};

export function Integrations() {
  const { openModal } = useMarketingModals();
  const [selectedId, setSelectedId] = React.useState<string>("whatsapp");

  const activeTool =
    toolMarks.find((t) => t.id === selectedId) ?? toolMarks[0];
  const activeMeta = FLOW_METADATA[activeTool.id] ?? FLOW_METADATA.whatsapp;

  return (
    <section id="integrations" className="bg-[#FAF7F2] py-16 sm:py-20 lg:py-24">
      <Container>
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-mono text-xs font-semibold tracking-[0.2em] text-[#B84A0E] uppercase">
            {integrations.eyebrow}
          </p>
          <h2 className="font-heading mt-3 text-3xl leading-[1.1] font-bold tracking-[-0.02em] text-balance text-[#141820] sm:text-4xl">
            {integrations.title}
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-[#525B6C] sm:text-base">
            {integrations.body}
          </p>
        </div>

        {/* Spatial Interactive Flow Hub */}
        <div className="relative mx-auto mt-12 max-w-5xl rounded-3xl border border-[#141820]/10 bg-[#F2ECE1]/70 p-5 shadow-[0_24px_64px_-32px_rgba(9,30,66,0.2)] sm:p-8">
          <div className="grid items-center gap-6 lg:grid-cols-[1fr_auto_1fr] lg:gap-8">
            {/* Left Source Nodes */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              {toolMarks.slice(0, 4).map((tool) => {
                const active = selectedId === tool.id;
                return (
                  <button
                    key={tool.id}
                    type="button" suppressHydrationWarning
                    onMouseEnter={() => setSelectedId(tool.id)}
                    onClick={() => setSelectedId(tool.id)}
                    className={cn(
                      "flex cursor-pointer items-center gap-3.5 rounded-2xl border bg-white/95 p-3.5 text-left transition-all",
                      active
                        ? "border-[#1668E3] shadow-[0_14px_30px_-14px_rgba(22,104,227,0.35)] ring-2 ring-[#1668E3]/15"
                        : "border-[#141820]/8 hover:border-[#141820]/20",
                    )}
                  >
                    <span className="size-10 shrink-0">
                      <ToolGlyph tool={tool} className="rounded-xl" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-[#141820]">
                        {tool.name}
                      </span>
                      <span className="block font-mono text-[10px] font-medium text-[#525B6C] uppercase">
                        {FLOW_METADATA[tool.id]?.direction}
                      </span>
                    </span>
                    <span
                      aria-hidden
                      className={cn(
                        "size-2 shrink-0 rounded-full transition-colors",
                        active ? "bg-[#1668E3]" : "bg-[#141820]/15",
                      )}
                    />
                  </button>
                );
              })}
            </div>

            {/* Center Spatial AI Voice Core Hub */}
            <div className="relative flex flex-col items-center justify-center py-2">
              <div className="relative flex flex-col items-center rounded-3xl border border-white/20 bg-[#091E42] px-6 py-7 text-center text-white shadow-[0_26px_60px_-20px_rgba(9,30,66,0.65)] sm:min-w-[260px]">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1668E3]/25 px-3 py-1 font-mono text-[10px] font-semibold tracking-[0.16em] text-[#38BDF8] uppercase">
                  <Sparkles className="size-3" aria-hidden />
                  Real-Time Sync Hub
                </span>

                <p className="font-heading mt-3 text-lg font-bold text-white">
                  AOTMS Voice Core
                </p>

                <div className="mt-4 w-full rounded-2xl border border-white/10 bg-white/5 p-3.5 text-left">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">
                      {activeTool.name}
                    </span>
                    <span className="rounded-full bg-[#E0631E] px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                      {activeMeta.latency}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-white/75">
                    {activeMeta.detail}
                  </p>
                </div>
              </div>
            </div>

            {/* Right Destination Nodes */}
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
              {toolMarks.slice(4).map((tool) => {
                const active = selectedId === tool.id;
                return (
                  <button
                    key={tool.id}
                    type="button" suppressHydrationWarning
                    onMouseEnter={() => setSelectedId(tool.id)}
                    onClick={() => setSelectedId(tool.id)}
                    className={cn(
                      "flex cursor-pointer items-center gap-3.5 rounded-2xl border bg-white/95 p-3.5 text-left transition-all",
                      active
                        ? "border-[#1668E3] shadow-[0_14px_30px_-14px_rgba(22,104,227,0.35)] ring-2 ring-[#1668E3]/15"
                        : "border-[#141820]/8 hover:border-[#141820]/20",
                    )}
                  >
                    <span className="size-10 shrink-0">
                      <ToolGlyph tool={tool} className="rounded-xl" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-[#141820]">
                        {tool.name}
                      </span>
                      <span className="block font-mono text-[10px] font-medium text-[#525B6C] uppercase">
                        {FLOW_METADATA[tool.id]?.direction}
                      </span>
                    </span>
                    <span
                      aria-hidden
                      className={cn(
                        "size-2 shrink-0 rounded-full transition-colors",
                        active ? "bg-[#E0631E]" : "bg-[#141820]/15",
                      )}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center gap-3">
          <button
            type="button" suppressHydrationWarning
            onClick={() => openModal({ type: "integrations" })}
            className="btn-shimmer inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-[#1668E3] px-6 text-sm font-semibold whitespace-nowrap text-white shadow-[0_12px_26px_-10px_rgba(22,104,227,0.55)] transition-colors hover:bg-[#0F52BA]"
          >
            Explore integrations
            <ArrowRight className="size-4" aria-hidden />
          </button>
          <p className="max-w-md text-center text-xs leading-relaxed text-[#525B6C]">
            {integrations.note}
          </p>
        </div>
      </Container>
    </section>
  );
}
