import { useTranslation } from "react-i18next";
import { Link, Outlet, Route, Routes } from "react-router-dom";

import { useAuth } from "./auth/AuthContext";
import { AuthGate } from "./auth/AuthGate";
import { AppShell } from "./layouts/AppShell";
import { CrudPage } from "./pages/CrudPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DatabasePage } from "./pages/DatabasePage";
import { DevicePage } from "./pages/DevicePage";
import { AssignmentsPage, CalibrationsPage, ServiceOrdersPage } from "./pages/OperationPages";
import { categories, companies, devices, people, users } from "./pages/resources";
import { ServiceOrderPage } from "./pages/ServiceOrderPage";

function Notice({ text }: { text: string }) {
  const { t } = useTranslation();
  return <div role="alert"><p className="text-section">{text}</p><Link className="link mt-3 inline-block" to="/">{t("dashboard.title")}</Link></div>;
}

/** The server enforces the role; this only avoids showing a page whose requests would all be refused. */
function AdminOnly() {
  const { t } = useTranslation();
  const { user } = useAuth();
  return user?.role === "admin" ? <Outlet /> : <Notice text={t("errors.codes.forbidden")} />;
}

function NotFound() {
  const { t } = useTranslation();
  return <Notice text={t("errors.codes.not_found")} />;
}

export default function App() {
  return (
    <Routes>
      <Route element={<AuthGate />}>
        <Route element={<AppShell />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/devices" element={<CrudPage key="devices" config={devices} />} />
          <Route path="/devices/:id" element={<DevicePage />} />
          <Route path="/categories" element={<CrudPage key="categories" config={categories} />} />
          <Route path="/assignments" element={<AssignmentsPage />} />
          <Route path="/calibrations" element={<CalibrationsPage />} />
          <Route path="/service-orders" element={<ServiceOrdersPage />} />
          <Route path="/service-orders/:id" element={<ServiceOrderPage />} />
          <Route path="/companies" element={<CrudPage key="companies" config={companies} />} />
          <Route path="/people" element={<CrudPage key="people" config={people} />} />
          <Route path="/database" element={<DatabasePage />} />
          <Route element={<AdminOnly />}>
            <Route path="/users" element={<CrudPage key="users" config={users} />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  );
}
