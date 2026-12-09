import { useState } from "react";
import { ScrollView, Text } from "react-native";
import { Button, Card, ErrorText, Input, styles } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { errorMessage, supabase } from "@/lib/supabase";

export function ProfileForm() {
  const { session, profile, refreshProfile, signOut } = useAuth();
  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!profile) return;
    setBusy(true);
    setMsg(null);
    setError(null);
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: fullName.trim(), phone: phone.trim() })
      .eq("id", profile.id);
    setBusy(false);
    if (error) setError(errorMessage(error));
    else {
      setMsg("U ruajt.");
      refreshProfile();
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ padding: 16, gap: 16 }}>
      <Card>
        <Text style={[styles.muted, { marginBottom: 12 }]}>{session?.user.email}</Text>
        <Input label="Emri dhe mbiemri" value={fullName} onChangeText={setFullName} />
        <Input label="Telefoni" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
        <ErrorText>{error}</ErrorText>
        {msg && <Text style={{ color: "#047857", marginBottom: 12 }}>{msg}</Text>}
        <Button title="Ruaj" onPress={save} loading={busy} />
      </Card>
      <Button title="Dil nga llogaria" variant="secondary" onPress={signOut} />
    </ScrollView>
  );
}

export default ProfileForm;
