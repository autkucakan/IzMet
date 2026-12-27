import { createContext, type ReactNode, useContext, useEffect, useMemo, useRef, useState } from "react";

import { authApi, subscribeUnauthorized } from "../api/client";
import type { User } from "../types";
import { clearStoredToken, getStoredToken, setStoredToken, TOKEN_KEY } from "./tokenStorage";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const resetSession = clearStoredToken;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const authGeneration = useRef(0);

  useEffect(
    () =>
      subscribeUnauthorized(() => {
        authGeneration.current++;
        resetSession();
        setUser(null);
        setLoading(false);
      }),
    []
  );

  useEffect(() => {
    if (!getStoredToken()) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    const generation = ++authGeneration.current;
    authApi
      .me()
      .then((current) => {
        if (!cancelled && authGeneration.current === generation) setUser(current);
      })
      .catch(() => {
        if (cancelled || authGeneration.current !== generation) return;
        resetSession();
        setUser(null);
      })
      .finally(() => {
        if (!cancelled && authGeneration.current === generation) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const storage = (event: StorageEvent) => {
      if (event.key !== TOKEN_KEY) return;
      const generation = ++authGeneration.current;
      setUser(null);
      if (!getStoredToken()) { setLoading(false); return; }
      setLoading(true);
      authApi.me().then(current => {
        if (generation === authGeneration.current) setUser(current);
      }).catch(() => {
        if (generation === authGeneration.current) setUser(null);
      }).finally(() => {
        if (generation === authGeneration.current) setLoading(false);
      });
    };
    window.addEventListener("storage", storage);
    return () => window.removeEventListener("storage", storage);
  }, []);

  // The API reads rights from the database on every request; a tab left open would keep the old menus and buttons after an
  // administrator changed them. Coming back to the tab reads them again. A failed read changes nothing (401 is handled above).
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== "visible" || !getStoredToken()) return;
      const generation = authGeneration.current;
      authApi.me().then((current) => {
        if (generation === authGeneration.current) setUser((old) => (old && JSON.stringify(old) !== JSON.stringify(current) ? current : old));
      }).catch(() => undefined);
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      login: async (email, password) => {
        const generation = ++authGeneration.current;
        const response = await authApi.login(email, password);
        if (generation !== authGeneration.current) return response.user;
        setStoredToken(response.access_token);
        setUser(response.user);
        return response.user;
      },
      logout: () => {
        authGeneration.current++;
        resetSession();
        setUser(null);
      }
    }),
    [loading, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
