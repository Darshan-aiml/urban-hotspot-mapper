import { create } from "zustand";

export interface Report {
  id: string;
  title: string;
  description: string;
  category: string;
  latitude: number;
  longitude: number;
  severity: number;
  status: "Pending" | "Verified" | "Rejected" | "Duplicate";
  media_url?: string;
  created_at: string;
  user_id?: string;
  hotspot_id?: string;
}

export interface Hotspot {
  id: string;
  title: string;
  description: string;
  category: string;
  latitude: number;
  longitude: number;
  radius_meters: number;
  report_count: number;
  severity_score: number;
  risk_score: number;
  status: string;
  created_at: string;
}

interface MapState {
  reports: Report[];
  hotspots: Hotspot[];
  selectedReport: Report | null;
  selectedHotspot: Hotspot | null;
  isReporting: boolean;
  reportingCoords: [number, number] | null;
  filters: {
    category: string;
    status: string;
    minSeverity: number;
  };
  mapCenter: [number, number];
  mapZoom: number;
  
  setReports: (reports: Report[]) => void;
  setHotspots: (hotspots: Hotspot[]) => void;
  setSelectedReport: (report: Report | null) => void;
  setSelectedHotspot: (hotspot: Hotspot | null) => void;
  setIsReporting: (val: boolean) => void;
  setReportingCoords: (coords: [number, number] | null) => void;
  setFilters: (filters: Partial<MapState["filters"]>) => void;
  setMapCenter: (center: [number, number]) => void;
  setMapZoom: (zoom: number) => void;
  resetMapState: () => void;
}

export const useMapStore = create<MapState>((set) => ({
  reports: [],
  hotspots: [],
  selectedReport: null,
  selectedHotspot: null,
  isReporting: false,
  reportingCoords: null,
  filters: {
    category: "",
    status: "",
    minSeverity: 0,
  },
  mapCenter: [40.7128, -74.006], // Default New York
  mapZoom: 12,

  setReports: (reports) => set({ reports }),
  setHotspots: (hotspots) => set({ hotspots }),
  setSelectedReport: (report) => set({ selectedReport: report, selectedHotspot: null }),
  setSelectedHotspot: (hotspot) => set({ selectedHotspot: hotspot, selectedReport: null }),
  setIsReporting: (val) => set({ isReporting: val, reportingCoords: val ? null : null }),
  setReportingCoords: (coords) => set({ reportingCoords: coords }),
  setFilters: (newFilters) =>
    set((state) => ({ filters: { ...state.filters, ...newFilters } })),
  setMapCenter: (mapCenter) => set({ mapCenter }),
  setMapZoom: (mapZoom) => set({ mapZoom }),
  resetMapState: () =>
    set({
      selectedReport: null,
      selectedHotspot: null,
      isReporting: false,
      reportingCoords: null,
      filters: { category: "", status: "", minSeverity: 0 },
    }),
}));
