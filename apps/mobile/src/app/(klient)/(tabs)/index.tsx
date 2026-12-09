import * as Location from "expo-location";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import { Empty, ErrorText, Input, Loading, styles } from "@/components/ui";
import { distanceKm, formatLek } from "@/lib/format";
import { errorMessage, supabase } from "@/lib/supabase";
import { colors } from "@/lib/theme";
import type { Pharmacy } from "@/lib/types";

export default function PharmaciesScreen() {
  const [items, setItems] = useState<Pharmacy[] | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("pharmacies").select("*").eq("status", "approved").order("name");
    if (error) setError(errorMessage(error));
    else setError(null);
    setItems((data as Pharmacy[]) ?? []);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      (async () => {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") return;
        const pos = await Location.getLastKnownPositionAsync() ?? (await Location.getCurrentPositionAsync({}));
        if (pos) setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      })().catch(() => {});
    }, [load]),
  );

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (items ?? [])
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.address.toLowerCase().includes(q))
      .map((p) => ({
        ...p,
        distance: coords && p.lat != null && p.lng != null ? distanceKm(coords.lat, coords.lng, p.lat, p.lng) : null,
      }))
      .sort((a, b) => {
        if (a.is_open !== b.is_open) return a.is_open ? -1 : 1;
        return (a.distance ?? 999) - (b.distance ?? 999);
      });
  }, [items, coords, query]);

  if (!items) return <Loading />;

  return (
    <View style={styles.screen}>
      <FlatList
        data={list}
        keyExtractor={(p) => p.id}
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
        ListHeaderComponent={
          <View>
            <Input placeholder="Kërko farmaci ose zonë…" value={query} onChangeText={setQuery} />
            <ErrorText>{error}</ErrorText>
          </View>
        }
        ListEmptyComponent={<Empty title="Asnjë farmaci" subtitle="Farmacitë partnere do të shfaqen këtu së shpejti." />}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push({ pathname: "/(klient)/farmacia/[id]", params: { id: item.id } })}
            style={({ pressed }) => [styles.card, { opacity: pressed ? 0.8 : item.is_open ? 1 : 0.55 }]}
          >
            <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
              <View
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 12,
                  backgroundColor: colors.primaryLight,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text style={{ fontSize: 26 }}>⚕️</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 17, fontWeight: "700" }}>{item.name}</Text>
                <Text style={styles.muted} numberOfLines={1}>
                  {item.address}
                </Text>
                <Text style={{ marginTop: 4, fontSize: 13, color: colors.muted }}>
                  {item.is_open ? "🟢 Hapur" : "🔴 Mbyllur"}
                  {item.distance != null && ` · ${item.distance.toFixed(1)} km`}
                  {` · Dërgesa ${formatLek(item.delivery_fee)}`}
                </Text>
              </View>
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}
