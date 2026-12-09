import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import { Empty, Loading, StatusPill, styles } from "@/components/ui";
import { ORDER_STATUS_COLOR, ORDER_STATUS_LABEL, formatDateTime, formatLek } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import type { OrderWithItems } from "@/lib/types";

export default function MyOrdersScreen() {
  const [orders, setOrders] = useState<OrderWithItems[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("orders")
      .select("*, order_items(*), pharmacies(name)")
      .order("created_at", { ascending: false })
      .limit(50);
    setOrders((data as OrderWithItems[]) ?? []);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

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
        ListEmptyComponent={<Empty title="Ende asnjë porosi" />}
        renderItem={({ item }) => (
          <Pressable
            style={styles.card}
            onPress={() => router.push({ pathname: "/(klient)/porosia/[id]", params: { id: item.id } })}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ fontWeight: "700", fontSize: 16 }}>{item.pharmacies?.name ?? "Farmacia"}</Text>
              <StatusPill label={ORDER_STATUS_LABEL[item.status]} color={ORDER_STATUS_COLOR[item.status]} />
            </View>
            <Text style={[styles.muted, { marginTop: 6 }]}>
              #{item.code} · {formatDateTime(item.created_at)} · {item.order_items.length} produkte
            </Text>
            <Text style={{ fontWeight: "600", marginTop: 4 }}>{formatLek(item.total)}</Text>
          </Pressable>
        )}
      />
    </View>
  );
}
