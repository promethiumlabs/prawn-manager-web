import { apiClient } from "./api-client";
import type { Account, Role } from "./types";

export interface ApiUser {
  id: string;
  tenantId: string;
  name: string;
  username: string;
  role: Role;
  isTenantOwner?: boolean;
  farmerId?: string;
  active?: boolean;
}

export interface LoginResult {
  accessToken: string;
  refreshToken: string;
  user: ApiUser;
}

const SESSION_STORAGE_KEY = "prawn_web_refresh_token";

class WebAuthManager {
  private currentAccessToken: string | null = null;
  private currentUser: ApiUser | null = null;
  private sessionVersion = 0;
  private refreshPromise: Promise<{
    accessToken: string;
    refreshToken: string;
  } | null> | null = null;
  private authStateListeners: ((user: ApiUser | null) => void)[] = [];

  constructor() {
    // Configure API client token provider and refresh handler
    apiClient.setAccessTokenProvider(() => this.currentAccessToken);

    apiClient.setRefreshHandler(async () => {
      const refreshed = await this.refreshToken();
      return refreshed
        ? {
            accessToken: refreshed.accessToken,
            refreshToken: refreshed.refreshToken,
          }
        : null;
    });

    apiClient.setOnUnauthorized(() => {
      this.clearSession();
    });
  }

  public subscribe(listener: (user: ApiUser | null) => void): () => void {
    this.authStateListeners.push(listener);
    return () => {
      this.authStateListeners = this.authStateListeners.filter(
        (l) => l !== listener,
      );
    };
  }

  private notifyListeners(): void {
    for (const listener of this.authStateListeners) {
      try {
        listener(this.currentUser);
      } catch (err) {
        console.error("Auth listener error", err);
      }
    }
  }

  public getAccessToken(): string | null {
    return this.currentAccessToken;
  }

  public getUser(): ApiUser | null {
    return this.currentUser;
  }

  public getStoredRefreshToken(): string | null {
    try {
      if (typeof window !== "undefined" && window.sessionStorage) {
        return window.sessionStorage.getItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // storage unavailable
    }
    return null;
  }

  private setStoredRefreshToken(token: string | null): void {
    try {
      if (typeof window !== "undefined" && window.sessionStorage) {
        if (token) {
          window.sessionStorage.setItem(SESSION_STORAGE_KEY, token);
        } else {
          window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
        }
      }
    } catch {
      // storage unavailable
    }
  }

  public async login(username: string, password: string): Promise<ApiUser> {
    const version = ++this.sessionVersion;
    this.refreshPromise = null;
    apiClient.resetSession();
    const res = await apiClient.post<LoginResult>("/auth/login", {
      username: username.trim(),
      password,
    });

    if (version !== this.sessionVersion)
      throw new Error("The signed-in session changed");
    apiClient.resetSession();
    this.currentAccessToken = res.accessToken;
    this.currentUser = res.user;
    this.setStoredRefreshToken(res.refreshToken);
    this.notifyListeners();
    return res.user;
  }

  public async restoreSession(): Promise<ApiUser | null> {
    const version = this.sessionVersion;
    const refreshToken = this.getStoredRefreshToken();
    if (!refreshToken) {
      this.clearSession();
      return null;
    }

    try {
      const refreshed = await this.refreshToken();
      if (version !== this.sessionVersion) return null;
      if (!refreshed) {
        this.clearSession();
        return null;
      }

      // Fetch user profile from /auth/me to guarantee accurate active status and identity
      const meRes = await apiClient.get<{ user: ApiUser }>("/auth/me");
      if (version !== this.sessionVersion) return null;
      this.currentUser = meRes.user;
      this.notifyListeners();
      return meRes.user;
    } catch (err) {
      if (version === this.sessionVersion) this.clearSession();
      return null;
    }
  }

  public async refreshToken(): Promise<{
    accessToken: string;
    refreshToken: string;
  } | null> {
    const stored = this.getStoredRefreshToken();
    if (!stored) {
      return null;
    }

    // Single-flight refresh lock
    if (!this.refreshPromise) {
      const version = this.sessionVersion;
      this.refreshPromise = (async () => {
        try {
          const res = await apiClient.post<{
            accessToken: string;
            refreshToken: string;
          }>("/auth/refresh", { refreshToken: stored });

          if (version !== this.sessionVersion) return null;
          this.currentAccessToken = res.accessToken;
          this.setStoredRefreshToken(res.refreshToken);
          return res;
        } catch (err) {
          if (version === this.sessionVersion) this.clearSession();
          return null;
        } finally {
          if (version === this.sessionVersion) this.refreshPromise = null;
        }
      })();
    }

    return this.refreshPromise;
  }

  public async logout(): Promise<void> {
    const stored = this.getStoredRefreshToken();
    this.clearSession();
    try {
      if (stored) {
        await apiClient.post("/auth/logout", { refreshToken: stored });
      }
    } catch {
      // Ignore network or logout failure on client
    }
  }

  public clearSession(): void {
    this.sessionVersion++;
    this.refreshPromise = null;
    apiClient.resetSession();
    this.currentAccessToken = null;
    this.currentUser = null;
    this.setStoredRefreshToken(null);
    this.notifyListeners();
  }
}

export const webAuthManager = new WebAuthManager();
