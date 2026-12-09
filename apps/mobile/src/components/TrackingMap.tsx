import { useEffect, useRef } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import MapView, { Marker, PROVIDER_GOOGLE } from "react-native-maps";
import { TIRANA_CENTER } from "@/lib/format";

export interface MapPoint {
  latitude: number;
  longitude: number;
}

// Harta me farmacinë, adresën e dorëzimit dhe (nëse ka) korrierin live.
export function TrackingMap({
  pharmacy,
  destination,
  courier,
  height = 260,
}: {
  pharmacy?: MapPoint | null;
  destination?: MapPoint | null;
  courier?: MapPoint | null;
  height?: number;
}) {
  const ref = useRef<MapView>(null);
  const points = [pharmacy, destination, courier].filter(Boolean) as MapPoint[];

  useEffect(() => {
    if (points.length > 1) {
      ref.current?.fitToCoordinates(points, {
        edgePadding: { top: 60, right: 60, bottom: 60, left: 60 },
        animated: true,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(points)]);

  if (Platform.OS === "web") {
    return (
      <View style={[styles.fallback, { height }]}>
        <Text>Harta është e disponueshme në aplikacionin mobil.</Text>
      </View>
    );
  }

  const center = points[0] ?? TIRANA_CENTER;

  return (
    <MapView
      ref={ref}
      provider={Platform.OS === "android" ? PROVIDER_GOOGLE : undefined}
      style={{ height, borderRadius: 16 }}
      initialRegion={{ ...center, latitudeDelta: 0.03, longitudeDelta: 0.03 }}
    >
      {pharmacy && <Marker coordinate={pharmacy} title="Farmacia" pinColor="green" />}
      {destination && <Marker coordinate={destination} title="Adresa e dorëzimit" pinColor="red" />}
      {courier && <Marker coordinate={courier} title="Korrieri" pinColor="blue" />}
    </MapView>
  );
}

const styles = StyleSheet.create({
  fallback: { alignItems: "center", justifyContent: "center", backgroundColor: "#e4e4e7", borderRadius: 16 },
});
