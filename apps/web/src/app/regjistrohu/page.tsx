"use client";

import Link from "next/link";
import { useState } from "react";
import { Alert, Button, Card, Field, Input } from "@/components/ui";
import { errorMessage, supabase } from "@/lib/supabase";

export default function RegisterPharmacyPage() {
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    pharmacy_name: "",
    license_number: "",
    nipt: "",
    phone: "",
    address: "",
    lat: "",
    lng: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<"confirm" | "ok" | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.password.length < 8) {
      setError("Fjalëkalimi duhet të ketë të paktën 8 karaktere.");
      return;
    }
    setBusy(true);
    setError(null);
    // Të dhënat e farmacisë ruhen në metadata; databaza krijon farmacinë
    // automatikisht me status "Në pritje" (trigger handle_new_user).
    const { data, error } = await supabase.auth.signUp({
      email: form.email.trim(),
      password: form.password,
      options: {
        data: {
          role: "pharmacy",
          full_name: form.full_name.trim(),
          phone: form.phone.trim(),
          pharmacy_name: form.pharmacy_name.trim(),
          license_number: form.license_number.trim(),
          nipt: form.nipt.trim(),
          address: form.address.trim(),
          lat: form.lat.trim(),
          lng: form.lng.trim(),
        },
        emailRedirectTo: typeof window !== "undefined" ? `${window.location.origin}/farmacia` : undefined,
      },
    });
    setBusy(false);
    if (error) {
      setError(errorMessage(error));
      return;
    }
    setDone(data.session ? "ok" : "confirm");
  }

  if (done) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
        <Card className="w-full max-w-md text-center">
          <h1 className="text-xl font-semibold">Faleminderit!</h1>
          <p className="mt-3 text-sm text-zinc-600">
            {done === "confirm"
              ? "Ju dërguam një email konfirmimi. Pasi ta konfirmoni, hyni në panel."
              : "Llogaria u krijua."}{" "}
            Farmacia juaj do të shfaqet te klientët pasi ta aprovojë administratori i Pharma24.
          </p>
          <Link href={done === "ok" ? "/farmacia" : "/hyr"}>
            <Button className="mt-6">{done === "ok" ? "Shko te paneli" : "Shko te hyrja"}</Button>
          </Link>
        </Card>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-10">
      <Card className="w-full max-w-2xl">
        <Link href="/" className="text-lg font-bold text-emerald-700">
          Pharma24
        </Link>
        <h1 className="mt-2 text-xl font-semibold">Regjistro farmacinë</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Pas regjistrimit, administratori verifikon licencën dhe aprovon farmacinë.
        </p>
        <form onSubmit={onSubmit} className="mt-6 space-y-6">
          <section className="grid gap-4 sm:grid-cols-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500 sm:col-span-2">Llogaria</h2>
            <Field label="Emri i plotë i përgjegjësit">
              <Input required value={form.full_name} onChange={set("full_name")} />
            </Field>
            <Field label="Email">
              <Input type="email" required value={form.email} onChange={set("email")} />
            </Field>
            <Field label="Fjalëkalimi" hint="Të paktën 8 karaktere">
              <Input type="password" required value={form.password} onChange={set("password")} />
            </Field>
          </section>
          <section className="grid gap-4 sm:grid-cols-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500 sm:col-span-2">Farmacia</h2>
            <Field label="Emri i farmacisë">
              <Input required value={form.pharmacy_name} onChange={set("pharmacy_name")} />
            </Field>
            <Field label="Nr. i licencës">
              <Input required value={form.license_number} onChange={set("license_number")} />
            </Field>
            <Field label="NIPT">
              <Input value={form.nipt} onChange={set("nipt")} />
            </Field>
            <Field label="Telefoni">
              <Input type="tel" required placeholder="06X XXX XXXX" value={form.phone} onChange={set("phone")} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Adresa" hint="Rruga, nr., lagjja – Tiranë">
                <Input required value={form.address} onChange={set("address")} />
              </Field>
            </div>
            <Field label="Gjerësia (lat)" hint="Opsionale, p.sh. 41.3275 (nga Google Maps)">
              <Input inputMode="decimal" value={form.lat} onChange={set("lat")} />
            </Field>
            <Field label="Gjatësia (lng)" hint="Opsionale, p.sh. 19.8187">
              <Input inputMode="decimal" value={form.lng} onChange={set("lng")} />
            </Field>
          </section>
          {error && <Alert>{error}</Alert>}
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? "Duke u regjistruar…" : "Regjistrohu"}
          </Button>
        </form>
      </Card>
    </main>
  );
}
