import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { DashboardWorkbench } from "@/components/dashboard/DashboardWorkbench";
import { signOutFromApp } from "@/app/actions/auth";
import { isLocale, type Locale } from "@/lib/i18n";

const messages = {
  en: {
    signOut: "Sign out",
  },
  sw: {
    signOut: "Toka",
  },
} satisfies Record<"en" | "sw", { signOut: string }>;

export default function DashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  return (
    <Suspense fallback={<DashboardFallback />}>
      <LocalizedDashboard params={params} />
    </Suspense>
  );
}

async function LocalizedDashboard({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: routeLocale } = await params;

  if (!isLocale(routeLocale)) {
    notFound();
  }

  return (
    <Suspense
      fallback={<DashboardFallback locale={routeLocale} />}
    >
      <AuthenticatedDashboard locale={routeLocale} />
    </Suspense>
  );
}

function DashboardFallback({ locale }: { locale?: Locale }) {
  return (
    <main className="grid min-h-screen place-items-center bg-background px-5">
      <p className="text-sm text-muted-foreground" role="status">
        {locale === "sw"
          ? "Inapakia eneo lako la kazi…"
          : locale === "en"
            ? "Loading your workspace…"
            : "Loading… / Inapakia…"}
      </p>
    </main>
  );
}

async function AuthenticatedDashboard({ locale }: { locale: Locale }) {
  const session = await auth();

  if (!session?.user) {
    redirect(`/${locale}/sign-in`);
  }

  const copy = messages[locale];

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-5 px-5 py-5 sm:px-8">
          <Link aria-label="CiviBastion home" href={`/${locale}`}>
            <BrandLogo className="h-10 w-auto" />
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden max-w-64 truncate text-sm text-muted-foreground sm:block">
              {session.user.name ?? session.user.email}
            </span>
            <form action={signOutFromApp}>
              <input name="locale" type="hidden" value={locale} />
              <button
                className="min-h-10 rounded-full border border-border px-4 text-sm font-semibold transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                type="submit"
              >
                {copy.signOut}
              </button>
            </form>
          </div>
        </div>
      </header>
      <DashboardWorkbench locale={locale} />
    </main>
  );
}
