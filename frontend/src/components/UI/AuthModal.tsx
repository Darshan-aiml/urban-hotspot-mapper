"use client";

import React, { useState } from "react";
import { useAuthStore } from "../../store/authStore";
import { X, Mail, Lock, User as UserIcon, Shield } from "lucide-react";
import { api } from "../../lib/api";

export default function AuthModal() {
  const { isAuthModalOpen, setAuthModalOpen, setAuth } = useAuthStore();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("Citizen");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (!isAuthModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (isLogin) {
        // Login Flow
        const tokenRes = await api.auth.login({ username: email, password });
        // Retrieve current profile using token
        useAuthStore.setState({ token: tokenRes.access_token });
        const userRes = await api.auth.getMe();
        setAuth(tokenRes.access_token, userRes);
      } else {
        // Register Flow
        await api.auth.register({
          email,
          password,
          full_name: fullName,
          role,
        });
        // Auto Login after successful signup
        const tokenRes = await api.auth.login({ username: email, password });
        useAuthStore.setState({ token: tokenRes.access_token });
        const userRes = await api.auth.getMe();
        setAuth(tokenRes.access_token, userRes);
      }
    } catch (err: any) {
      setError(err.message || "Authentication failed. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-[9999] p-4">
      {/* Modal Card */}
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl relative">
        {/* Close Button */}
        <button
          onClick={() => setAuthModalOpen(false)}
          className="absolute top-5 right-5 p-2 bg-slate-800/50 hover:bg-slate-800 border border-slate-700/50 rounded-xl text-slate-400 hover:text-slate-200 transition"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="p-8">
          {/* Header */}
          <div className="text-center mb-8">
            <h2 className="text-2xl font-black bg-gradient-to-r from-emerald-400 to-teal-300 bg-clip-text text-transparent tracking-tight">
              {isLogin ? "Welcome Back" : "Join Carbon Mapper"}
            </h2>
            <p className="text-slate-400 text-xs mt-1.5 leading-relaxed">
              {isLogin
                ? "Sign in to report emissions and monitor local climate trends."
                : "Help track and resolve greenhouse gas sources in your neighborhood."}
            </p>
          </div>

          {/* Tab Selector */}
          <div className="flex border-b border-slate-800 mb-6">
            <button
              type="button"
              onClick={() => {
                setIsLogin(true);
                setError("");
              }}
              className={`flex-1 pb-3 text-sm font-semibold border-b-2 transition-all ${
                isLogin
                  ? "border-emerald-500 text-emerald-400 font-bold"
                  : "border-transparent text-slate-500 hover:text-slate-300"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setIsLogin(false);
                setError("");
              }}
              className={`flex-1 pb-3 text-sm font-semibold border-b-2 transition-all ${
                !isLogin
                  ? "border-emerald-500 text-emerald-400 font-bold"
                  : "border-transparent text-slate-500 hover:text-slate-300"
              }`}
            >
              Create Account
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3.5 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs rounded-2xl text-center leading-relaxed">
                {error}
              </div>
            )}

            {!isLogin && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-400 block">Full Name</label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-500 absolute left-4 top-3.5" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. John Doe"
                    className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-2xl py-3 pl-11 pr-4 text-sm text-slate-200 placeholder-slate-600 outline-none transition"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-400 block">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-4 top-3.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-2xl py-3 pl-11 pr-4 text-sm text-slate-200 placeholder-slate-600 outline-none transition"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-400 block">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-4 top-3.5" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-2xl py-3 pl-11 pr-4 text-sm text-slate-200 placeholder-slate-600 outline-none transition"
                />
              </div>
            </div>

            {!isLogin && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-400 block">Organization Role</label>
                <div className="relative">
                  <Shield className="w-4 h-4 text-slate-500 absolute left-4 top-3.5" />
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-2xl py-3 pl-11 pr-4 text-sm text-slate-200 outline-none transition appearance-none cursor-pointer"
                  >
                    <option value="Citizen">Citizen (Report sources)</option>
                    <option value="Analyst">Analyst (Data analytics)</option>
                    <option value="Moderator">Moderator (Verify events)</option>
                  </select>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-sm rounded-2xl shadow-lg shadow-emerald-500/10 hover:shadow-emerald-500/20 transition-all flex items-center justify-center gap-2 mt-4"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
              ) : isLogin ? (
                "Authenticate Account"
              ) : (
                "Register Member"
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
