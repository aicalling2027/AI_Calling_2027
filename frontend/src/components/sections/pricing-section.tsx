import { Container } from "@/components/layout/container";
import { LazyPricingGrid } from "@/components/sections/pricing-lazy";
import { FlowButton } from "@/components/ui/flow-button";
import {
  ANNUAL_MONTHS_CHARGED,
  landingPlans,
  pricingIntro,
} from "@/content/plans";
import { formatCount, formatInr } from "@/lib/money";

export function PricingSection() {
  return (
    <section
      id="pricing"
      className="border-t border-[#141820]/8 bg-[#FAF7F2] py-16 sm:py-20 lg:py-24"
    >
      <Container>
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-mono text-xs font-semibold tracking-[0.2em] text-[#B84A0E] uppercase">
            {pricingIntro.eyebrow}
          </p>
          <h2 className="font-heading mt-3 text-3xl leading-[1.08] font-bold tracking-[-0.02em] text-[#141820] sm:text-4xl">
            {pricingIntro.title}
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-[#525B6C] sm:text-base">
            {pricingIntro.body}
          </p>
        </div>

        <LazyPricingGrid plans={landingPlans} />

        <noscript>
          <ul className="mt-12 grid gap-6 md:grid-cols-3">
            {landingPlans.map((plan) => (
              <li
                key={plan.code}
                className="rounded-3xl border border-[#141820]/10 bg-white p-6"
              >
                <p className="font-mono text-xs font-semibold tracking-[0.2em] text-[#525B6C] uppercase">
                  {plan.name}
                </p>
                <p className="mt-3 font-mono text-3xl font-bold text-[#141820] tabular-nums">
                  {formatInr(plan.priceInr)}
                  <span className="text-sm font-normal text-[#525B6C]">
                    {" "}
                    / month
                  </span>
                </p>
                <dl className="mt-4 space-y-1.5 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#525B6C]">AI employees</dt>
                    <dd className="font-semibold text-[#141820] tabular-nums">
                      {formatCount(plan.limits.employees)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#525B6C]">Phone numbers</dt>
                    <dd className="font-semibold text-[#141820] tabular-nums">
                      {formatCount(plan.limits.numbers)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#525B6C]">Credits / month</dt>
                    <dd className="font-semibold text-[#141820] tabular-nums">
                      {formatCount(plan.limits.credits)}
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-[#525B6C]">
            Annual billing charges {ANNUAL_MONTHS_CHARGED} months for twelve.
          </p>
        </noscript>

        <div className="mt-8 flex flex-col items-start justify-between gap-5 border-t border-[#141820]/8 pt-6 md:flex-row md:items-center">
          <div className="max-w-xl space-y-1">
            <p className="text-xs font-medium leading-relaxed text-[#141820]">
              {pricingIntro.meta}
            </p>
            <p className="text-xs leading-relaxed text-[#525B6C]">
              {pricingIntro.footnote}
            </p>
          </div>
          <FlowButton href={pricingIntro.link.href} tone="quiet" size="sm">
            {pricingIntro.link.label}
          </FlowButton>
        </div>
      </Container>
    </section>
  );
}
