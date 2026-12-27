import { useTranslation } from "react-i18next";

import { api, ApiError } from "../api/client";
import { setStoredToken } from "../auth/tokenStorage";
import { FormModal } from "./FormModal";

export function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <FormModal title={t("password.change")} onClose={onClose}
      fields={["current_password", "new_password", "new_password_confirm"].map((name) => ({ name, type: "password" as const, required: true }))}
      onSubmit={async ({ new_password_confirm, ...values }) => {
        if (values.new_password !== new_password_confirm) throw new ApiError(422, "password_mismatch");
        const { access_token } = await api<{ access_token: string }>("/auth/password", { method: "POST", body: values });
        setStoredToken(access_token);
      }} />
  );
}
