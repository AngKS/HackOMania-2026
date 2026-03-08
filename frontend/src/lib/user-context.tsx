"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import { api } from "@/lib/queries/api";
import { getToken, setToken, clearToken } from "@/lib/auth";

export type UserProfile = {
  isLoggedIn: boolean;
  onboardingComplete: boolean;
  userId: string;
  username: string;
  email: string;
  language: string;
  topics: string[];
  publishers: string[];
  credits: number;
};

const DEFAULT_PROFILE: UserProfile = {
  isLoggedIn: false,
  onboardingComplete: false,
  userId: "",
  username: "",
  email: "",
  language: "en",
  topics: [],
  publishers: [],
  credits: 0,
};

const STORAGE_KEY = "truthstake_user";

type UserContextValue = {
  user: UserProfile;
  login: (username: string) => void;
  loginWithBackend: (email?: string, name?: string) => Promise<void>;
  loginAsFakeUser: () => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
  completeOnboarding: (data: {
    language: string;
    topics: string[];
    publishers: string[];
  }) => void;
  updatePreferences: (data: {
    language: string;
    topics: string[];
    publishers: string[];
  }) => void;
  isReady: boolean;
};

const UserContext = createContext<UserContextValue | null>(null);

export function UserProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile>(DEFAULT_PROFILE);
  const [isReady, setIsReady] = useState(false);

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        setUser(JSON.parse(stored));
      }
    } catch {
      // ignore
    }
    setIsReady(true);
  }, []);

  // Persist to localStorage on change
  useEffect(() => {
    if (isReady) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    }
  }, [user, isReady]);

  // On mount, if we have a token, refresh user data from backend
  useEffect(() => {
    if (isReady && getToken()) {
      api
        .getCurrentUser()
        .then((backendUser) => {
          if (backendUser) {
            setUser((prev) => ({
              ...prev,
              isLoggedIn: true,
              userId: backendUser.user_id ?? prev.userId,
              username: backendUser.name ?? backendUser.username ?? prev.username,
              email: backendUser.email ?? prev.email,
              credits: backendUser.credits ?? prev.credits,
            }));
          }
        })
        .catch(() => {
          clearToken();
        });
    }
  }, [isReady]);

  const login = (username: string) => {
    setUser((prev) => ({ ...prev, isLoggedIn: true, username }));
  };

  const loginWithBackend = useCallback(
    async (email?: string, name?: string) => {
      const data = await api.devLogin(email, name);
      if (data.token) {
        setToken(data.token);
      }
      // Fetch full user profile
      const backendUser = await api.getCurrentUser();
      setUser((prev) => ({
        ...prev,
        isLoggedIn: true,
        onboardingComplete: true,
        userId: backendUser?.user_id ?? "",
        username: backendUser?.name ?? backendUser?.username ?? name ?? email ?? "",
        email: backendUser?.email ?? email ?? "",
        credits: backendUser?.credits ?? 1000,
        topics:
          prev.topics.length > 0
            ? prev.topics
            : ["politics", "technology", "finance", "science", "world"],
        publishers: prev.publishers,
      }));
    },
    []
  );

  const loginAsFakeUser = useCallback(async () => {
    try {
      await loginWithBackend("demo_tester@example.com", "demo_tester");
    } catch {
      // Fallback to local-only if backend is down
      setUser({
        isLoggedIn: true,
        onboardingComplete: true,
        userId: "local-demo",
        username: "demo_tester",
        email: "demo_tester@example.com",
        language: "en",
        topics: ["politics", "technology", "finance", "science", "world"],
        publishers: ["pub-st", "pub-cna", "pub-reuters", "pub-bbc", "pub-nyt"],
        credits: 1250,
      });
    }
  }, [loginWithBackend]);

  const logout = () => {
    clearToken();
    setUser(DEFAULT_PROFILE);
    localStorage.removeItem(STORAGE_KEY);
  };

  const refreshUser = useCallback(async () => {
    if (!getToken()) return;
    const backendUser = await api.getCurrentUser();
    if (backendUser) {
      setUser((prev) => ({
        ...prev,
        userId: backendUser.user_id ?? prev.userId,
        username: backendUser.name ?? backendUser.username ?? prev.username,
        email: backendUser.email ?? prev.email,
        credits: backendUser.credits ?? prev.credits,
      }));
    }
  }, []);

  const completeOnboarding = (data: {
    language: string;
    topics: string[];
    publishers: string[];
  }) => {
    setUser((prev) => ({
      ...prev,
      onboardingComplete: true,
      language: data.language,
      topics: data.topics,
      publishers: data.publishers,
    }));
  };

  const updatePreferences = (data: {
    language: string;
    topics: string[];
    publishers: string[];
  }) => {
    setUser((prev) => ({
      ...prev,
      language: data.language,
      topics: data.topics,
      publishers: data.publishers,
    }));
  };

  return (
    <UserContext.Provider
      value={{
        user,
        login,
        loginWithBackend,
        loginAsFakeUser,
        logout,
        refreshUser,
        completeOnboarding,
        updatePreferences,
        isReady,
      }}
    >
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error("useUser must be used within UserProvider");
  return ctx;
}
