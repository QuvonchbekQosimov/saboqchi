"use client";

import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { type AccountAction, accountError, authenticate } from "./account-api";
import styles from "./account.module.css";

export function AccountForm({ action }: { action: AccountAction }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [visiblePassword, setVisiblePassword] = useState(false);
  const [error, setError] = useState("");
  const registering = action === "register";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const fields = new FormData(event.currentTarget);
    const email = String(fields.get("email") ?? "").trim();
    const password = String(fields.get("password") ?? "");
    const name=String(fields.get("name") ?? "").trim();
    if(registering && !name){setError("Ismingizni kiriting.");return;}
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){setError("To‘g‘ri email manzil kiriting.");return;}
    if(!password){setError("Parolni kiriting.");return;}
    if(registering && Array.from(password).length<15){setError("Kamida 15 ta belgi kiriting.");return;}
    if(registering && password!==fields.get("confirmation")){setError("Ikki parol bir xil bo‘lishi kerak.");return;}
    if (Array.from(password).length > 128) {
      setError("Parol 128 belgidan oshmasligi kerak.");
      return;
    }
    const details = registering ? { email, password, name } : { email, password };
    setPending(true);
    setError("");
    try {
      await authenticate(action, details);
      const next = new URLSearchParams(location.search).get("keyingi");
      if (next === "tarix") {
        location.assign("/laboratoriyalar/sinf/closed.html?history=1");
        return;
      }
      router.replace(next === "/darslar" || next === "/tariflar" ? next : "/hisob");
    } catch (failure) {
      setError(accountError(failure));
      setPending(false);
    }
  }

  return (
    <form className={styles.form} method="post" noValidate onSubmit={submit} aria-busy={pending}>
      {registering && (
        <label className={styles.field}>
          Ism
          <input name="name" autoComplete="name" maxLength={64} required />
        </label>
      )}
      <label className={styles.field}>
        Email manzil
        <input name="email" type="email" autoComplete="username" maxLength={254} required />
      </label>
      <div className={styles.field}>
        <label htmlFor="account-password">Parol</label>
        <div className={styles.password}>
          <input
            id="account-password"
            name="password"
            type={visiblePassword ? "text" : "password"}
            autoComplete={registering ? "new-password" : "current-password"}
            minLength={registering ? 15 : undefined}
            aria-describedby={registering ? "account-password-hint" : undefined}
            required
          />
          <button
            type="button"
            className={styles.passwordToggle}
            onClick={() => setVisiblePassword(value => !value)}
            aria-label={visiblePassword ? "Parolni yashirish" : "Parolni ko‘rsatish"}
          >
            {visiblePassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        </div>
        {registering && <small id="account-password-hint">Kamida 15 ta belgi kiriting.</small>}
      </div>
      {registering && <label className={styles.field}>Parolni takrorlang<input name="confirmation" type={visiblePassword?"text":"password"} autoComplete="new-password" required /></label>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      <button className={styles.primary} type="submit" disabled={pending}>
        {pending ? "Bajarilmoqda…" : registering ? "Ro‘yxatdan o‘tish" : "Kirish"}
        <ArrowRight size={18} aria-hidden="true" />
      </button>
    </form>
  );
}
