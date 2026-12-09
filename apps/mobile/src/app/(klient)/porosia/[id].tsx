import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, Linking, ScrollView, Text, View } from "react-native";
import { TrackingMap, type MapPoint } from "@/components/TrackingMap";
import { Button, Card, ErrorText, Loading, StatusPill, styles } from "@/components/ui";
import { ORDER_STATUS_COLOR, ORDER_STATUS_LABEL, formatDateTime, formatLek } from "@/lib/format";
import { errorMessage, supabase } from "@/lib/supabase";
import { colors } from "@/lib/theme";
import type { OrderStatus, OrderWithItems, Pharmacy, Profile } from "@/lib/types";

type FullOrder = OrderWithItems & { pharmacies: Pick<Pharmacy, "name" | "phone" | "lat" | "lng" | "address"> | null };

const STEPS: { status: OrderStatus; label: string }[] = [
  { status: "pending", label: "Porosia u dërgua" },
  { status: "accepted", label: "Farmacia e pranoi" },
  { status: "ready_for_pickup", label: "Gati për dërgim" },
  { status: "picked_up", label: "Korrieri është në rrugë" },
  { status: "delivered", label: "U dorëzua" },
];
const ORDER_INDEX: Record<OrderStatus, number> = {
  pending: 0,
  accepted: 1,
  preparing: 1,
  ready_for_pickup: 2,
  picked_up: 3,
  delivered: 4,
  cancelled: -1,
  rejected: -1,
};

export default function OrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [order, setOrder] = useState<FullOrder | null>(null);
  const [courier, setCourier] = useState<MapPoint | null>(null);
  const [courierProfile, setCourierProfile] = useState<Pick<Profile, "full_name" | "phone"> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("orders")
      .select("*, order_items(*), pharmacies(name, phone, lat, lng, address)")
      .eq("id", id)
      .single();
    if (error) setError(errorMessage(error));
    setOrder(data as FullOrder);
  }, [id]);

  // Realtime: statusi i porosisë
  useEffect(() => {
    load();
    const ch = supabase
      .channel(`order-${id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders", filter: `id=eq.${id}` }, () =>
        load(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [id, load]);

  // Realtime: vendndodhja e korrierit
  const courierId = order?.courier_id;
  useEffect(() => {
    if (!courierId) return;
    supabase
      .from("profiles")
      .select("full_name, phone")
      .eq("id", courierId)
      .maybeSingle()
      .then(({ data }) => setCourierProfile(data));
    supabase
      .from("courier_locations")
      .select("lat, lng")
      .eq("courier_id", courierId)
      .maybeSingle()
      .then(({ data }) => data && setCourier({ latitude: data.lat, longitude: data.lng }));
    const ch = supabase
      .channel(`courier-${courierId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "courier_locations", filter: `courier_id=eq.${courierId}` },
        (payload) => {
          const row = payload.new as { lat?: number; lng?: number };
          if (row.lat != null && row.lng != null) setCourier({ latitude: row.lat, longitude: row.lng });
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [courierId]);

  function cancel() {
    Alert.alert("Anulo porosinë?", "Porosia do të anulohet.", [
      { text: "Jo", style: "cancel" },
      {
        text: "Po, anuloje",
        style: "destructive",
        onPress: async () => {
          const { error } = await supabase.rpc("update_order_status", { p_order_id: id, p_status: "cancelled" });
          if (error) setError(errorMessage(error));
          else load();
        },
      },
    ]);
  }

  if (!order) return error ? <ErrorText>{error}</ErrorText> : <Loading />;

  const step = ORDER_INDEX[order.status];
  const ph = order.pharmacies;
  const showCourier = order.status === "picked_up" || order.status === "ready_for_pickup";

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ padding: 16, gap: 16 }}>
      <Card>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={{ fontWeight: "700", fontSize: 18 }}>#{order.code}</Text>
          <StatusPill label={ORDER_STATUS_LABEL[order.status]} color={ORDER_STATUS_COLOR[order.status]} />
        </View>
        <Text style={[styles.muted, { marginTop: 4 }]}>
          {ph?.name} · {formatDateTime(order.created_at)}
        </Text>

        {step >= 0 ? (
          <View style={{ marginTop: 16, gap: 10 }}>
            {STEPS.map((s, i) => (
              <View key={s.status} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: 9,
                    backgroundColor: i <= step ? colors.primary : colors.border,
                  }}
                />
                <Text style={{ color: i <= step ? colors.text : colors.muted, fontWeight: i === step ? "700" : "400" }}>
                  {s.label}
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={{ marginTop: 12, color: colors.danger }}>
            {order.status === "rejected"
              ? `Farmacia e refuzoi porosinë${order.rejection_reason ? `: ${order.rejection_reason}` : "."}`
              : "Porosia u anulua."}
          </Text>
        )}
      </Card>

      {showCourier && (
        <Card style={{ padding: 0, overflow: "hidden" }}>
          <TrackingMap
            pharmacy={ph?.lat != null && ph?.lng != null ? { latitude: ph.lat, longitude: ph.lng } : null}
            destination={
              order.delivery_lat != null && order.delivery_lng != null
                ? { latitude: order.delivery_lat, longitude: order.delivery_lng }
                : null
            }
            courier={courier}
          />
          {courierProfile && (
            <View style={{ padding: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text>🛵 {courierProfile.full_name ?? "Korrieri"}</Text>
              {courierProfile.phone && (
                <Button
                  title="Telefono"
                  variant="secondary"
                  style={{ minHeight: 36 }}
                  onPress={() => Linking.openURL(`tel:${courierProfile.phone}`)}
                />
              )}
            </View>
          )}
        </Card>
      )}

      <Card>
        {order.order_items.map((it) => (
          <View key={it.id} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 }}>
            <Text style={{ flex: 1 }}>
              {it.quantity} × {it.product_name}
            </Text>
            <Text>{formatLek(it.line_total)}</Text>
          </View>
        ))}
        <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 8 }} />
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text style={styles.muted}>Dërgesa</Text>
          <Text style={styles.muted}>{formatLek(order.delivery_fee)}</Text>
        </View>
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 4 }}>
          <Text style={{ fontWeight: "700" }}>Totali (cash)</Text>
          <Text style={{ fontWeight: "700" }}>{formatLek(order.total)}</Text>
        </View>
        <Text style={[styles.muted, { marginTop: 10 }]}>📍 {order.delivery_address}</Text>
      </Card>

      <ErrorText>{error}</ErrorText>
      {ph?.phone && (
        <Button title="Telefono farmacinë" variant="secondary" onPress={() => Linking.openURL(`tel:${ph.phone}`)} />
      )}
      {order.status === "pending" && <Button title="Anulo porosinë" variant="danger" onPress={cancel} />}
    </ScrollView>
  );
}
