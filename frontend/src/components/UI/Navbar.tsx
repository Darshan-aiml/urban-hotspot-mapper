"use client";

import React, { useState, useEffect } from "react";
import { useAuthStore } from "../../store/authStore";
import { Bell, LogOut, Shield, User as UserIcon, BarChart3, Map as MapIcon, Check, Trash2 } from "lucide-react";
import { api } from "../../lib/api";

interface NavbarProps {
  activeTab: "map" | "analytics" | "admin";
  setActiveTab: (tab: "map" | "analytics" | "admin") => void;
}

export default function Navbar({ activeTab, setActiveTab }: NavbarProps) {
  const { user, logout, setAuthModalOpen } = useAuthStore();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifDropdown, setShowNotifDropdown] = useState(false);

  // Fetch notifications
  const fetchNotifications = async () => {
    if (!user) return;
    try {
      const data = await api.notifications.list();
      setNotifications(data);
    } catch (err) {
      console.error("Failed to fetch notifications:", err);
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000); // Poll every 15s
    return () => clearInterval(interval);
  }, [user]);

  // Mark single read
  const handleMarkRead = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.notifications.markRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
    } catch (err) {
      console.error("Failed to mark read:", err);
    }
  };

  // Mark all read
  const handleMarkAllRead = async () => {
    try {
      await api.notifications.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch (err) {
      console.error("Failed to mark all read:", err);
    }
  };

  // Delete notification
  const handleDeleteNotif = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.notifications.delete(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      console.error("Failed to delete notification:", err);
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <nav className="w-full bg-slate-950/80 backdrop-blur-md border-b border-slate-800 text-slate-100 sticky top-0 z-[2000] px-6 py-4 flex items-center justify-between">
      {/* Brand logo & title */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center shadow-lg shadow-emerald-500/20 text-slate-950 font-black text-xl tracking-tighter">
          CO₂
        </div>
        <div>
          <span className="text-lg font-bold tracking-tight bg-gradient-to-r from-emerald-400 to-teal-300 bg-clip-text text-transparent block leading-none">
            CarbonHotspot
          </span>
          <span className="text-[10px] text-slate-400 tracking-wider uppercase font-semibold">
            Urban Emission Intelligence
          </span>
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-xl p-1">
        <button
          onClick={() => setActiveTab("map")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
            activeTab === "map"
              ? "bg-slate-800 text-emerald-400 shadow-inner"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <MapIcon className="w-4 h-4" />
          Map View
        </button>
        <button
          onClick={() => setActiveTab("analytics")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
            activeTab === "analytics"
              ? "bg-slate-800 text-emerald-400 shadow-inner"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          Analytics
        </button>
        {user && ["Admin", "Moderator", "Analyst"].includes(user.role) && (
          <button
            onClick={() => setActiveTab("admin")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              activeTab === "admin"
                ? "bg-slate-800 text-emerald-400 shadow-inner"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Shield className="w-4 h-4" />
            Security & Moderation
          </button>
        )}
      </div>

      {/* User options & auth */}
      <div className="flex items-center gap-4">
        {user ? (
          <>
            {/* Notification bell */}
            <div className="relative">
              <button
                onClick={() => setShowNotifDropdown(!showNotifDropdown)}
                className="p-2.5 bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-xl text-slate-300 hover:text-slate-100 transition relative"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 bg-rose-500 text-white font-extrabold text-[10px] w-5 h-5 rounded-full flex items-center justify-center border-2 border-slate-950 animate-pulse">
                    {unreadCount}
                  </span>
                )}
              </button>

              {/* Notification dropdown */}
              {showNotifDropdown && (
                <div className="absolute right-0 mt-3 w-80 bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-4 z-[9999] max-h-[400px] overflow-y-auto">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-2">
                    <span className="font-bold text-sm">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        onClick={handleMarkAllRead}
                        className="text-xs text-emerald-400 hover:underline font-semibold"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  
                  {notifications.length === 0 ? (
                    <div className="text-center py-6 text-slate-500 text-xs">
                      No notifications yet.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`p-3 rounded-xl border text-xs transition relative group ${
                            n.is_read
                              ? "bg-slate-950/40 border-slate-800/50 text-slate-400"
                              : "bg-slate-800/50 border-emerald-500/20 text-slate-200"
                          }`}
                        >
                          <div className="font-bold pr-6">{n.title}</div>
                          <div className="mt-1 text-slate-400 leading-normal pr-6">{n.message}</div>
                          
                          <div className="absolute top-3 right-3 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                            {!n.is_read && (
                              <button
                                onClick={(e) => handleMarkRead(n.id, e)}
                                title="Mark read"
                                className="p-1 hover:bg-slate-700 rounded text-emerald-400"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              onClick={(e) => handleDeleteNotif(n.id, e)}
                              title="Delete notification"
                              className="p-1 hover:bg-slate-700 rounded text-rose-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Profile badge & logout */}
            <div className="flex items-center gap-3 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                <UserIcon className="w-4 h-4" />
              </div>
              <div className="text-left hidden md:block">
                <div className="text-xs font-bold leading-tight">{user.full_name}</div>
                <div className="text-[10px] font-semibold text-emerald-400 uppercase tracking-wide">
                  {user.role}
                </div>
              </div>
              <button
                onClick={logout}
                title="Log out"
                className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-rose-400 transition ml-2"
              >
                <LogOut className="w-4.5 h-4.5" />
              </button>
            </div>
          </>
        ) : (
          <button
            onClick={() => setAuthModalOpen(true)}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-sm shadow-lg shadow-emerald-500/10 hover:shadow-emerald-500/20 active:scale-95 transition-all"
          >
            Access Portal
          </button>
        )}
      </div>
    </nav>
  );
}
