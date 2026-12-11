"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  CircleHelp,
  Code2,
  ContactRound,
  ExternalLink,
  Gavel,
  GraduationCap,
  Megaphone,
  Newspaper,
  Package,
  PhoneIncoming,
  Scale,
  UserRound,
  Webhook,
  Zap,
} from "lucide-react";

import { AuthNav, AuthNavMobile } from "@/components/auth/auth-nav";
import { Container } from "@/components/layout/container";
import { useMarketingModals } from "@/components/modals/marketing-modals";
import { MenuToggleIcon } from "@/components/ui/menu-toggle-icon";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from "@/components/ui/navigation-menu";
import { useAuthUser } from "@/lib/supabase/use-auth-user";
import { cn } from "@/lib/utils";
import {
  groupProducts,
  primaryNav,
  site,
  type NavItem,
  type NavLink,
} from "@/lib/site";

const linkIcons: Record<string, LucideIcon> = {
  "/product/inbound": PhoneIncoming,
  "/product/campaigns": Megaphone,
  "/product/instant-leads": Zap,
  "/blog": Newspaper,
  "/glossary": BookOpen,
  "/compare": Scale,
  "/questions": CircleHelp,
};

const groupIcons: Record<string, LucideIcon> = {
  LMS: GraduationCap,
  Auction: Gavel,
  CRM: ContactRound,
  ERP: Package,
};

const toolLinks = [
  {
    id: "api",
    label: "REST API & Webhooks",
    icon: Code2,
    description: "Trigger calls programmatically and receive transcripts.",
  },
  {
    id: "docs",
    label: "Developer Access",
    icon: Webhook,
    description: "Request sandbox keys and webhook schema specs.",
  },
];

function linkIsActive(pathname: string, href: string) {
  if (!href.startsWith("/")) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function itemIsActive(pathname: string, item: NavItem) {
  if (item.href && linkIsActive(pathname, item.href)) return true;
  return (item.children ?? []).some((child) =>
    linkIsActive(pathname, child.href),
  );
}

function PanelLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-2.5 pt-1.5 pb-1 text-[0.65rem] font-semibold tracking-[0.18em] text-[#525B6C] uppercase">
      {children}
    </p>
  );
}

function PanelRow({
  label,
  description,
  href,
  icon: Icon,
  external,
  pathname,
}: {
  label: string;
  description?: string;
  href: string;
  icon?: LucideIcon;
  external?: boolean;
  pathname: string;
}) {
  const active = linkIsActive(pathname, href);

  return (
    <NavigationMenuLink asChild>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        target={external ? "_blank" : undefined}
        rel={external ? "noreferrer" : undefined}
        className={cn(
          "group/row flex cursor-pointer items-start gap-3 rounded-xl p-2.5 outline-none transition-colors hover:bg-[#FAF7F2]",
          "focus-visible:ring-3 focus-visible:ring-[#1668E3]/30",
          active && "bg-[#E6EEFE]/60",
        )}
      >
        {Icon ? (
          <span
            aria-hidden
            className={cn(
              "grid size-10 shrink-0 place-items-center rounded-xl border transition-colors",
              active
                ? "border-[#1668E3] bg-[#1668E3] text-white"
                : "border-[#141820]/10 bg-white text-[#1668E3] group-hover/row:border-[#1668E3]/30 group-hover/row:bg-[#E6EEFE]",
            )}
          >
            <Icon className="size-4.5" />
          </span>
        ) : null}
        <span className="min-w-0">
          <span
            className={cn(
              "flex items-center gap-1.5 text-sm font-semibold",
              active ? "text-[#1668E3]" : "text-[#141820]",
            )}
          >
            {label}
            {external ? (
              <ExternalLink className="size-3 text-[#525B6C]" aria-hidden />
            ) : null}
          </span>
          {description ? (
            <span className="mt-0.5 block text-xs leading-relaxed text-[#525B6C]">
              {description}
            </span>
          ) : null}
        </span>
      </Link>
    </NavigationMenuLink>
  );
}

function ProductPanel({ pathname }: { pathname: string }) {
  const product = primaryNav.find((item) => item.label === "Product");
  const platform = product?.children ?? [];

  return (
    <div className="w-[38rem] max-w-[calc(100vw-2rem)] rounded-2xl border border-[#141820]/10 bg-white/95 p-3 shadow-[0_24px_60px_-20px_rgba(9,30,66,0.22)] backdrop-blur-xl">
      <div className="grid grid-cols-3 gap-x-3">
        <div className="min-w-0">
          <PanelLabel>Platform</PanelLabel>
          <ul className="grid gap-1">
            {platform.map((link) => (
              <li key={link.href}>
                <PanelRow
                  label={link.label}
                  description={link.description}
                  href={link.href}
                  icon={linkIcons[link.href]}
                  pathname={pathname}
                />
              </li>
            ))}
          </ul>
        </div>

        <div className="col-span-2 min-w-0">
          <PanelLabel>AOTMS products</PanelLabel>
          <ul className="grid grid-cols-2 gap-x-2 gap-y-1">
            {groupProducts.map((link) => (
              <li key={link.href} className="min-w-0">
                <PanelRow
                  label={link.label}
                  description={link.description}
                  href={link.href}
                  icon={groupIcons[link.label]}
                  external={link.external}
                  pathname={pathname}
                />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function ResourcesPanel({ pathname }: { pathname: string }) {
  const resources = primaryNav.find((item) => item.label === "Resources");
  const links = resources?.children ?? [];

  return (
    <div className="w-[26rem] max-w-[calc(100vw-2rem)] rounded-2xl border border-[#141820]/10 bg-white/95 p-3 shadow-[0_24px_60px_-20px_rgba(9,30,66,0.22)] backdrop-blur-xl">
      <ul className="grid gap-1">
        {links.map((link) => (
          <li key={link.href}>
            <PanelRow
              label={link.label}
              description={link.description}
              href={link.href}
              icon={linkIcons[link.href]}
              pathname={pathname}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

function DevelopersPanel({
  onRequestApi,
}: {
  onRequestApi: () => void;
}) {
  return (
    <div className="w-[23rem] max-w-[calc(100vw-2rem)] rounded-2xl border border-[#141820]/10 bg-white/95 p-3 shadow-[0_24px_60px_-20px_rgba(9,30,66,0.22)] backdrop-blur-xl">
      <ul className="grid gap-1">
        {toolLinks.map((tool) => {
          const Icon = tool.icon;
          return (
            <li key={tool.id}>
              <button
                type="button"
                suppressHydrationWarning
                onClick={onRequestApi}
                className="group/row flex w-full cursor-pointer items-start gap-3 rounded-xl p-2.5 text-left outline-none transition-colors hover:bg-[#FAF7F2] focus-visible:ring-3 focus-visible:ring-[#1668E3]/30"
              >
                <span
                  aria-hidden
                  className="grid size-10 shrink-0 place-items-center rounded-xl border border-[#141820]/10 bg-white text-[#1668E3] transition-colors group-hover/row:border-[#1668E3]/30 group-hover/row:bg-[#E6EEFE]"
                >
                  <Icon className="size-4.5" />
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-2 text-sm font-semibold text-[#141820]">
                    {tool.label}
                    <span className="rounded-full bg-[#E0631E]/10 px-2 py-0.5 text-[9px] font-semibold tracking-[0.1em] text-[#B84A0E] uppercase">
                      Request
                    </span>
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-[#525B6C]">
                    {tool.description}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function MobileRow({
  link,
  pathname,
  onNavigate,
}: {
  link: NavLink;
  pathname: string;
  onNavigate: () => void;
}) {
  const Icon = linkIcons[link.href] ?? groupIcons[link.label];
  const active = linkIsActive(pathname, link.href);

  return (
    <Link
      href={link.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      target={link.external ? "_blank" : undefined}
      rel={link.external ? "noreferrer" : undefined}
      className={cn(
        "flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2.5 transition-colors",
        active ? "bg-[#E6EEFE]" : "hover:bg-[#F2ECE1]",
      )}
    >
      {Icon ? (
        <span
          aria-hidden
          className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#E6EEFE] text-[#1668E3]"
        >
          <Icon className="size-5" />
        </span>
      ) : null}
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 text-sm font-semibold text-[#141820]">
          {link.label}
          {link.external ? (
            <ExternalLink className="size-3 text-[#525B6C]" aria-hidden />
          ) : null}
        </span>
        {link.description ? (
          <span className="mt-0.5 block text-xs leading-relaxed text-[#525B6C]">
            {link.description}
          </span>
        ) : null}
      </span>
    </Link>
  );
}

function MobileMenu({
  open,
  children,
}: {
  open: boolean;
  children: React.ReactNode;
}) {
  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      id="mobile-nav"
      className="fixed inset-x-0 top-16 bottom-0 z-40 overflow-y-auto border-y border-[#141820]/10 bg-[#FAF7F2]/95 backdrop-blur-xl md:top-[4.5rem] xl:hidden"
    >
      {children}
    </div>,
    document.body,
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const auth = useAuthUser();
  const { openModal } = useMarketingModals();

  const [mobile, setMobile] = useState<{ pathname: string; open: boolean }>({
    pathname,
    open: false,
  });
  const [openMenu, setOpenMenu] = useState<{ pathname: string; value: string }>(
    {
      pathname,
      value: "",
    },
  );
  const [scrolled, setScrolled] = useState(false);

  const mobileOpen = mobile.pathname === pathname && mobile.open;
  const menuValue = openMenu.pathname === pathname ? openMenu.value : "";

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobile((current) => ({ ...current, open: false }));
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileOpen]);

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 10);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  function resolveNavHref(item: NavItem) {
    if (pathname === "/" && item.href === "/pricing") return "#pricing";
    if (pathname === "/" && item.href === "/solutions") return "#solutions";
    return item.href ?? "#";
  }

  return (
    <header
      className={cn(
        "sticky top-0 z-50 w-full border-b border-[#141820]/8 bg-[#FAF7F2]/85 backdrop-blur-xl transition-shadow duration-300",
        scrolled && "shadow-[0_14px_34px_-24px_rgba(9,30,66,0.28)]",
      )}
    >
      <Container>
        <div className="flex h-16 items-center justify-between gap-4 md:h-[4.5rem]">
          <Link
            href="/"
            aria-label={`${site.legalName} home`}
            className="flex shrink-0 cursor-pointer items-center rounded-xl py-1 transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[#1668E3]/40 focus-visible:outline-none"
          >
            <Image
              src={site.logo.src}
              alt={site.logo.alt}
              width={site.logo.width}
              height={site.logo.height}
              priority
              className="h-8 w-auto object-contain sm:h-9 md:h-10"
            />
          </Link>

          <div className="relative hidden self-stretch items-center xl:flex">
            <NavigationMenu
              aria-label="Main"
              delayDuration={100}
              skipDelayDuration={350}
              value={menuValue}
              onValueChange={(value) => setOpenMenu({ pathname, value })}
              className="relative z-10 self-stretch text-[#141820] xl:flex"
            >
              <NavigationMenuList className="gap-1">
                {primaryNav.map((item) =>
                  item.children ? (
                    <NavigationMenuItem key={item.label} value={item.label}>
                      <NavigationMenuTrigger
                        suppressHydrationWarning
                        aria-current={
                          itemIsActive(pathname, item) ? "page" : undefined
                        }
                        className={cn(
                          "cursor-pointer rounded-full bg-transparent px-3.5 py-2 text-sm font-medium whitespace-nowrap text-[#141820]/85 transition-colors hover:bg-[#141820]/5 hover:text-[#141820] data-[state=open]:bg-[#141820]/6 data-[state=open]:text-[#141820]",
                          itemIsActive(pathname, item) && "text-[#1668E3]",
                        )}
                      >
                        {item.label}
                      </NavigationMenuTrigger>
                      <NavigationMenuContent>
                        {item.label === "Product" ? (
                          <ProductPanel pathname={pathname} />
                        ) : (
                          <ResourcesPanel pathname={pathname} />
                        )}
                      </NavigationMenuContent>
                    </NavigationMenuItem>
                  ) : (
                    <NavigationMenuItem key={item.label}>
                      <NavigationMenuLink asChild>
                        <Link
                          href={resolveNavHref(item)}
                          aria-current={
                            itemIsActive(pathname, item) ? "page" : undefined
                          }
                          className={cn(
                            navigationMenuTriggerStyle(),
                            "cursor-pointer rounded-full bg-transparent px-3.5 py-2 text-sm font-medium whitespace-nowrap text-[#141820]/85 transition-colors hover:bg-[#141820]/5 hover:text-[#141820]",
                            itemIsActive(pathname, item) && "text-[#1668E3]",
                          )}
                        >
                          {item.label}
                        </Link>
                      </NavigationMenuLink>
                    </NavigationMenuItem>
                  ),
                )}

                <NavigationMenuItem value="Developers">
                  <NavigationMenuTrigger
                        suppressHydrationWarning className="cursor-pointer rounded-full bg-transparent px-3.5 py-2 text-sm font-medium whitespace-nowrap text-[#141820]/85 transition-colors hover:bg-[#141820]/5 hover:text-[#141820] data-[state=open]:bg-[#141820]/6 data-[state=open]:text-[#141820]">
                    Developers
                  </NavigationMenuTrigger>
                  <NavigationMenuContent>
                    <DevelopersPanel
                      onRequestApi={() => {
                        setOpenMenu({ pathname, value: "" });
                        openModal({ type: "api-access" });
                      }}
                    />
                  </NavigationMenuContent>
                </NavigationMenuItem>
              </NavigationMenuList>
            </NavigationMenu>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {auth.status === "signed-in" ? (
              <AuthNav />
            ) : (
              <button
                type="button"
                suppressHydrationWarning
                onClick={() => openModal({ type: "sign-in" })}
                className="hidden h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full border border-[#141820]/15 bg-white/80 px-4 text-sm font-semibold whitespace-nowrap text-[#141820] transition-colors hover:border-[#141820]/30 hover:bg-white sm:inline-flex"
              >
                <UserRound className="size-4 text-[#525B6C]" aria-hidden />
                Sign in
              </button>
            )}

            <button
              type="button"
                suppressHydrationWarning
              onClick={() => openModal({ type: "start-free" })}
              className="btn-shimmer hidden h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[#1668E3] px-5 text-sm font-semibold whitespace-nowrap text-white shadow-[0_12px_26px_-10px_rgba(22,104,227,0.6)] transition-colors hover:bg-[#0F52BA] sm:inline-flex"
            >
              Start free
              <ArrowRight className="size-4" aria-hidden />
            </button>

            <button
              type="button"
                suppressHydrationWarning
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              onClick={() => setMobile({ pathname, open: !mobileOpen })}
              className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border border-[#141820]/12 bg-white/85 text-[#141820] transition-colors hover:bg-white xl:hidden"
            >
              <MenuToggleIcon open={mobileOpen} className="size-5" />
            </button>
          </div>
        </div>
      </Container>

      <MobileMenu open={mobileOpen}>
        <Container className="flex min-h-full flex-col py-5">
          <nav aria-label="Mobile" className="flex flex-col gap-5">
            {primaryNav.map((item) =>
              item.children ? (
                <div key={item.label}>
                  <p className="px-1 pb-2 text-[0.65rem] font-semibold tracking-[0.18em] text-[#525B6C] uppercase">
                    {item.label}
                  </p>
                  <ul className="grid gap-1">
                    {item.children.map((child) => (
                      <li key={child.href}>
                        <MobileRow
                          link={child}
                          pathname={pathname}
                          onNavigate={() => setMobile({ pathname, open: false })}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <Link
                  key={item.label}
                  href={resolveNavHref(item)}
                  onClick={() => setMobile({ pathname, open: false })}
                  aria-current={
                    itemIsActive(pathname, item) ? "page" : undefined
                  }
                  className={cn(
                    "flex cursor-pointer items-center justify-between border-b border-[#141820]/10 px-1 pb-3 text-base font-medium transition-colors",
                    itemIsActive(pathname, item)
                      ? "text-[#1668E3]"
                      : "text-[#141820]",
                  )}
                >
                  {item.label}
                  <ChevronRight aria-hidden className="size-4 text-[#525B6C]" />
                </Link>
              ),
            )}

            <div>
              <p className="px-1 pb-2 text-[0.65rem] font-semibold tracking-[0.18em] text-[#525B6C] uppercase">
                Other AOTMS products
              </p>
              <ul className="grid gap-1">
                {groupProducts.map((link) => (
                  <li key={link.href}>
                    <MobileRow
                      link={link}
                      pathname={pathname}
                      onNavigate={() => setMobile({ pathname, open: false })}
                    />
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="px-1 pb-2 text-[0.65rem] font-semibold tracking-[0.18em] text-[#525B6C] uppercase">
                Developers
              </p>
              <div className="grid grid-cols-2 gap-2">
                {toolLinks.map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                suppressHydrationWarning
                    onClick={() => {
                      setMobile({ pathname, open: false });
                      openModal({ type: "api-access" });
                    }}
                    className="flex cursor-pointer items-center justify-center gap-2 rounded-full border border-[#141820]/10 bg-white px-3 py-2.5 text-xs font-semibold text-[#141820]"
                  >
                    <tool.icon aria-hidden className="size-4 text-[#1668E3]" />
                    <span className="truncate">{tool.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </nav>

          <div className="mt-auto flex flex-col gap-2.5 pt-8">
            <button
              type="button"
              onClick={() => {
                setMobile({ pathname, open: false });
                openModal({ type: "start-free" });
              }}
              className="btn-shimmer flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#1668E3] text-sm font-semibold text-white hover:bg-[#0F52BA]"
            >
              Start free
              <ArrowRight className="size-4" aria-hidden />
            </button>
            <AuthNavMobile />
          </div>
        </Container>
      </MobileMenu>
    </header>
  );
}
