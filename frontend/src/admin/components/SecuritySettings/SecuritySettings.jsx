import { FaMobileAlt, FaShieldAlt, FaSignOutAlt } from "react-icons/fa";
import useSettingsSection from "../../hooks/useSettingsSection";

const defaults = {
  twoFactor: false,
  autoLogout: true,
  sessionTimeout: "30",
  loginAlerts: true,
};

function SecuritySettings() {
  const { formData, loading, saving, isDirty, handleChange, resetChanges, save } =
    useSettingsSection("security", defaults);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await save({ successMessage: "Security settings saved successfully." });
  };

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
      <div className="mb-8">
        <h2 className="flex items-center gap-3 text-2xl font-bold text-gray-900">
          <FaShieldAlt className="text-[#C9A227]" />
          Security Settings
        </h2>
        <p className="mt-2 text-gray-500">Manage your account security and login preferences.</p>
      </div>

      {loading ? (
        <div className="py-8 text-center text-gray-500">Loading security settings...</div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-10">
          <div>
            <h3 className="mb-5 text-lg font-semibold">Security Options</h3>

            <div className="space-y-4">
              <label className="flex items-center justify-between rounded-xl border p-4">
                <div>
                  <h4 className="font-semibold">Enable Two-Factor Authentication</h4>
                  <p className="text-sm text-gray-500">Protect your admin account with OTP verification.</p>
                </div>
                <input
                  type="checkbox"
                  name="twoFactor"
                  checked={Boolean(formData.twoFactor)}
                  onChange={handleChange}
                  aria-label="Enable Two-Factor Authentication"
                />
              </label>

              <label className="flex items-center justify-between rounded-xl border p-4">
                <div>
                  <h4 className="font-semibold">Auto Logout</h4>
                  <p className="text-sm text-gray-500">Automatically logout after inactivity.</p>
                </div>
                <input
                  type="checkbox"
                  name="autoLogout"
                  checked={Boolean(formData.autoLogout)}
                  onChange={handleChange}
                  aria-label="Auto Logout"
                />
              </label>

              <label className="flex items-center justify-between rounded-xl border p-4">
                <div>
                  <h4 className="font-semibold">Login Alerts</h4>
                  <p className="text-sm text-gray-500">Receive notifications whenever someone logs in.</p>
                </div>
                <input
                  type="checkbox"
                  name="loginAlerts"
                  checked={Boolean(formData.loginAlerts)}
                  onChange={handleChange}
                  aria-label="Login Alerts"
                />
              </label>
            </div>
          </div>

          <div>
            <label htmlFor="sessionTimeout" className="mb-3 flex items-center gap-2 font-semibold">
              <FaSignOutAlt />
              Session Timeout (Minutes)
            </label>

            <select
              id="sessionTimeout"
              name="sessionTimeout"
              value={formData.sessionTimeout}
              onChange={handleChange}
              className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-[#C9A227]"
            >
              <option value="15">15 Minutes</option>
              <option value="30">30 Minutes</option>
              <option value="60">1 Hour</option>
              <option value="120">2 Hours</option>
            </select>
          </div>

          <div>
            <h3 className="mb-5 flex items-center gap-2 text-lg font-semibold">
              <FaMobileAlt />
              Trusted Devices
            </h3>

            <div className="rounded-xl border p-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h4 className="font-semibold">Current Device</h4>
                  <p className="text-sm text-gray-500">This section will reflect tracked trusted devices.</p>
                </div>
                <span className="rounded-lg bg-green-100 px-3 py-2 text-sm font-semibold text-green-700">
                  Active
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-3">
            <button
              type="button"
              onClick={resetChanges}
              disabled={!isDirty || saving}
              className="rounded-xl border border-gray-300 px-6 py-3 font-semibold transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Reset
            </button>

            <button
              type="submit"
              disabled={!isDirty || saving}
              className="rounded-xl bg-[#C9A227] px-8 py-3 font-semibold text-white transition hover:bg-[#b08d1f] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Security Settings"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export default SecuritySettings;
