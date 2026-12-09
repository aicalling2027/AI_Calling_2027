"use client";

import { useState } from "react";
import { ArrowRight, Check, Minus, Star } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

import { useMarketingModals } from "@/components/modals/marketing-modals";
import {
  ANNUAL_DISCOUNT_PERCENT,
  annualPriceInr,
  comparisonGroups,
  type BillingPeriod,
  type PricingPlan,
} from "@/content/plans";
import { formatCount, formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";

const PERIODS: { value: BillingPeriod; label: string }[] = [
  { value: "monthly", label: "Monthly" },
  { value: "annual", label: "Annual" },
];

function priceParts(plan: PricingPlan, billing: BillingPeriod) {
  if (plan.priceInr === 0) {
    return {
      main: formatInr(0),
      unit: "forever",
      sub: "500 one-off pilot credits included",
    };
  }
  if (billing === "monthly") {
    return {
      main: formatInr(plan.priceInr),
      unit: "/ month",
      sub: "Billed monthly · GST extra",
    };
  }
  const annual = annualPriceInr(plan);
  const perMonth = Math.round(annual / 12);
  return {
    main: formatInr(perMonth),
    unit: "/ month",
    sub: `${formatInr(annual)} billed annually (2 months free)`,
  };
}

function BillingToggle({
  billing,
  onChange,
}: {
  billing: BillingPeriod;
  onChange: (period: BillingPeriod) => void;
}) {
  const reduceMotion = useReducedMotion();

  return (
    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
      <div
        role="group"
        aria-label="Billing period"
        className="inline-flex rounded-full border border-[#141820]/12 bg-white p-1 shadow-xs"
      >
        {PERIODS.map((option) => {
          const active = billing === option.value;
          return (
            <button
              key={option.value}
              type="button" suppressHydrationWarning
              aria-pressed={active}
              onClick={() => onChange(option.value)}
              className={cn(
                "relative cursor-pointer rounded-full px-5 py-1.5 text-xs font-semibold whitespace-nowrap outline-none transition-colors focus-visible:ring-3 focus-visible:ring-[#1668E3]/40",
                active ? "text-white" : "text-[#525B6C] hover:text-[#141820]",
              )}
            >
              {active ? (
                <motion.span
                  layoutId="billing-period"
                  aria-hidden
                  className="absolute inset-0 rounded-full bg-[#091E42]"
                  transition={{
                    duration: reduceMotion ? 0 : 0.28,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                />
              ) : null}
              <span className="relative z-10">{option.label}</span>
            </button>
          );
        })}
      </div>

      <span
        className={cn(
          "rounded-full px-3 py-1 font-mono text-[11px] font-semibold transition-colors",
          billing === "annual"
            ? "bg-[#E0631E]/12 text-[#B84A0E]"
            : "bg-[#F2ECE1] text-[#525B6C]",
        )}
      >
        Save {ANNUAL_DISCOUNT_PERCENT}% on annual
      </span>
    </div>
  );
}

export function PricingComparison({ plans }: { plans: PricingPlan[] }) {
  const [billing, setBilling] = useState<BillingPeriod>("monthly");
  const { openModal } = useMarketingModals();
  const featureRows = comparisonGroups[0]?.rows ?? [];

  return (
    <div className="mt-10">
      <BillingToggle billing={billing} onChange={setBilling} />

      {/* 3-Column Comparison Cards */}
      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        {plans.map((plan) => {
          const price = priceParts(plan, billing);
          const popular = plan.popular === true;
          const isExternalPay = plan.cta.href.startsWith("http");

          return (
            <article
              key={plan.code}
              className={cn(
                "relative flex flex-col justify-between rounded-[2rem] border p-7 transition-all",
                popular
                  ? "border-[#1668E3]/40 bg-[#091E42] text-white shadow-[0_30px_70px_-24px_rgba(9,30,66,0.65)]"
                  : "border-[#141820]/10 bg-white text-[#141820] shadow-[0_20px_50px_-30px_rgba(9,30,66,0.2)]",
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p
                    className={cn(
                      "font-mono text-xs font-bold tracking-[0.18em] uppercase",
                      popular ? "text-[#38BDF8]" : "text-[#525B6C]",
                    )}
                  >
                    {plan.name}
                  </p>
                  {popular ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#E0631E] px-3 py-1 font-mono text-[10px] font-bold tracking-[0.12em] text-white uppercase">
                      <Star className="size-3 fill-white" aria-hidden />
                      Popular
                    </span>
                  ) : null}
                </div>

                <div className="mt-5 flex items-baseline gap-2">
                  <span className="font-mono text-4xl font-bold tracking-tight tabular-nums">
                    {price.main}
                  </span>
                  <span
                    className={cn(
                      "text-xs font-medium",
                      popular ? "text-white/75" : "text-[#525B6C]",
                    )}
                  >
                    {price.unit}
                  </span>
                </div>

                <p
                  className={cn(
                    "mt-1.5 min-h-[18px] font-mono text-[11px]",
                    popular ? "text-[#38BDF8]" : "text-[#525B6C]",
                  )}
                >
                  {price.sub}
                </p>

                <p
                  className={cn(
                    "mt-3 text-sm leading-relaxed",
                    popular ? "text-white/80" : "text-[#525B6C]",
                  )}
                >
                  {plan.audience}
                </p>

                {/* Usage Limits */}
                <dl
                  className={cn(
                    "mt-6 divide-y border-y text-xs",
                    popular
                      ? "divide-white/10 border-white/10"
                      : "divide-[#141820]/8 border-[#141820]/8",
                  )}
                >
                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <dt className={popular ? "text-white/70" : "text-[#525B6C]"}>
                      AI employees
                    </dt>
                    <dd className="font-mono font-bold tabular-nums">
                      {formatCount(plan.limits.employees)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <dt className={popular ? "text-white/70" : "text-[#525B6C]"}>
                      Phone numbers
                    </dt>
                    <dd className="font-mono font-bold tabular-nums">
                      {formatCount(plan.limits.numbers)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <dt className={popular ? "text-white/70" : "text-[#525B6C]"}>
                      Credits
                    </dt>
                    <dd className="font-mono font-bold tabular-nums">
                      {formatCount(plan.limits.credits)}
                      {plan.priceInr === 0 ? " one-off" : " / mo"}
                    </dd>
                  </div>
                </dl>

                {/* Included Features */}
                <ul className="mt-6 space-y-2.5 text-xs">
                  {featureRows.map((row) => {
                    const included = row.value[plan.code] === true;
                    return (
                      <li
                        key={row.label}
                        className={cn(
                          "flex items-center gap-2.5",
                          included
                            ? popular
                              ? "text-white"
                              : "text-[#141820]"
                            : popular
                              ? "text-white/35"
                              : "text-[#525B6C]/50",
                        )}
                      >
                        {included ? (
                          <Check
                            aria-hidden
                            className={cn(
                              "size-4 shrink-0",
                              popular ? "text-[#38BDF8]" : "text-[#1668E3]",
                            )}
                          />
                        ) : (
                          <Minus aria-hidden className="size-4 shrink-0" />
                        )}
                        <span>{row.label}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="mt-7">
                {isExternalPay ? (
                  <a
                    href={plan.cta.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      "btn-shimmer flex h-12 w-full items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold whitespace-nowrap transition-colors",
                      popular
                        ? "bg-[#1668E3] text-white hover:bg-[#0F52BA]"
                        : "bg-[#141820] text-white hover:bg-[#1668E3]",
                    )}
                  >
                    {plan.cta.label}
                    <ArrowRight className="size-4" aria-hidden />
                  </a>
                ) : (
                  <button
                    type="button" suppressHydrationWarning
                    onClick={() =>
                      plan.code === "free"
                        ? openModal({ type: "start-free" })
                        : openModal({ type: "quote", planName: plan.name })
                    }
                    className={cn(
                      "flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold whitespace-nowrap transition-colors",
                      popular
                        ? "btn-shimmer bg-[#1668E3] text-white shadow-[0_14px_30px_-10px_rgba(22,104,227,0.7)] hover:bg-[#0F52BA]"
                        : plan.code === "free"
                          ? "btn-shimmer bg-[#1668E3] text-white hover:bg-[#0F52BA]"
                          : "border border-[#141820]/15 bg-[#FAF7F2] text-[#141820] hover:border-[#1668E3] hover:bg-[#E6EEFE]",
                    )}
                  >
                    {plan.cta.label}
                    <ArrowRight className="size-4" aria-hidden />
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
