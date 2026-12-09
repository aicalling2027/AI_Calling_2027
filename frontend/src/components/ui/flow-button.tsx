"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { cn } from "@/lib/utils";

const TONES = {
  default: {
    root: "border-[#141820]/25 text-[#141820] hover:border-transparent hover:text-white",
    disc: "bg-[#141820]",
    arrow: "stroke-[#141820] group-hover:stroke-white",
  },
  brand: {
    root: "btn-shimmer border-transparent bg-[#1668E3] text-white shadow-[0_14px_30px_-12px_rgba(22,104,227,0.55)] hover:bg-[#0F52BA] hover:text-white",
    disc: "bg-[#0F52BA]",
    arrow: "stroke-white group-hover:stroke-white",
  },
  paper: {
    root: "border-[#141820]/12 bg-white/90 text-[#141820] shadow-[0_10px_26px_-18px_rgba(9,30,66,0.35)] hover:border-transparent hover:text-white",
    disc: "bg-[#141820]",
    arrow: "stroke-[#141820] group-hover:stroke-white",
  },
  quiet: {
    root: "border-[#141820]/18 text-[#525B6C] hover:border-transparent hover:text-white",
    disc: "bg-[#141820]",
    arrow: "stroke-[#525B6C] group-hover:stroke-white",
  },
  night: {
    root: "border-white/25 text-white hover:border-transparent hover:text-[#091E42]",
    disc: "bg-white",
    arrow: "stroke-white group-hover:stroke-[#091E42]",
  },
  nightQuiet: {
    root: "border-white/20 text-white/85 hover:border-transparent hover:text-[#091E42]",
    disc: "bg-white",
    arrow: "stroke-white group-hover:stroke-[#091E42]",
  },
} as const;

const SIZES = {
  sm: "h-10 px-7 text-[0.78rem]",
  md: "h-11 px-8 text-[0.82rem]",
  lg: "h-12 px-9 text-sm",
} as const;

const BASE =
  "group relative inline-flex shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border-[1.5px] font-semibold whitespace-nowrap outline-none select-none transition-all duration-[500ms] ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:ring-3 focus-visible:ring-[#1668E3]/40 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50";

const ARROW =
  "pointer-events-none absolute top-1/2 z-[9] size-4 -translate-y-1/2 fill-none transition-all duration-[600ms] ease-[cubic-bezier(0.34,1,0.56,1)]";

type ButtonProps = Omit<
  React.ComponentPropsWithoutRef<"button">,
  "className" | "children"
>;

type FlowButtonProps = {
  children: React.ReactNode;
  href?: string;
  tone?: keyof typeof TONES;
  size?: keyof typeof SIZES;
  arrow?: boolean;
  className?: string;
} & ButtonProps;

function linkSafeProps(props: ButtonProps) {
  const safe: Record<string, unknown> = { ...props };
  delete safe.type;
  delete safe.disabled;
  return safe as React.AnchorHTMLAttributes<HTMLAnchorElement>;
}

export function FlowButton({
  children,
  href,
  tone = "default",
  size = "md",
  arrow = true,
  className,
  ...rest
}: FlowButtonProps) {
  const classes = cn(BASE, TONES[tone].root, SIZES[size], className);

  const content = (
    <>
      <span
        className={cn(
          "relative z-[2] transition-transform duration-[600ms] ease-out",
          arrow && "-translate-x-2.5 group-hover:translate-x-2.5",
        )}
      >
        {children}
      </span>

      {arrow ? (
        <ArrowRight
          aria-hidden
          className={cn(
            ARROW,
            TONES[tone].arrow,
            "left-[-30%] group-hover:left-4",
          )}
        />
      ) : null}

      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-1/2 left-1/2 z-0 aspect-square w-[150%] min-w-[220px] -translate-x-1/2 -translate-y-1/2 scale-0 rounded-full opacity-0 transition-[transform,opacity] duration-[600ms] ease-[cubic-bezier(0.19,1,0.22,1)] group-hover:scale-100 group-hover:opacity-100",
          TONES[tone].disc,
        )}
      />

      {arrow ? (
        <ArrowRight
          aria-hidden
          className={cn(
            ARROW,
            TONES[tone].arrow,
            "right-4 group-hover:right-[-30%]",
          )}
        />
      ) : null}
    </>
  );

  if (href) {
    return (
      <Link href={href} className={classes} {...linkSafeProps(rest)}>
        {content}
      </Link>
    );
  }

  return (
    <button type="button" className={classes} {...rest}>
      {content}
    </button>
  );
}
