"use client";

import React from "react";
import { useMapStore } from "../../store/mapStore";
import { useAuthStore } from "../../store/authStore";
import { Plus, Filter, RotateCcw, AlertTriangle, Activity, Sliders } from "lucide-react";

export default function MapSidebar() {
  const {
    hotspots,
    reports,
    isReporting,
    filters,
    setIsReporting,
    setFilters,
    setSelectedHotspot,
    setSelectedReport,
    resetMapState,
    setMapCenter,
    setMapZoom,
  } = useMapStore();
  const { user, setAuthModalOpen } = useAuthStore();

  const handleStartReporting = () => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    setIsReporting(!isReporting);
  };

  const handleSelectHotspot = (hotspot: any) => {
    setSelectedHotspot(hotspot);
    setMapCenter([hotspot.latitude, hotspot.longitude]);
    setMapZoom(15);
  };

  const categories = [
    { value: "", label: "All Categories" },
    { value: "waste burning", label: "🔥 Waste Burning" },
    { value: "traffic congestion", label: "🚗 Traffic Congestion" },
    { value: "industrial smoke", label: "🏭 Industrial Smoke" },
    { value: "illegal dumping", label: "🚯 Illegal Dumping" },
    { value: "energy wastage", label: "💡 Energy Wastage" },
    { value: "construction dust", label: "🏗️ Construction Dust" },
  ];

  const statuses = [
    { value: "", label: "All Statuses" },
    { value: "Pending", label: "⏳ Pending" },
    { value: "Verified", label: "✅ Verified" },
    { value: "Duplicate", label: "🗂️ Duplicate" },
  ];

  // Filtered lists for the sidebar preview
  const activeHotspots = hotspots.filter((h) => h.status === "Active");

  return (
    <div className="w-80 bg-slate-950/80 backdrop-blur-md border-r border-slate-800 p-5 flex flex-col gap-6 overflow-y-auto h-full z-10 select-none">
      {/* Citizen Action Button */}
      <button
        onClick={handleStartReporting}
        className={`w-full py-3.5 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 shadow-lg transition-all active:scale-95 ${
          isReporting
            ? "bg-rose-500 hover:bg-rose-400 text-slate-950 shadow-rose-500/10"
            : "bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/10"
        }`}
      >
        {isReporting ? (
          <>
            <RotateCcw className="w-4 h-4" />
            Cancel Report Mode
          </>
        ) : (
          <>
            <Plus className="w-4 h-4 font-black" />
            Report Emission Source
          </>
        )}
      </button>

      {/* Filter Widgets */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5" />
            Map Filters
          </span>
          <button
            onClick={resetMapState}
            className="text-[10px] text-slate-500 hover:text-emerald-400 font-bold transition flex items-center gap-1"
          >
            Reset
          </button>
        </div>

        <div className="space-y-3 bg-slate-900/40 border border-slate-900/60 p-4 rounded-2xl">
          {/* Category Filter */}
          <div className="space-y-1">
            <span className="text-[10px] font-semibold text-slate-500 uppercase">Category</span>
            <select
              value={filters.category}
              onChange={(e) => setFilters({ category: e.target.value })}
              className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500/40 rounded-xl py-2 px-3 text-xs text-slate-300 outline-none transition cursor-pointer"
            >
              {categories.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="space-y-1">
            <span className="text-[10px] font-semibold text-slate-500 uppercase">Moderation Status</span>
            <select
              value={filters.status}
              onChange={(e) => setFilters({ status: e.target.value })}
              className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500/40 rounded-xl py-2 px-3 text-xs text-slate-300 outline-none transition cursor-pointer"
            >
              {statuses.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          {/* Severity slider */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-[10px] font-semibold text-slate-500 uppercase">
              <span>Min Severity</span>
              <span className="text-emerald-400 font-bold">≥ {filters.minSeverity}</span>
            </div>
            <input
              type="range"
              min="0"
              max="5"
              value={filters.minSeverity}
              onChange={(e) => setFilters({ minSeverity: Number(e.target.value) })}
              className="w-full h-1 bg-slate-950 rounded-lg appearance-none cursor-pointer accent-emerald-500"
            />
          </div>
        </div>
      </div>

      {/* Hotspots Cluster List */}
      <div className="flex-1 flex flex-col min-h-[250px]">
        <span className="text-xs font-bold text-slate-400 mb-3 flex items-center gap-1.5">
          <Activity className="w-4 h-4 text-emerald-400" />
          Active Carbon Hotspots ({activeHotspots.length})
        </span>

        <div className="flex-1 space-y-2 overflow-y-auto pr-1">
          {activeHotspots.length === 0 ? (
            <div className="h-full border border-dashed border-slate-900 rounded-2xl flex flex-col items-center justify-center text-center p-6 text-slate-600 gap-1.5">
              <AlertTriangle className="w-8 h-8 text-slate-700" />
              <span className="text-xs font-semibold">No active hotspots</span>
              <span className="text-[10px] text-slate-700 leading-normal">
                Submit and verify reports to generate spatial clusters.
              </span>
            </div>
          ) : (
            activeHotspots.map((hotspot) => (
              <div
                key={hotspot.id}
                onClick={() => handleSelectHotspot(hotspot)}
                className="p-3 bg-slate-900 border border-slate-800/80 hover:border-slate-700 rounded-2xl cursor-pointer transition-all flex flex-col gap-1 text-xs hover:shadow-lg"
              >
                <div className="flex justify-between items-start gap-2">
                  <span className="font-bold text-slate-200 line-clamp-1">{hotspot.title}</span>
                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                    hotspot.risk_score > 70
                      ? "text-rose-400 bg-rose-500/10"
                      : hotspot.risk_score > 45
                      ? "text-orange-400 bg-orange-500/10"
                      : "text-emerald-400 bg-emerald-500/10"
                  }`}>
                    {hotspot.risk_score.toFixed(0)}% Risk
                  </span>
                </div>
                
                <p className="text-slate-500 text-[10px] line-clamp-1">{hotspot.description}</p>
                
                <div className="flex justify-between items-center text-[10px] text-slate-400 mt-1 border-t border-slate-800/50 pt-1.5">
                  <span className="uppercase text-[9px] tracking-wider text-slate-500 font-semibold">
                    {hotspot.category}
                  </span>
                  <span>{hotspot.report_count} reports</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
