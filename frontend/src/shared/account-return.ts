const allowed = /^(?:\/(?:ozlashtirish|hisob|darslar|tariflar|ish-xonasi)\/?|\/board\/(?:index\.html)?|\/laboratoriyalar\/(?:sinf|himoya)(?:\/|\/(?:index|students|closed)\.html)?)$/;

export function accountReturn(raw: string | null, fragment = "") {
  if (raw === "tarix") return "/laboratoriyalar/sinf/closed.html?history=1";
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\") || /[\u0000-\u001f]/.test(raw)) return undefined;
  const origin = "https://saboqchi.invalid";
  const url = new URL(raw, origin);
  if (url.origin !== origin || !allowed.test(url.pathname)) return undefined;
  return url.pathname + url.search + (url.hash || fragment);
}

export function requireBrowserLogin() {
  const next = location.pathname + location.search + location.hash;
  location.assign("/login?" + new URLSearchParams({ next }));
}
