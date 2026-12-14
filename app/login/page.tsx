import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth/auth-card";
import { LoginForm } from "@/components/auth/login-form";
import { createClient } from "@/lib/supabase/server";

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/");
  }

  const params = await searchParams;
  const initialError =
    params.error === "confirmation_failed"
      ? "Email confirmation link was invalid or expired. Please try again."
      : undefined;

  return <LoginForm initialError={initialError} />;
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to access your NoteSpace workspaces and notes."
      footerText="Don't have an account?"
      footerLinkText="Create one"
      footerHref="/signup"
    >
      <Suspense
        fallback={
          <div className="space-y-4">
            <div className="h-10 animate-pulse rounded-xl bg-blue-50" />
            <div className="h-10 animate-pulse rounded-xl bg-blue-50" />
            <div className="h-10 animate-pulse rounded-xl bg-blue-100" />
          </div>
        }
      >
        <LoginContent searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}
