import useSettingsSection from "../../hooks/useSettingsSection";

const defaults = {
  razorpay: true,
  stripe: false,
  cod: true,
  upi: true,
  tax: 3,
  currency: "INR",
};

const validatePaymentSettings = (formData) => {
  const tax = Number(formData.tax);
  if (!Number.isFinite(tax) || tax < 0 || tax > 100) {
    return "GST / Tax must be between 0 and 100.";
  }

  if (![formData.razorpay, formData.stripe, formData.cod, formData.upi].some(Boolean)) {
    return "Enable at least one payment method.";
  }
  return "";
};

function PaymentSettings() {
  const { formData, loading, saving, isDirty, handleChange, resetChanges, save } =
    useSettingsSection("payment", defaults);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await save({
      validate: validatePaymentSettings,
      successMessage: "Payment settings saved successfully.",
    });
  };

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-900">Payment Settings</h2>
        <p className="mt-2 text-gray-500">Configure payment gateways and taxation for your store.</p>
      </div>

      {loading ? (
        <div className="py-8 text-center text-gray-500">Loading payment settings...</div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-8" noValidate>
          <div>
            <h3 className="mb-5 text-lg font-semibold">Payment Methods</h3>

            <div className="grid gap-5 md:grid-cols-2">
              {[
                { label: "Razorpay", name: "razorpay" },
                { label: "Stripe", name: "stripe" },
                { label: "Cash on Delivery", name: "cod" },
                { label: "UPI Payment", name: "upi" },
              ].map((item) => (
                <label key={item.name} className="flex items-center justify-between rounded-xl border p-4">
                  <span>{item.label}</span>
                  <input
                    type="checkbox"
                    name={item.name}
                    checked={Boolean(formData[item.name])}
                    onChange={handleChange}
                    aria-label={item.label}
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <label htmlFor="tax" className="mb-2 block font-medium">
                GST / Tax (%)
              </label>
              <input
                id="tax"
                type="number"
                min="0"
                max="100"
                step="0.01"
                name="tax"
                value={formData.tax}
                onChange={handleChange}
                className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-[#C9A227]"
              />
            </div>

            <div>
              <label htmlFor="currency" className="mb-2 block font-medium">
                Currency
              </label>
              <select
                id="currency"
                name="currency"
                value={formData.currency}
                onChange={handleChange}
                className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-[#C9A227]"
              >
                <option value="INR">INR</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
              </select>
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
              {saving ? "Saving..." : "Save Payment Settings"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export default PaymentSettings;
