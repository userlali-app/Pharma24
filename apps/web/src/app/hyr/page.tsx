"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Alert, Button, Card, Field, Input } from "@/components/ui";
import { errorMessage, supabase } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const { profile } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (profile?.role === "admin") router.replace("/admin");
    else if (profile?.role === "pharmacy") router.replace("/farmacia");
  }, [profile, router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setError(errorMessage(error));
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
      <Card className="w-full max-w-sm">
        <Link href="/" className="text-lg font-bold text-emerald-700">
          Pharma24
        </Link>
        <h1 className="mt-2 text-xl font-semibold">Hyr në panel</h1>
        <form onSubmit={onSubmit} className="mt-5 space-y-4">
          <Field label="Email">
            <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Fjalëkalimi">
            <Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          {error && <Alert>{error}</Alert>}
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? "Duke hyrë…" : "Hyr"}
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-zinc-600">
          Keni farmaci?{" "}
          <Link href="/regjistrohu" className="font-medium text-emerald-700 hover:underline">
            Regjistrohuni
          </Link>
        </p>
      </Card>
    </main>
  );
}
