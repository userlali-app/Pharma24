"use client";

import { useCallback, useEffect, useState } from "react";
import { Alert, Badge, Card, Spinner } from "@/components/ui";
import { ORDER_STATUS_COLOR, ORDER_STATUS_LABEL, formatDateTime, formatLek } from "@/lib/format";
import { errorMessage, supabase } from "@/lib/supabase";
import type { OrderWithItems } from "@/lib/types";

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<OrderWithItems[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("orders")
      .select("*, order_items(*), pharmacies(name)")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) setError(errorMessage(error));
    setOrders((data as OrderWithItems[]) ?? []);
  }, []);

  useEffect(() => {
    load();
    const channel = supabase
      .channel("admin-orders")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [load]);

  const today = new Date().toDateString();
  const todays = (orders ?? []).filter((o) => new Date(o.created_at).toDateString() === today);
  const delivered = todays.filter((o) => o.status === "delivered");

  return (
    <div>
      <h1 className="mb-4 text-2xl font-semibold">Porositë</h1>
      {error && (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      )}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card>
          <div className="text-sm text-zinc-500">Porosi sot</div>
          <div className="text-2xl font-semibold">{todays.length}</div>
        </Card>
        <Card>
          <div className="text-sm text-zinc-500">Të dorëzuara sot</div>
          <div className="text-2xl font-semibold">{delivered.length}</div>
        </Card>
        <Card>
          <div className="text-sm text-zinc-500">Vlera e dorëzuar sot</div>
          <div className="text-2xl font-semibold">{formatLek(delivered.reduce((s, o) => s + Number(o.total), 0))}</div>
        </Card>
      </div>
      {!orders ? (
        <Spinner />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50 text-left text-xs uppercase text-zinc-500">
              <tr>
                <th className="px-4 py-3">Kodi</th>
                <th className="px-4 py-3">Data</th>
                <th className="px-4 py-3">Farmacia</th>
                <th className="px-4 py-3">Adresa</th>
                <th className="px-4 py-3 text-right">Totali</th>
                <th className="px-4 py-3">Statusi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="px-4 py-3 font-mono">#{o.code}</td>
                  <td className="px-4 py-3 text-zinc-600">{formatDateTime(o.created_at)}</td>
                  <td className="px-4 py-3">{o.pharmacies?.name ?? "—"}</td>
                  <td className="px-4 py-3 text-zinc-600">{o.delivery_address}</td>
                  <td className="px-4 py-3 text-right">{formatLek(o.total)}</td>
                  <td className="px-4 py-3">
                    <Badge className={ORDER_STATUS_COLOR[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge>
                  </td>
                </tr>
              ))}
              {orders.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-zinc-500">
                    Asnjë porosi ende.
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
