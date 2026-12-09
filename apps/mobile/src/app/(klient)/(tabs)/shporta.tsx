import * as Location from "expo-location";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { QuantityStepper } from "@/components/QuantityStepper";
import { Button, Card, Empty, ErrorText, Input, styles } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useCart } from "@/lib/cart";
import { formatLek } from "@/lib/format";
import { errorMessage, supabase } from "@/lib/supabase";
import { colors } from "@/lib/theme";
import type { Order } from "@/lib/types";

export default function CartScreen() {
  const cart = useCart();
  const { profile } = useAuth();
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [notes, setNotes] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (profile?.phone && !phone) setPhone(profile.phone);
  }, [profile, phone]);

  async function useMyLocation() {
    setLocating(true);
    setError(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setError("Lejoni qasjen në vendndodhje ose shkruani adresën.");
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      const [place] = await Location.reverseGeocodeAsync(pos.coords);
      if (place && !address) {
        setAddress([place.street, place.streetNumber, place.district, place.city].filter(Boolean).join(", "));
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLocating(false);
    }
  }

  async function placeOrder() {
    if (!cart.pharmacy) return;
    setBusy(true);
    setError(null);
    const { data, error } = await supabase.rpc("place_order", {
      p_pharmacy_id: cart.pharmacy.id,
      p_items: cart.lines.map((l) => ({ product_id: l.product.id, quantity: l.quantity })),
      p_delivery_address: address,
      p_customer_phone: phone,
      p_delivery_lat: coords?.lat ?? null,
      p_delivery_lng: coords?.lng ?? null,
      p_notes: notes || null,
    });
    setBusy(false);
    if (error) {
      setError(errorMessage(error));
      return;
    }
    const order = data as Order;
    cart.clear();
    setNotes("");
    router.push({ pathname: "/(klient)/porosia/[id]", params: { id: order.id } });
  }

  if (!cart.pharmacy || cart.lines.length === 0) {
    return (
      <View style={styles.screen}>
        <Empty title="Shporta është bosh" subtitle="Zgjidhni një farmaci dhe shtoni produktet që ju duhen." />
      </View>
    );
  }

  const fee = cart.pharmacy.delivery_fee;
  const belowMin = cart.subtotal < cart.pharmacy.min_order;

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }} keyboardShouldPersistTaps="handled">
        <Card>
          <Text style={{ fontWeight: "700", fontSize: 16, marginBottom: 8 }}>{cart.pharmacy.name}</Text>
          {cart.lines.map((l) => (
            <View
              key={l.product.id}
              style={{ flexDirection: "row", alignItems: "center", paddingVertical: 8, gap: 8 }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: "500" }}>{l.product.name}</Text>
                <Text style={styles.muted}>{formatLek(Number(l.product.price) * l.quantity)}</Text>
              </View>
              <QuantityStepper
                value={l.quantity}
                max={l.product.stock}
                onChange={(v) => cart.setQuantity(l.product.id, v)}
              />
            </View>
          ))}
        </Card>

        <Card>
          <Text style={{ fontWeight: "700", fontSize: 16, marginBottom: 12 }}>Dorëzimi</Text>
          <Input label="Adresa" placeholder="Rruga, nr. pallati, shkalla, kati" value={address} onChangeText={setAddress} multiline />
          <Button
            title={coords ? "📍 Vendndodhja u shtua" : "📍 Përdor vendndodhjen time"}
            variant="secondary"
            loading={locating}
            onPress={useMyLocation}
            style={{ marginBottom: 14 }}
          />
          <Input label="Telefoni" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
          <Input label="Shënime (opsionale)" placeholder="p.sh. zilja nuk punon" value={notes} onChangeText={setNotes} />
        </Card>

        <Card>
          <Row label="Produktet" value={formatLek(cart.subtotal)} />
          <Row label="Dërgesa" value={formatLek(fee)} />
          <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 8 }} />
          <Row label="Totali" value={formatLek(cart.subtotal + fee)} bold />
          <Text style={[styles.muted, { marginTop: 8 }]}>💵 Pagesa bëhet cash në dorëzim.</Text>
          {belowMin && (
            <Text style={{ color: colors.danger, marginTop: 8 }}>
              Porosia minimale për këtë farmaci është {formatLek(cart.pharmacy.min_order)}.
            </Text>
          )}
        </Card>

        <ErrorText>{error}</ErrorText>
        <Button
          title="Konfirmo porosinë"
          onPress={placeOrder}
          loading={busy}
          disabled={!address.trim() || !phone.trim() || belowMin}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 }}>
      <Text style={{ fontWeight: bold ? "700" : "400", fontSize: bold ? 17 : 15 }}>{label}</Text>
      <Text style={{ fontWeight: bold ? "700" : "400", fontSize: bold ? 17 : 15 }}>{value}</Text>
    </View>
  );
}
