import { ApiError, callApi, post } from "@/shared/api/http-client";

export type Account = { id: string; name: string; email: string };
export type AccountAction = "login" | "register";
type AccountResponse = { account: Account | null };

const commandHeaders = { "X-Saboqchi-Account": "1" };

export async function readAccount(signal?: AbortSignal) {
  const result = await callApi<AccountResponse>("/api/auth/session", { signal, cache: "no-store" });
  return result.account;
}

export function authenticate(action: AccountAction, fields: { email: string; password: string; name?: string }) {
  const request = post(fields);
  const headers = new Headers(request.headers);
  headers.set("X-Saboqchi-Account", commandHeaders["X-Saboqchi-Account"]);
  return callApi<AccountResponse>(`/api/auth/${action}`, { ...request, headers });
}

export function endAccountSession() {
  return callApi<AccountResponse>("/api/auth/session", { method: "DELETE", headers: commandHeaders });
}

export function accountError(error: unknown) {
  return error instanceof ApiError ? error.message : "Ulanishda muammo yuz berdi. Qayta urinib ko‘ring.";
}
