import useSettingsSection from "../../hooks/useSettingsSection";

const defaults = {
  storeName: "",
  ownerName: "",
  email: "",
  phone: "",
  gstNumber: "",
  address: "",
  currency: "INR",
  timezone: "Asia/Kolkata",
};

const validateStoreSettings = (formData) => {
  if (!formData.storeName.trim()) return "Store name is required.";
  if (!formData.ownerName.trim()) return "Owner name is required.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
    return "Please enter a valid store email.";
  }
  if (!/^[6-9]\d{9}$/.test(formData.phone.trim())) {
    return "Store phone must be a valid 10-digit Indian mobile number.";
  }
  if (!formData.address.trim()) return "Store address is required.";
  return "";
};

function StoreSettings() {
  const { formData, loading, saving, isDirty, handleChange, resetChanges, save } =
    useSettingsSection("store", defaults);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await save({
      validate: validateStoreSettings,
      successMessage: "Store settings saved successfully.",
    });
  };

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-900">Store Information</h2>
        <p className="mt-2 text-gray-500">Update your jewellery store details.</p>
      </div>

      {loading ? (
        <div className="py-8 text-center text-gray-500">Loading store settings...</div>
      ) : (
        <form onSubmit={handleSubmit} className="grid gap-6 md:grid-cols-2" noValidate>
          <div>
            <label htmlFor="storeName" className="mb-2 block font-medium">
              Store Name
            </label>
            <input
              id="storeName"
              type="text"
              name="storeName"
              value={formData.storeName}
              onChange={handleChange}
              className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-[#C9A227]"
              required
            />
          </div>

          <div>
            <label htmlFor="ownerName" className="mb-2 block font-medium">
              Owner Name
            </label>
            <input
              id="ownerName"
              type="text"
              name="ownerName"
              value={formData.ownerName}
              onChange={handleChange}
              className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-[#C9A227]"
              required
            />
          </div>

          <div>
            <label htmlFor="storeEmail" className="mb-2 block font-medium">
              Email
            </label>
            <input
              id="storeEmail"
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-[#C9A227]"
              required
            />
          </div>

          <div>
            <label htmlFor="storePhone" className="mb-2 block font-medium">
              Phone
            </label>
            <input
              id="storePhone"
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-[#C9A227]"
              required
            />
          </div>

          <div>
            <label htmlFor="gstNumber" className="mb-2 block font-medium">
              GST Number
            </label>
            <input
              id="gstNumber"
              type="text"
              name="gstNumber"
              value={formData.gstNumber}
              onChange={handleChange}
              className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-[#C9A227]"
            />
          </div>

          <div>
            <label htmlFor="storeCurrency" className="mb-2 block font-medium">
              Currency
            </label>
            <select
              id="storeCurrency"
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

          <div>
            <label htmlFor="storeTimezone" className="mb-2 block font-medium">
              Timezone
            </label>
            <select
              id="storeTimezone"
              name="timezone"
              value={formData.timezone}
              onChange={handleChange}
              className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-[#C9A227]"
            >
              <option value="Asia/Kolkata">Asia/Kolkata</option>
              <option value="UTC">UTC</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="storeAddress" className="mb-2 block font-medium">
              Store Address
            </label>
            <textarea
              id="storeAddress"
              rows="4"
              name="address"
              value={formData.address}
              onChange={handleChange}
              className="w-full rounded-xl border border-gray-300 p-4 outline-none focus:border-[#C9A227]"
              required
            />
          </div>

          <div className="md:col-span-2 flex flex-wrap justify-end gap-3">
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
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export default StoreSettings;
