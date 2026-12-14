import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json(
      {
        ok: false,
        error: "Missing Supabase environment variables in .env.local",
      },
      { status: 500 }
    );
  }

  try {
    // 1. Verify our Next.js server client initializes cleanly
    const supabase = await createClient();
    const { error: sessionError } = await supabase.auth.getSession();

    // 2. Make a real request to Supabase to verify both the URL and API key
    const response = await fetch(`${supabaseUrl}/auth/v1/settings`, {
      headers: { apikey: supabaseKey },
      cache: "no-store",
    });

    if (!response.ok) {
      return NextResponse.json(
        {
          ok: false,
          status: response.status,
          error:
            "Supabase rejected the request. Double-check your URL and API key in .env.local.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      message: "Connected to Supabase!",
      sessionError: sessionError?.message ?? null,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Unknown connection error",
      },
      { status: 500 }
    );
  }
}
