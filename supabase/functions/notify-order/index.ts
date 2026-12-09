// Supabase Edge Function: dërgon njoftime push kur ndryshon një porosi.
// Thirret nga një "Database Webhook" mbi tabelën public.orders (INSERT, UPDATE).
// Njoftimet dërgohen përmes Expo Push API, i cili në Android përdor FCM.
//
// Sekretet (Supabase Dashboard -> Edge Functions -> Secrets):
//   WEBHOOK_SECRET  – i njëjti tekst që vendosni si header "x-webhook-secret" te webhook-u
// SUPABASE_URL dhe SUPABASE_SERVICE_ROLE_KEY ofrohen automatikisht nga Supabase.

import { createClient } from "npm:@supabase/supabase-js@2";

type OrderStatus =
  | "pending"
  | "accepted"
  | "preparing"
  | "ready_for_pickup"
  | "picked_up"
  | "delivered"
  | "cancelled"
  | "rejected";

interface OrderRow {
  id: string;
  code: string;
  customer_id: string;
  pharmacy_id: string;
  courier_id: string | null;
  status: OrderStatus;
  total: number;
}

interface WebhookPayload {
  type: "INSERT" | "UPDATE" | "DELETE";
  table: string;
  record: OrderRow | null;
  old_record: OrderRow | null;
}

const CUSTOMER_MESSAGES: Partial<Record<OrderStatus, string>> = {
  accepted: "Farmacia e pranoi porosinë tuaj.",
  ready_for_pickup: "Porosia juaj është gati dhe po pret korrierin.",
  picked_up: "Korrieri e mori porosinë dhe është në rrugë.",
  delivered: "Porosia u dorëzua. Faleminderit që zgjodhët Pharma24!",
  rejected: "Na vjen keq, farmacia nuk mundi ta pranojë porosinë.",
};

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function tokensFor(filter: { ids?: string[]; approvedCouriers?: boolean }): Promise<string[]> {
  let q = supabase.from("profiles").select("push_token").not("push_token", "is", null);
  if (filter.ids) q = q.in("id", filter.ids);
  if (filter.approvedCouriers) q = q.eq("role", "courier").eq("is_approved", true);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []).map((r) => r.push_token as string);
}

async function sendPush(tokens: string[], title: string, body: string, data: Record<string, unknown>) {
  if (tokens.length === 0) return;
  const messages = tokens.map((to) => ({ to, title, body, data, sound: "default", channelId: "orders" }));
  // Expo pranon deri në 100 mesazhe për kërkesë.
  for (let i = 0; i < messages.length; i += 100) {
    const res = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(messages.slice(i, i + 100)),
    });
    if (!res.ok) console.error("Expo push dështoi", res.status, await res.text());
  }
}

Deno.serve(async (req) => {
  const secret = Deno.env.get("WEBHOOK_SECRET");
  if (secret && req.headers.get("x-webhook-secret") !== secret) {
    return new Response("Unauthorized", { status: 401 });
  }

  const payload = (await req.json()) as WebhookPayload;
  const order = payload.record;
  const old = payload.old_record;
  if (payload.table !== "orders" || !order) return new Response("ignored");

  const statusChanged = payload.type === "INSERT" || old?.status !== order.status;
  const data = { orderId: order.id };

  try {
    if (statusChanged && payload.type === "UPDATE") {
      const msg = CUSTOMER_MESSAGES[order.status];
      if (msg) await sendPush(await tokensFor({ ids: [order.customer_id] }), `Porosia #${order.code}`, msg, data);
    }

    // Porosi e re e lirë për korrierët: farmacia sapo e pranoi dhe s'ka korrier.
    if (statusChanged && order.status === "accepted" && !order.courier_id) {
      await sendPush(
        await tokensFor({ approvedCouriers: true }),
        "Porosi e re për dërgim",
        `Porosia #${order.code} është e lirë. Merreni në aplikacion.`,
        data,
      );
    }

    // Korrieri i caktuar njoftohet kur porosia është gati.
    if (statusChanged && order.status === "ready_for_pickup" && order.courier_id) {
      await sendPush(
        await tokensFor({ ids: [order.courier_id] }),
        `Porosia #${order.code} është gati`,
        "Kaloni në farmaci për ta marrë.",
        data,
      );
    }
  } catch (e) {
    console.error(e);
    return new Response("error", { status: 500 });
  }

  return new Response("ok");
});
