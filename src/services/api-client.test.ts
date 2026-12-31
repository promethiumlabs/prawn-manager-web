import { describe, it, expect, vi, beforeEach } from "vitest";
import { WebApiClient, DEFAULT_WEB_API_URL } from "./api-client";
import { ApiError } from "@/shared";

describe("WebApiClient Suite", () => {
  let client: WebApiClient;
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", mockFetch);
    mockFetch.mockReset();
    client = new WebApiClient({ baseUrl: "http://api.test/v1" });
  });

  it("initializes with provided baseUrl and fallback default", () => {
    expect(client.getBaseUrl()).toBe("http://api.test/v1");
    const defaultClient = new WebApiClient();
    expect(defaultClient.getBaseUrl()).toBe(DEFAULT_WEB_API_URL);
  });

  it("discards an in-flight response and never retries a stale unauthorized write after a session switch", async () => {
    let complete!: (response: Response) => void;
    mockFetch.mockReturnValueOnce(
      new Promise<Response>((resolve) => {
        complete = resolve;
      }),
    );
    let token = "tenant-a";
    client.setAccessTokenProvider(() => token);
    const refresh = vi.fn();
    const unauthorized = vi.fn();
    client.setRefreshHandler(refresh);
    client.setOnUnauthorized(unauthorized);
    const request = client.post("/expenses", { title: "Tenant A draft" });
    await vi.waitFor(() => expect(mockFetch).toHaveBeenCalledOnce());
    token = "tenant-b";
    client.resetSession();
    complete(new Response(null, { status: 401 }));
    await expect(request).rejects.toThrow("The signed-in session changed");
    expect(mockFetch).toHaveBeenCalledOnce();
    expect(refresh).not.toHaveBeenCalled();
    expect(unauthorized).not.toHaveBeenCalled();
  });

  it("handles GET request with query params and returns JSON", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ status: "ok", count: 42 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const res = await client.get<{ status: string; count: number }>("/items", {
      params: { active: true, tag: ["a", "b"] },
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const firstCall = mockFetch.mock.calls[0];
    expect(firstCall).toBeDefined();
    const [callUrl, callOptions] = firstCall!;
    expect(callUrl).toBe("http://api.test/v1/items?active=true&tag=a&tag=b");
    expect(callOptions.method).toBe("GET");
    expect(callOptions.headers.Accept).toBe("application/json");
    expect(res).toEqual({ status: "ok", count: 42 });
  });

  it("handles POST request with JSON payload", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ id: "item-123" }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const res = await client.post<{ id: string }>("/items", {
      name: "Feed Alpha",
    });

    const firstCall = mockFetch.mock.calls[0];
    expect(firstCall).toBeDefined();
    const [callUrl, callOptions] = firstCall!;
    expect(callUrl).toBe("http://api.test/v1/items");
    expect(callOptions.method).toBe("POST");
    expect(callOptions.headers["Content-Type"]).toBe("application/json");
    expect(callOptions.body).toBe(JSON.stringify({ name: "Feed Alpha" }));
    expect(res).toEqual({ id: "item-123" });
  });

  it("attaches Authorization header when access token provider is supplied", async () => {
    client.setAccessTokenProvider(() => "test-jwt-token");
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await client.get("/protected");

    const firstCall = mockFetch.mock.calls[0];
    expect(firstCall).toBeDefined();
    const [, callOptions] = firstCall!;
    expect(callOptions.headers["Authorization"]).toBe("Bearer test-jwt-token");
  });

  it("normalizes HTTP 400 validation error with backend issues", async () => {
    const errorBody = {
      error: "Bad Request",
      message: "Validation failed",
      issues: [{ path: ["name"], message: "Name is required" }],
    };

    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify(errorBody), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await expect(client.post("/items", {})).rejects.toSatisfy(
      (err: unknown) => {
        expect(err).toBeInstanceOf(ApiError);
        const apiErr = err as ApiError;
        expect(apiErr.kind).toBe("VALIDATION_ERROR");
        expect(apiErr.status).toBe(400);
        expect(apiErr.message).toBe("Validation failed");
        expect(apiErr.fieldErrors).toEqual([
          { field: "name", message: "Name is required" },
        ]);
        return true;
      },
    );
  });

  it("normalizes HTTP 401 Unauthorized error", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: "Unauthorized",
          message: "Invalid or expired token",
        }),
        {
          status: 401,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    await expect(client.get("/protected")).rejects.toSatisfy((err: unknown) => {
      expect(err).toBeInstanceOf(ApiError);
      const apiErr = err as ApiError;
      expect(apiErr.kind).toBe("UNAUTHORIZED");
      expect(apiErr.status).toBe(401);
      return true;
    });
  });

  it("handles 204 No Content response gracefully", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(null, {
        status: 204,
      }),
    );

    const res = await client.delete("/items/item-1");
    expect(res).toBeNull();
  });

  it("normalizes network failures as NETWORK_ERROR", async () => {
    mockFetch.mockRejectedValueOnce(new TypeError("Failed to fetch"));

    await expect(client.get("/test")).rejects.toSatisfy((err: unknown) => {
      expect(err).toBeInstanceOf(ApiError);
      const apiErr = err as ApiError;
      expect(apiErr.kind).toBe("NETWORK_ERROR");
      expect(apiErr.message).toBe("Failed to fetch");
      return true;
    });
  });

  it("normalizes malformed JSON as UNEXPECTED_ERROR", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response("<html>Server Crash</html>", {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await expect(client.get("/test")).rejects.toSatisfy((err: unknown) => {
      expect(err).toBeInstanceOf(ApiError);
      const apiErr = err as ApiError;
      expect(apiErr.kind).toBe("UNEXPECTED_ERROR");
      return true;
    });
  });
});
