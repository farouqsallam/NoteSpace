import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth/auth-card";
import { SignupForm } from "@/components/auth/signup-form";
import { createClient } from "@/lib/supabase/server";

async function SignupContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/");
  }

  return <SignupForm />;
}

export default function SignupPage() {
  return (
    <AuthCard
      title="Create your account"
      subtitle="Start organizing your notes in NoteSpace."
      footerText="Already have an account?"
      footerLinkText="Sign in"
      footerHref="/login"
    >
      <Suspense
        fallback={
          <div className="space-y-4">
            <div className="h-10 animate-pulse rounded-xl bg-blue-50" />
            <div className="h-10 animate-pulse rounded-xl bg-blue-50" />
            <div className="h-10 animate-pulse rounded-xl bg-blue-50" />
            <div className="h-10 animate-pulse rounded-xl bg-blue-100" />
          </div>
        }
      >
        <SignupContent />
      </Suspense>
    </AuthCard>
  );
}
