import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { AppState, Platform } from "react-native";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase = createClient(url ?? "https://placeholder.supabase.co", anonKey ?? "placeholder-anon-key", {
  auth: {
    storage: Platform.OS === "web" && typeof window === "undefined" ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Rifresko token-in vetëm kur aplikacioni është në plan të parë.
if (Platform.OS !== "web") {
  AppState.addEventListener("change", (state) => {
    if (state === "active") supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

export function errorMessage(err: unknown): string {
  if (err && typeof err === "object" && "message" in err) {
    const msg = String((err as { message: unknown }).message);
    if (msg.includes("Invalid login credentials")) return "Email ose fjalëkalim i gabuar.";
    if (msg.includes("Email not confirmed")) return "Konfirmoni email-in para se të hyni.";
    if (msg.includes("User already registered")) return "Ky email është i regjistruar tashmë.";
    if (msg.includes("Network request failed")) return "Nuk ka lidhje me internetin.";
    return msg;
  }
  return "Ndodhi një gabim. Provoni përsëri.";
}
