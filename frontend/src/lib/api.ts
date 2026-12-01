export class ApiError extends Error {
  constructor(
    message: string,
    public code: string,
    public status: number,
  ) {
    super(message);
  }
}

type Options = Omit<RequestInit, "body"> & { body?: unknown };

/** Calls the Express API through the Next.js /api proxy. Returns `data` or throws ApiError. */
export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const { body, headers, ...rest } = options;
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      ...rest,
      credentials: "include",
      cache: "no-store",
      headers: { ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...headers },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("Network problem. Check your connection and try again.", "NETWORK_ERROR", 0);
  }
  let json: { success?: boolean; data?: T; error?: { code: string; message: string } } | null = null;
  try {
    json = await res.json();
  } catch {
    // non-JSON response (e.g. proxy error page)
  }
  if (!res.ok || !json?.success) {
    if (res.status >= 500 && !json?.error) {
      throw new ApiError("The server is not responding. Is the backend running?", "SERVER_DOWN", res.status);
    }
    throw new ApiError(json?.error?.message ?? "Something went wrong", json?.error?.code ?? "UNKNOWN", res.status);
  }
  return json.data as T;
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Something went wrong";
}
