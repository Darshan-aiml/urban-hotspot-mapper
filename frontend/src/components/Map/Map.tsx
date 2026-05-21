"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

import { useMapStore, Report, Hotspot } from "../../store/mapStore";

// Fix for default Leaflet icon paths in Next.js/Webpack
const setupLeafletIcons = () => {
  delete (L.Icon.Default.prototype as any)._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
    iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
    shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
  });
};

// Helper for category-specific custom marker icons or emoji markers
const getCategoryIcon = (category: string) => {
  const emojiMap: Record<string, string> = {
    "industrial smoke": "🏭",
    "waste burning": "🔥",
    "traffic congestion": "🚗",
    "illegal dumping": "🚯",
    "energy wastage": "💡",
    "construction dust": "🏗️",
  };
  const emoji = emojiMap[category.toLowerCase()] || "⚠️";
  
  return L.divIcon({
    html: `<div class="flex items-center justify-center w-8 h-8 rounded-full bg-slate-900 border-2 border-emerald-500 shadow-lg text-lg">${emoji}</div>`,
    className: "custom-div-icon",
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
};

export default function Map() {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  
  const {
    reports,
    hotspots,
    selectedReport,
    selectedHotspot,
    isReporting,
    reportingCoords,
    mapCenter,
    mapZoom,
    setSelectedReport,
    setSelectedHotspot,
    setReportingCoords,
    setMapCenter,
    setMapZoom,
  } = useMapStore();

  const layersRef = useRef<{
    markers: L.LayerGroup;
    hotspots: L.LayerGroup;
    tempMarker: L.Marker | null;
  }>({
    markers: L.layerGroup(),
    hotspots: L.layerGroup(),
    tempMarker: null,
  });

  // Setup Leaflet map instance on mount
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    setupLeafletIcons();

    // Initialize map
    const map = L.map(mapContainerRef.current, {
      center: mapCenter,
      zoom: mapZoom,
      zoomControl: false,
    });

    // Dark theme map layer from CartoDB
    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
      maxZoom: 20,
    }).addTo(map);

    // Position Zoom control at bottom right
    L.control.zoom({ position: "bottomright" }).addTo(map);

    // Add layer groups to map
    layersRef.current.markers.addTo(map);
    layersRef.current.hotspots.addTo(map);

    // Save map reference
    mapRef.current = map;

    // Track viewport moves
    map.on("moveend", () => {
      const center = map.getCenter();
      setMapCenter([center.lat, center.lng]);
    });

    map.on("zoomend", () => {
      setMapZoom(map.getZoom());
    });

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Update map viewport from store updates
  useEffect(() => {
    if (!mapRef.current) return;
    const currentCenter = mapRef.current.getCenter();
    const currentZoom = mapRef.current.getZoom();
    
    const latDiff = Math.abs(currentCenter.lat - mapCenter[0]);
    const lngDiff = Math.abs(currentCenter.lng - mapCenter[1]);

    if (latDiff > 0.0001 || lngDiff > 0.0001 || currentZoom !== mapZoom) {
      mapRef.current.setView(mapCenter, mapZoom, { animate: true });
    }
  }, [mapCenter, mapZoom]);

  // Handle map click events in Citizen Reporting Mode
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const onMapClick = (e: L.LeafletMouseEvent) => {
      if (isReporting) {
        const { lat, lng } = e.latlng;
        setReportingCoords([lat, lng]);
      }
    };

    map.on("click", onMapClick);
    return () => {
      map.off("click", onMapClick);
    };
  }, [isReporting, setReportingCoords]);

  // Update Temp Marker for new report location
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (layersRef.current.tempMarker) {
      layersRef.current.tempMarker.remove();
      layersRef.current.tempMarker = null;
    }

    if (isReporting && reportingCoords) {
      const newMarker = L.marker(reportingCoords, {
        icon: L.divIcon({
          html: `<div class="flex items-center justify-center w-8 h-8 rounded-full bg-emerald-500 border-2 border-white animate-bounce shadow-lg text-white font-bold">📍</div>`,
          className: "temp-div-icon",
          iconSize: [32, 32],
          iconAnchor: [16, 32],
        }),
      }).addTo(map);
      
      layersRef.current.tempMarker = newMarker;
      map.panTo(reportingCoords);
    }
  }, [reportingCoords, isReporting]);

  // Redraw Report markers and Hotspot circles when lists change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Clear existing
    layersRef.current.markers.clearLayers();
    layersRef.current.hotspots.clearLayers();

    // Render Hotspots (Circles)
    hotspots.forEach((hotspot) => {
      const risk = hotspot.risk_score;
      // High: Red, Medium: Orange, Low: Yellow
      const color = risk > 70 ? "#f43f5e" : risk > 45 ? "#f97316" : "#eab308";
      const fillColor = risk > 70 ? "#fda4af" : risk > 45 ? "#fed7aa" : "#fef08a";

      const circle = L.circle([hotspot.latitude, hotspot.longitude], {
        radius: hotspot.radius_meters,
        color: color,
        weight: 2,
        fillColor: fillColor,
        fillOpacity: 0.35,
        className: `transition-all duration-300 cursor-pointer ${
          selectedHotspot?.id === hotspot.id ? "stroke-[4px]" : ""
        }`,
      });

      circle.on("click", (e) => {
        L.DomEvent.stopPropagation(e);
        setSelectedHotspot(hotspot);
        map.panTo([hotspot.latitude, hotspot.longitude]);
      });

      circle.addTo(layersRef.current.hotspots);
    });

    // Render Reports (Pins)
    reports.forEach((report) => {
      // Don't render individual report pin if it is already grouped into an active hotspot
      if (report.hotspot_id) return;

      const marker = L.marker([report.latitude, report.longitude], {
        icon: getCategoryIcon(report.category),
      });

      marker.on("click", (e) => {
        L.DomEvent.stopPropagation(e);
        setSelectedReport(report);
        map.panTo([report.latitude, report.longitude]);
      });

      marker.addTo(layersRef.current.markers);
    });
  }, [reports, hotspots, selectedReport, selectedHotspot, setSelectedReport, setSelectedHotspot]);

  return (
    <div className="relative w-full h-full">
      <div ref={mapContainerRef} className="w-full h-full z-0" />
      {isReporting && !reportingCoords && (
        <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-slate-900/90 backdrop-blur-md border border-emerald-500/50 px-4 py-2 rounded-full shadow-2xl text-emerald-400 text-xs font-semibold flex items-center gap-2 animate-pulse pointer-events-none z-[1000]">
          <span>📍 Click on the map to mark the carbon emission location</span>
        </div>
      )}
    </div>
  );
}
