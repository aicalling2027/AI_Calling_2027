import type { Metadata } from "next";

import { ApiSection } from "@/components/sections/api-section";
import { CallRoutingFlow } from "@/components/sections/call-routing-flow";
import { FeatureGrid } from "@/components/sections/feature-grid";
import { Hero } from "@/components/sections/hero";
import { HowItWorks } from "@/components/sections/how-it-works";
import { Integrations } from "@/components/sections/integrations";
import { PricingSection } from "@/components/sections/pricing-section";
import { RoiCalculator } from "@/components/sections/roi-calculator";
import { UseCases } from "@/components/sections/use-cases";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: `${site.legalName} — ${site.tagline}`,
  description: site.description,
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return (
    <>
      <Hero />
      <Integrations />
      <HowItWorks />
      <CallRoutingFlow />
      <UseCases />
      <FeatureGrid />
      <ApiSection />
      <RoiCalculator />
      <PricingSection />
    </>
  );
}
