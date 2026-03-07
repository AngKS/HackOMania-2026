"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  type ReactNode,
} from "react";

export type UserProfile = {
  isLoggedIn: boolean;
  onboardingComplete: boolean;
  username: string;
  language: string;
  topics: string[];
  publishers: string[];
  credits: number;
};

const DEFAULT_PROFILE: UserProfile = {
  isLoggedIn: false,
  onboardingComplete: false,
  username: "",
  language: "en",
  topics: [],
  publishers: [],
  credits: 450,
};

// Pre-filled fake user for testing the language/topics/publishers preference flow
export const FAKE_TEST_USER: UserProfile = {
  isLoggedIn: true,
  onboardingComplete: true,
  username: "demo_tester",
  language: "en",
  topics: ["politics", "technology", "finance", "science", "world"],
  publishers: ["pub-st", "pub-cna", "pub-reuters", "pub-bbc", "pub-nyt"],
  credits: 1250,
};

const STORAGE_KEY = "truthstake_user";

type UserContextValue = {
  user: UserProfile;
  login: (username: string) => void;
  loginAsFakeUser: () => void;
  logout: () => void;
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

  const login = (username: string) => {
    setUser((prev) => ({ ...prev, isLoggedIn: true, username }));
  };

  const loginAsFakeUser = () => {
    setUser(FAKE_TEST_USER);
  };

  const logout = () => {
    setUser(DEFAULT_PROFILE);
    localStorage.removeItem(STORAGE_KEY);
  };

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
      value={{ user, login, loginAsFakeUser, logout, completeOnboarding, updatePreferences, isReady }}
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
