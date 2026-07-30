import { Link, useNavigate } from "react-router-dom";
import { useState, useEffect, useCallback, useMemo } from "react";
import MainLayout from "../../layouts/MainLayout";
import { useCustomerAuth } from "../../context/CustomerAuthContext";
import toast from "react-hot-toast";
import settingService from "../../../services/settingService";

const initialSettings = {
  orderUpdatesEmail: true,
  promotionalEmail: false,
  loginAlerts: true,
  newsletter: false,
};

function AccountSettings() {
  const navigate = useNavigate();
  const { logout } = useCustomerAuth();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [accountSettings, setAccountSettings] = useState(initialSettings);
  const [originalSettings, setOriginalSettings] = useState(initialSettings);

  const hasChanges = useMemo(
    () =>
      JSON.stringify(accountSettings) !==
      JSON.stringify(originalSettings),
    [accountSettings, originalSettings]
  );

  const fetchSettings = useCallback(async () => {
    try {
      const settings =
        await settingService.getCustomerAccountSettings();

      const normalized = {
        orderUpdatesEmail: Boolean(settings.orderUpdatesEmail),
        promotionalEmail: Boolean(settings.promotionalEmail),
        loginAlerts: Boolean(settings.loginAlerts),
        newsletter: Boolean(settings.newsletter),
      };

      setAccountSettings(normalized);
      setOriginalSettings(normalized);
    } catch (error) {
      toast.error(
        error.response?.data?.error ||
          "Failed to load account settings."
      );
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      await fetchSettings();
      setLoading(false);
    };

    load();
  }, [fetchSettings]);

  const handleSave = async () => {
    try {
      setSaving(true);

      const response =
        await settingService.updateCustomerAccountSettings(
          accountSettings
        );

      setOriginalSettings({ ...accountSettings });

      toast.success(
        response.message ||
          "Account settings updated successfully."
      );
    } catch (error) {
      toast.error(
        error.response?.data?.error ||
          "Failed to update account settings."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    try {
      setLoggingOut(true);

      await logout();

      toast.success("Logged out successfully");

      navigate("/");
    } catch (error) {
      toast.error("Failed to log out. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  };

  if (loading) {
    return (
      <MainLayout>
        <div className="flex min-h-screen items-center justify-center bg-[#FAF7F2]">
          <div className="flex flex-col items-center gap-4">
            <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#C9A227] border-t-transparent"></div>
            <p className="text-lg font-medium text-gray-600">
              Loading Account Settings...
            </p>
          </div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <section className="min-h-screen bg-[#FAF7F2] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold sm:text-4xl lg:text-5xl">
            Account Settings
          </h1>

          <p className="mt-3 text-gray-500">
            Manage your communication preferences.
          </p>

          <div className="mt-12 grid gap-8 lg:grid-cols-4">
            {/* Sidebar */}
            <div className="h-fit rounded-3xl bg-white p-6 shadow">
              <Link
                to="/profile"
                className="block w-full rounded-xl border py-3 text-center font-medium transition hover:bg-[#C9A227] hover:text-white"
              >
                Profile
              </Link>

              <Link
                to="/account-settings"
                className="mt-4 block w-full rounded-xl bg-black py-3 text-center font-medium text-white"
              >
                Account Settings
              </Link>

              <Link
                to="/orders"
                className="mt-4 block w-full rounded-xl border py-3 text-center font-medium transition hover:bg-[#C9A227] hover:text-white"
              >
                My Orders
              </Link>

              <Link
                to="/saved-address"
                className="mt-4 block w-full rounded-xl border py-3 text-center font-medium transition hover:bg-[#C9A227] hover:text-white"
              >
                Saved Address
              </Link>

              <Link
                to="/wishlist"
                className="mt-4 block w-full rounded-xl border py-3 text-center font-medium transition hover:bg-[#C9A227] hover:text-white"
              >
                Wishlist
              </Link>

              <Link
                to="/security"
                className="mt-4 block w-full rounded-xl border py-3 text-center font-medium transition hover:bg-[#C9A227] hover:text-white"
              >
                Security
              </Link>

              <button
                onClick={handleLogout}
                disabled={loggingOut}
                className="mt-4 w-full rounded-xl border border-red-500 py-3 font-medium text-red-500 transition hover:bg-red-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loggingOut ? "Logging out..." : "Logout"}
              </button>
            </div>

            {/* Content */}
            <div className="lg:col-span-3">
              <div className="rounded-3xl bg-white p-6 shadow sm:p-8">
                <h2 className="text-2xl font-bold sm:text-3xl">
                  Communication Preferences
                </h2>

                <p className="mt-2 text-gray-500">
                  Control how we communicate with you.
                </p>

                <div className="mt-8 space-y-4">
                  {[
                    {
                      key: "orderUpdatesEmail",
                      label: "Order Update Emails",
                    },
                    {
                      key: "promotionalEmail",
                      label: "Promotional Emails",
                    },
                    {
                      key: "loginAlerts",
                      label: "Login Alerts",
                    },
                    {
                      key: "newsletter",
                      label: "Newsletter Subscription",
                    },
                  ].map((setting) => (
                    <label
                      key={setting.key}
                      className="flex items-center justify-between rounded-xl border p-4 cursor-pointer"
                    >
                      <span className="font-medium">
                        {setting.label}
                      </span>

                      <input
                        type="checkbox"
                        checked={Boolean(accountSettings[setting.key])}
                        onChange={(e) =>
                          setAccountSettings((prev) => ({
                            ...prev,
                            [setting.key]: e.target.checked,
                          }))
                        }
                      />
                    </label>
                  ))}
                </div>

                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={() =>
                      setAccountSettings({ ...originalSettings })
                    }
                    disabled={!hasChanges || saving}
                    className="w-full rounded-xl border border-gray-300 px-8 py-4 font-semibold transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                  >
                    Reset
                  </button>

                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={!hasChanges || saving}
                    className="w-full rounded-xl bg-black px-8 py-4 font-semibold text-white transition hover:bg-[#C9A227] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                  >
                    {saving ? "Saving..." : "Save Settings"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </MainLayout>
  );
}

export default AccountSettings;