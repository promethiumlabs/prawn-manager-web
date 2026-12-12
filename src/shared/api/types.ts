/**
 * Common abstractions and types for API HTTP clients.
 */

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type QueryParams = Record<
  string,
  string | number | boolean | (string | number | boolean)[] | null | undefined
>;

export interface RequestOptions {
  headers?: Record<string, string> | undefined;
  params?: QueryParams | undefined;
  signal?: AbortSignal | undefined;
}

export type AccessTokenProvider = () =>
  Promise<string | null | undefined> | string | null | undefined;

export interface HttpClientConfig {
  baseUrl: string;
  getAccessToken?: AccessTokenProvider | undefined;
  defaultHeaders?: Record<string, string> | undefined;
}
