"use client";

import React, { useState } from "react";
import { useMapStore } from "../../store/mapStore";
import { useAuthStore } from "../../store/authStore";
import { X, Flame, Check, Ban, Calendar, MapPin } from "lucide-react";
import { api } from "../../lib/api";

const BACKEND_URL = "http://localhost:8000";

export default function DetailsPanel() {
  const {
    selectedReport,
    selectedHotspot,
    reports,
    setSelectedReport,
    setSelectedHotspot,
    setReports,
    setHotspots,
  } = useMapStore();
  const { user } = useAuthStore();
  const [moderating, setModerating] = useState(false);

  const handleClose = () => {
    setSelectedReport(null);
    setSelectedHotspot(null);
  };

  const handleModerate = async (action: "verify" | "reject") => {
    if (!selectedReport) return;
    setModerating(true);
    try {
      await api.admin.moderateReport(selectedReport.id, action);
      
      setReports(
        reports.map((r) =>
          r.id === selectedReport.id
            ? { ...r, status: action === "verify" ? "Verified" : "Rejected" }
            : r
        )
      );

      const freshHotspots = await api.hotspots.list();
      setHotspots(freshHotspots);
      setSelectedReport(null);
    } catch (err) {
      console.error("Moderation failed:", err);
      alert("Failed to moderate report: " + err);
    } finally {
      setModerating(false);
    }
  };

  const getRiskColor = (score: number) => {
    if (score >= 70) return "text-rose-400 bg-rose-500/10 border-rose-500/20";
    if (score >= 45) return "text-orange-400 bg-orange-500/10 border-orange-500/20";
    return "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Verified":
        return "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
      case "Rejected":
        return "text-rose-400 bg-rose-500/10 border-rose-500/20";
      case "Duplicate":
        return "text-slate-400 bg-slate-800 border-slate-700";
      default:
        return "text-yellow-400 bg-yellow-500/10 border-yellow-500/20";
    }
  };

  // Branch 1: Hotspot cluster details view
  if (selectedHotspot) {
    return (
      <div className="absolute top-4 right-4 w-96 bg-slate-950/90 backdrop-blur-md border border-slate-800 rounded-3xl shadow-2xl z-[1000] max-h-[calc(100vh-2rem)] overflow-y-auto flex flex-col transition-all">
        {/* Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-widest">
            Hotspot Intelligence
          </span>
          <button
            onClick={handleClose}
            className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-200 transition"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div>
            <h3 className="text-lg font-black text-slate-100 leading-tight">
              {selectedHotspot.title}
            </h3>
            <p className="text-slate-400 text-xs mt-1.5 leading-relaxed">
              {selectedHotspot.description}
            </p>
          </div>

          {/* Stats Box */}
          <div className="grid grid-cols-2 gap-3">
            <div className={`p-4 border rounded-2xl ${getRiskColor(selectedHotspot.risk_score)}`}>
              <div className="text-[10px] uppercase font-bold tracking-wider opacity-60">
                AI Risk Score
              </div>
              <div className="text-2xl font-black mt-1">{selectedHotspot.risk_score}%</div>
            </div>
            
            <div className="p-4 border border-slate-800 bg-slate-900 rounded-2xl text-slate-300">
              <div className="text-[10px] uppercase font-bold tracking-wider text-slate-500">
                Sources Grouped
              </div>
              <div className="text-2xl font-black mt-1">{selectedHotspot.report_count}</div>
            </div>
          </div>

          {/* Core metadata */}
          <div className="space-y-3.5 bg-slate-900/50 border border-slate-800/40 p-4.5 rounded-2xl text-xs">
            <div className="flex justify-between items-center">
              <span className="text-slate-500 font-semibold">Primary Category</span>
              <span className="font-bold text-slate-300 uppercase tracking-wider text-[10px] bg-slate-800 px-2 py-0.5 rounded">
                {selectedHotspot.category}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500 font-semibold">Average Severity</span>
              <span className="font-bold text-slate-300">
                {selectedHotspot.severity_score} / 5.0
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500 font-semibold">Spread Radius</span>
              <span className="font-bold text-slate-300">
                {selectedHotspot.radius_meters.toFixed(0)} meters
              </span>
            </div>
          </div>

          {/* List of clustered report pins */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-400">Emission Incidents in Cluster</h4>
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {reports
                .filter((r) => r.hotspot_id === selectedHotspot.id)
                .map((r) => (
                  <div
                    key={r.id}
                    onClick={() => setSelectedReport(r)}
                    className="p-3 bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-xl cursor-pointer transition flex items-start justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-200 line-clamp-1">{r.title}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        {new Date(r.created_at).toLocaleDateString()}
                      </div>
                    </div>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 bg-slate-950 text-orange-400 rounded">
                      Sev {r.severity}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Branch 2: Single incident report details view
  if (selectedReport) {
    return (
      <div className="absolute top-4 right-4 w-96 bg-slate-950/90 backdrop-blur-md border border-slate-800 rounded-3xl shadow-2xl z-[1000] max-h-[calc(100vh-2rem)] overflow-y-auto flex flex-col transition-all">
        {/* Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-widest">
            Report Details
          </span>
          <button
            onClick={handleClose}
            className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-200 transition"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div>
            <div className="flex items-center gap-2">
              <span className={`text-[9px] font-bold px-2 py-0.5 rounded border uppercase tracking-wider ${getStatusColor(selectedReport.status)}`}>
                {selectedReport.status}
              </span>
              <span className="text-[9px] font-bold px-2 py-0.5 bg-slate-900 border border-slate-800 text-slate-400 rounded uppercase tracking-wider">
                {selectedReport.category}
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-100 mt-3 leading-snug">
              {selectedReport.title}
            </h3>
            <p className="text-slate-400 text-xs mt-2 leading-relaxed">
              {selectedReport.description}
            </p>
          </div>

          {/* Details list */}
          <div className="space-y-3 text-xs border-t border-slate-900 pt-4">
            <div className="flex items-center gap-2 text-slate-400">
              <Calendar className="w-4 h-4 text-slate-500" />
              <span>Reported: {new Date(selectedReport.created_at).toLocaleString()}</span>
            </div>
            <div className="flex items-center gap-2 text-slate-400">
              <MapPin className="w-4 h-4 text-slate-500" />
              <span className="font-mono">
                {selectedReport.latitude.toFixed(5)}, {selectedReport.longitude.toFixed(5)}
              </span>
            </div>
            <div className="flex items-center gap-2 text-slate-400">
              <Flame className="w-4 h-4 text-slate-500" />
              <span>Visual Severity Score: <strong className="text-slate-200">{selectedReport.severity} / 5</strong></span>
            </div>
          </div>

          {/* Media preview */}
          {selectedReport.media_url && (
            <div className="space-y-1.5 border-t border-slate-900 pt-4">
              <span className="text-xs font-semibold text-slate-400 block mb-1">Attached Evidence</span>
              <div className="relative aspect-video w-full rounded-2xl overflow-hidden border border-slate-800 bg-slate-900">
                <img
                  src={
                    selectedReport.media_url.startsWith("http")
                      ? selectedReport.media_url
                      : `${BACKEND_URL}${selectedReport.media_url}`
                  }
                  alt="Evidence"
                  className="object-cover w-full h-full"
                />
              </div>
            </div>
          )}

          {/* Moderate Actions (RBAC guarded) */}
          {selectedReport.status === "Pending" && user && ["Admin", "Moderator"].includes(user.role) && (
            <div className="border-t border-slate-900 pt-4.5 space-y-2">
              <span className="text-[10px] uppercase tracking-wider font-bold text-slate-500 block mb-2">
                Moderation Dashboard
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => handleModerate("verify")}
                  disabled={moderating}
                  className="flex-1 py-2.5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-500/10 transition"
                >
                  <Check className="w-3.5 h-3.5 font-bold" />
                  Verify Source
                </button>
                <button
                  onClick={() => handleModerate("reject")}
                  disabled={moderating}
                  className="flex-1 py-2.5 bg-rose-500 hover:bg-rose-400 disabled:opacity-50 text-slate-950 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-lg shadow-rose-500/10 transition"
                >
                  <Ban className="w-3.5 h-3.5 font-bold" />
                  Spam / Reject
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Fallback: nothing selected
  return null;
}
