"use client";

import { useCallback, useEffect, useState } from "react";
import { Alert, Badge, Button, Card, Spinner } from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import { errorMessage, supabase } from "@/lib/supabase";
import type { Profile } from "@/lib/types";

export default function AdminCouriersPage() {
  const [items, setItems] = useState<Profile[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("role", "courier")
      .order("is_approved")
      .order("created_at", { ascending: false });
    if (error) setError(errorMessage(error));
    setItems((data as Profile[]) ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function toggle(p: Profile) {
    const { error } = await supabase.from("profiles").update({ is_approved: !p.is_approved }).eq("id", p.id);
    if (error) setError(errorMessage(error));
    else load();
  }

  return (
    <div>
      <h1 className="mb-4 text-2xl font-semibold">Korrierët</h1>
      {error && (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      )}
      {!items ? (
        <Spinner />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50 text-left text-xs uppercase text-zinc-500">
              <tr>
                <th className="px-4 py-3">Emri</th>
                <th className="px-4 py-3">Telefoni</th>
                <th className="px-4 py-3">Regjistruar</th>
                <th className="px-4 py-3">Statusi</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {items.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-medium">{p.full_name || "—"}</td>
                  <td className="px-4 py-3">{p.phone || "—"}</td>
                  <td className="px-4 py-3 text-zinc-600">{formatDateTime(p.created_at)}</td>
                  <td className="px-4 py-3">
                    {p.is_approved ? (
                      <Badge className="bg-emerald-100 text-emerald-800">Aktiv</Badge>
                    ) : (
                      <Badge className="bg-amber-100 text-amber-800">Në pritje</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button variant={p.is_approved ? "secondary" : "primary"} onClick={() => toggle(p)}>
                      {p.is_approved ? "Çaktivizo" : "Aprovo"}
                    </Button>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-zinc-500">
                    Asnjë korrier i regjistruar ende. Korrierët regjistrohen nga aplikacioni mobil.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
