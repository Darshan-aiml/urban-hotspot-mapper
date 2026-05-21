"use client";

import React, { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { Download, BarChart2, TrendingUp, AlertOctagon, Layers, FileDown } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

export default function AnalyticsView() {
  const [overview, setOverview] = useState<any>(null);
  const [trends, setTrends] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = async () => {
    setLoading(true);
    try {
      const [ovData, trData, catData] = await Promise.all([
        api.analytics.getOverview(),
        api.analytics.getTrends(30),
        api.analytics.getCategoryBreakdown(),
      ]);
      setOverview(ovData);
      
      // Format trends dates
      const formattedTrends = trData.map((d: any) => ({
        ...d,
        date: new Date(d.date).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      }));
      setTrends(formattedTrends);
      setCategories(catData);
    } catch (err: any) {
      console.error("Failed to load analytics:", err);
      setError("Failed to load carbon analytics details.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (loading) {
    return (
      <div className="w-full flex-1 flex flex-col items-center justify-center text-slate-400 bg-slate-950 gap-3">
        <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        <span className="font-semibold text-sm">Gathering emission analytics...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full flex-1 flex flex-col items-center justify-center text-slate-500 bg-slate-950 gap-3 p-6 text-center">
        <AlertOctagon className="w-12 h-12 text-rose-500/80 mb-2" />
        <h3 className="text-lg font-bold text-slate-200">Analytics Load Failure</h3>
        <p className="text-xs text-slate-500 max-w-xs leading-normal">{error}</p>
        <button
          onClick={loadData}
          className="mt-2 px-4 py-2 bg-slate-900 border border-slate-800 text-xs font-semibold hover:border-slate-700 text-slate-300 rounded-xl transition"
        >
          Retry Load
        </button>
      </div>
    );
  }

  // Categories helper mapping
  const categoryMeta: Record<string, { label: string; color: string }> = {
    "waste burning": { label: "🔥 Waste Burning", color: "bg-rose-500" },
    "traffic congestion": { label: "🚗 Traffic Congestion", color: "bg-orange-500" },
    "industrial smoke": { label: "🏭 Industrial Smoke", color: "bg-indigo-500" },
    "illegal dumping": { label: "🚯 Illegal Dumping", color: "bg-red-500" },
    "energy wastage": { label: "💡 Energy Wastage", color: "bg-amber-500" },
    "construction dust": { label: "🏗️ Construction Dust", color: "bg-teal-500" },
  };

  const getCatMeta = (cat: string) => {
    return categoryMeta[cat.toLowerCase()] || { label: `⚠️ ${cat}`, color: "bg-emerald-500" };
  };

  // Find max category count to compute percentages
  const maxCount = Math.max(...categories.map((c) => c.count), 1);

  return (
    <div className="flex-1 bg-slate-950 p-8 overflow-y-auto space-y-8 select-none text-slate-200">
      
      {/* Title section with action exports */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black bg-gradient-to-r from-emerald-400 to-teal-300 bg-clip-text text-transparent tracking-tight">
            Emission Analytics Center
          </h2>
          <p className="text-slate-400 text-xs mt-1">
            Real-time visual reports tracking urban greenhouse gas clusters and citizen initiatives.
          </p>
        </div>

        {/* Exports */}
        <div className="flex items-center gap-2">
          <a
            href={api.analytics.getExportCSVUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-4 py-2.5 bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-xl text-xs font-bold text-slate-300 hover:text-slate-100 transition shadow"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </a>
          <a
            href={api.analytics.getExportPDFUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-4 py-2.5 bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-xl text-xs font-bold text-slate-300 hover:text-slate-100 transition shadow"
          >
            <FileDown className="w-3.5 h-3.5" />
            Export PDF Report
          </a>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Total reports */}
        <div className="bg-slate-900/60 border border-slate-900 p-5 rounded-2xl flex items-center justify-between gap-4">
          <div>
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 block">
              Total Reports
            </span>
            <span className="text-3xl font-black text-slate-100 block mt-1.5">
              {overview?.total_reports || 0}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shadow">
            <BarChart2 className="w-5 h-5" />
          </div>
        </div>

        {/* Verified */}
        <div className="bg-slate-900/60 border border-slate-900 p-5 rounded-2xl flex items-center justify-between gap-4">
          <div>
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 block">
              Verified Incidents
            </span>
            <span className="text-3xl font-black text-slate-100 block mt-1.5">
              {overview?.verified_reports || 0}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 shadow">
            <Layers className="w-5 h-5" />
          </div>
        </div>

        {/* Active Hotspots */}
        <div className="bg-slate-900/60 border border-slate-900 p-5 rounded-2xl flex items-center justify-between gap-4">
          <div>
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 block">
              Active Clusters
            </span>
            <span className="text-3xl font-black text-slate-100 block mt-1.5">
              {overview?.active_hotspots || 0}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400 shadow">
            <AlertOctagon className="w-5 h-5" />
          </div>
        </div>

        {/* Average Severity */}
        <div className="bg-slate-900/60 border border-slate-900 p-5 rounded-2xl flex items-center justify-between gap-4">
          <div>
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 block">
              Mean Severity
            </span>
            <span className="text-3xl font-black text-slate-100 block mt-1.5">
              {overview?.average_severity?.toFixed(1) || "0.0"}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 shadow">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Main Charts block */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Trend Area Chart */}
        <div className="bg-slate-900/40 border border-slate-900 p-6 rounded-3xl lg:col-span-2 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-200 text-sm">Carbon Incident Trend</h3>
              <p className="text-[10px] text-slate-500 mt-0.5">Frequency of reports lodged during the last 30 days.</p>
            </div>
          </div>
          
          <div className="h-72 w-full mt-2">
            {trends.length === 0 ? (
              <div className="h-full flex items-center justify-center text-slate-600 text-xs">
                No trend coordinates recorded yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" opacity={0.3} />
                  <XAxis dataKey="date" stroke="#64748b" fontSize={10} tickLine={false} />
                  <YAxis stroke="#64748b" fontSize={10} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#020617",
                      borderColor: "#334155",
                      borderRadius: "12px",
                      fontSize: "11px",
                      color: "#cbd5e1",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="count"
                    stroke="#10b981"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorCount)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Category Breakdown list */}
        <div className="bg-slate-900/40 border border-slate-900 p-6 rounded-3xl flex flex-col gap-4">
          <div>
            <h3 className="font-bold text-slate-200 text-sm">Category Breakdown</h3>
            <p className="text-[10px] text-slate-500 mt-0.5">Breakdown of reported incident counts by category.</p>
          </div>

          <div className="flex-1 flex flex-col justify-center gap-4.5">
            {categories.length === 0 ? (
              <div className="text-center py-10 text-slate-600 text-xs">
                No categorical distributions found.
              </div>
            ) : (
              categories.map((c) => {
                const meta = getCatMeta(c.category);
                const percent = (c.count / maxCount) * 100;
                return (
                  <div key={c.category} className="space-y-1.5">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-slate-300">{meta.label}</span>
                      <span className="text-slate-400">{c.count} reports</span>
                    </div>
                    {/* Progress Bar */}
                    <div className="w-full h-2 bg-slate-950 rounded-full overflow-hidden border border-slate-900">
                      <div
                        style={{ width: `${percent}%` }}
                        className={`h-full rounded-full transition-all duration-500 ${meta.color}`}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
