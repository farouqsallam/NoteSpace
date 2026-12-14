import Link from "next/link";
import type { ReactNode } from "react";
import { BrandLogo } from "@/components/brand-logo";

type AuthCardProps = {
  title: string;
  subtitle: string;
  footerText: string;
  footerLinkText: string;
  footerHref: string;
  children: ReactNode;
};

export function AuthCard({
  title,
  subtitle,
  footerText,
  footerLinkText,
  footerHref,
  children,
}: AuthCardProps) {
  return (
    <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-sky-50 via-white to-blue-100/70 px-4 py-12">
      {/* Subtle icon-matched ambient accents (cyan, indigo, soft coral) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/3 h-80 w-80 -translate-x-1/2 rounded-full bg-cyan-200/40 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/3 -right-24 h-72 w-72 rounded-full bg-indigo-200/35 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-rose-200/25 blur-3xl"
      />

      <div className="relative z-10 w-full max-w-md">
        {/* Brand Header */}
        <div className="mb-7 flex justify-center">
          <BrandLogo size="lg" layout="vertical" />
        </div>

        {/* White Card with thin icon-palette top accent strip */}
        <div className="overflow-hidden rounded-2xl border border-blue-100/90 bg-white/95 shadow-xl shadow-blue-950/5 backdrop-blur">
          <div
            aria-hidden="true"
            className="h-1 w-full bg-[linear-gradient(90deg,#06b6d4_0%,#2563eb_45%,#6366f1_75%,#ff5d87_100%)]"
          />

          <div className="p-8">
            <div className="mb-6">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                {title}
              </h1>
              <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
            </div>

            {children}

            <p className="mt-6 text-center text-sm text-slate-500">
              {footerText}{" "}
              <Link
                href={footerHref}
                className="font-medium text-blue-600 transition-colors hover:text-indigo-600 hover:underline"
              >
                {footerLinkText}
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
