"use client";

import React, { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { useAuthStore } from "../../store/authStore";
import { ShieldCheck, ShieldAlert, Check, Ban, Eye, FileText, AlertTriangle } from "lucide-react";
import { useMapStore } from "../../store/mapStore";

const BACKEND_URL = "http://localhost:8000";

export default function AdminView() {
  const { user } = useAuthStore();
  const { reports, setReports, setHotspots } = useMapStore();
  const [logs, setLogs] = useState<any[]>([]);
  const [pendingReports, setPendingReports] = useState<any[]>([]);
  const [activeSubTab, setActiveSubTab] = useState<"moderation" | "audit">("moderation");
  const [loading, setLoading] = useState(true);
  const [moderatingId, setModeratingId] = useState<string | null>(null);

  const loadData = async () => {
    if (!user || !["Admin", "Moderator", "Analyst"].includes(user.role)) return;
    setLoading(true);
    try {
      // 1. Fetch pending reports for moderation queue
      const reportsRes = await api.reports.list({ status: "Pending" });
      setPendingReports(reportsRes);

      // 2. Fetch admin audit logs (Admins only)
      if (user.role === "Admin" || user.role === "Analyst") {
        const logsRes = await api.admin.getLogs(50);
        setLogs(logsRes);
      }
    } catch (err) {
      console.error("Failed to load admin panel data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user]);

  const handleModerate = async (reportId: string, action: "verify" | "reject") => {
    setModeratingId(reportId);
    try {
      await api.admin.moderateReport(reportId, action);
      
      // Update local queues
      setPendingReports((prev) => prev.filter((r) => r.id !== reportId));
      
      // Update global reports store
      setReports(
        reports.map((r) => (r.id === reportId ? { ...r, status: action === "verify" ? "Verified" : "Rejected" } : r))
      );

      // Refresh hotspots since AI re-clustering occurred in the background
      const freshHotspots = await api.hotspots.list();
      setHotspots(freshHotspots);
    } catch (err) {
      console.error("Moderation action failed:", err);
      alert("Failed to execute moderation: " + err);
    } finally {
      setModeratingId(null);
    }
  };

  if (!user || !["Admin", "Moderator", "Analyst"].includes(user.role)) {
    return (
      <div className="flex-1 bg-slate-950 flex flex-col items-center justify-center p-6 text-center text-slate-500">
        <AlertTriangle className="w-12 h-12 text-rose-500 mb-3 animate-pulse" />
        <h3 className="text-lg font-bold text-slate-200">Access Restricted</h3>
        <p className="text-xs text-slate-500 max-w-sm mt-1 leading-normal">
          You do not have the required clearance level to access security logs or moderation portals.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-slate-950 p-8 overflow-y-auto space-y-6 select-none text-slate-200">
      {/* Title */}
      <div>
        <h2 className="text-2xl font-black bg-gradient-to-r from-emerald-400 to-teal-300 bg-clip-text text-transparent tracking-tight">
          Security & Moderation Portal
        </h2>
        <p className="text-slate-400 text-xs mt-1">
          Perform administrative verification checks, audit logging, and incident clearance reviews.
        </p>
      </div>

      {/* View Switcher */}
      <div className="flex border-b border-slate-800">
        <button
          onClick={() => setActiveSubTab("moderation")}
          className={`pb-3 text-sm font-semibold border-b-2 px-6 transition-all ${
            activeSubTab === "moderation"
              ? "border-emerald-500 text-emerald-400 font-bold"
              : "border-transparent text-slate-500 hover:text-slate-300"
          }`}
        >
          Verification Queue ({pendingReports.length})
        </button>
        {["Admin", "Analyst"].includes(user.role) && (
          <button
            onClick={() => setActiveSubTab("audit")}
            className={`pb-3 text-sm font-semibold border-b-2 px-6 transition-all ${
              activeSubTab === "audit"
                ? "border-emerald-500 text-emerald-400 font-bold"
                : "border-transparent text-slate-500 hover:text-slate-300"
            }`}
          >
            Security Audit Logs ({logs.length})
          </button>
        )}
      </div>

      {loading ? (
        <div className="py-20 flex items-center justify-center text-slate-500 text-xs gap-2">
          <div className="w-5 h-5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          <span>Syncing portal records...</span>
        </div>
      ) : activeSubTab === "moderation" ? (
        /* MODERATION QUEUE */
        pendingReports.length === 0 ? (
          <div className="border border-dashed border-slate-900 rounded-3xl py-20 text-center text-slate-500 text-xs">
            No pending reports requiring verification at this time.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pendingReports.map((report) => (
              <div
                key={report.id}
                className="bg-slate-900/40 border border-slate-900 p-5 rounded-2xl flex flex-col gap-4"
              >
                {/* Meta details */}
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-black px-2 py-0.5 bg-slate-950 text-orange-400 rounded">
                    {report.category}
                  </span>
                  <span className="text-[10px] text-slate-500">
                    {new Date(report.created_at).toLocaleString()}
                  </span>
                </div>

                {/* Content */}
                <div>
                  <h4 className="text-sm font-bold text-slate-200">{report.title}</h4>
                  <p className="text-slate-400 text-xs mt-1.5 leading-normal">{report.description}</p>
                </div>

                {/* Coordinate metadata & Severity */}
                <div className="flex justify-between items-center text-[10px] bg-slate-950 p-2.5 rounded-xl text-slate-400">
                  <span>
                    Location: <strong className="font-mono">{report.latitude.toFixed(4)}, {report.longitude.toFixed(4)}</strong>
                  </span>
                  <span>
                    Severity: <strong className="text-rose-400">{report.severity}/5</strong>
                  </span>
                </div>

                {/* Evidence Image */}
                {report.media_url && (
                  <div className="w-full aspect-video rounded-xl overflow-hidden border border-slate-800 bg-slate-950 relative">
                    <img
                      src={
                        report.media_url.startsWith("http")
                          ? report.media_url
                          : `${BACKEND_URL}${report.media_url}`
                      }
                      alt="Moderation Evidence"
                      className="object-cover w-full h-full"
                    />
                  </div>
                )}

                {/* Moderate Actions */}
                <div className="flex gap-2 border-t border-slate-900 pt-4 mt-1">
                  <button
                    onClick={() => handleModerate(report.id, "verify")}
                    disabled={moderatingId !== null}
                    className="flex-1 py-2.5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow"
                  >
                    <Check className="w-4 h-4 font-bold" />
                    Approve & Cluster
                  </button>
                  <button
                    onClick={() => handleModerate(report.id, "reject")}
                    disabled={moderatingId !== null}
                    className="flex-1 py-2.5 bg-rose-500 hover:bg-rose-400 disabled:opacity-50 text-slate-950 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow"
                  >
                    <Ban className="w-4 h-4 font-bold" />
                    Reject (Spam)
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        /* AUDIT LOGS */
        <div className="bg-slate-900/30 border border-slate-900 rounded-3xl overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-900 border-b border-slate-800 text-slate-400 font-bold">
                <th className="p-4">Action</th>
                <th className="p-4">User Email</th>
                <th className="p-4">IP Address</th>
                <th className="p-4">Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-slate-600">
                    No security events captured in audit logs.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="border-b border-slate-900/60 hover:bg-slate-900/20 text-slate-300">
                    <td className="p-4 font-semibold text-emerald-400">
                      {log.action}
                    </td>
                    <td className="p-4">
                      {log.user_email || "System"}
                    </td>
                    <td className="p-4 font-mono text-[10px] text-slate-500">
                      {log.ip_address}
                    </td>
                    <td className="p-4 text-slate-500">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
