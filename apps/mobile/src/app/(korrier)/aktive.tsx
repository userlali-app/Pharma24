import * as Location from "expo-location";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, Linking, Platform, ScrollView, Text, View } from "react-native";
import { TrackingMap, type MapPoint } from "@/components/TrackingMap";
import { Button, Card, Empty, Loading, StatusPill, styles } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { ORDER_STATUS_COLOR, ORDER_STATUS_LABEL, formatLek } from "@/lib/format";
import { errorMessage, supabase } from "@/lib/supabase";
import { colors } from "@/lib/theme";
import type { OrderStatus, OrderWithItems, Pharmacy } from "@/lib/types";

type ActiveOrder = OrderWithItems & {
  pharmacies: Pick<Pharmacy, "name" | "address" | "phone" | "lat" | "lng"> | null;
};

function openNavigation(lat: number | null, lng: number | null, address: string) {
  const dest = lat != null && lng != null ? `${lat},${lng}` : encodeURIComponent(address + ", Tiranë");
  Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=driving`);
}

export default function ActiveDeliveryScreen() {
  const { session } = useAuth();
  const [order, setOrder] = useState<ActiveOrder | null | undefined>(undefined);
  const [me, setMe] = useState<MapPoint | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!session) return;
    const { data } = await supabase
      .from("orders")
      .select("*, order_items(*), pharmacies(name, address, phone, lat, lng)")
      .eq("courier_id", session.user.id)
      .in("status", ["accepted", "preparing", "ready_for_pickup", "picked_up"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    setOrder((data as ActiveOrder) ?? null);
  }, [session]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // Realtime: farmacia shënon "gati" → përditëso ekranin
  useEffect(() => {
    if (!order?.id) return;
    const ch = supabase
      .channel(`courier-order-${order.id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders", filter: `id=eq.${order.id}` }, () =>
        load(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [order?.id, load]);

  // Dërgo vendndodhjen live sa kohë ka dërgesë aktive (në plan të parë).
  const hasActive = !!order;
  useEffect(() => {
    if (!hasActive || !session || Platform.OS === "web") return;
    let sub: Location.LocationSubscription | null = null;
    let cancelled = false;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted" || cancelled) {
        if (status !== "granted") Alert.alert("Vendndodhja", "Lejoni vendndodhjen që klienti të ndjekë dërgesën.");
        return;
      }
      sub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 10000, distanceInterval: 25 },
        async (pos) => {
          const { latitude, longitude, heading } = pos.coords;
          setMe({ latitude, longitude });
          await supabase.from("courier_locations").upsert({
            courier_id: session.user.id,
            lat: latitude,
            lng: longitude,
            heading,
            updated_at: new Date().toISOString(),
          });
        },
      );
      if (cancelled) sub.remove();
    })();
    return () => {
      cancelled = true;
      sub?.remove();
    };
  }, [hasActive, session]);

  async function setStatus(status: OrderStatus) {
    if (!order) return;
    setBusy(true);
    const { error } = await supabase.rpc("update_order_status", { p_order_id: order.id, p_status: status });
    setBusy(false);
    if (error) Alert.alert("Gabim", errorMessage(error));
    load();
  }

  function confirmDelivered() {
    if (!order) return;
    Alert.alert("Konfirmo dorëzimin", `A e arkëtuat ${formatLek(order.total)} cash nga klienti?`, [
      { text: "Jo", style: "cancel" },
      { text: "Po, u dorëzua", onPress: () => setStatus("delivered") },
    ]);
  }

  if (order === undefined) return <Loading />;
  if (order === null) {
    return (
      <View style={styles.screen}>
        <Empty title="Asnjë dërgesë aktive" subtitle="Merrni një porosi nga lista e porosive të lira." />
      </View>
    );
  }

  const ph = order.pharmacies;
  const pickedUp = order.status === "picked_up";

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ padding: 16, gap: 16 }}>
      <Card style={{ padding: 0, overflow: "hidden" }}>
        <TrackingMap
          pharmacy={ph?.lat != null && ph?.lng != null ? { latitude: ph.lat, longitude: ph.lng } : null}
          destination={
            order.delivery_lat != null && order.delivery_lng != null
              ? { latitude: order.delivery_lat, longitude: order.delivery_lng }
              : null
          }
          courier={me}
        />
      </Card>

      <Card>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={{ fontWeight: "700", fontSize: 18 }}>#{order.code}</Text>
          <StatusPill label={ORDER_STATUS_LABEL[order.status]} color={ORDER_STATUS_COLOR[order.status]} />
        </View>

        <Text style={{ fontWeight: "700", marginTop: 14, color: pickedUp ? colors.muted : colors.text }}>
          1. Merr në farmaci
        </Text>
        <Text style={{ marginTop: 4 }}>🏥 {ph?.name}</Text>
        <Text style={styles.muted}>{ph?.address}</Text>
        {!pickedUp && (
          <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
            <Button
              title="Navigo"
              variant="secondary"
              style={{ flex: 1, minHeight: 40 }}
              onPress={() => openNavigation(ph?.lat ?? null, ph?.lng ?? null, ph?.address ?? "")}
            />
            {ph?.phone && (
              <Button
                title="Telefono"
                variant="secondary"
                style={{ flex: 1, minHeight: 40 }}
                onPress={() => Linking.openURL(`tel:${ph.phone}`)}
              />
            )}
          </View>
        )}

        <Text style={{ fontWeight: "700", marginTop: 18 }}>2. Dorëzo te klienti</Text>
        <Text style={{ marginTop: 4 }}>📍 {order.delivery_address}</Text>
        {order.notes && <Text style={[styles.muted, { fontStyle: "italic" }]}>“{order.notes}”</Text>}
        <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
          <Button
            title="Navigo"
            variant="secondary"
            style={{ flex: 1, minHeight: 40 }}
            onPress={() => openNavigation(order.delivery_lat, order.delivery_lng, order.delivery_address)}
          />
          <Button
            title="Telefono"
            variant="secondary"
            style={{ flex: 1, minHeight: 40 }}
            onPress={() => Linking.openURL(`tel:${order.customer_phone}`)}
          />
        </View>
      </Card>

      <Card>
        {order.order_items.map((it) => (
          <Text key={it.id} style={{ paddingVertical: 2 }}>
            {it.quantity} × {it.product_name}
          </Text>
        ))}
        <Text style={{ fontWeight: "700", fontSize: 18, marginTop: 10 }}>Arkëto cash: {formatLek(order.total)}</Text>
      </Card>

      {order.status === "ready_for_pickup" && (
        <Button title="E mora porosinë" onPress={() => setStatus("picked_up")} loading={busy} />
      )}
      {(order.status === "accepted" || order.status === "preparing") && (
        <Text style={[styles.muted, { textAlign: "center" }]}>
          Farmacia po e përgatit porosinë. Do të njoftoheni kur të jetë gati.
        </Text>
      )}
      {pickedUp && <Button title="U dorëzua dhe u pagua" onPress={confirmDelivered} loading={busy} />}
    </ScrollView>
  );
}
