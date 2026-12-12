import { MarketingModalProvider } from "@/components/modals/marketing-modals";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <MarketingModalProvider>
      <div className="relative isolate flex flex-1 flex-col bg-[#FAF7F2] text-[#141820]">
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </div>
    </MarketingModalProvider>
  );
}
