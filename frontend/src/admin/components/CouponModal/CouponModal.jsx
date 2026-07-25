import { useEffect, useState } from "react";
import { FaTimes } from "react-icons/fa";
import toast from "react-hot-toast";

const initialState = {
  code: "",
  discount_type: "percentage",
  discount_value: "",
  min_order_amount: "",
  max_discount: "",
  expiry_date: "",
  is_active: true,
};

function CouponModal({
  open,
  onClose,
  coupon,
  onSave,
  loading = false,
}) {
  const [formData, setFormData] = useState(initialState);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (coupon) {
      setFormData({
        code: coupon.code || "",
        discount_type: coupon.discount_type || "percentage",
        discount_value: coupon.discount_value || "",
        min_order_amount: coupon.min_order_amount || "",
        max_discount: coupon.max_discount || "",
        expiry_date: coupon.expiry_date 
          ? new Date(coupon.expiry_date).toISOString().split('T')[0]
          : "",
        is_active: coupon.is_active !== undefined ? coupon.is_active : true,
      });
    } else {
      setFormData(initialState);
    }
    setErrors({});
  }, [coupon, open]);

  if (!open) return null;

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));

    if (errors[name]) {
      setErrors((prev) => ({
        ...prev,
        [name]: "",
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.code.trim()) {
      newErrors.code = "Coupon code is required";
    }

    if (!formData.discount_value) {
      newErrors.discount_value = "Discount value is required";
    } else if (parseFloat(formData.discount_value) < 0) {
      newErrors.discount_value = "Discount value must be non-negative";
    }

    if (formData.min_order_amount && parseFloat(formData.min_order_amount) < 0) {
      newErrors.min_order_amount = "Minimum order amount must be non-negative";
    }

    if (formData.max_discount && parseFloat(formData.max_discount) < 0) {
      newErrors.max_discount = "Max discount must be non-negative";
    }

    if (formData.discount_type === "percentage") {
      if (parseFloat(formData.discount_value) > 100) {
        newErrors.discount_value = "Percentage discount cannot exceed 100%";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!validateForm()) {
      toast.error("Please fix the errors in the form");
      return;
    }

    if (onSave) {
      onSave(formData);
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">

      <div className="w-full max-w-3xl rounded-2xl bg-white shadow-2xl">

        {/* Header */}

        <div className="flex items-center justify-between border-b px-8 py-5">

          <div>

            <h2 className="text-2xl font-bold">
              {coupon ? "Edit Coupon" : "Add Coupon"}
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Configure coupon details and discount settings.
            </p>

          </div>

          <button
            onClick={onClose}
            className="rounded-lg p-2 hover:bg-gray-100"
            disabled={loading}
          >
            <FaTimes />
          </button>

        </div>

        {/* Body */}

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 gap-6 p-8 md:grid-cols-2"
        >

          {/* Coupon Code */}

          <div>

            <label className="mb-2 block font-medium">
              Coupon Code *
            </label>

            <input
              type="text"
              name="code"
              value={formData.code}
              onChange={handleChange}
              placeholder="WELCOME10"
              className={`w-full rounded-xl border ${
                errors.code ? "border-red-500" : "border-gray-300"
              } px-4 py-3 outline-none focus:border-[#C9A227]`}
              required
              disabled={loading}
              maxLength={50}
            />

            {errors.code && (
              <p className="mt-1 text-sm text-red-500">{errors.code}</p>
            )}

          </div>

          {/* Discount Type */}

          <div>

            <label className="mb-2 block font-medium">
              Discount Type *
            </label>

            <select
              name="discount_type"
              value={formData.discount_type}
              onChange={handleChange}
              className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-[#C9A227]"
              disabled={loading}
            >
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed (₹)</option>
            </select>

          </div>

          {/* Discount Value */}

          <div>

            <label className="mb-2 block font-medium">
              Discount Value *
            </label>

            <input
              type="number"
              name="discount_value"
              value={formData.discount_value}
              onChange={handleChange}
              placeholder={formData.discount_type === "percentage" ? "10" : "500"}
              className={`w-full rounded-xl border ${
                errors.discount_value ? "border-red-500" : "border-gray-300"
              } px-4 py-3 outline-none focus:border-[#C9A227]`}
              step={formData.discount_type === "percentage" ? "0.01" : "1"}
              min="0"
              required
              disabled={loading}
            />

            {errors.discount_value && (
              <p className="mt-1 text-sm text-red-500">{errors.discount_value}</p>
            )}

            <p className="mt-1 text-xs text-gray-500">
              {formData.discount_type === "percentage"
                ? "Enter percentage (e.g., 10 for 10%)"
                : "Enter fixed amount in rupees"}
            </p>

          </div>

          {/* Minimum Order Amount */}

          <div>

            <label className="mb-2 block font-medium">
              Minimum Order Amount
            </label>

            <input
              type="number"
              name="min_order_amount"
              value={formData.min_order_amount}
              onChange={handleChange}
              placeholder="5000"
              className={`w-full rounded-xl border ${
                errors.min_order_amount ? "border-red-500" : "border-gray-300"
              } px-4 py-3 outline-none focus:border-[#C9A227]`}
              min="0"
              disabled={loading}
            />

            {errors.min_order_amount && (
              <p className="mt-1 text-sm text-red-500">{errors.min_order_amount}</p>
            )}

          </div>

          {/* Max Discount */}

          <div>

            <label className="mb-2 block font-medium">
              Maximum Discount (Optional)
            </label>

            <input
              type="number"
              name="max_discount"
              value={formData.max_discount}
              onChange={handleChange}
              placeholder="1000"
              className={`w-full rounded-xl border ${
                errors.max_discount ? "border-red-500" : "border-gray-300"
              } px-4 py-3 outline-none focus:border-[#C9A227]`}
              min="0"
              disabled={loading}
            />

            {errors.max_discount && (
              <p className="mt-1 text-sm text-red-500">{errors.max_discount}</p>
            )}

            <p className="mt-1 text-xs text-gray-500">
              Only applicable for percentage discounts
            </p>

          </div>

          {/* Expiry Date */}

          <div>

            <label className="mb-2 block font-medium">
              Expiry Date (Optional)
            </label>

            <input
              type="date"
              name="expiry_date"
              value={formData.expiry_date}
              onChange={handleChange}
              className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-[#C9A227]"
              disabled={loading}
            />

          </div>

          {/* Active Status */}

          <div className="flex items-center gap-3 pt-2">

            <label className="mb-2 block font-medium">
              Active
            </label>

            <input
              type="checkbox"
              name="is_active"
              checked={formData.is_active}
              onChange={handleChange}
              className="h-5 w-5 cursor-pointer rounded border-gray-300"
              disabled={loading}
            />

            <span className="text-sm text-gray-600">
              {formData.is_active ? "Coupon is active" : "Coupon is inactive"}
            </span>

          </div>

          {/* Footer */}

          <div className="flex justify-end gap-4 md:col-span-2">

            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-gray-300 px-6 py-3 hover:bg-gray-100 disabled:opacity-50"
              disabled={loading}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="rounded-xl bg-[#C9A227] px-8 py-3 font-semibold text-white transition hover:bg-[#b08d1f] disabled:opacity-50"
              disabled={loading}
            >
              {loading
                ? "Saving..."
                : coupon
                ? "Update Coupon"
                : "Save Coupon"}
            </button>

          </div>

        </form>

      </div>

    </div>
  );
}

export default CouponModal;