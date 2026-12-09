"use client";

import * as React from "react";
import {
  Bot,
  ClipboardCheck,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Play,
  Users,
  type LucideIcon,
} from "lucide-react";

import { Container } from "@/components/layout/container";
import { howItWorks } from "@/content/home";
import { cn } from "@/lib/utils";

const STEP_ICONS: LucideIcon[] = [Users, Bot, ClipboardCheck];

const COMMAND_STATES = [
  {
    status: "Queued & Deduplicated",
    agent: "Lead Qualifier • English / हिन्दी",
    meta: "Source: Meta Form & Sheets · 148 valid numbers",
    aiLine: "Filtering DND and invalid contacts before launching first dial batch...",
    callerLine: "Batch ready — average response target under 3.5 seconds.",
    baseSeconds: 18,
  },
  {
    status: "Auto-dialling Live",
    agent: "Ananya AI Employee • हिन्दी / English",
    meta: "Source: WhatsApp Lead · Connected",
    aiLine: howItWorks.demo.reply,
    callerLine: howItWorks.demo.transcript,
    baseSeconds: 42,
  },
  {
    status: "Outcome Synced",
    agent: "Post-Call Summary & CRM Tag",
    meta: "Disposition: Qualified Callback · 6:00 PM IST",
    aiLine: "Transcript tagged 'Callback Requested'. WhatsApp confirmation sent.",
    callerLine: "Synced to Google Sheets & assigned advisor calendar.",
    baseSeconds: 67,
  },
];

const SPECTRUM_HEIGHTS = [14, 24, 34, 18, 30, 38, 22, 32, 16, 28, 20, 14];

function formatSeconds(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function HowItWorks() {
  const [activeStep, setActiveStep] = React.useState(1);
  const [muted, setMuted] = React.useState(false);
  const [paused, setPaused] = React.useState(false);
  const [timer, setTimer] = React.useState(COMMAND_STATES[1].baseSeconds);

  React.useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setTimer((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [paused]);

  const currentDemo = COMMAND_STATES[activeStep] ?? COMMAND_STATES[0];

  return (
    <section
      id="how-it-works"
      className="overflow-x-clip border-y border-[#141820]/8 bg-[#F2ECE1]/65 py-16 sm:py-20 lg:py-24"
    >
      <Container>
        <div className="grid items-center gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:gap-14">
          {/* Left: Dark-slate (#0F172A) interactive call command-center preview */}
          <div className="relative mx-auto w-full min-w-0 max-w-[440px]">
            <div className="rounded-[2rem] border border-white/10 bg-[#0F172A] p-6 text-white shadow-[0_32px_72px_-26px_rgba(9,30,66,0.65)]">
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#1668E3]/25 text-[#38BDF8]">
                    <PhoneCall className="size-4.5" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">
                      {currentDemo.agent}
                    </p>
                    <p className="truncate text-[11px] text-slate-400">
                      {currentDemo.meta}
                    </p>
                  </div>
                </div>

                <span className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 font-mono text-xs font-semibold text-[#38BDF8] tabular-nums">
                  {formatSeconds(timer)}
                </span>
              </div>

              <div className="mt-5 flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 rounded-full bg-[#E0631E]/20 px-3 py-1 text-xs font-semibold text-[#FDBA74]">
                  <span
                    aria-hidden
                    className={cn(
                      "size-2 rounded-full bg-[#E0631E]",
                      !paused && "animate-pulse",
                    )}
                  />
                  {paused ? "Call Paused" : currentDemo.status}
                </span>

                <span className="font-mono text-[11px] text-slate-400 uppercase">
                  Step {activeStep + 1} / 3
                </span>
              </div>

              {/* Audio Spectrum Visualizer */}
              <div className="my-6 flex h-14 items-center justify-center gap-1.5 rounded-2xl border border-white/8 bg-white/5 px-4">
                {SPECTRUM_HEIGHTS.map((height, idx) => (
                  <span
                    key={idx}
                    style={{
                      height: paused || muted ? 6 : height,
                      animationDelay: `${idx * 0.08}s`,
                    }}
                    className={cn(
                      "w-1.5 rounded-full transition-all duration-300",
                      paused || muted
                        ? "bg-slate-600"
                        : idx % 3 === 0
                          ? "animate-wave bg-[#E0631E]"
                          : "animate-wave bg-[#38BDF8]",
                    )}
                  />
                ))}
              </div>

              {/* Live Transcript Cards */}
              <div className="space-y-2.5">
                <div className="rounded-2xl border border-white/10 bg-[#1668E3]/18 px-3.5 py-2.5 text-xs leading-relaxed text-slate-100">
                  <span className="mr-1.5 font-mono text-[10px] font-bold text-[#38BDF8] uppercase">
                    AI:
                  </span>
                  {currentDemo.aiLine}
                </div>
                <div className="ml-6 rounded-2xl border border-white/10 bg-white/6 px-3.5 py-2.5 text-xs leading-relaxed text-slate-300">
                  <span className="mr-1.5 font-mono text-[10px] font-bold text-[#F59E0B] uppercase">
                    Status:
                  </span>
                  {currentDemo.callerLine}
                </div>
              </div>

              {/* Interactive Mute & End/Play Controls */}
              <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4">
                <span className="font-mono text-[11px] text-slate-400">
                  {muted ? "Mic muted" : "Audio monitor live"}
                </span>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button" suppressHydrationWarning
                    onClick={() => setMuted((m) => !m)}
                    aria-label={muted ? "Unmute audio monitor" : "Mute audio monitor"}
                    className={cn(
                      "grid size-10 cursor-pointer place-items-center rounded-full border transition-colors",
                      muted
                        ? "border-[#F59E0B]/40 bg-[#F59E0B]/20 text-[#FCD34D]"
                        : "border-white/15 bg-white/8 text-white hover:bg-white/15",
                    )}
                  >
                    {muted ? (
                      <MicOff className="size-4" aria-hidden />
                    ) : (
                      <Mic className="size-4" aria-hidden />
                    )}
                  </button>

                  <button
                    type="button" suppressHydrationWarning
                    onClick={() => setPaused((p) => !p)}
                    aria-label={paused ? "Resume call preview" : "End call preview"}
                    className={cn(
                      "grid size-10 cursor-pointer place-items-center rounded-full text-white transition-colors",
                      paused
                        ? "bg-[#1668E3] hover:bg-[#0F52BA]"
                        : "bg-[#E0631E] hover:bg-[#B84A0E]",
                    )}
                  >
                    {paused ? (
                      <Play className="size-4" aria-hidden />
                    ) : (
                      <PhoneOff className="size-4" aria-hidden />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Heading + 3 interactive steps */}
          <div className="min-w-0">
            <p className="font-mono text-xs font-semibold tracking-[0.2em] text-[#B84A0E] uppercase">
              {howItWorks.eyebrow}
            </p>
            <h2 className="font-heading mt-3 max-w-xl text-3xl leading-[1.1] font-bold tracking-[-0.02em] text-[#141820] sm:text-4xl">
              {howItWorks.title}
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#525B6C] sm:text-base">
              {howItWorks.body}
            </p>

            <ol className="mt-8 space-y-3.5">
              {howItWorks.steps.map((step, index) => {
                const Icon = STEP_ICONS[index] ?? Users;
                const active = activeStep === index;

                return (
                  <li key={step.title}>
                    <button
                      type="button" suppressHydrationWarning
                      onClick={() => {
                        setActiveStep(index);
                        setTimer(COMMAND_STATES[index].baseSeconds);
                        setPaused(false);
                      }}
                      className={cn(
                        "flex w-full cursor-pointer items-start gap-4 rounded-2xl border p-5 text-left transition-all",
                        active
                          ? "border-[#1668E3]/40 bg-white shadow-[0_18px_40px_-20px_rgba(22,104,227,0.3)] ring-2 ring-[#1668E3]/15"
                          : "border-[#141820]/10 bg-white/80 hover:border-[#141820]/20 hover:bg-white",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-11 shrink-0 place-items-center rounded-xl transition-colors",
                          active
                            ? "bg-[#1668E3] text-white"
                            : index === 1
                              ? "bg-[#E0631E]/12 text-[#B84A0E]"
                              : "bg-[#E6EEFE] text-[#1668E3]",
                        )}
                      >
                        <Icon className="size-5" aria-hidden />
                      </span>
                      <div className="min-w-0">
                        <p className="font-mono text-[11px] font-semibold tracking-[0.16em] text-[#525B6C] uppercase">
                          {index + 1}. Step
                        </p>
                        <h3 className="mt-1 text-base font-bold text-[#141820]">
                          {step.title}
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#525B6C]">
                          {step.body}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </Container>
    </section>
  );
}
