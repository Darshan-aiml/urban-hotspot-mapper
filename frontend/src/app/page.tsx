"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useAuthStore } from "../store/authStore";
import { useMapStore } from "../store/mapStore";
import { api } from "../lib/api";
import Navbar from "../components/UI/Navbar";
import MapSidebar from "../components/UI/MapSidebar";
import DetailsPanel from "../components/UI/DetailsPanel";
import AnalyticsView from "../components/UI/AnalyticsView";
import AdminView from "../components/UI/AdminView";
import ReportModal from "../components/UI/ReportModal";
import AuthModal from "../components/UI/AuthModal";

// Dynamically import Leaflet Map to prevent SSR "window is not defined" errors
const Map = dynamic(() => import("../components/Map/Map"), {
  ssr: false,
  loading: () => (
    <div className="flex-1 flex flex-col items-center justify-center bg-slate-950 text-slate-500 gap-2">
      <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
      <span>Calibrating GIS map layers...</span>
    </div>
  ),
});

export default function Home() {
  const { checkAuth, user } = useAuthStore();
  const { setReports, setHotspots, reports, hotspots } = useMapStore();
  const [activeTab, setActiveTab] = useState<"map" | "analytics" | "admin">("map");

  // Load initial data and verify sessions on mount
  useEffect(() => {
    const init = async () => {
      await checkAuth();
      try {
        const [rList, hList] = await Promise.all([
          api.reports.list(),
          api.hotspots.list(),
        ]);
        setReports(rList);
        setHotspots(hList);
      } catch (err) {
        console.error("Error loading initial map data:", err);
      }
    };
    init();

    // Request notification permission for citizen alerts
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "default") {
        Notification.requestPermission();
      }
    }
  }, []);

  // Real-time WebSocket synchronization for background Celery tasks
  useEffect(() => {
    const baseUrl = typeof window !== "undefined"
      ? (process.env.NEXT_PUBLIC_API_URL || `${window.location.protocol}//${window.location.host}/api/v1`)
      : "http://localhost:8000/api/v1";
    const wsUrl = process.env.NEXT_PUBLIC_WS_URL || (baseUrl.replace("http://", "ws://").replace("https://", "wss://") + "/ws");
    let socket: WebSocket | null = null;
    let reconnectTimeout: any = null;

    const connectWS = () => {
      socket = new WebSocket(wsUrl);

      socket.onopen = () => {
        console.log("Carbon Mapper real-time pipeline established.");
      };

      socket.onmessage = async (event) => {
        try {
          const data = JSON.parse(event.data);
          console.log("WebSocket event payload received:", data);

          if (data.type === "MAP_UPDATED") {
            // Trigger background hot reloads
            const [freshReports, freshHotspots] = await Promise.all([
              api.reports.list(),
              api.hotspots.list(),
            ]);
            setReports(freshReports);
            setHotspots(freshHotspots);

            // Web Notification alert
            if ("Notification" in window && Notification.permission === "granted") {
              new Notification("GIS Map Sync Completed", {
                body: "DBSCAN clustering recalculation is complete. The active carbon hotspots have been synchronized.",
                icon: "/favicon.ico",
              });
            }
          }
        } catch (err) {
          console.error("Error parsing WebSocket packet:", err);
        }
      };

      socket.onclose = () => {
        console.warn("WebSocket disconnected. Reconnecting in 5 seconds...");
        reconnectTimeout = setTimeout(connectWS, 5000);
      };

      socket.onerror = (err) => {
        console.error("WebSocket socket error:", err);
        socket?.close();
      };
    };

    connectWS();

    return () => {
      if (socket) {
        socket.onclose = null;
        socket.close();
      }
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
    };
  }, [setReports, setHotspots]);

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-slate-950 font-sans select-none antialiased">
      {/* Central Header Navigation */}
      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Primary Dashboard Container */}
      <div className="flex-1 flex overflow-hidden relative">
        {activeTab === "map" && (
          <>
            {/* GIS Filters and List control panel */}
            <MapSidebar />

            {/* High-perf leaflet GIS map viewport */}
            <div className="flex-1 relative h-full">
              <Map />
            </div>

            {/* Collapsible drawer details panel for active selections */}
            <DetailsPanel />
          </>
        )}

        {activeTab === "analytics" && <AnalyticsView />}

        {activeTab === "admin" && <AdminView />}
      </div>

      {/* Floating modals for Citizen report inputs and User authentication */}
      <ReportModal />
      <AuthModal />
    </div>
  );
}
