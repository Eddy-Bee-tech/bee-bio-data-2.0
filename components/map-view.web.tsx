import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Text, View, type ViewStyle } from "react-native";

import { Brand } from "@/constants/palette";
import { getApiBaseUrl } from "@/constants/oauth";

import type { MapPoint, PointsMapProps } from "./map-view";

type GoogleMaps = any;

let loader: Promise<GoogleMaps> | null = null;

function loadGoogleMaps(): Promise<GoogleMaps> {
  const g = (globalThis as any).google?.maps;
  if (g) return Promise.resolve(g);
  if (loader) return loader;
  loader = new Promise((resolve, reject) => {
    const cb = `__beebioMapsReady_${Date.now()}`;
    (globalThis as any)[cb] = () => resolve((globalThis as any).google.maps);
    const script = document.createElement("script");
    // Loaded through our own API server (/api/maps/js), which forwards to the
    // platform Maps proxy with the correct page origin (see server/_core/mapsProxy.ts).
    const base = getApiBaseUrl();
    script.src = `${base}/api/maps/js?callback=${cb}&loading=async`;
    script.async = true;
    script.onerror = () => {
      loader = null;
      reject(new Error("โหลด Google Maps ไม่สำเร็จ"));
    };
    document.head.appendChild(script);
  });
  return loader;
}

function pinIcon(maps: GoogleMaps, label: string): any {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="34" height="42" viewBox="0 0 34 42">
    <path d="M17 41s14-15.2 14-25A14 14 0 1 0 3 16c0 9.8 14 25 14 25z" fill="#F5B700" stroke="#14213D" stroke-width="2.5"/>
    <circle cx="17" cy="16" r="7" fill="#14213D"/>
    <text x="17" y="20" font-size="10" font-weight="700" text-anchor="middle" fill="#F5B700" font-family="sans-serif">${label}</text>
  </svg>`;
  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: new maps.Size(34, 42),
    anchor: new maps.Point(17, 41),
  };
}

export function PointsMap({ points, style, onSelect }: PointsMapProps) {
  const hostRef = useRef<any>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps()
      .then((maps) => {
        if (cancelled || !hostRef.current) return;
        mapRef.current = new maps.Map(hostRef.current, {
          center: { lat: 15.87, lng: 100.99 },
          zoom: 6,
          disableDefaultUI: true,
          zoomControl: true,
          gestureHandling: "greedy",
        });
        setStatus("ready");
      })
      .catch(() => setStatus("error"));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const maps = (globalThis as any).google?.maps;
    const map = mapRef.current;
    if (!maps || !map) return;
    markersRef.current.forEach((m) => m.setMap(null));
    markersRef.current = [];
    const bounds = new maps.LatLngBounds();
    points.forEach((p: MapPoint) => {
      const marker = new maps.Marker({
        map,
        position: { lat: p.latitude, lng: p.longitude },
        title: p.title,
        icon: pinIcon(maps, String(p.count)),
      });
      marker.addListener("click", () => onSelect?.(p.id));
      markersRef.current.push(marker);
      bounds.extend(marker.getPosition());
    });
    if (points.length === 1) {
      map.setCenter(bounds.getCenter());
      map.setZoom(13);
    } else if (points.length > 1) {
      map.fitBounds(bounds, 48);
    }
  }, [points, status, onSelect]);

  return (
    <View style={[{ flex: 1, borderRadius: 20, overflow: "hidden", backgroundColor: "#E8EEDD" }, style]}>
      <View ref={hostRef} style={{ flex: 1 } as any} />
      {status !== "ready" ? (
        <View
          style={{
            position: "absolute",
            inset: 0,
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
          } as any}
        >
          {status === "loading" ? (
            <ActivityIndicator color={Brand.honeyDeep} />
          ) : (
            <Text style={{ color: Brand.slate }}>แสดงแผนที่ไม่ได้ในขณะนี้</Text>
          )}
        </View>
      ) : null}
    </View>
  );
}
