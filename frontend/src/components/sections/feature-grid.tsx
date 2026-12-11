import { ListChecks, Phone, RotateCw, ShieldCheck } from "lucide-react";

import { Container } from "@/components/layout/container";
import { featureGrid } from "@/content/home";
import { cn } from "@/lib/utils";

const ICONS = [Phone, RotateCw, ShieldCheck, ListChecks];
const TAGS = ["Inbound & Outbound", "Smart Cadence", "DND & Consent", "Zero Drop-offs"];

export function FeatureGrid() {
  return (
    <section id="solutions" className="bg-[#EAE0D0] py-16 sm:py-20 lg:py-24">
      <Container>
        <div className="max-w-2xl">
          <p className="font-mono text-xs font-semibold tracking-[0.2em] text-[#B84A0E] uppercase">
            {featureGrid.eyebrow}
          </p>
          <h2 className="font-heading mt-3 text-3xl leading-[1.1] font-bold tracking-[-0.02em] text-[#141820] sm:text-4xl">
            {featureGrid.title}
          </h2>
        </div>

        <ul className="mt-10 grid gap-5 sm:grid-cols-2">
          {featureGrid.features.map((feature, index) => {
            const Icon = ICONS[index % ICONS.length];
            const isOrange = index === 0 || index === 3;
            return (
              <li
                key={feature.title}
                className="group rounded-3xl border border-[#141820]/10 bg-[#FAF7F2]/95 p-6 shadow-[0_20px_50px_-28px_rgba(9,30,66,0.22)] transition-transform duration-300 hover:-translate-y-1 sm:p-7"
              >
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={cn(
                      "grid size-12 shrink-0 place-items-center rounded-2xl",
                      isOrange
                        ? "bg-[#E0631E]/12 text-[#B84A0E]"
                        : "bg-[#E6EEFE] text-[#1668E3]",
                    )}
                  >
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="rounded-full border border-[#141820]/10 bg-white px-3 py-1 font-mono text-[10px] font-semibold text-[#525B6C] uppercase">
                    {TAGS[index % TAGS.length]}
                  </span>
                </div>
                <h3 className="font-heading mt-5 text-lg font-bold text-[#141820]">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#525B6C]">
                  {feature.body}
                </p>
              </li>
            );
          })}
        </ul>
      </Container>
    </section>
  );
}
