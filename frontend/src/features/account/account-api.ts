import { ApiError, callApi, post } from "@/shared/api/http-client";

export type Account = { id: string; name: string; email: string; email_verified?: boolean };
export type AccountAction = "login" | "register";
type AccountResponse = { account: Account | null; emailEnabled?: boolean };
export type Dashboard = {
  plans: {plan:string;requested_at:number}[];
  sources: {id:string;preview:string;created:number}[];
  practiceAi: {used:number;limit:number;enabled:boolean};
};

const commandHeaders = { "X-Saboqchi-Account": "1" };

export async function readAccount(signal?: AbortSignal) {
  const result = await readAccountSession(signal);
  return result.account;
}

export function readAccountSession(signal?: AbortSignal) {
  return callApi<AccountResponse>("/api/auth/session", { signal, cache: "no-store" });
}

export function readDashboard(signal?: AbortSignal) {
  return callApi<Dashboard>("/api/auth/dashboard", { signal, cache: "no-store" });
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

export function accountCommand<T>(action: "recovery-code" | "reset-password" | "plan-request" | "profile" | "change-password" | "email-recovery" | "email-verification" | "verify-email" | "delete-account", body: object = {}) {
  const request=post(body);
  const headers=new Headers(request.headers);
  headers.set("X-Saboqchi-Account", "1");
  return callApi<T>("/api/auth/"+action,{...request,headers});
}
