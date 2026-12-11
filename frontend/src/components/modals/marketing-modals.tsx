"use client";

import * as React from "react";
import Link from "next/link";
import { Mail, Phone, Sparkles, Webhook, X } from "lucide-react";

import { Auth } from "@/components/auth/auth-form";
import { LeadForm } from "@/components/forms/lead-form";
import { Prose } from "@/components/sections/prose";
import { ToolGlyph, toolMarks } from "@/components/ui/tool-marks";
import { getLegalDocument } from "@/content/legal";
import { site } from "@/lib/site";

export type MarketingModalState =
  | { type: "start-free" }
  | { type: "sign-in" }
  | { type: "quote"; planName?: string }
  | { type: "api-access" }
  | { type: "talk-to-us" }
  | { type: "integrations" }
  | { type: "legal"; slug: "privacy-policy" | "terms-and-conditions" | "refund-policy" }
  | null;

type MarketingModalContextValue = {
  modal: MarketingModalState;
  openModal: (modal: Exclude<MarketingModalState, null>) => void;
  closeModal: () => void;
};

const MarketingModalContext =
  React.createContext<MarketingModalContextValue | null>(null);

export function useMarketingModals() {
  const ctx = React.useContext(MarketingModalContext);
  if (!ctx) {
    return {
      modal: null,
      openModal: () => {},
      closeModal: () => {},
    };
  }
  return ctx;
}

const INTEGRATION_DETAILS: Record<string, string> = {
  whatsapp:
    "Receive new inbound enquiries and send call summaries with booking links straight to WhatsApp.",
  n8n: "Trigger outbound AI calls from any n8n workflow and branch follow-ups on transcript outcomes.",
  meta: "Dial Meta Instant Form leads within seconds of submission before interest goes cold.",
  "google-sheets":
    "Sync contact lists in and write qualified call outcomes, dates, and summaries back into Sheets.",
  "google-calendar":
    "Check open team slots mid-call and book confirmed site visits or consultations live.",
  aisensy:
    "Connect AiSensy broadcast campaigns and template notifications directly to call dispositions.",
  "custom-api":
    "Push leads via REST and receive signed JSON webhook events for every completed call.",
};

export function MarketingModalProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [modal, setModal] = React.useState<MarketingModalState>(null);

  const closeModal = React.useCallback(() => setModal(null), []);
  const openModal = React.useCallback(
    (next: Exclude<MarketingModalState, null>) => setModal(next),
    [],
  );

  React.useEffect(() => {
    if (!modal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setModal(null);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [modal]);

  const legalDoc = modal?.type === "legal" ? getLegalDocument(modal.slug) : undefined;

  return (
    <MarketingModalContext.Provider value={{ modal, openModal, closeModal }}>
      {children}

      {modal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="AOTMS dialog"
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6"
        >
          <div
            aria-hidden
            onClick={closeModal}
            className="fixed inset-0 bg-[#091E42]/60 backdrop-blur-sm transition-opacity"
          />

          <div className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#141820]/10 bg-[#FAF7F2] shadow-[0_32px_90px_-24px_rgba(9,30,66,0.45)]">
            <div className="sticky top-0 z-20 flex items-center justify-between border-b border-[#141820]/8 bg-[#FAF7F2]/95 px-6 py-4 backdrop-blur-md">
              <div className="flex items-center gap-2.5">
                <span className="grid size-8 place-items-center rounded-xl bg-[#1668E3]/10 text-[#1668E3]">
                  {modal.type === "api-access" ? (
                    <Webhook className="size-4" aria-hidden />
                  ) : (
                    <Sparkles className="size-4" aria-hidden />
                  )}
                </span>
                <div>
                  <p className="font-mono text-[10px] font-semibold tracking-[0.16em] text-[#B84A0E] uppercase">
                    AOTMS Global Pvt. Ltd.
                  </p>
                  <h2 className="text-base font-bold text-[#141820] sm:text-lg">
                    {modal.type === "start-free" && "Start free with 500 credits"}
                    {modal.type === "sign-in" && "Sign in to your workspace"}
                    {modal.type === "quote" &&
                      (modal.planName
                        ? `Request ${modal.planName} plan quote`
                        : "Request a custom quote")}
                    {modal.type === "api-access" && "Request AOTMS API access"}
                    {modal.type === "talk-to-us" && "Talk to the AOTMS team"}
                    {modal.type === "integrations" && "Connected tools & webhooks"}
                    {modal.type === "legal" && (legalDoc?.title ?? "Legal notice")}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={closeModal}
                aria-label="Close modal"
                className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border border-[#141820]/10 bg-white text-[#525B6C] transition-colors hover:bg-[#EAE0D0] hover:text-[#141820]"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>

            <div className="p-5 sm:p-7">
              {modal.type === "sign-in" ? (
                <div className="mx-auto max-w-md">
                  <Auth next="/dashboard" className="max-w-none" />
                </div>
              ) : null}

              {modal.type === "start-free" ? (
                <div className="space-y-5">
                  <div className="flex flex-col gap-3 rounded-2xl border border-[#1668E3]/20 bg-[#E6EEFE]/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-semibold text-[#141820]">
                        Already creating your workspace?
                      </p>
                      <p className="text-xs text-[#525B6C]">
                        Sign in with email or create an account to open the dashboard directly.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openModal({ type: "sign-in" })}
                      className="btn-shimmer shrink-0 cursor-pointer rounded-full bg-[#1668E3] px-4 py-2 text-xs font-semibold whitespace-nowrap text-white transition-colors hover:bg-[#0F52BA]"
                    >
                      Open Sign in →
                    </button>
                  </div>

                  <LeadForm
                    kind="trial"
                    submitLabel="Request pilot workspace"
                    intro="Includes 500 free calling credits, 1 AI employee, and guided setup for English, हिन्दी, or తెలుగు."
                  />
                </div>
              ) : null}

              {modal.type === "quote" ? (
                <LeadForm
                  kind="contact"
                  submitLabel={
                    modal.planName
                      ? `Request ${modal.planName} setup`
                      : "Request a quote"
                  }
                  intro={`Share your monthly call volume and preferred languages${
                    modal.planName ? ` for the ${modal.planName} plan` : ""
                  }. Our team replies the same business day.`}
                />
              ) : null}

              {modal.type === "api-access" ? (
                <LeadForm
                  kind="contact"
                  submitLabel="Request API credentials"
                  intro="Trigger outbound voice calls via REST, verify caller numbers, and stream transcripts and dispositions to your webhook endpoint."
                />
              ) : null}

              {modal.type === "talk-to-us" ? (
                <div className="space-y-5">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <a
                      href={`mailto:${site.contact.email}`}
                      className="flex items-center gap-3 rounded-2xl border border-[#141820]/10 bg-white p-3.5 text-sm font-medium text-[#141820] transition-colors hover:border-[#1668E3]/40"
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#E6EEFE] text-[#1668E3]">
                        <Mail className="size-4" aria-hidden />
                      </span>
                      <span className="min-w-0 truncate">{site.contact.email}</span>
                    </a>
                    <a
                      href={site.contact.phoneHref}
                      className="flex items-center gap-3 rounded-2xl border border-[#141820]/10 bg-white p-3.5 text-sm font-medium text-[#141820] transition-colors hover:border-[#1668E3]/40"
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#E0631E]/10 text-[#B84A0E]">
                        <Phone className="size-4" aria-hidden />
                      </span>
                      <span className="font-mono tabular-nums">{site.contact.phone}</span>
                    </a>
                  </div>

                  <LeadForm
                    kind="contact"
                    submitLabel="Send enquiry"
                    intro="Tell us about your team's inbound or outbound call flow and we will prepare a live walkthrough."
                  />
                </div>
              ) : null}

              {modal.type === "integrations" ? (
                <div className="space-y-5">
                  <p className="text-sm leading-relaxed text-[#525B6C]">
                    Every lead source and CRM destination connects directly to AOTMS voice workflows without manual exports.
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {toolMarks.map((tool) => (
                      <div
                        key={tool.id}
                        className="flex items-start gap-3 rounded-2xl border border-[#141820]/10 bg-white p-4"
                      >
                        <span className="size-10 shrink-0">
                          <ToolGlyph tool={tool} className="rounded-xl" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#141820]">
                            {tool.name}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[#525B6C]">
                            {INTEGRATION_DETAILS[tool.id]}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#141820]/10 bg-[#F2ECE1] p-4">
                    <p className="text-xs font-medium text-[#141820]">
                      Need a custom Zoho, Salesforce, or webhook mapping?
                    </p>
                    <button
                      type="button"
                      onClick={() => openModal({ type: "api-access" })}
                      className="btn-shimmer cursor-pointer rounded-full bg-[#1668E3] px-4 py-2 text-xs font-semibold whitespace-nowrap text-white hover:bg-[#0F52BA]"
                    >
                      Request custom integration →
                    </button>
                  </div>
                </div>
              ) : null}

              {modal.type === "legal" && legalDoc ? (
                <div className="space-y-4">
                  <p className="text-xs text-[#525B6C]">
                    Last updated {legalDoc.updatedAt} ·{" "}
                    <Link
                      href={`/legal/${legalDoc.slug}`}
                      onClick={closeModal}
                      className="font-semibold text-[#1668E3] underline underline-offset-4"
                    >
                      Open full page
                    </Link>
                  </p>
                  <div className="rounded-2xl border border-[#141820]/10 bg-white p-5">
                    <Prose blocks={legalDoc.body} />
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </MarketingModalContext.Provider>
  );
}
