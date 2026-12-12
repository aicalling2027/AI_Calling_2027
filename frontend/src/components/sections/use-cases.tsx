"use client";

import * as React from "react";
import { CheckCircle2, MessageSquareText } from "lucide-react";

import { Container } from "@/components/layout/container";
import { useCases } from "@/content/home";
import { cn } from "@/lib/utils";

const INDUSTRY_SCRIPTS: Record<
  string,
  Record<string, { aiOpen: string; caller: string; aiClose: string; outcome: string }>
> = {
  "new-leads": {
    "Real estate": {
      aiOpen: "Hi Aarav, calling from Horizon Realty about the 3 BHK enquiry you submitted 30 seconds ago.",
      caller: "Yes, looking near Financial District — can I visit this Sunday?",
      aiClose: "Confirmed Sunday at 11:00 AM. I just sent the Google Maps pin on WhatsApp.",
      outcome: "Site Visit Booked",
    },
    Education: {
      aiOpen: "Hello! Calling from Apex Academy regarding the Data Science cohort brochure you requested.",
      caller: "Do you offer weekend live classes for working professionals?",
      aiClose: "Yes, Saturday & Sunday mornings. Shall I lock a 15-minute counsellor callback at 6 PM?",
      outcome: "Counsellor Callback",
    },
    Healthcare: {
      aiOpen: "Namaste, calling from Nova Care Clinic about the dental checkup slot you requested online.",
      caller: "Need an evening appointment after 5 PM tomorrow.",
      aiClose: "Booked 5:30 PM with Dr. Menon. Your confirmation QR is on WhatsApp now.",
      outcome: "Appointment Confirmed",
    },
    Automobile: {
      aiOpen: "Hi Rohan, calling from Metro Motors regarding the EV SUV test drive form you just filled.",
      caller: "Can you bring the demo car to Jubilee Hills this Saturday?",
      aiClose: "Reserved home test drive for Saturday 10:30 AM. Driver details will arrive Friday.",
      outcome: "Test Drive Scheduled",
    },
    "Financial services": {
      aiOpen: "Hello, calling from Crest Capital about your SME working capital eligibility check.",
      caller: "Yes, we need ₹25L for inventory before next month.",
      aiClose: "You pre-qualify for instant underwriting. Connecting you to our credit advisor right now.",
      outcome: "Warm Transfer",
    },
    "Local services": {
      aiOpen: "Hi, calling from SparkClean Home Services for the deep-clean quote you requested.",
      caller: "It's a 2 BHK apartment — how soon is a slot open?",
      aiClose: "Tomorrow 9:00 AM is available for ₹2,499. Confirming and sharing invoice link on WhatsApp.",
      outcome: "Order Confirmed",
    },
  },
  "old-lists": {
    "Real estate": {
      aiOpen: "Hi Vikram, following up from Prestige Homes — phase two corner towers just opened with festive pricing.",
      caller: "Oh nice, I missed phase one. Send me the updated payment sheet.",
      aiClose: "Sending the 20:80 payment plan on WhatsApp and booking a quick advisor call tomorrow.",
      outcome: "Re-engaged Lead",
    },
    Education: {
      aiOpen: "Hello Neha, scholarships for the autumn MBA batch close this Friday — still exploring options?",
      caller: "Yes, let me know the scholarship cut-off.",
      aiClose: "Sent the criteria PDF and scheduled your eligibility review for 4:00 PM today.",
      outcome: "Pipeline Reactivated",
    },
    Healthcare: {
      aiOpen: "Good morning! Annual health screening reminder from MedFirst Diagnostics for your wellness plan.",
      caller: "Please arrange home sample collection this Saturday morning.",
      aiClose: "Booked Saturday 7:30 AM phlebotomist visit. Fasting instructions sent on WhatsApp.",
      outcome: "Repeat Booking",
    },
    Automobile: {
      aiOpen: "Hi Karthik, your annual insurance & periodic service is due this month at Apex Auto.",
      caller: "Can you arrange complimentary pickup and drop tomorrow?",
      aiClose: "Confirmed pickup at 9:30 AM tomorrow. Service advisor assigned.",
      outcome: "Service Retained",
    },
    "Financial services": {
      aiOpen: "Hello, we noticed your incomplete mutual fund SIP setup from last month. Want help finishing it?",
      caller: "Sure, my KYC link had expired earlier.",
      aiClose: "Generated a fresh 2-minute KYC link and sent it straight to your WhatsApp.",
      outcome: "KYC Resumed",
    },
    "Local services": {
      aiOpen: "Hi Priya, it has been 6 months since your AC jet service — summer tune-up slots are open.",
      caller: "Book two split ACs for next Tuesday afternoon.",
      aiClose: "Confirmed Tuesday at 3:00 PM. Technician details shared via SMS.",
      outcome: "Renewal Booked",
    },
  },
  inbound: {
    "Real estate": {
      aiOpen: "Welcome to Skyline Realty desk! Calling for new project pricing or an existing booking?",
      caller: "I saw your hoarding near Gachibowli — what is the starting price?",
      aiClose: "3 BHK residences start at ₹1.45 Cr. I can connect you to sales or book a site tour.",
      outcome: "Inbound Qualified",
    },
    Education: {
      aiOpen: "Welcome to Meridian Admissions Desk. How can I assist with courses or fee structure?",
      caller: "Calling at 9 PM to check the application deadline for B.Tech lateral entry.",
      aiClose: "Deadline is June 28. Sent the direct portal link and booked morning counsellor callback.",
      outcome: "After-hours Captured",
    },
    Healthcare: {
      aiOpen: "You have reached Sunrise Hospital 24/7 desk. Need an urgent slot or lab report status?",
      caller: "Need pediatrician availability for tomorrow morning.",
      aiClose: "Dr. Kavita has 10:15 AM open tomorrow. Shall I confirm with your mobile number?",
      outcome: "24/7 Triage Booked",
    },
    Automobile: {
      aiOpen: "Welcome to City Wheels Service & Breakdown desk. Are you booking service or roadside help?",
      caller: "Checking if my car service is ready for delivery tonight.",
      aiClose: "Final wash is complete — invoice ₹4,120 sent on WhatsApp, ready for pickup till 8 PM.",
      outcome: "Status Resolved",
    },
    "Financial services": {
      aiOpen: "Welcome to FinBridge Client Desk. Would you like loan status or advisor assistance?",
      caller: "Checking my disbursement UTR update for file #4092.",
      aiClose: "Verified — file #4092 cleared underwriting today. Transferring to relationship manager.",
      outcome: "Verified Handover",
    },
    "Local services": {
      aiOpen: "Hello, FastFix Home Care 24/7 desk. What appliance or plumbing issue can we help with?",
      caller: "My kitchen RO purifier is leaking right now.",
      aiClose: "Dispatched nearest technician for 8:00 AM priority visit. Booking ID sent on WhatsApp.",
      outcome: "Ticket Dispatched",
    },
  },
};

export function UseCases() {
  const [activeTab, setActiveTab] = React.useState(useCases.tabs[0].id);
  const [activeIndustry, setActiveIndustry] = React.useState(
    useCases.industries[0],
  );

  const currentTab =
    useCases.tabs.find((tab) => tab.id === activeTab) ?? useCases.tabs[0];
  const sample =
    INDUSTRY_SCRIPTS[currentTab.id]?.[activeIndustry] ??
    INDUSTRY_SCRIPTS["new-leads"]["Real estate"];

  return (
    <section
      id="where-it-fits"
      className="border-y border-[#141820]/8 bg-[#F2ECE1]/60 py-16 sm:py-20 lg:py-24"
    >
      <Container>
        <p className="font-mono text-xs font-semibold tracking-[0.2em] text-[#B84A0E] uppercase">
          {useCases.eyebrow}
        </p>
        <h2 className="font-heading mt-3 max-w-2xl text-3xl leading-[1.1] font-bold tracking-[-0.02em] text-[#141820] sm:text-4xl">
          {useCases.title}
        </h2>

        <div
          role="tablist"
          aria-label="Use cases"
          className="mt-8 flex flex-wrap gap-2.5"
        >
          {useCases.tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button" suppressHydrationWarning
                id={`tab-${tab.id}`}
                aria-selected={active}
                aria-controls={`panel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "cursor-pointer rounded-full border px-5 py-2 text-sm font-semibold whitespace-nowrap transition-all",
                  active
                    ? "border-[#1668E3] bg-[#1668E3] text-white shadow-[0_10px_24px_-10px_rgba(22,104,227,0.55)]"
                    : "border-[#141820]/12 bg-white/85 text-[#525B6C] hover:border-[#141820]/25 hover:text-[#141820]",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div
          role="tabpanel"
          id={`panel-${currentTab.id}`}
          aria-labelledby={`tab-${currentTab.id}`}
          className="mt-6 grid gap-8 rounded-3xl border border-[#141820]/10 bg-white/90 p-6 shadow-[0_24px_60px_-32px_rgba(9,30,66,0.22)] md:grid-cols-[1fr_1.15fr] md:p-9"
        >
          <div className="flex flex-col justify-between">
            <div>
              <h3 className="font-heading text-2xl leading-snug font-bold text-[#141820]">
                {currentTab.heading}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#525B6C] md:text-base">
                {currentTab.body}
              </p>

              <p className="mt-7 font-mono text-[11px] font-semibold tracking-[0.16em] text-[#525B6C] uppercase">
                Pick an industry to preview call script
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {useCases.industries.map((industry) => {
                  const selected = activeIndustry === industry;
                  return (
                    <button
                      key={industry}
                      type="button" suppressHydrationWarning
                      onClick={() => setActiveIndustry(industry)}
                      className={cn(
                        "cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-all",
                        selected
                          ? "border-[#E0631E] bg-[#E0631E] text-white"
                          : "border-[#141820]/12 bg-[#FAF7F2] text-[#141820] hover:border-[#E0631E]/50",
                      )}
                    >
                      {industry}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Live Sample Call Script Card */}
          <div className="rounded-2xl border border-[#141820]/10 bg-[#FAF7F2] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#141820]/8 pb-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#141820]">
                <MessageSquareText
                  className="size-4 shrink-0 text-[#1668E3]"
                  aria-hidden
                />
                <span>
                  {activeIndustry} • {currentTab.label} Script
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#047857]">
                <CheckCircle2 className="size-3" aria-hidden />
                {sample.outcome}
              </span>
            </div>

            <div className="mt-4 space-y-3">
              <div className="rounded-xl bg-[#E6EEFE] px-3.5 py-2.5 text-xs leading-relaxed text-[#141820]">
                <span className="mr-1.5 font-mono text-[10px] font-bold text-[#1668E3] uppercase">
                  AOTMS AI:
                </span>
                “{sample.aiOpen}”
              </div>
              <div className="ml-6 rounded-xl border border-[#141820]/8 bg-white px-3.5 py-2.5 text-xs leading-relaxed text-[#525B6C]">
                <span className="mr-1.5 font-mono text-[10px] font-bold text-[#B84A0E] uppercase">
                  Caller:
                </span>
                “{sample.caller}”
              </div>
              <div className="rounded-xl bg-[#E6EEFE] px-3.5 py-2.5 text-xs leading-relaxed text-[#141820]">
                <span className="mr-1.5 font-mono text-[10px] font-bold text-[#1668E3] uppercase">
                  AOTMS AI:
                </span>
                “{sample.aiClose}”
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
