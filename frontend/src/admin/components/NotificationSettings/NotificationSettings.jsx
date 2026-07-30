import useSettingsSection from "../../hooks/useSettingsSection";

const defaults = {
  emailOrders: true,
  emailCustomers: true,
  emailLowStock: true,
  emailPromotions: false,
  smsOrders: true,
  smsCustomers: false,
  pushOrders: true,
  pushLowStock: true,
};

const ToggleRow = ({ label, name, checked, onChange }) => (
  <label className="flex items-center justify-between rounded-xl border p-4">
    <span>{label}</span>
    <input type="checkbox" name={name} checked={checked} onChange={onChange} aria-label={label} />
  </label>
);

function NotificationSettings() {
  const { formData, loading, saving, isDirty, handleChange, resetChanges, save } =
    useSettingsSection("notification", defaults);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await save({ successMessage: "Notification settings saved successfully." });
  };

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-900">Notification Settings</h2>
        <p className="mt-2 text-gray-500">Manage email, SMS and push notifications for your store.</p>
      </div>

      {loading ? (
        <div className="py-8 text-center text-gray-500">Loading notification settings...</div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-10">
          <div>
            <h3 className="mb-5 text-lg font-semibold">Email Notifications</h3>
            <div className="space-y-4">
              <ToggleRow label="New Order Emails" name="emailOrders" checked={formData.emailOrders} onChange={handleChange} />
              <ToggleRow label="New Customer Registration" name="emailCustomers" checked={formData.emailCustomers} onChange={handleChange} />
              <ToggleRow label="Low Stock Alerts" name="emailLowStock" checked={formData.emailLowStock} onChange={handleChange} />
              <ToggleRow label="Marketing Promotions" name="emailPromotions" checked={formData.emailPromotions} onChange={handleChange} />
            </div>
          </div>

          <div>
            <h3 className="mb-5 text-lg font-semibold">SMS Notifications</h3>
            <div className="space-y-4">
              <ToggleRow label="Order SMS" name="smsOrders" checked={formData.smsOrders} onChange={handleChange} />
              <ToggleRow label="Customer Registration SMS" name="smsCustomers" checked={formData.smsCustomers} onChange={handleChange} />
            </div>
          </div>

          <div>
            <h3 className="mb-5 text-lg font-semibold">Push Notifications</h3>
            <div className="space-y-4">
              <ToggleRow label="Order Updates" name="pushOrders" checked={formData.pushOrders} onChange={handleChange} />
              <ToggleRow label="Low Stock Alerts" name="pushLowStock" checked={formData.pushLowStock} onChange={handleChange} />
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
              {saving ? "Saving..." : "Save Notification Settings"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export default NotificationSettings;
