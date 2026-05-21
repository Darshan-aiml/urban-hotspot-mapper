import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: "Citizen" | "Analyst" | "Moderator" | "Admin";
  is_active: boolean;
}

interface AuthState {
  token: string | null;
  user: User | null;
  isAuthModalOpen: boolean;
  setAuth: (token: string, user: User) => void;
  updateUser: (user: User) => void;
  setAuthModalOpen: (open: boolean) => void;
  logout: () => void;
  checkAuth: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      isAuthModalOpen: false,
      setAuth: (token, user) => set({ token, user, isAuthModalOpen: false }),
      updateUser: (user) => set({ user }),
      setAuthModalOpen: (open) => set({ isAuthModalOpen: open }),
      logout: () => {
        set({ token: null, user: null, isAuthModalOpen: false });
        if (typeof window !== "undefined") {
          localStorage.removeItem("urban-carbon-auth");
        }
      },
      checkAuth: async () => {
        const token = useAuthStore.getState().token;
        if (!token) return;
        try {
          const { api } = await import("../lib/api");
          const userData = await api.auth.getMe();
          set({ user: userData });
        } catch (err) {
          console.error("Auth check failed, logging out:", err);
          set({ token: null, user: null });
        }
      },
    }),
    {
      name: "urban-carbon-auth",
      partialize: (state) => ({ token: state.token, user: state.user }), // Don't persist modal open state
    }
  )
);
