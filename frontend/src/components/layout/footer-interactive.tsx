"use client";

import { ArrowRight } from "lucide-react";

import { useMarketingModals } from "@/components/modals/marketing-modals";
import { finalCta } from "@/content/home";
import { legalNav } from "@/lib/site";

export function FooterCtaBanner() {
  const { openModal } = useMarketingModals();

  return (
    <div className="relative mb-14 overflow-hidden rounded-[2rem] border border-white/12 bg-white/6 p-7 shadow-[0_24px_70px_-20px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:p-10">
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
        <div className="max-w-xl">
          <p className="font-mono text-xs font-semibold tracking-[0.2em] text-[#38BDF8] uppercase">
            Ready in minutes
          </p>
          <h2 className="font-heading mt-2.5 text-2xl leading-[1.1] font-bold tracking-[-0.02em] text-white sm:text-3xl lg:text-4xl">
            {finalCta.title}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-white/75 sm:text-base">
            {finalCta.body}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button" suppressHydrationWarning
            onClick={() => openModal({ type: "start-free" })}
            className="btn-shimmer inline-flex h-12 shrink-0 cursor-pointer items-center gap-2 rounded-full bg-[#1668E3] px-7 text-sm font-semibold whitespace-nowrap text-white shadow-[0_14px_30px_-10px_rgba(22,104,227,0.7)] transition-colors hover:bg-[#0F52BA]"
          >
            Start free
            <ArrowRight className="size-4" aria-hidden />
          </button>
          <button
            type="button" suppressHydrationWarning
            onClick={() => openModal({ type: "talk-to-us" })}
            className="inline-flex h-12 shrink-0 cursor-pointer items-center gap-2 rounded-full border border-white/25 bg-white/8 px-6 text-sm font-semibold whitespace-nowrap text-white transition-colors hover:border-white/45 hover:bg-white/15"
          >
            Talk to us
          </button>
        </div>
      </div>
    </div>
  );
}

export function FooterLegalLinks() {
  const { openModal } = useMarketingModals();

  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2">
      {legalNav.map((link) => {
        const slug = link.href.replace("/legal/", "") as
          | "privacy-policy"
          | "terms-and-conditions"
          | "refund-policy";
        return (
          <li key={link.href}>
            <button
              type="button" suppressHydrationWarning
              onClick={() => openModal({ type: "legal", slug })}
              className="cursor-pointer transition-colors hover:text-white"
            >
              {link.label}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
