import { describe, it, expect, vi, beforeEach } from "vitest";
import { webAuthManager } from "./auth-manager";
import { apiClient } from "./api-client";
import { ApiError } from "@/shared";

describe("WebAuthManager Suite", () => {
  const mockPost = vi.spyOn(apiClient, "post");
  const mockGet = vi.spyOn(apiClient, "get");

  beforeEach(() => {
    mockPost.mockReset();
    mockGet.mockReset();
    webAuthManager.clearSession();
    sessionStorage.clear();
  });

  it("authenticates user successfully and stores refresh token in sessionStorage", async () => {
    mockPost.mockResolvedValueOnce({
      accessToken: "mock-access-token",
      refreshToken: "mock-refresh-token",
      user: {
        id: "user-1",
        tenantId: "tenant-1",
        name: "Test Master",
        username: "master",
        role: "MASTER",
      },
    });

    const user = await webAuthManager.login("master", "master123");

    expect(user.username).toBe("master");
    expect(webAuthManager.getAccessToken()).toBe("mock-access-token");
    expect(sessionStorage.getItem("prawn_web_refresh_token")).toBe(
      "mock-refresh-token",
    );
  });

  it("handles invalid credentials by throwing ApiError", async () => {
    mockPost.mockRejectedValueOnce(
      new ApiError({
        kind: "UNAUTHORIZED",
        status: 401,
        message: "Invalid username or password",
      }),
    );

    await expect(webAuthManager.login("master", "wrong")).rejects.toThrow(
      "Invalid username or password",
    );
    expect(webAuthManager.getAccessToken()).toBeNull();
  });

  it("restores session successfully when valid refresh token exists in sessionStorage", async () => {
    sessionStorage.setItem("prawn_web_refresh_token", "existing-refresh-token");

    mockPost.mockResolvedValueOnce({
      accessToken: "new-access-token",
      refreshToken: "new-refresh-token",
    });

    mockGet.mockResolvedValueOnce({
      user: {
        id: "user-1",
        tenantId: "tenant-1",
        name: "Restored Master",
        username: "master",
        role: "MASTER",
      },
    });

    const restored = await webAuthManager.restoreSession();

    expect(restored).not.toBeNull();
    expect(restored?.username).toBe("master");
    expect(webAuthManager.getAccessToken()).toBe("new-access-token");
    expect(sessionStorage.getItem("prawn_web_refresh_token")).toBe(
      "new-refresh-token",
    );
  });

  it("clears session if token refresh fails during session restoration", async () => {
    sessionStorage.setItem("prawn_web_refresh_token", "expired-refresh-token");

    mockPost.mockRejectedValueOnce(
      new ApiError({
        kind: "UNAUTHORIZED",
        status: 401,
        message: "Refresh token expired",
      }),
    );

    const restored = await webAuthManager.restoreSession();

    expect(restored).toBeNull();
    expect(webAuthManager.getAccessToken()).toBeNull();
    expect(sessionStorage.getItem("prawn_web_refresh_token")).toBeNull();
  });

  it("executes single-flight refresh when concurrent requests trigger refreshToken", async () => {
    sessionStorage.setItem("prawn_web_refresh_token", "initial-token");

    mockPost.mockImplementation(async () => {
      // Simulate network latency
      await new Promise((r) => setTimeout(r, 20));
      return {
        accessToken: "refreshed-token",
        refreshToken: "rotated-token",
      };
    });

    // Invoke two refresh requests concurrently
    const [res1, res2] = await Promise.all([
      webAuthManager.refreshToken(),
      webAuthManager.refreshToken(),
    ]);

    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(res1?.accessToken).toBe("refreshed-token");
    expect(res2?.accessToken).toBe("refreshed-token");
  });

  it("does not let an old refresh replace a newly signed-in client", async () => {
    sessionStorage.setItem("prawn_web_refresh_token", "a-refresh");
    let complete!: (value: unknown) => void;
    mockPost.mockReturnValueOnce(
      new Promise((resolve) => {
        complete = resolve;
      }),
    );
    const refreshing = webAuthManager.refreshToken();
    mockPost.mockResolvedValueOnce({});
    await webAuthManager.logout();
    mockPost.mockResolvedValueOnce({
      accessToken: "b-access",
      refreshToken: "b-refresh",
      user: {
        id: "b",
        tenantId: "tenant-b",
        name: "Master B",
        username: "b",
        role: "MASTER",
      },
    });
    await webAuthManager.login("b", "password");
    complete({ accessToken: "a-access", refreshToken: "a-rotated" });
    await expect(refreshing).resolves.toBeNull();
    expect(webAuthManager.getAccessToken()).toBe("b-access");
    expect(webAuthManager.getStoredRefreshToken()).toBe("b-refresh");
  });

  it("logs out and clears session", async () => {
    sessionStorage.setItem("prawn_web_refresh_token", "token-to-revoke");
    mockPost.mockResolvedValueOnce({ message: "Logged out successfully" });

    await webAuthManager.logout();

    expect(mockPost).toHaveBeenCalledWith("/auth/logout", {
      refreshToken: "token-to-revoke",
    });
    expect(webAuthManager.getAccessToken()).toBeNull();
    expect(sessionStorage.getItem("prawn_web_refresh_token")).toBeNull();
  });
});
