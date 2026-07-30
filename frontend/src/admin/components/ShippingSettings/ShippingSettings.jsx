import useSettingsSection from "../../hooks/useSettingsSection";

const defaults = {
  freeShipping: true,
  freeShippingAmount: 5000,
  standardCharge: 99,
  expressCharge: 199,
  estimatedDelivery: "3-5 Business Days",
  internationalShipping: false,
};

const validateShipping = (formData) => {
  const fields = [
    { key: "freeShippingAmount", label: "Free shipping amount" },
    { key: "standardCharge", label: "Standard shipping charge" },
    { key: "expressCharge", label: "Express shipping charge" },
  ];

  for (const field of fields) {
    const parsed = Number(formData[field.key]);
    if (!Number.isFinite(parsed) || parsed < 0) {
      return `${field.label} must be a non-negative number.`;
    }
  }

  if (!formData.estimatedDelivery.trim()) {
    return "Estimated delivery is required.";
  }
  return "";
};

function ShippingSettings() {
  const { formData, loading, saving, isDirty, handleChange, resetChanges, save } =
    useSettingsSection("shipping", defaults);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await save({
      validate: validateShipping,
      successMessage: "Shipping settings saved successfully.",
    });
  };

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-900">Shipping Settings</h2>
        <p className="mt-2 text-gray-500">Configure shipping charges and delivery options.</p>
      </div>

      {loading ? (
        <div className="py-8 text-center text-gray-500">Loading shipping settings...</div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-8" noValidate>
          <div className="grid gap-6 md:grid-cols-2">
            <label className="flex items-center justify-between rounded-xl border p-4">
              <span className="font-medium">Enable Free Shipping</span>
              <input
                type="checkbox"
                name="freeShipping"
                checked={Boolean(formData.freeShipping)}
                onChange={handleChange}
                aria-label="Enable Free Shipping"
              />
            </label>

            <label className="flex items-center justify-between rounded-xl border p-4">
              <span className="font-medium">International Shipping</span>
              <input
                type="checkbox"
                name="internationalShipping"
                checked={Boolean(formData.internationalShipping)}
                onChange={handleChange}
                aria-label="International Shipping"
              />
            </label>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <label htmlFor="freeShippingAmount" className="mb-2 block font-medium">
                Free Shipping Above (₹)
              </label>
              <input
                id="freeShippingAmount"
                type="number"
                min="0"
                name="freeShippingAmount"
                value={formData.freeShippingAmount}
                onChange={handleChange}
                className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-[#C9A227]"
              />
            </div>

            <div>
              <label htmlFor="standardCharge" className="mb-2 block font-medium">
                Standard Shipping (₹)
              </label>
              <input
                id="standardCharge"
                type="number"
                min="0"
                name="standardCharge"
                value={formData.standardCharge}
                onChange={handleChange}
                className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-[#C9A227]"
              />
            </div>

            <div>
              <label htmlFor="expressCharge" className="mb-2 block font-medium">
                Express Shipping (₹)
              </label>
              <input
                id="expressCharge"
                type="number"
                min="0"
                name="expressCharge"
                value={formData.expressCharge}
                onChange={handleChange}
                className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-[#C9A227]"
              />
            </div>

            <div>
              <label htmlFor="estimatedDelivery" className="mb-2 block font-medium">
                Estimated Delivery
              </label>
              <input
                id="estimatedDelivery"
                type="text"
                name="estimatedDelivery"
                value={formData.estimatedDelivery}
                onChange={handleChange}
                className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-[#C9A227]"
              />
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
              {saving ? "Saving..." : "Save Shipping Settings"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export default ShippingSettings;
