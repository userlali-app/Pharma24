import { router } from "expo-router";
import { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, ErrorText, Input, styles } from "@/components/ui";
import { errorMessage, supabase } from "@/lib/supabase";
import { colors } from "@/lib/theme";

type Role = "customer" | "courier";

export default function RegisterScreen() {
  const [role, setRole] = useState<Role>("customer");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onRegister() {
    if (password.length < 8) {
      setError("Fjalëkalimi duhet të ketë të paktën 8 karaktere.");
      return;
    }
    setBusy(true);
    setError(null);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { role, full_name: fullName.trim(), phone: phone.trim() } },
    });
    setBusy(false);
    if (error) {
      setError(errorMessage(error));
      return;
    }
    if (!data.session) {
      Alert.alert("Konfirmoni email-in", "Ju dërguam një email. Pasi ta konfirmoni, hyni në aplikacion.");
      router.replace("/hyr");
    }
  }

  const RoleOption = ({ value, title, subtitle }: { value: Role; title: string; subtitle: string }) => (
    <Pressable
      onPress={() => setRole(value)}
      style={{
        flex: 1,
        padding: 14,
        borderRadius: 14,
        borderWidth: 2,
        borderColor: role === value ? colors.primary : colors.border,
        backgroundColor: role === value ? colors.primaryLight : "#fff",
      }}
    >
      <Text style={{ fontWeight: "700", fontSize: 16 }}>{title}</Text>
      <Text style={[styles.muted, { marginTop: 4, fontSize: 13 }]}>{subtitle}</Text>
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: 24 }} keyboardShouldPersistTaps="handled">
          <Text style={styles.h1}>Krijo llogari</Text>
          <View style={{ flexDirection: "row", gap: 12, marginVertical: 20 }}>
            <RoleOption value="customer" title="Klient" subtitle="Porosit nga farmacitë" />
            <RoleOption value="courier" title="Korrier" subtitle="Dërgo porosi dhe fito" />
          </View>
          {role === "courier" && (
            <Text style={[styles.muted, { marginBottom: 16 }]}>
              Llogaritë e korrierëve aktivizohen pasi i aprovon administratori i Pharma24.
            </Text>
          )}
          <Input label="Emri dhe mbiemri" value={fullName} onChangeText={setFullName} />
          <Input label="Telefoni" keyboardType="phone-pad" placeholder="06X XXX XXXX" value={phone} onChangeText={setPhone} />
          <Input label="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
          <Input label="Fjalëkalimi" secureTextEntry placeholder="Të paktën 8 karaktere" value={password} onChangeText={setPassword} />
          <ErrorText>{error}</ErrorText>
          <Button
            title="Regjistrohu"
            onPress={onRegister}
            loading={busy}
            disabled={!fullName || !phone || !email || !password}
          />
          <Button title="Kam llogari – Hyr" variant="secondary" style={{ marginTop: 12 }} onPress={() => router.back()} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
