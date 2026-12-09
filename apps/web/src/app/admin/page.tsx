"use client";

import { useCallback, useEffect, useState } from "react";
import { Alert, Badge, Button, Card, Spinner } from "@/components/ui";
import { PHARMACY_STATUS_LABEL, formatDateTime, formatLek } from "@/lib/format";
import { errorMessage, supabase } from "@/lib/supabase";
import type { Pharmacy, PharmacyStatus } from "@/lib/types";

const STATUS_COLOR: Record<PharmacyStatus, string> = {
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-emerald-100 text-emerald-800",
  rejected: "bg-rose-100 text-rose-800",
  suspended: "bg-zinc-200 text-zinc-700",
};

export default function AdminPharmaciesPage() {
  const [items, setItems] = useState<Pharmacy[] | null>(null);
  const [filter, setFilter] = useState<PharmacyStatus | "all">("pending");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    let q = supabase.from("pharmacies").select("*").order("created_at", { ascending: false });
    if (filter !== "all") q = q.eq("status", filter);
    const { data, error } = await q;
    if (error) setError(errorMessage(error));
    setItems((data as Pharmacy[]) ?? []);
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  async function setStatus(p: Pharmacy, status: PharmacyStatus) {
    let rejection_reason: string | null = null;
    if (status === "rejected") {
      rejection_reason = window.prompt("Arsyeja e refuzimit:", "Licenca nuk u verifikua");
      if (rejection_reason === null) return;
    }
    const { error } = await supabase.from("pharmacies").update({ status, rejection_reason }).eq("id", p.id);
    if (error) setError(errorMessage(error));
    else load();
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Farmacitë</h1>
        <div className="flex gap-1 rounded-lg bg-zinc-200 p-1 text-sm">
          {(["pending", "approved", "rejected", "suspended", "all"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`rounded-md px-3 py-1 ${filter === s ? "bg-white shadow-sm" : "text-zinc-600"}`}
            >
              {s === "all" ? "Të gjitha" : PHARMACY_STATUS_LABEL[s]}
            </button>
          ))}
        </div>
      </div>
      {error && (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      )}
      {!items ? (
        <Spinner />
      ) : items.length === 0 ? (
        <Card className="py-12 text-center text-zinc-500">Asnjë farmaci në këtë listë.</Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((p) => (
            <Card key={p.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">{p.name}</h2>
                  <div className="text-xs text-zinc-500">Regjistruar më {formatDateTime(p.created_at)}</div>
                </div>
                <Badge className={STATUS_COLOR[p.status]}>{PHARMACY_STATUS_LABEL[p.status]}</Badge>
              </div>
              <dl className="mt-4 grid grid-cols-[auto,1fr] gap-x-4 gap-y-1 text-sm">
                <dt className="text-zinc-500">Licenca</dt>
                <dd className="font-mono">{p.license_number || "—"}</dd>
                <dt className="text-zinc-500">NIPT</dt>
                <dd className="font-mono">{p.nipt || "—"}</dd>
                <dt className="text-zinc-500">Telefoni</dt>
                <dd>{p.phone}</dd>
                <dt className="text-zinc-500">Adresa</dt>
                <dd>
                  {p.address}, {p.city}
                  {p.lat && p.lng && (
                    <a
                      className="ml-2 text-emerald-700 underline"
                      href={`https://www.google.com/maps?q=${p.lat},${p.lng}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      harta
                    </a>
                  )}
                </dd>
                <dt className="text-zinc-500">Dërgesa</dt>
                <dd>{formatLek(p.delivery_fee)}</dd>
                {p.rejection_reason && (
                  <>
                    <dt className="text-zinc-500">Arsyeja</dt>
                    <dd className="text-rose-700">{p.rejection_reason}</dd>
                  </>
                )}
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                {p.status !== "approved" && <Button onClick={() => setStatus(p, "approved")}>Aprovo</Button>}
                {p.status === "pending" && (
                  <Button variant="danger" onClick={() => setStatus(p, "rejected")}>
                    Refuzo
                  </Button>
                )}
                {p.status === "approved" && (
                  <Button variant="secondary" onClick={() => setStatus(p, "suspended")}>
                    Pezullo
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
