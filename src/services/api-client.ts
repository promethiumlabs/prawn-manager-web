import {
  ApiError,
  buildUrl,
  type HttpClientConfig,
  type HttpMethod,
  type RequestOptions,
} from "@/shared";

/**
 * Default API base URL for Web client, configured via Vite's import.meta.env.
 */
export const DEFAULT_WEB_API_URL =
  (typeof import.meta !== "undefined" && import.meta.env?.["VITE_API_URL"]) ||
  "http://localhost:4000/api/v1";

export interface RefreshResult {
  accessToken: string;
  refreshToken: string;
}

export type RefreshHandler = () => Promise<RefreshResult | null>;

export class WebApiClient {
  private baseUrl: string;
  private getAccessToken?:
    | (() => Promise<string | null | undefined> | string | null | undefined)
    | undefined;
  private onUnauthorized?: (() => void) | undefined;
  private refreshHandler?: RefreshHandler | undefined;
  private refreshPromise: Promise<RefreshResult | null> | null = null;
  private sessionVersion = 0;
  private defaultHeaders: Record<string, string>;

  constructor(config?: Partial<HttpClientConfig>) {
    this.baseUrl = config?.baseUrl || DEFAULT_WEB_API_URL;
    this.getAccessToken = config?.getAccessToken;
    this.defaultHeaders = {
      Accept: "application/json",
      ...(config?.defaultHeaders || {}),
    };
  }

  public getBaseUrl(): string {
    return this.baseUrl;
  }

  public setBaseUrl(url: string): void {
    this.baseUrl = url;
  }

  public setAccessTokenProvider(
    provider: () =>
      Promise<string | null | undefined> | string | null | undefined,
  ): void {
    this.getAccessToken = provider;
  }

  public setRefreshHandler(handler: RefreshHandler): void {
    this.refreshHandler = handler;
  }

  public setOnUnauthorized(handler: () => void): void {
    this.onUnauthorized = handler;
  }

  public resetSession(): void {
    this.sessionVersion++;
    this.refreshPromise = null;
  }

  private assertSession(version: number): void {
    if (version !== this.sessionVersion) {
      throw ApiError.unexpected("The signed-in session changed");
    }
  }

  private async prepareHeaders(
    customHeaders?: Record<string, string>,
    hasBody: boolean = false,
  ): Promise<Record<string, string>> {
    const headers: Record<string, string> = {
      ...this.defaultHeaders,
      ...(customHeaders || {}),
    };

    if (hasBody && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }

    if (this.getAccessToken) {
      try {
        const token = await this.getAccessToken();
        if (token && !headers["Authorization"]) {
          headers["Authorization"] = `Bearer ${token}`;
        }
      } catch (err) {
        // Let callers or response interceptors deal with unauthenticated flows if token retrieval throws
      }
    }

    return headers;
  }

  private async parseResponseBody(response: Response): Promise<unknown> {
    const contentType = response.headers.get("content-type") || "";
    if (
      response.status === 204 ||
      response.headers.get("content-length") === "0"
    ) {
      return null;
    }
    if (contentType.includes("application/json")) {
      try {
        return await response.json();
      } catch (err) {
        throw ApiError.unexpected(
          "Failed to parse JSON response from server",
          err,
        );
      }
    }
    return await response.text();
  }

  /**
   * Executes a single-flight token refresh, coordinating concurrent 401s.
   */
  private async executeSingleFlightRefresh(): Promise<RefreshResult | null> {
    if (!this.refreshHandler) {
      return null;
    }

    if (!this.refreshPromise) {
      const refresh = this.refreshHandler().finally(() => {
        if (this.refreshPromise === refresh) this.refreshPromise = null;
      });
      this.refreshPromise = refresh;
    }

    return this.refreshPromise;
  }

  public async request<T = unknown>(
    method: HttpMethod,
    path: string,
    body?: unknown,
    options?: RequestOptions,
    isRetry: boolean = false,
  ): Promise<T> {
    const sessionVersion = this.sessionVersion;
    const url = buildUrl(this.baseUrl, path, options?.params);
    const hasBody = body !== undefined && body !== null && method !== "GET";
    const headers = await this.prepareHeaders(options?.headers, hasBody);
    this.assertSession(sessionVersion);

    let response: Response;
    try {
      const fetchInit: RequestInit = { method, headers };
      if (hasBody) {
        fetchInit.body = JSON.stringify(body);
      }
      if (options?.signal) {
        fetchInit.signal = options.signal;
      }
      response = await fetch(url, fetchInit);
    } catch (err) {
      throw ApiError.networkError(err);
    }

    let parsedData: unknown;
    try {
      parsedData = await this.parseResponseBody(response);
    } catch (parseErr) {
      if (parseErr instanceof ApiError) {
        throw parseErr;
      }
      throw ApiError.unexpected("Error reading response stream", parseErr);
    }

    this.assertSession(sessionVersion);
    if (response.status === 401) {
      // Do not attempt refresh on auth endpoints (login, refresh, logout) to prevent infinite loops
      const isAuthEndpoint =
        path.includes("/auth/login") ||
        path.includes("/auth/refresh") ||
        path.includes("/auth/logout");

      if (!isRetry && !isAuthEndpoint && this.refreshHandler) {
        try {
          const refreshResult = await this.executeSingleFlightRefresh();
          this.assertSession(sessionVersion);
          if (refreshResult && refreshResult.accessToken) {
            // Retry the original request exactly once with new token
            return this.request<T>(method, path, body, options, true);
          }
        } catch (refreshErr) {
          if (sessionVersion === this.sessionVersion && this.onUnauthorized) {
            this.onUnauthorized();
          }
          throw ApiError.fromResponse(401, parsedData);
        }
      }

      if (this.onUnauthorized && !isAuthEndpoint) {
        this.onUnauthorized();
      }
    }

    if (!response.ok) {
      throw ApiError.fromResponse(response.status, parsedData);
    }

    return parsedData as T;
  }

  public get<T = unknown>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>("GET", path, undefined, options);
  }

  public post<T = unknown>(
    path: string,
    body?: unknown,
    options?: RequestOptions,
  ): Promise<T> {
    return this.request<T>("POST", path, body, options);
  }

  public put<T = unknown>(
    path: string,
    body?: unknown,
    options?: RequestOptions,
  ): Promise<T> {
    return this.request<T>("PUT", path, body, options);
  }

  public patch<T = unknown>(
    path: string,
    body?: unknown,
    options?: RequestOptions,
  ): Promise<T> {
    return this.request<T>("PATCH", path, body, options);
  }

  public delete<T = unknown>(
    path: string,
    options?: RequestOptions,
  ): Promise<T> {
    return this.request<T>("DELETE", path, undefined, options);
  }
}

/**
 * Singleton API client instance for Web application.
 */
export const apiClient = new WebApiClient();
