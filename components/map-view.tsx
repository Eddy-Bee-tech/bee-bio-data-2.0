import { StyleSheet, View, type ViewStyle } from "react-native";
import MapView, { Marker } from "react-native-maps";

import { Brand } from "@/constants/palette";

export type MapPoint = {
  id: string;
  latitude: number;
  longitude: number;
  title: string;
  count: number;
};

export type PointsMapProps = {
  points: MapPoint[];
  style?: ViewStyle;
  onSelect?: (id: string) => void;
};

const THAILAND = { latitude: 15.87, longitude: 100.99, latitudeDelta: 9, longitudeDelta: 9 };

export function PointsMap({ points, style, onSelect }: PointsMapProps) {
  const region =
    points.length === 0
      ? THAILAND
      : points.length === 1
        ? {
            latitude: points[0].latitude,
            longitude: points[0].longitude,
            latitudeDelta: 0.05,
            longitudeDelta: 0.05,
          }
        : {
            latitude: points.reduce((a, p) => a + p.latitude, 0) / points.length,
            longitude: points.reduce((a, p) => a + p.longitude, 0) / points.length,
            latitudeDelta: Math.max(
              0.02,
              (Math.max(...points.map((p) => p.latitude)) - Math.min(...points.map((p) => p.latitude))) * 1.6,
            ),
            longitudeDelta: Math.max(
              0.02,
              (Math.max(...points.map((p) => p.longitude)) - Math.min(...points.map((p) => p.longitude))) * 1.6,
            ),
          };

  return (
    <View style={[styles.wrap, style]}>
      <MapView style={StyleSheet.absoluteFill} initialRegion={region}>
        {points.map((p) => (
          <Marker
            key={p.id}
            coordinate={{ latitude: p.latitude, longitude: p.longitude }}
            title={p.title}
            description={`${p.count} รายการ`}
            onPress={() => onSelect?.(p.id)}
          >
            <View style={styles.pin}>
              <View style={styles.pinDot} />
            </View>
          </Marker>
        ))}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, overflow: "hidden", borderRadius: 20 },
  pin: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Brand.honey,
    borderWidth: 3,
    borderColor: Brand.navy,
    alignItems: "center",
    justifyContent: "center",
  },
  pinDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Brand.navy },
});
