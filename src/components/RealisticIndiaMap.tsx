"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export interface RealisticPlantItem {
  i: number;
  n: string;
  t: number;
  f: string;
  s: "c" | "u";
  loc: string;
  ll: [number, number] | null; // [lon, lat]
  own?: number;
  visible: boolean;
}

export interface MapViewCommand {
  bounds?: [[number, number], [number, number]]; // [[lat0, lon0], [lat1, lon1]]
  center?: [number, number]; // [lat, lon]
  zoom?: number;
  nonce: number;
}

interface Props {
  plants: RealisticPlantItem[];
  selIdx: number | null;
  onSelect: (idx: number | null) => void;
  viewCommand: MapViewCommand;
  zoomStepNonce: { dir: 1 | -1; nonce: number } | null;
}

const DEFAULT_CENTER: [number, number] = [19.4, 76.2];
const DEFAULT_ZOOM = 5.6;

export function RealisticIndiaMap({
  plants,
  selIdx,
  onSelect,
  viewCommand,
  zoomStepNonce,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<number, L.Marker>>(new Map());
  const onSelectRef = useRef(onSelect);
  const selIdxRef = useRef(selIdx);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    selIdxRef.current = selIdx;
  }, [selIdx]);

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      zoomControl: false,
      scrollWheelZoom: false,
      attributionControl: true,
      minZoom: 4,
      maxZoom: 15,
    });

    const primaryLayer = L.tileLayer(
      "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
      {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/">CARTO</a>',
        subdomains: "abcd",
        maxZoom: 19,
      }
    ).addTo(map);

    let fallbackAdded = false;
    primaryLayer.on("tileerror", () => {
      if (fallbackAdded) return;
      fallbackAdded = true;
      map.removeLayer(primaryLayer);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      }).addTo(map);
    });

    map.on("click", () => {
      if (selIdxRef.current !== null) {
        onSelectRef.current(null);
      }
    });

    mapRef.current = map;

    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      markersRef.current.clear();
    };
  }, []);

  // Sync plant markers whenever plants or selIdx changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Clear old markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current.clear();

    plants.forEach((p) => {
      if (!p.ll || !p.visible) return;
      const [lon, lat] = p.ll;
      const isSel = selIdx === p.i;
      const size = Math.round(14 + Math.min(14, Math.sqrt(p.t) * 2.1));
      const iconSize = size + 12;

      const icon = L.divIcon({
        className: "pmLeafletPinWrap",
        iconSize: [iconSize, iconSize],
        iconAnchor: [iconSize / 2, iconSize / 2],
        html: `<span class="pmLeafletPin ${p.s}${p.own ? " own" : ""}${
          isSel ? " sel" : ""
        }" style="width:${size}px;height:${size}px"><i></i></span>`,
      });

      const marker = L.marker([lat, lon], {
        icon,
        zIndexOffset: isSel ? 1000 : Math.round(p.t),
      });

      marker.on("click", (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectRef.current(selIdxRef.current === p.i ? null : p.i);
      });

      marker.bindTooltip(`${p.n} (${p.t} TPD)`, {
        direction: "top",
        offset: [0, -Math.round(size / 2)],
        className: "pmLeafletTip",
      });

      marker.addTo(map);
      markersRef.current.set(p.i, marker);
    });
  }, [plants, selIdx]);

  // Execute camera flyTo / fitBounds commands
  useEffect(() => {
    const map = mapRef.current;
    if (!map || viewCommand.nonce === 0) return;

    if (viewCommand.bounds) {
      map.flyToBounds(viewCommand.bounds, {
        padding: [42, 42],
        maxZoom: 9,
        duration: 0.75,
      });
    } else if (viewCommand.center) {
      map.flyTo(viewCommand.center, viewCommand.zoom ?? DEFAULT_ZOOM, {
        duration: 0.75,
      });
    }
  }, [viewCommand]);

  // Handle + / - zoom buttons
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !zoomStepNonce) return;
    if (zoomStepNonce.dir > 0) map.zoomIn();
    else map.zoomOut();
  }, [zoomStepNonce]);

  return <div ref={containerRef} className="pmLeafletCanvas" />;
}
