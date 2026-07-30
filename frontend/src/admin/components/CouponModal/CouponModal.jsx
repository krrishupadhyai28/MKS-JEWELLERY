import { useEffect, useRef, useState } from "react";
import { FaTimes } from "react-icons/fa";
import toast from "react-hot-toast";

const initialState = {
  code: "",
  description: "",
  discount_type: "percentage",
  discount_value: "",
  min_order_amount: "",
  max_discount: "",
  usage_limit: "",
  per_user_limit: 1,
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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const codeInputRef = useRef(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    if (coupon) {
      setFormData({
        code: coupon.code || "",
        description: coupon.description || "",
        discount_type: coupon.discount_type || "percentage",
        discount_value: coupon.discount_value || "",
        min_order_amount: coupon.min_order_amount || "",
        max_discount: coupon.max_discount || "",
        usage_limit: coupon.usage_limit ?? "",
        per_user_limit: coupon.per_user_limit ?? 1,
        expiry_date: coupon.expiry_date
          ? new Date(coupon.expiry_date).toISOString().split("T")[0]
          : "",
        is_active: coupon.is_active !== undefined ? coupon.is_active : true,
      });
    } else {
      setFormData(initialState);
    }

    setErrors({});
    setIsSubmitting(false);
    requestAnimationFrame(() => codeInputRef.current?.focus());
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
    const trimmedCode = formData.code.trim().toUpperCase();

    if (!trimmedCode) {
      newErrors.code = "Coupon code is required";
    } else if (trimmedCode.length < 3 || trimmedCode.length > 30) {
      newErrors.code = "Coupon code must be between 3 and 30 characters";
    } else if (!/^[A-Z0-9\-_]+$/.test(trimmedCode)) {
      newErrors.code = "Coupon code can only contain letters, numbers, hyphens, and underscores";
    }

    if (formData.discount_value === "" || formData.discount_value === null || formData.discount_value === undefined) {
      newErrors.discount_value = "Discount value is required";
    } else {
      const numericValue = Number(formData.discount_value);
      if (!Number.isFinite(numericValue)) {
        newErrors.discount_value = "Discount value must be a valid number";
      } else if (numericValue < 0) {
        newErrors.discount_value = "Discount value must be non-negative";
      } else if (formData.discount_type === "percentage" && numericValue > 100) {
        newErrors.discount_value = "Percentage discount cannot exceed 100%";
      } else if (formData.discount_type === "fixed" && numericValue <= 0) {
        newErrors.discount_value = "Fixed discount must be greater than 0";
      }
    }

    if (formData.min_order_amount !== "" && formData.min_order_amount !== null && formData.min_order_amount !== undefined) {
      const numericValue = Number(formData.min_order_amount);
      if (!Number.isFinite(numericValue)) {
        newErrors.min_order_amount = "Minimum order amount must be a valid number";
      } else if (numericValue < 0) {
        newErrors.min_order_amount = "Minimum order amount must be non-negative";
      }
    }

    if (formData.max_discount !== "" && formData.max_discount !== null && formData.max_discount !== undefined) {
      const numericValue = Number(formData.max_discount);
      if (!Number.isFinite(numericValue)) {
        newErrors.max_discount = "Maximum discount must be a valid number";
      } else if (numericValue < 0) {
        newErrors.max_discount = "Maximum discount must be non-negative";
      }
    }

    if (formData.usage_limit !== "" && formData.usage_limit !== null && formData.usage_limit !== undefined) {
      const numericValue = Number(formData.usage_limit);
      if (!Number.isInteger(numericValue) || numericValue < 1) {
        newErrors.usage_limit = "Usage limit must be a positive integer";
      }
    }

    if (formData.per_user_limit !== "" && formData.per_user_limit !== null && formData.per_user_limit !== undefined) {
      const numericValue = Number(formData.per_user_limit);
      if (!Number.isInteger(numericValue) || numericValue < 1) {
        newErrors.per_user_limit = "Per user limit must be a positive integer";
      }
    }

    if (formData.expiry_date) {
      const expiryDate = new Date(formData.expiry_date);
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      if (expiryDate < today) {
        newErrors.expiry_date = "Expiry date cannot be before today";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (loading || isSubmitting) {
      return;
    }

    if (!validateForm()) {
      toast.error("Please fix the errors in the form");
      return;
    }

    setIsSubmitting(true);

    try {
      const shouldClose = await onSave?.({
        ...formData,
        code: formData.code.trim().toUpperCase(),
        usage_limit: formData.usage_limit === "" ? null : Number(formData.usage_limit),
        per_user_limit: formData.per_user_limit === "" ? 1 : Number(formData.per_user_limit),
      });

      if (shouldClose !== false) {
        onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-3xl rounded-2xl bg-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="coupon-modal-title">
        <div className="flex items-center justify-between border-b px-8 py-5">
          <div>
            <h2 id="coupon-modal-title" className="text-2xl font-bold">
              {coupon ? "Edit Coupon" : "Add Coupon"}
            </h2>
            <p className="mt-1 text-sm text-gray-500">Configure coupon details and discount settings.</p>
          </div>

          <button type="button" onClick={onClose} className="rounded-lg p-2 hover:bg-gray-100" disabled={loading || isSubmitting} aria-label="Close coupon modal">
            <FaTimes />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 p-8 md:grid-cols-2">
          {/* Coupon Code */}
          <div>
            <label htmlFor="coupon-code" className="mb-2 block font-medium">
              Coupon Code *
            </label>
            <input
              id="coupon-code"
              ref={codeInputRef}
              type="text"
              name="code"
              value={formData.code}
              onChange={handleChange}
              placeholder="WELCOME10"
              className={`w-full rounded-xl border ${errors.code ? "border-red-500" : "border-gray-300"} px-4 py-3 outline-none focus:border-[#C9A227]`}
              required
              disabled={loading || isSubmitting}
              maxLength={30}
            />
            {errors.code ? <p className="mt-1 text-sm text-red-500">{errors.code}</p> : null}
          </div>

          {/* Discount Type */}
          <div>
            <label htmlFor="discount-type" className="mb-2 block font-medium">
              Discount Type *
            </label>
            <select
              id="discount-type"
              name="discount_type"
              value={formData.discount_type}
              onChange={handleChange}
              className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-[#C9A227]"
              disabled={loading || isSubmitting}
            >
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed (₹)</option>
            </select>
          </div>

          {/* Description */}
          <div className="md:col-span-2">
            <label htmlFor="description" className="mb-2 block font-medium">
              Description
            </label>
            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleChange}
              rows={3}
              placeholder="Coupon description"
              className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-[#C9A227]"
              disabled={loading || isSubmitting}
            />
          </div>

          {/* Discount Value */}
          <div>
            <label htmlFor="discount-value" className="mb-2 block font-medium">
              Discount Value *
            </label>
            <input
              id="discount-value"
              type="number"
              name="discount_value"
              value={formData.discount_value}
              onChange={handleChange}
              placeholder={formData.discount_type === "percentage" ? "10" : "500"}
              className={`w-full rounded-xl border ${errors.discount_value ? "border-red-500" : "border-gray-300"} px-4 py-3 outline-none focus:border-[#C9A227]`}
              step={formData.discount_type === "percentage" ? "0.01" : "1"}
              min="0"
              required
              disabled={loading || isSubmitting}
            />
            {errors.discount_value ? <p className="mt-1 text-sm text-red-500">{errors.discount_value}</p> : null}
            <p className="mt-1 text-xs text-gray-500">
              {formData.discount_type === "percentage" ? "Enter percentage (e.g., 10 for 10%)" : "Enter fixed amount in rupees"}
            </p>
          </div>

          {/* Minimum Order Amount */}
          <div>
            <label htmlFor="minimum-order" className="mb-2 block font-medium">
              Minimum Order Amount
            </label>
            <input
              id="minimum-order"
              type="number"
              name="min_order_amount"
              value={formData.min_order_amount}
              onChange={handleChange}
              placeholder="5000"
              className={`w-full rounded-xl border ${errors.min_order_amount ? "border-red-500" : "border-gray-300"} px-4 py-3 outline-none focus:border-[#C9A227]`}
              min="0"
              disabled={loading || isSubmitting}
            />
            {errors.min_order_amount ? <p className="mt-1 text-sm text-red-500">{errors.min_order_amount}</p> : null}
          </div>

          {/* Maximum Discount */}
          <div>
            <label htmlFor="max-discount" className="mb-2 block font-medium">
              Maximum Discount (Optional)
            </label>
            <input
              id="max-discount"
              type="number"
              name="max_discount"
              value={formData.max_discount}
              onChange={handleChange}
              placeholder="1000"
              className={`w-full rounded-xl border ${errors.max_discount ? "border-red-500" : "border-gray-300"} px-4 py-3 outline-none focus:border-[#C9A227]`}
              min="0"
              disabled={loading || isSubmitting}
            />
            {errors.max_discount ? <p className="mt-1 text-sm text-red-500">{errors.max_discount}</p> : null}
            <p className="mt-1 text-xs text-gray-500">Only applicable for percentage discounts</p>
          </div>

          {/* Usage Limit */}
          <div>
            <label htmlFor="usage-limit" className="mb-2 block font-medium">
              Usage Limit
            </label>
            <input
              id="usage-limit"
              type="number"
              name="usage_limit"
              value={formData.usage_limit}
              onChange={handleChange}
              placeholder="100"
              min="1"
              className={`w-full rounded-xl border ${errors.usage_limit ? "border-red-500" : "border-gray-300"} px-4 py-3 outline-none focus:border-[#C9A227]`}
              disabled={loading || isSubmitting}
            />
            {errors.usage_limit ? <p className="mt-1 text-sm text-red-500">{errors.usage_limit}</p> : null}
            <p className="mt-1 text-xs text-gray-500">Leave empty for unlimited usage.</p>
          </div>

          {/* Per User Limit */}
          <div>
            <label htmlFor="per-user-limit" className="mb-2 block font-medium">
              Per User Limit
            </label>
            <input
              id="per-user-limit"
              type="number"
              name="per_user_limit"
              value={formData.per_user_limit}
              onChange={handleChange}
              min="1"
              className={`w-full rounded-xl border ${errors.per_user_limit ? "border-red-500" : "border-gray-300"} px-4 py-3 outline-none focus:border-[#C9A227]`}
              disabled={loading || isSubmitting}
            />
            {errors.per_user_limit ? <p className="mt-1 text-sm text-red-500">{errors.per_user_limit}</p> : null}
          </div>

          {/* Expiry Date */}
          <div>
            <label htmlFor="expiry-date" className="mb-2 block font-medium">
              Expiry Date (Optional)
            </label>
            <input
              id="expiry-date"
              type="date"
              name="expiry_date"
              value={formData.expiry_date}
              onChange={handleChange}
              className={`w-full rounded-xl border ${errors.expiry_date ? "border-red-500" : "border-gray-300"} px-4 py-3 outline-none focus:border-[#C9A227]`}
              disabled={loading || isSubmitting}
            />
            {errors.expiry_date ? <p className="mt-1 text-sm text-red-500">{errors.expiry_date}</p> : null}
          </div>

          {/* Is Active Checkbox */}
          <div className="flex items-center gap-3 pt-2">
            <label htmlFor="is-active" className="mb-2 block font-medium">
              Active
            </label>
            <input
              id="is-active"
              type="checkbox"
              name="is_active"
              checked={formData.is_active}
              onChange={handleChange}
              className="h-5 w-5 cursor-pointer rounded border-gray-300"
              disabled={loading || isSubmitting}
            />
            <span className="text-sm text-gray-600">{formData.is_active ? "Coupon is active" : "Coupon is inactive"}</span>
          </div>

          {/* Form Action Buttons */}
          <div className="flex justify-end gap-4 md:col-span-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-gray-300 px-6 py-3 hover:bg-gray-100 disabled:opacity-50"
              disabled={loading || isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#C9A227] px-8 py-3 font-semibold text-white transition hover:bg-[#b08d1f] disabled:opacity-50"
              disabled={loading || isSubmitting}
            >
              {loading || isSubmitting ? "Saving..." : coupon ? "Update Coupon" : "Save Coupon"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CouponModal;