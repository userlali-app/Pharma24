"use client";

import { createBrowserClient } from "@supabase/ssr";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey);

// Klienti i Supabase për shfletuesin. Siguria e të dhënave garantohet nga
// Row Level Security në databazë (shih supabase/migrations).
export const supabase = createBrowserClient(
  url ?? "https://placeholder.supabase.co",
  anonKey ?? "placeholder-anon-key",
);

export function errorMessage(err: unknown): string {
  if (err && typeof err === "object" && "message" in err) {
    const msg = String((err as { message: unknown }).message);
    if (msg.includes("Invalid login credentials")) return "Email ose fjalëkalim i gabuar.";
    if (msg.includes("Email not confirmed")) return "Konfirmoni email-in para se të hyni.";
    if (msg.includes("User already registered")) return "Ky email është i regjistruar tashmë.";
    return msg;
  }
  return "Ndodhi një gabim. Provoni përsëri.";
}
