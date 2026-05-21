"use client";

import React, { useState } from "react";
import { useMapStore } from "../../store/mapStore";
import { useAuthStore } from "../../store/authStore";
import { X, Upload, CheckCircle } from "lucide-react";
import { api } from "../../lib/api";

export default function ReportModal() {
  const { isReporting, reportingCoords, setIsReporting, setReportingCoords, mapCenter } = useMapStore();
  const { user, setAuthModalOpen } = useAuthStore();
  
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("waste burning");
  const [severity, setSeverity] = useState(3);
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const isOpen = isReporting && reportingCoords !== null;

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setMediaFile(e.target.files[0]);
    }
  };

  const handleCancel = () => {
    setReportingCoords(null);
    setIsReporting(false);
    // Reset form
    setTitle("");
    setDescription("");
    setCategory("waste burning");
    setSeverity(3);
    setMediaFile(null);
    setSuccess(false);
    setError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setAuthModalOpen(true);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const formData = new FormData();
      formData.append("title", title);
      formData.append("description", description);
      formData.append("category", category);
      formData.append("severity", String(severity));
      formData.append("latitude", String(reportingCoords[0]));
      formData.append("longitude", String(reportingCoords[1]));

      if (mediaFile) {
        formData.append("file", mediaFile);
      }

      await api.reports.create(formData);
      setSuccess(true);
      
      // Keep open for 2s to show success state, then close
      setTimeout(() => {
        handleCancel();
      }, 2000);
    } catch (err: any) {
      setError(err.message || "Failed to submit report. Please try again.");
      setLoading(false);
    }
  };

  const categories = [
    { value: "waste burning", label: "🔥 Waste Burning" },
    { value: "traffic congestion", label: "🚗 Traffic Congestion" },
    { value: "industrial smoke", label: "🏭 Industrial Smoke" },
    { value: "illegal dumping", label: "🚯 Illegal Dumping" },
    { value: "energy wastage", label: "💡 Energy Wastage" },
    { value: "construction dust", label: "🏗️ Construction Dust" },
  ];

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-[9999] p-4">
      {/* Modal Container */}
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl relative">
        
        {/* Close Button */}
        <button
          onClick={handleCancel}
          className="absolute top-5 right-5 p-2 bg-slate-800/50 hover:bg-slate-800 border border-slate-700/50 rounded-xl text-slate-400 hover:text-slate-200 transition"
        >
          <X className="w-4 h-4" />
        </button>

        {success ? (
          <div className="p-10 flex flex-col items-center justify-center text-center">
            <CheckCircle className="w-16 h-16 text-emerald-400 animate-bounce mb-4" />
            <h3 className="text-xl font-bold text-slate-100">Report Logged Successfully</h3>
            <p className="text-sm text-slate-400 mt-2 max-w-sm">
              Your carbon emission report has been queued for verification and AI clustering. Thank you!
            </p>
          </div>
        ) : (
          <div className="p-8">
            <h2 className="text-xl font-extrabold bg-gradient-to-r from-emerald-400 to-teal-300 bg-clip-text text-transparent tracking-tight mb-1">
              File Carbon Hotspot Report
            </h2>
            <p className="text-slate-400 text-xs mb-6">
              Coordinates: <span className="text-emerald-400 font-mono">{reportingCoords[0].toFixed(5)}, {reportingCoords[1].toFixed(5)}</span>
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3.5 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs rounded-2xl text-center leading-relaxed">
                  {error}
                </div>
              )}

              {/* Title */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-400 block">Report Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Heavy black smoke from factory chimney"
                  className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-2xl py-3 px-4 text-sm text-slate-200 placeholder-slate-600 outline-none transition"
                />
              </div>

              {/* Category */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-400 block">Emission Source Type</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-2xl py-3 px-4 text-sm text-slate-200 outline-none transition cursor-pointer"
                >
                  {categories.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-400 block">Detail Description</label>
                <textarea
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Provide supporting details like duration, color of smoke, scale of burning, etc."
                  className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-2xl py-3 px-4 text-sm text-slate-200 placeholder-slate-600 outline-none transition resize-none"
                />
              </div>

              {/* Severity Rating */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-400 block">Visual Severity Score</label>
                  <span className={`text-xs font-bold ${
                    severity >= 4 ? "text-rose-400" : severity >= 3 ? "text-orange-400" : "text-emerald-400"
                  }`}>
                    {severity === 1 ? "1 (Mild)" : severity === 2 ? "2 (Moderate)" : severity === 3 ? "3 (Severe)" : severity === 4 ? "4 (Critical)" : "5 (Hazardous)"}
                  </span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="5"
                  value={severity}
                  onChange={(e) => setSeverity(Number(e.target.value))}
                  className="w-full h-1.5 bg-slate-950 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                />
                <div className="flex justify-between text-[10px] text-slate-500 px-1 font-bold">
                  <span>Mild</span>
                  <span>Moderate</span>
                  <span>Severe</span>
                  <span>Critical</span>
                  <span>Hazardous</span>
                </div>
              </div>

              {/* Media File Upload */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-400 block">Supporting Photo (Optional)</label>
                <div className="border-2 border-dashed border-slate-800 hover:border-slate-700 rounded-2xl p-4 transition-all bg-slate-950/40 relative">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                  <div className="flex flex-col items-center justify-center gap-1.5 pointer-events-none">
                    <Upload className="w-6 h-6 text-slate-500" />
                    <span className="text-xs font-semibold text-slate-400">
                      {mediaFile ? mediaFile.name : "Click to select or drag photo"}
                    </span>
                    <span className="text-[10px] text-slate-500">Supports PNG, JPG, JPEG (Max 10MB)</span>
                  </div>
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleCancel}
                  className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-sm rounded-2xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-sm rounded-2xl shadow-lg shadow-emerald-500/10 hover:shadow-emerald-500/20 active:scale-95 transition-all flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    "Submit Report"
                  )}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
