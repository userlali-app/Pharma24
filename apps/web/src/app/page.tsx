"use client";

import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { Alert, Button } from "@/components/ui";
import { isSupabaseConfigured } from "@/lib/supabase";

export default function Home() {
  const { profile } = useAuth();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-emerald-50 to-white px-4">
      <div className="max-w-xl text-center">
        <h1 className="text-4xl font-bold text-emerald-700">Pharma24</h1>
        <p className="mt-3 text-lg text-zinc-700">
          Barnat pa recetë nga farmacia juaj e preferuar, në derë brenda pak minutash. Tiranë.
        </p>
        <p className="mt-2 text-sm text-zinc-500">
          Ky është paneli për farmacitë partnere dhe administratorin. Klientët dhe korrierët përdorin aplikacionin
          mobil.
        </p>

        {!isSupabaseConfigured && (
          <div className="mt-6 text-left">
            <Alert tone="info">
              Supabase nuk është konfiguruar ende. Kopjoni <code>.env.example</code> si <code>.env.local</code> dhe
              plotësoni çelësat (shih README).
            </Alert>
          </div>
        )}

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {profile?.role === "pharmacy" && (
            <Link href="/farmacia">
              <Button>Hap panelin e farmacisë</Button>
            </Link>
          )}
          {profile?.role === "admin" && (
            <Link href="/admin">
              <Button>Hap panelin e adminit</Button>
            </Link>
          )}
          {!profile && (
            <>
              <Link href="/hyr">
                <Button>Hyr</Button>
              </Link>
              <Link href="/regjistrohu">
                <Button variant="secondary">Regjistro farmacinë tënde</Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
