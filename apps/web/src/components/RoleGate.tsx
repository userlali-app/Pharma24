"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "./AuthProvider";
import { Button, Spinner } from "./ui";
import type { UserRole } from "@/lib/types";

// Lejon hyrjen vetëm për rolin e duhur. Mbrojtja reale e të dhënave bëhet nga RLS.
export function RoleGate({ role, children }: { role: UserRole; children: React.ReactNode }) {
  const { loading, session, profile, signOut } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !session) router.replace("/hyr");
  }, [loading, session, router]);

  if (loading || !session) return <Spinner />;

  if (profile?.role !== role) {
    return (
      <div className="mx-auto max-w-md py-24 text-center">
        <h1 className="text-xl font-semibold">Nuk keni qasje në këtë faqe</h1>
        <p className="mt-2 text-sm text-zinc-600">
          Kjo pjesë është vetëm për {role === "admin" ? "administratorët" : "farmacitë"}. Klientët dhe korrierët
          përdorin aplikacionin mobil Pharma24.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/">
            <Button variant="secondary">Kreu</Button>
          </Link>
          <Button onClick={signOut}>Dil</Button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
