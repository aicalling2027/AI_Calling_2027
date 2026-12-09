"use client";

import { ArrowRight, Check } from "lucide-react";
import { motion } from "motion/react";

import { Container } from "@/components/layout/container";
import { useMarketingModals } from "@/components/modals/marketing-modals";
import { apiSection } from "@/content/home";

export function ApiSection() {
  const { openModal } = useMarketingModals();

  return (
    <section id="developers" className="bg-[#FAF7F2] py-16 sm:py-20 lg:py-24">
      <Container>
        <div className="overflow-hidden rounded-[2rem] border border-[#1668E3]/15 bg-[#E6EEFE] px-6 py-10 shadow-[0_24px_60px_-32px_rgba(22,104,227,0.28)] md:px-12 md:py-14">
          <div className="grid items-center gap-10 md:grid-cols-[1.1fr_0.9fr]">
            <div>
              <p className="font-mono text-xs font-semibold tracking-[0.2em] text-[#B84A0E] uppercase">
                {apiSection.eyebrow}
              </p>
              <h2 className="font-heading mt-3 text-3xl leading-[1.1] font-bold tracking-[-0.02em] text-[#141820] sm:text-4xl">
                {apiSection.title}
              </h2>
              <p className="mt-4 max-w-lg text-sm leading-relaxed text-[#525B6C] sm:text-base">
                {apiSection.body}
              </p>
              <button
                type="button" suppressHydrationWarning
                onClick={() => openModal({ type: "api-access" })}
                className="btn-shimmer mt-7 inline-flex h-12 cursor-pointer items-center gap-2 rounded-full bg-[#1668E3] px-7 text-sm font-semibold whitespace-nowrap text-white shadow-[0_14px_30px_-12px_rgba(22,104,227,0.6)] transition-colors hover:bg-[#0F52BA]"
              >
                Request API access
                <ArrowRight className="size-4" aria-hidden />
              </button>
            </div>

            <ul className="space-y-3.5">
              {apiSection.bullets.map((bullet, idx) => (
                <motion.li
                  key={bullet}
                  initial={{ opacity: 0, x: 24 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{
                    duration: 0.45,
                    delay: idx * 0.08,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="flex items-center gap-3.5 rounded-2xl border border-[#1668E3]/12 bg-white px-5 py-4 text-sm font-semibold text-[#141820] shadow-[0_10px_28px_-16px_rgba(9,30,66,0.2)]"
                >
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#E0631E]/12 text-[#E0631E]">
                    <Check className="size-4 stroke-[2.5]" aria-hidden />
                  </span>
                  <span>{bullet}</span>
                </motion.li>
              ))}
            </ul>
          </div>
        </div>
      </Container>
    </section>
  );
}
