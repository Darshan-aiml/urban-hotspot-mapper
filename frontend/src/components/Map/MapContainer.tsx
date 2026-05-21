"use client";

import dynamic from "next/dynamic";
import React from "react";

// Dynamically import the Map component with server-side rendering disabled
const Map = dynamic(() => import("./Map"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-slate-950 text-slate-400 font-semibold gap-3">
      <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
      <span>Loading Carbon Mapper engine...</span>
    </div>
  ),
});

export default function MapContainer() {
  return <Map />;
}
