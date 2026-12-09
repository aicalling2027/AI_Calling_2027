import Image from "next/image";
import Link from "next/link";
import { cacheLife } from "next/cache";
import { Mail, Phone } from "lucide-react";

import { Container } from "@/components/layout/container";
import {
  FooterCtaBanner,
  FooterLegalLinks,
} from "@/components/layout/footer-interactive";
import { footerNav, site } from "@/lib/site";

async function CopyrightYear() {
  "use cache";
  cacheLife("days");
  return <>{new Date().getFullYear()}</>;
}

export function SiteFooter() {
  return (
    <footer className="relative isolate overflow-hidden border-t border-white/10 bg-[#091E42] text-white">
      {/* Subtle animated ambient radial glows */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-32 left-[-8%] size-[34rem] animate-pulse rounded-full bg-[radial-gradient(closest-side,rgba(22,104,227,0.28),transparent)] [animation-duration:6s]" />
        <div className="absolute right-[-6%] -bottom-32 size-[32rem] animate-pulse rounded-full bg-[radial-gradient(closest-side,rgba(224,99,30,0.22),transparent)] [animation-duration:7.5s]" />
      </div>

      <Container className="py-14 md:py-16">
        <FooterCtaBanner />

        <div className="grid gap-10 md:grid-cols-[1.4fr_repeat(4,1fr)]">
          <div>
            <Link
              href="/"
              className="inline-flex items-center rounded-2xl bg-white/95 px-3.5 py-2 shadow-sm transition-opacity hover:opacity-95"
              aria-label={`${site.legalName} home`}
            >
              <Image
                src={site.logo.src}
                alt={site.logo.alt}
                width={site.logo.width}
                height={site.logo.height}
                className="h-8 w-auto object-contain sm:h-9"
              />
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/75">
              {site.tagline}.
            </p>
            <div className="mt-5 flex flex-col gap-2.5 text-sm font-medium">
              <a
                href={`mailto:${site.contact.email}`}
                className="inline-flex items-center gap-2 text-white transition-colors hover:text-[#38BDF8]"
              >
                <Mail className="size-4 shrink-0 text-[#E0631E]" aria-hidden />
                {site.contact.email}
              </a>
              <a
                href={site.contact.phoneHref}
                className="inline-flex items-center gap-2 font-mono text-white tabular-nums transition-colors hover:text-[#38BDF8]"
              >
                <Phone className="size-4 shrink-0 text-[#E0631E]" aria-hidden />
                {site.contact.phone}
              </a>
            </div>
          </div>

          {footerNav.map((group) => (
            <div key={group.title}>
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-white/60">
                {group.title}
              </p>
              <ul className="mt-3 space-y-2">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-white/80 transition-colors hover:text-white"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-white/10 pt-6 text-xs text-white/65 md:flex-row md:items-center md:justify-between">
          <p>
            © <CopyrightYear /> {site.legalName}. All rights reserved.
          </p>
          <FooterLegalLinks />
        </div>
      </Container>
    </footer>
  );
}
