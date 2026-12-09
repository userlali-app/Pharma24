import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, FlatList, Image, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { QuantityStepper } from "@/components/QuantityStepper";
import { Button, Empty, ErrorText, Input, Loading, styles } from "@/components/ui";
import { useCart } from "@/lib/cart";
import { formatLek } from "@/lib/format";
import { errorMessage, supabase } from "@/lib/supabase";
import { colors } from "@/lib/theme";
import type { Category, Pharmacy, Product } from "@/lib/types";

export default function PharmacyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const cart = useCart();
  const [pharmacy, setPharmacy] = useState<Pharmacy | null>(null);
  const [products, setProducts] = useState<Product[] | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [category, setCategory] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const [ph, pr, cat] = await Promise.all([
        supabase.from("pharmacies").select("*").eq("id", id).single(),
        supabase.from("products").select("*").eq("pharmacy_id", id).eq("is_active", true).order("name"),
        supabase.from("categories").select("*").order("sort_order"),
      ]);
      if (ph.error || pr.error) setError(errorMessage(ph.error ?? pr.error));
      setPharmacy(ph.data as Pharmacy);
      setProducts((pr.data as Product[]) ?? []);
      setCategories((cat.data as Category[]) ?? []);
    })();
  }, [id]);

  const usedCategories = useMemo(
    () => categories.filter((c) => products?.some((p) => p.category_id === c.id)),
    [categories, products],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (products ?? []).filter(
      (p) =>
        (category == null || p.category_id === category) &&
        (!q || p.name.toLowerCase().includes(q) || p.brand?.toLowerCase().includes(q)),
    );
  }, [products, category, query]);

  function addToCart(p: Product) {
    if (!pharmacy) return;
    const ok = cart.add(
      { id: pharmacy.id, name: pharmacy.name, delivery_fee: Number(pharmacy.delivery_fee), min_order: Number(pharmacy.min_order) },
      p,
    );
    if (!ok) {
      Alert.alert(
        "Shportë nga një farmaci tjetër",
        `Shporta juaj ka produkte nga ${cart.pharmacy?.name}. Një porosi mund të jetë vetëm nga një farmaci. Ta boshatisim shportën?`,
        [
          { text: "Jo", style: "cancel" },
          {
            text: "Po, boshatise",
            style: "destructive",
            onPress: () => {
              cart.clear();
              setTimeout(() => addToCart(p), 0);
            },
          },
        ],
      );
    }
  }

  if (!products || !pharmacy) return error ? <ErrorText>{error}</ErrorText> : <Loading />;

  const cartHere = cart.pharmacy?.id === pharmacy.id && cart.count > 0;

  return (
    <SafeAreaView style={styles.screen} edges={["bottom"]}>
      <Stack.Screen options={{ title: pharmacy.name }} />
      <FlatList
        data={filtered}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 100 }}
        ListHeaderComponent={
          <View>
            <Text style={styles.muted}>{pharmacy.address}</Text>
            {pharmacy.opening_hours && <Text style={styles.muted}>Orari: {pharmacy.opening_hours}</Text>}
            {!pharmacy.is_open && (
              <Text style={{ color: colors.danger, marginTop: 6 }}>Farmacia është e mbyllur për momentin.</Text>
            )}
            <Input placeholder="Kërko produkt…" value={query} onChangeText={setQuery} style={{ marginTop: 12 }} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 6 }}>
              {[{ id: null as number | null, name: "Të gjitha" }, ...usedCategories].map((c) => (
                <Pressable
                  key={String(c.id)}
                  onPress={() => setCategory(c.id)}
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    borderRadius: 999,
                    backgroundColor: category === c.id ? colors.primary : "#fff",
                    borderWidth: 1,
                    borderColor: category === c.id ? colors.primary : colors.border,
                  }}
                >
                  <Text style={{ color: category === c.id ? "#fff" : colors.text, fontWeight: "500" }}>{c.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        }
        ListEmptyComponent={<Empty title="Asnjë produkt" />}
        renderItem={({ item }) => {
          const qty = cart.quantityOf(item.id);
          const out = item.stock <= 0;
          return (
            <View style={[styles.card, { flexDirection: "row", gap: 12, alignItems: "center", opacity: out ? 0.5 : 1 }]}>
              {item.image_url ? (
                <Image source={{ uri: item.image_url }} style={{ width: 64, height: 64, borderRadius: 10 }} />
              ) : (
                <View
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: 10,
                    backgroundColor: colors.primaryLight,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text style={{ fontSize: 28 }}>💊</Text>
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: "600", fontSize: 15 }}>{item.name}</Text>
                {item.brand && <Text style={[styles.muted, { fontSize: 13 }]}>{item.brand}</Text>}
                <Text style={{ fontWeight: "700", marginTop: 4 }}>{formatLek(item.price)}</Text>
                {out && <Text style={{ color: colors.danger, fontSize: 12 }}>Nuk ka stok</Text>}
              </View>
              {!out &&
                (qty > 0 ? (
                  <QuantityStepper value={qty} max={item.stock} onChange={(v) => cart.setQuantity(item.id, v)} />
                ) : (
                  <Button title="Shto" onPress={() => addToCart(item)} disabled={!pharmacy.is_open} style={{ minHeight: 38 }} />
                ))}
            </View>
          );
        }}
      />
      {cartHere && (
        <View style={{ position: "absolute", left: 16, right: 16, bottom: 24 }}>
          <Button
            title={`Shiko shportën · ${cart.count} produkte · ${formatLek(cart.subtotal)}`}
            onPress={() => router.push("/(klient)/(tabs)/shporta")}
          />
        </View>
      )}
    </SafeAreaView>
  );
}
