"use client";

import * as React from "react";
import { ArrowRight, Calculator, Clock3, ShieldCheck } from "lucide-react";

import { Container } from "@/components/layout/container";
import { useMarketingModals } from "@/components/modals/marketing-modals";
import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";

const PRESETS = [
  { id: "clinic", label: "Clinic Desk", dailyCalls: 120, avgMinutes: 3 },
  { id: "d2c", label: "D2C Support", dailyCalls: 450, avgMinutes: 4 },
  { id: "enterprise", label: "Enterprise Sales", dailyCalls: 1200, avgMinutes: 5 },
] as const;

export function RoiCalculator() {
  const { openModal } = useMarketingModals();
  const [dailyCalls, setDailyCalls] = React.useState<number>(280);
  const [avgMinutes, setAvgMinutes] = React.useState<number>(4);

  const activePreset = PRESETS.find(
    (p) => p.dailyCalls === dailyCalls && p.avgMinutes === avgMinutes,
  );

  // Realistic India B2B voice operations model (26 working days/mo):
  // Human agent handled cost ~₹16/min vs AI voice operations + recovery uplift.
  const monthlyCalls = dailyCalls * 26;
  const monthlyHoursSaved = Math.round((monthlyCalls * avgMinutes) / 60);
  const estimatedCostSavingsInr = Math.round(monthlyHoursSaved * 420);
  const missedCallsRecovered = Math.round(monthlyCalls * 0.24);

  return (
    <section
      id="roi-calculator"
      className="border-t border-[#141820]/8 bg-[#F2ECE1]/65 py-16 sm:py-20 lg:py-24"
    >
      <Container>
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-mono text-xs font-semibold tracking-[0.2em] text-[#B84A0E] uppercase">
            ROI Calculator
          </p>
          <h2 className="font-heading mt-3 text-3xl leading-[1.1] font-bold tracking-[-0.02em] text-[#141820] sm:text-4xl">
            See what an AI voice team saves every month.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-[#525B6C] sm:text-base">
            Model your daily call volume and call length to estimate team hours reclaimed and monthly rupees saved.
          </p>
        </div>

        <div className="mx-auto mt-10 max-w-5xl rounded-[2rem] border border-white/80 bg-white/85 p-5 shadow-[0_28px_72px_-30px_rgba(9,30,66,0.28)] backdrop-blur-xl sm:p-8">
          <div className="grid items-stretch gap-8 lg:grid-cols-[1.08fr_0.92fr]">
            {/* Left Controls */}
            <div className="flex flex-col justify-between space-y-6 py-2">
              <div>
                <p className="font-mono text-[11px] font-semibold tracking-[0.16em] text-[#525B6C] uppercase">
                  Volume Presets
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {PRESETS.map((preset) => {
                    const active = activePreset?.id === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button" suppressHydrationWarning
                        onClick={() => {
                          setDailyCalls(preset.dailyCalls);
                          setAvgMinutes(preset.avgMinutes);
                        }}
                        className={cn(
                          "cursor-pointer rounded-full border px-4 py-2 text-xs font-semibold whitespace-nowrap transition-all",
                          active
                            ? "border-[#1668E3] bg-[#1668E3] text-white shadow-xs"
                            : "border-[#141820]/12 bg-[#FAF7F2] text-[#141820] hover:border-[#1668E3]/40",
                        )}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Slider 1: Daily Inbound / Outbound Calls */}
              <div className="rounded-2xl border border-[#141820]/8 bg-[#FAF7F2] p-5">
                <div className="flex items-center justify-between gap-3">
                  <label
                    htmlFor="roi-daily-calls"
                    className="text-sm font-bold text-[#141820]"
                  >
                    Daily Inbound / Outbound Calls
                  </label>
                  <span className="rounded-full bg-[#E6EEFE] px-3 py-1 font-mono text-sm font-bold text-[#1668E3] tabular-nums">
                    {dailyCalls.toLocaleString("en-IN")} calls
                  </span>
                </div>
                <input
                  id="roi-daily-calls"
                  type="range"
                  suppressHydrationWarning
                  min={20}
                  max={2000}
                  step={10}
                  value={dailyCalls}
                  onChange={(e) => setDailyCalls(Number(e.target.value))}
                  className="aotms-range mt-4"
                />
                <div className="mt-2 flex justify-between font-mono text-[11px] text-[#525B6C] tabular-nums">
                  <span>20 / day</span>
                  <span>1,000 / day</span>
                  <span>2,000 / day</span>
                </div>
              </div>

              {/* Slider 2: Average Call Duration */}
              <div className="rounded-2xl border border-[#141820]/8 bg-[#FAF7F2] p-5">
                <div className="flex items-center justify-between gap-3">
                  <label
                    htmlFor="roi-avg-duration"
                    className="text-sm font-bold text-[#141820]"
                  >
                    Average Call Duration
                  </label>
                  <span className="rounded-full bg-[#FFF4EE] px-3 py-1 font-mono text-sm font-bold text-[#B84A0E] tabular-nums">
                    {avgMinutes} {avgMinutes === 1 ? "min" : "mins"}
                  </span>
                </div>
                <input
                  id="roi-avg-duration"
                  type="range"
                  suppressHydrationWarning
                  min={1}
                  max={15}
                  step={1}
                  value={avgMinutes}
                  onChange={(e) => setAvgMinutes(Number(e.target.value))}
                  className="aotms-range mt-4"
                />
                <div className="mt-2 flex justify-between font-mono text-[11px] text-[#525B6C] tabular-nums">
                  <span>1 min</span>
                  <span>8 mins</span>
                  <span>15 mins</span>
                </div>
              </div>
            </div>

            {/* Right Deep Navy (#091E42) Readout Card */}
            <div className="flex flex-col justify-between rounded-3xl border border-white/10 bg-[#091E42] p-6 text-white shadow-[0_24px_60px_-20px_rgba(9,30,66,0.7)] sm:p-7">
              <div>
                <div className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.16em] text-[#38BDF8] uppercase">
                  <Calculator className="size-3.5" aria-hidden />
                  Projected Monthly Impact
                </div>

                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Top full-width Estimated Cost Savings row (sm:col-span-2) */}
                  <div className="rounded-2xl border border-white/12 bg-white/6 p-5 sm:col-span-2">
                    <p className="text-xs font-medium text-white/75">
                      Estimated Cost Savings
                    </p>
                    <div className="mt-2 flex items-baseline gap-2">
                      <span className="font-mono text-4xl font-bold tracking-tight text-white tabular-nums sm:text-[2.75rem]">
                        {formatInr(estimatedCostSavingsInr)}
                      </span>
                      <span className="font-mono text-sm font-semibold text-[#38BDF8]">
                        /mo
                      </span>
                    </div>
                  </div>

                  {/* Bottom 2-column grid */}
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-white/75">
                      <Clock3 className="size-3.5 shrink-0 text-[#F59E0B]" aria-hidden />
                      <span>Monthly Agent Hours Saved</span>
                    </div>
                    <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
                      {monthlyHoursSaved.toLocaleString("en-IN")} hrs
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-white/75">
                      <ShieldCheck className="size-3.5 shrink-0 text-[#38BDF8]" aria-hidden />
                      <span>24/7 Missed-Call Recovery</span>
                    </div>
                    <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
                      +{missedCallsRecovered.toLocaleString("en-IN")} calls
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6 border-t border-white/10 pt-5">
                <button
                  type="button" suppressHydrationWarning
                  onClick={() => openModal({ type: "start-free" })}
                  className="btn-shimmer flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#1668E3] px-6 text-sm font-semibold whitespace-nowrap text-white shadow-[0_14px_30px_-10px_rgba(22,104,227,0.65)] transition-colors hover:bg-[#0F52BA]"
                >
                  Start free
                  <ArrowRight className="size-4" aria-hidden />
                </button>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
