import { Outlet } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { LoginPage } from "../pages/LoginPage";
import { Spinner } from "../components/ui/Spinner";
import { useAuth } from "./AuthContext";

/** Renders the login form in place (no redirect), so the URL a user opened survives sign-in. */
export function AuthGate() {
  const { t } = useTranslation();
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center gap-3 text-ink-2" role="status">
        <Spinner />
        <span>{t("login.checking")}</span>
      </div>
    );
  }
  if (!user) return <LoginPage />;
  return <Outlet />;
}
