import { useAuthStore } from "../store/authStore";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

// Helper for sending requests with auth headers
async function request(path: string, options: RequestInit = {}) {
  const token = useAuthStore.getState().token;
  const headers = new Headers(options.headers || {});

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  // Set Content-Type to JSON unless we are uploading FormData (which needs boundary set by browser)
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    // Session expired
    useAuthStore.getState().logout();
  }

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ detail: "An unexpected error occurred" }));
    throw new Error(errorData.detail || `HTTP error ${response.status}`);
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}

export const api = {
  // Auth
  auth: {
    login: async (data: any) => {
      const params = new URLSearchParams();
      params.append("username", data.username);
      params.append("password", data.password);
      
      const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ detail: "Login failed" }));
        throw new Error(errorData.detail || "Login failed");
      }

      return response.json();
    },
    register: (data: any) => request("/auth/register", {
      method: "POST",
      body: JSON.stringify(data),
    }),
    getMe: () => request("/auth/me"),
  },

  // Reports
  reports: {
    list: (filters: { category?: string; status?: string; min_severity?: number } = {}) => {
      const params = new URLSearchParams();
      if (filters.category) params.append("category", filters.category);
      if (filters.status) params.append("status", filters.status);
      if (filters.min_severity) params.append("min_severity", String(filters.min_severity));
      
      return request(`/reports/?${params.toString()}`);
    },
    create: (formData: FormData) => request("/reports/", {
      method: "POST",
      body: formData, // Multipart/form-data
    }),
    delete: (id: string) => request(`/reports/${id}`, {
      method: "DELETE",
    }),
  },

  // Hotspots
  hotspots: {
    list: (category?: string, activeOnly: boolean = true) => {
      const params = new URLSearchParams();
      if (category) params.append("category", category);
      params.append("active_only", String(activeOnly));
      
      return request(`/hotspots/?${params.toString()}`);
    },
    getNearby: (lat: number, lng: number, radiusMeters: number = 5000) => {
      return request(`/hotspots/nearby?lat=${lat}&lng=${lng}&radius_meters=${radiusMeters}`);
    },
  },

  // Analytics
  analytics: {
    getOverview: () => request("/analytics/overview"),
    getTrends: (days: number = 30) => request(`/analytics/trends?days=${days}`),
    getCategoryBreakdown: () => request("/analytics/categories"),
    getExportCSVUrl: () => `${API_URL}/analytics/export/csv`,
    getExportPDFUrl: () => `${API_URL}/analytics/export/pdf`,
  },

  // Admin
  admin: {
    moderateReport: (id: string, action: "verify" | "reject") => request(`/admin/reports/${id}/moderate?action=${action}`, {
      method: "POST",
    }),
    getLogs: (limit: number = 100) => request(`/admin/audit-logs?limit=${limit}`),
  },

  // Notifications
  notifications: {
    list: () => request("/notifications/"),
    markRead: (id: string) => request(`/notifications/${id}/read`, {
      method: "POST",
    }),
    markAllRead: () => request("/notifications/read-all", {
      method: "POST",
    }),
    delete: (id: string) => request(`/notifications/${id}`, {
      method: "DELETE",
    }),
  },
};
