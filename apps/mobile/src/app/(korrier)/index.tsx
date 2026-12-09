import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, FlatList, RefreshControl, Text, View } from "react-native";
import { Button, Empty, Loading, StatusPill, styles } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { ORDER_STATUS_COLOR, ORDER_STATUS_LABEL, distanceKm, formatLek } from "@/lib/format";
import { errorMessage, supabase } from "@/lib/supabase";
import type { Order, Pharmacy } from "@/lib/types";

type AvailableOrder = Order & { pharmacies: Pick<Pharmacy, "name" | "address" | "lat" | "lng"> | null };

export default function AvailableOrdersScreen() {
  const { profile, refreshProfile } = useAuth();
  const [orders, setOrders] = useState<AvailableOrder[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [claiming, setClaiming] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("orders")
      .select("*, pharmacies(name, address, lat, lng)")
      .is("courier_id", null)
      .in("status", ["accepted", "preparing", "ready_for_pickup"])
      .order("created_at");
    setOrders((data as AvailableOrder[]) ?? []);
  }, []);

  useFocusEffect(
    useCallback(() => {
      refreshProfile();
      load();
    }, [load, refreshProfile]),
  );

  useEffect(() => {
    const ch = supabase
      .channel("courier-available")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [load]);

  async function claim(o: AvailableOrder) {
    setClaiming(o.id);
    const { error } = await supabase.rpc("claim_order", { p_order_id: o.id });
    setClaiming(null);
    if (error) {
      Alert.alert("Nuk u mor", errorMessage(error));
      load();
    } else {
      router.push("/(korrier)/aktive");
    }
  }

  if (profile && !profile.is_approved) {
    return (
      <View style={styles.screen}>
        <Empty
          title="Llogaria në pritje të aprovimit"
          subtitle="Administratori i Pharma24 do ta aktivizojë llogarinë tuaj së shpejti. Pastaj do të shihni porositë këtu."
        />
      </View>
    );
  }

  if (!orders) return <Loading />;

  return (
    <View style={styles.screen}>
      <FlatList
        data={orders}
        keyExtractor={(o) => o.id}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
        ListEmptyComponent={<Empty title="Nuk ka porosi të lira" subtitle="Porositë e reja shfaqen këtu automatikisht." />}
        renderItem={({ item }) => {
          const ph = item.pharmacies;
          const km =
            ph?.lat != null && ph?.lng != null && item.delivery_lat != null && item.delivery_lng != null
              ? distanceKm(ph.lat, ph.lng, item.delivery_lat, item.delivery_lng)
              : null;
          return (
            <View style={styles.card}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ fontWeight: "700", fontSize: 16 }}>#{item.code}</Text>
                <StatusPill label={ORDER_STATUS_LABEL[item.status]} color={ORDER_STATUS_COLOR[item.status]} />
              </View>
              <Text style={{ marginTop: 8 }}>🏥 {ph?.name} – {ph?.address}</Text>
              <Text style={{ marginTop: 4 }}>📍 {item.delivery_address}</Text>
              <Text style={[styles.muted, { marginTop: 4 }]}>
                {km != null ? `${km.toFixed(1)} km · ` : ""}Arkëto: {formatLek(item.total)} · Tarifa: {formatLek(item.delivery_fee)}
              </Text>
              <Button
                title="Merre këtë porosi"
                style={{ marginTop: 12 }}
                loading={claiming === item.id}
                onPress={() => claim(item)}
              />
            </View>
          );
        }}
      />
    </View>
  );
}
