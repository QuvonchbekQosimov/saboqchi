export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function callApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, init);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(data.error || "Ulanishda muammo yuz berdi. Qayta urinib ko‘ring.", response.status);
  }
  return data as T;
}

export function post(data: unknown): RequestInit {
  return { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) };
}

export function report(error: unknown) {
  return error instanceof Error ? error.message : "Ulanishda muammo yuz berdi.";
}
