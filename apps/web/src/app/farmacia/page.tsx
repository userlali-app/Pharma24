"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Alert, Badge, Button, Card, Spinner } from "@/components/ui";
import { ORDER_STATUS_COLOR, ORDER_STATUS_LABEL, formatDateTime, formatLek } from "@/lib/format";
import { errorMessage, supabase } from "@/lib/supabase";
import type { OrderStatus, OrderWithItems } from "@/lib/types";

const ACTIVE: OrderStatus[] = ["pending", "accepted", "preparing", "ready_for_pickup", "picked_up"];

type Tab = "active" | "history";

export default function PharmacyOrdersPage() {
  const { pharmacy } = useAuth();
  const [orders, setOrders] = useState<OrderWithItems[] | null>(null);
  const [tab, setTab] = useState<Tab>("active");
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!pharmacy) return;
    const { data, error } = await supabase
      .from("orders")
      .select("*, order_items(*)")
      .eq("pharmacy_id", pharmacy.id)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) setError(errorMessage(error));
    setOrders((data as OrderWithItems[]) ?? []);
  }, [pharmacy]);

  useEffect(() => {
    load();
    if (!pharmacy) return;
    // Realtime: rifresko listën sa herë ndryshon një porosi e kësaj farmacie.
    const channel = supabase
      .channel(`pharmacy-orders-${pharmacy.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders", filter: `pharmacy_id=eq.${pharmacy.id}` },
        (payload) => {
          if (payload.eventType === "INSERT") playBeep();
          load();
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [pharmacy, load]);

  async function setStatus(order: OrderWithItems, status: OrderStatus) {
    let reason: string | null = null;
    if (status === "rejected") {
      reason = window.prompt("Arsyeja e refuzimit (do t'i shfaqet klientit):", "Produkti nuk është në dispozicion");
      if (reason === null) return;
    }
    setBusyId(order.id);
    setError(null);
    const { error } = await supabase.rpc("update_order_status", {
      p_order_id: order.id,
      p_status: status,
      p_reason: reason,
    });
    setBusyId(null);
    if (error) setError(errorMessage(error));
    else load();
  }

  const shown = useMemo(
    () => (orders ?? []).filter((o) => (tab === "active" ? ACTIVE.includes(o.status) : !ACTIVE.includes(o.status))),
    [orders, tab],
  );

  if (!pharmacy) return null;
  if (!orders) return <Spinner />;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Porositë</h1>
        <div className="flex gap-1 rounded-lg bg-zinc-200 p-1 text-sm">
          {(["active", "history"] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-md px-3 py-1 ${tab === t ? "bg-white shadow-sm" : "text-zinc-600"}`}
            >
              {t === "active" ? "Aktive" : "Historiku"}
            </button>
          ))}
        </div>
      </div>
      {error && (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      )}
      {shown.length === 0 ? (
        <Card className="py-12 text-center text-zinc-500">
          {tab === "active" ? "Nuk ka porosi aktive. Porositë e reja shfaqen këtu automatikisht." : "Asnjë porosi."}
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {shown.map((o) => (
            <Card key={o.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-mono text-sm text-zinc-500">#{o.code}</div>
                  <div className="text-xs text-zinc-500">{formatDateTime(o.created_at)}</div>
                </div>
                <Badge className={ORDER_STATUS_COLOR[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge>
              </div>
              <ul className="mt-4 divide-y divide-zinc-100 text-sm">
                {o.order_items.map((it) => (
                  <li key={it.id} className="flex justify-between py-1.5">
                    <span>
                      {it.quantity} × {it.product_name}
                    </span>
                    <span className="text-zinc-600">{formatLek(it.line_total)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 space-y-1 border-t border-zinc-100 pt-3 text-sm">
                <div className="flex justify-between text-zinc-600">
                  <span>Dërgesa</span>
                  <span>{formatLek(o.delivery_fee)}</span>
                </div>
                <div className="flex justify-between font-semibold">
                  <span>Totali (cash)</span>
                  <span>{formatLek(o.total)}</span>
                </div>
              </div>
              <div className="mt-3 rounded-lg bg-zinc-50 p-3 text-sm text-zinc-700">
                <div>📍 {o.delivery_address}</div>
                <div>📞 {o.customer_phone}</div>
                {o.notes && <div className="mt-1 italic">“{o.notes}”</div>}
                {o.rejection_reason && <div className="mt-1 text-rose-700">Arsyeja: {o.rejection_reason}</div>}
                {o.courier_id && ["accepted", "preparing", "ready_for_pickup"].includes(o.status) && (
                  <div className="mt-1 text-emerald-700">Korrieri është caktuar dhe po vjen.</div>
                )}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {o.status === "pending" && (
                  <>
                    <Button disabled={busyId === o.id} onClick={() => setStatus(o, "accepted")}>
                      Prano
                    </Button>
                    <Button variant="danger" disabled={busyId === o.id} onClick={() => setStatus(o, "rejected")}>
                      Refuzo
                    </Button>
                  </>
                )}
                {o.status === "accepted" && (
                  <Button disabled={busyId === o.id} onClick={() => setStatus(o, "preparing")}>
                    Fillo përgatitjen
                  </Button>
                )}
                {(o.status === "accepted" || o.status === "preparing") && (
                  <Button
                    variant={o.status === "accepted" ? "secondary" : "primary"}
                    disabled={busyId === o.id}
                    onClick={() => setStatus(o, "ready_for_pickup")}
                  >
                    Gati për korrierin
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

function playBeep() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    osc.frequency.value = 880;
    osc.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    // shfletuesi mund ta bllokojë audion pa ndërveprim
  }
}
