"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Alert, Badge, Button, Card, Field, Input } from "@/components/ui";
import { PHARMACY_STATUS_LABEL } from "@/lib/format";
import { errorMessage, supabase } from "@/lib/supabase";

const MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

export default function PharmacyProfilePage() {
  const { pharmacy, refresh } = useAuth();
  const [form, setForm] = useState({
    name: "",
    phone: "",
    address: "",
    lat: "",
    lng: "",
    opening_hours: "",
    delivery_fee: "",
    min_order: "",
    is_open: true,
  });
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!pharmacy) return;
    setForm({
      name: pharmacy.name,
      phone: pharmacy.phone,
      address: pharmacy.address,
      lat: pharmacy.lat?.toString() ?? "",
      lng: pharmacy.lng?.toString() ?? "",
      opening_hours: pharmacy.opening_hours ?? "",
      delivery_fee: String(pharmacy.delivery_fee),
      min_order: String(pharmacy.min_order),
      is_open: pharmacy.is_open,
    });
  }, [pharmacy]);

  if (!pharmacy) return null;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const { error } = await supabase
      .from("pharmacies")
      .update({
        name: form.name.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        lat: form.lat ? Number(form.lat) : null,
        lng: form.lng ? Number(form.lng) : null,
        opening_hours: form.opening_hours.trim() || null,
        delivery_fee: Number(form.delivery_fee) || 0,
        min_order: Number(form.min_order) || 0,
        is_open: form.is_open,
      })
      .eq("id", pharmacy!.id);
    setBusy(false);
    if (error) setMsg({ tone: "error", text: errorMessage(error) });
    else {
      setMsg({ tone: "success", text: "Ndryshimet u ruajtën." });
      refresh();
    }
  }

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-xl font-semibold">Profili i farmacisë</h1>
          <Badge className="bg-zinc-100 text-zinc-700">{PHARMACY_STATUS_LABEL[pharmacy.status]}</Badge>
        </div>
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <label className="flex items-center gap-3 rounded-lg border border-zinc-200 p-3 sm:col-span-2">
            <input
              type="checkbox"
              checked={form.is_open}
              onChange={(e) => setForm({ ...form, is_open: e.target.checked })}
              className="h-5 w-5"
            />
            <span>
              <span className="font-medium">Pranojmë porosi tani</span>
              <span className="block text-xs text-zinc-500">Çaktivizojeni kur farmacia mbyllet.</span>
            </span>
          </label>
          <Field label="Emri">
            <Input required value={form.name} onChange={set("name")} />
          </Field>
          <Field label="Telefoni">
            <Input required value={form.phone} onChange={set("phone")} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Adresa">
              <Input required value={form.address} onChange={set("address")} />
            </Field>
          </div>
          <Field label="Gjerësia (lat)">
            <Input inputMode="decimal" value={form.lat} onChange={set("lat")} />
          </Field>
          <Field label="Gjatësia (lng)">
            <Input inputMode="decimal" value={form.lng} onChange={set("lng")} />
          </Field>
          <Field label="Orari" hint="p.sh. 08:00 – 22:00">
            <Input value={form.opening_hours} onChange={set("opening_hours")} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Tarifa e dërgesës (L)">
              <Input type="number" min="0" value={form.delivery_fee} onChange={set("delivery_fee")} />
            </Field>
            <Field label="Porosia minimale (L)">
              <Input type="number" min="0" value={form.min_order} onChange={set("min_order")} />
            </Field>
          </div>
          {msg && (
            <div className="sm:col-span-2">
              <Alert tone={msg.tone}>{msg.text}</Alert>
            </div>
          )}
          <div className="sm:col-span-2">
            <Button type="submit" disabled={busy}>
              {busy ? "Duke ruajtur…" : "Ruaj ndryshimet"}
            </Button>
          </div>
        </form>
      </Card>
      <Card>
        <h2 className="font-semibold">Vendndodhja</h2>
        {pharmacy.lat && pharmacy.lng ? (
          MAPS_KEY ? (
            <iframe
              title="Harta"
              className="mt-3 h-64 w-full rounded-lg border-0"
              loading="lazy"
              src={`https://www.google.com/maps/embed/v1/place?key=${MAPS_KEY}&q=${pharmacy.lat},${pharmacy.lng}&zoom=16`}
            />
          ) : (
            <a
              className="mt-3 block text-sm text-emerald-700 underline"
              href={`https://www.google.com/maps?q=${pharmacy.lat},${pharmacy.lng}`}
              target="_blank"
              rel="noreferrer"
            >
              Shiko në Google Maps
            </a>
          )
        ) : (
          <p className="mt-2 text-sm text-zinc-600">
            Shtoni koordinatat që klientët të shohin distancën dhe korrierët ta gjejnë farmacinë. Në Google Maps,
            klikoni me të djathtën mbi farmacinë dhe kopjoni koordinatat.
          </p>
        )}
      </Card>
    </div>
  );
}
