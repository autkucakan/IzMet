import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";

import { ApiError } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { BrandLogo } from "../components/BrandLogo";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { LoadingButton } from "../components/ui/LoadingButton";

/**
 * The brand sits on the navy half, the form is a plain sheet.
 * No sign-up link: accounts are issued by an administrator.
 */
export function LoginPage() {
  const { t } = useTranslation();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError(t("login.missing"));
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await login(email.trim(), password);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) setError(t("login.invalid"));
      else if (err instanceof ApiError && err.status === 429) setError(t("login.locked"));
      else if (err instanceof ApiError && err.status === 0) setError(t("errors.network"));
      else setError(t("errors.generic"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-[100dvh] lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section className="flex flex-col justify-between bg-navy px-6 py-8 text-white sm:px-10 lg:px-14 lg:py-12">
        <BrandLogo variant="inverse" className="h-16 self-start object-contain object-left sm:h-20" to={null} />
        <div className="mt-10 max-w-sm lg:mt-0">
          <h1 className="text-title">{t("login.heading")}</h1>
          <p className="mt-2 text-white/80">{t("login.lede")}</p>
        </div>
        <p className="mt-10 hidden text-meta text-white/60 lg:block">{t("login.footer")}</p>
      </section>

      <section className="flex flex-col bg-paper px-6 py-8 sm:px-10 lg:px-16">
        <div className="flex justify-end">
          <LanguageSwitcher />
        </div>
        <form onSubmit={onSubmit} noValidate className="my-auto w-full max-w-sm py-10">
          <h2 className="text-section">{t("login.formTitle")}</h2>

          <div className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="field-label">{t("login.email")}</label>
              <input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="username"
                autoFocus
                className="field"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={Boolean(error) || undefined}
              />
            </div>
            <div>
              <label htmlFor="password" className="field-label">{t("login.password")}</label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                className="field"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(error) || undefined}
                aria-describedby={error ? "login-error" : undefined}
              />
            </div>
          </div>

          {error && (
            <p id="login-error" role="alert" className="mt-4 border-l-2 border-out pl-3 text-body text-out">
              {error}
            </p>
          )}

          <LoadingButton type="submit" loading={submitting} className="mt-6 w-full">
            {t("login.submit")}
          </LoadingButton>

          <p className="mt-6 text-meta text-ink-3">{t("login.noAccount")}</p>
        </form>
      </section>
    </div>
  );
}
