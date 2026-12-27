import { useCallback, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { useAuth } from "../auth/AuthContext";
import { ChangePasswordModal } from "../components/ChangePasswordModal";
import { BrandLogo } from "../components/BrandLogo";
import { MaterialIcon } from "../components/Icon";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { ErrorBoundary } from "../components/ui/ErrorBoundary";
import { OfflineBanner } from "../components/ui/OfflineBanner";
import { PortalModal } from "../components/ui/PortalModal";
import { GlobalSearchPanel, GlobalSearchTrigger } from "../components/search/GlobalSearch";
import { MOBILE_TABS, groupNav, visibleNavFor } from "./navigation";

/**
 * Desktop: 208px navy sidebar with labelled nav. Mobile: slim top bar + bottom tab bar for one-handed use.
 */
export function AppShell() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  useEffect(() => setMoreOpen(false), [pathname]);
  const [searchOpen, setSearchOpen] = useState(false);
  const openSearch = useCallback(() => { setMoreOpen(false); setSearchOpen(true); }, []);
  const closeSearch = useCallback(() => setSearchOpen(false), []);
  useEffect(() => setSearchOpen(false), [pathname]);
  // Ctrl/⌘+K anywhere; "/" when not typing in a field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = !!target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey) && !e.altKey) { e.preventDefault(); setSearchOpen((v) => !v); }
      else if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); setSearchOpen(true); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const visibleNav = visibleNavFor(user);
  const moreNav = visibleNav.filter((item) => !MOBILE_TABS.includes(item.key));
  const moreActive = moreNav.some((item) => item.match(pathname));
  const navGroups = groupNav(visibleNav);
  const searchPages = visibleNav.map((item) => ({ to: item.to, label: t(`shell.${item.key}`), icon: item.icon }));

  return (
    <div className="min-h-[100dvh] lg:pl-52">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[10060] focus:bg-paper focus:p-2">
        {t("common.skipToContent")}
      </a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-52 flex-col bg-navy text-white lg:flex">
        <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="px-5 pb-4 pt-5">
          <BrandLogo variant="inverse" className="h-14" />
          <p className="mt-2 text-meta text-white/70">{t("shell.product")}</p>
          <div className="mt-4"><GlobalSearchTrigger variant="desktop" onOpen={openSearch} /></div>
        </div>
        <nav aria-label={t("shell.nav")} className="flex flex-col pb-3">
          {navGroups.map(({ group, items }) => (
            <div key={group} className="mt-3 first:mt-0">
              <p className="px-5 pb-1 text-meta text-white/60">{t(`shell.group_${group}`)}</p>
              {items.map((item) => {
                const active = item.match(pathname);
                return (
                  <NavLink
                    key={item.key}
                    to={item.to}
                    end={item.to === "/"}
                    aria-current={active ? "page" : "false"}
                    className={`flex h-10 items-center gap-3 border-l-[3px] px-5 transition-colors duration-fast ${
                      active ? "border-white bg-navy-deep font-medium text-white" : "border-transparent text-white/80 hover:bg-navy-deep hover:text-white"
                    }`}
                  >
                    <MaterialIcon name={item.icon} />
                    <span className="min-w-0 truncate">{t(`shell.${item.key}`)}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>
        </div>
        <div className="shrink-0 space-y-3 border-t border-white/15 px-5 py-4">
          <LanguageSwitcher tone="dark" />
          <div className="min-w-0">
            <p className="truncate text-body font-medium" title={user?.full_name}>{user?.full_name}</p>
            <p className="truncate text-meta text-white/70" title={user?.email}>{user?.email}</p>
          </div>
          <button type="button" onClick={() => setPasswordOpen(true)} className="block text-meta text-white/80 underline-offset-2 hover:text-white hover:underline">
            {t("password.change")}
          </button>
          <button type="button" onClick={logout} className="block text-meta text-white/80 underline-offset-2 hover:text-white hover:underline">
            {t("shell.logout")}
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 bg-paper lg:hidden">
      {/* Tighter padding and button gaps under sm: at 320 px the logo plus five 44 px buttons overflowed by ~5 px */}
      <div className="flex h-14 items-center justify-between px-3 sm:px-4">
        <BrandLogo className="h-8" />
        <div className="flex items-center gap-0 sm:gap-1">
          <LanguageSwitcher />
          <GlobalSearchTrigger variant="mobile" onOpen={openSearch} />
          <button type="button" onClick={logout} className="btn-icon" aria-label={t("shell.logout")} title={t("shell.logout")}>
            <MaterialIcon name="logout" />
          </button>
        </div>
      </div>
      </header>

      <OfflineBanner />
      <main id="main" className="px-4 pb-24 pt-4 sm:px-6 lg:px-8 lg:pb-10 lg:pt-6">
        <ErrorBoundary resetKey={pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>

      {/* Mobile bottom tabs */}
      <nav
        aria-label={t("shell.nav")}
        className="fixed inset-x-0 bottom-0 z-30 flex overflow-x-auto border-t border-rule bg-paper pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {visibleNav.filter((item) => MOBILE_TABS.includes(item.key)).map((item) => {
          const active = item.match(pathname);
          return (
            <NavLink
              key={item.key}
              to={item.to}
              end={item.to === "/"}
              aria-current={active ? "page" : "false"}
              className={`flex h-14 min-w-[60px] flex-1 flex-col items-center justify-center gap-0.5 text-meta ${active ? "text-navy" : "text-ink-3"}`}
            >
              <MaterialIcon name={item.icon} className={active ? "[font-variation-settings:'FILL'_1]" : ""} />
              <span className={`max-w-full truncate px-0.5 ${active ? "font-medium" : ""}`}>{t(`shell.${item.key}`)}</span>
            </NavLink>
          );
        })}
        <button type="button" onClick={() => setMoreOpen(true)} aria-haspopup="dialog" aria-expanded={moreOpen}
          className={`flex h-14 min-w-[60px] flex-1 flex-col items-center justify-center gap-0.5 text-meta ${moreActive ? "text-navy" : "text-ink-3"}`}>
          <MaterialIcon name="more_horiz" />
          <span className={moreActive ? "font-medium" : ""}>{t("shell.more")}</span>
        </button>
      </nav>
      <PortalModal open={moreOpen} onClose={() => setMoreOpen(false)} variant="bottomSheet">
        <nav aria-label={t("shell.more")} className="w-full rounded-t-float bg-paper pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-float">
          <p className="border-b border-rule px-4 py-3 text-section">{t("shell.more")}</p>
          <div className="max-h-[70dvh] overflow-y-auto">
            {groupNav(moreNav).map(({ group, items }) => (
              <div key={group}>
                <p className="px-4 pb-1 pt-3 text-label text-ink-3">{t(`shell.group_${group}`)}</p>
                <ul className="divide-y divide-rule">
                  {items.map((item) => (
                    <li key={item.key}>
                      <NavLink to={item.to} aria-current={item.match(pathname) ? "page" : "false"} className={`flex h-12 items-center gap-3 px-4 ${item.match(pathname) ? "font-medium text-navy" : "text-ink"}`}>
                        <MaterialIcon name={item.icon} /><span>{t(`shell.${item.key}`)}</span>
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <button type="button" className="flex h-12 w-full items-center gap-3 border-t border-rule px-4" onClick={() => { setMoreOpen(false); setPasswordOpen(true); }}>
              <MaterialIcon name="key" /><span>{t("password.change")}</span>
            </button>
          </div>
        </nav>
      </PortalModal>
      {passwordOpen && <ChangePasswordModal onClose={() => setPasswordOpen(false)} />}
      <GlobalSearchPanel open={searchOpen} onClose={closeSearch} pages={searchPages} />
    </div>
  );
}
