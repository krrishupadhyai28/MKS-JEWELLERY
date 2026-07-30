import { FaTimes, FaTicketAlt } from "react-icons/fa";
import { format } from "date-fns";

const isCouponExpired = (coupon) => {
  if (!coupon.expiry_date) return false;

  const expiryDate = new Date(coupon.expiry_date);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return expiryDate < today;
};

function ViewCouponModal({ open, onClose, coupon }) {
  if (!open || !coupon) return null;

  const getStatusColor = () => {
    if (isCouponExpired(coupon)) {
      return "bg-red-100 text-red-700";
    }

    if (!coupon.is_active) {
      return "bg-gray-100 text-gray-700";
    }

    return "bg-green-100 text-green-700";
  };

  const getStatus = () => {
    if (isCouponExpired(coupon)) {
      return "Expired";
    }

    if (!coupon.is_active) {
      return "Inactive";
    }

    return "Active";
  };

  const formatCurrency = (value) => {
    return Number(value || 0).toLocaleString("en-IN");
  };

  const formatDate = (dateString) => {
    if (!dateString) return "No Expiry";
    return format(new Date(dateString), "dd MMM yyyy");
  };

  const formatDiscount = () => {
    if (coupon.discount_type === "percentage") {
      return `${coupon.discount_value}%`;
    }

    return `₹${formatCurrency(coupon.discount_value)}`;
  };

  // Usage calculations
  const usageLimit =
    coupon.usage_limit === null || coupon.usage_limit === undefined
      ? "Unlimited"
      : coupon.usage_limit;

  const usedCount = coupon.used_count || 0;

  const remainingUsage =
    coupon.usage_limit === null || coupon.usage_limit === undefined
      ? "Unlimited"
      : Math.max(Number(coupon.usage_limit) - Number(usedCount), 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div
        className="w-full max-w-4xl rounded-2xl bg-white shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="coupon-details-title"
      >
        <div className="flex items-center justify-between border-b px-8 py-6">
          <div>
            <h2
              id="coupon-details-title"
              className="flex items-center gap-3 text-2xl font-bold"
            >
              <FaTicketAlt className="text-[#C9A227]" />
              Coupon Details
            </h2>
            <p className="mt-2 text-sm text-gray-500">
              Coupon Code: {coupon.code}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 hover:bg-gray-100"
            aria-label="Close coupon details"
          >
            <FaTimes size={20} />
          </button>
        </div>

        <div className="grid gap-8 p-8 md:grid-cols-2">
          {/* Coupon Information */}
          <div className="space-y-6">
            <div className="rounded-2xl border p-6">
              <h3 className="mb-5 text-lg font-semibold">Coupon Information</h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Coupon Code</span>
                  <span className="font-bold text-[#C9A227]">
                    {coupon.code}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Discount Type</span>
                  <span className="capitalize font-medium">
                    {coupon.discount_type}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Discount Amount</span>
                  <span className="font-semibold">{formatDiscount()}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Minimum Order Amount</span>
                  <span className="font-semibold">
                    ₹{formatCurrency(coupon.min_order_amount || 0)}
                  </span>
                </div>

                {coupon.description ? (
                  <div className="flex items-start justify-between gap-4">
                    <span className="text-gray-500">Description</span>
                    <span className="max-w-xs text-right font-medium">
                      {coupon.description}
                    </span>
                  </div>
                ) : null}

                {coupon.max_discount ? (
                  <div className="flex items-center justify-between">
                    <span className="text-gray-500">Maximum Discount</span>
                    <span className="font-semibold">
                      ₹{formatCurrency(coupon.max_discount)}
                    </span>
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          {/* Validity & Status */}
          <div className="space-y-6">
            <div className="rounded-2xl border p-6">
              <h3 className="mb-5 text-lg font-semibold">Validity & Status</h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Expiry Date</span>
                  <span className="font-semibold">
                    {formatDate(coupon.expiry_date)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Created</span>
                  <span className="font-semibold">
                    {formatDate(coupon.created_at)}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Usage Limit</span>
                  <span className="font-semibold">{usageLimit}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Used Count</span>
                  <span className="font-semibold">{usedCount}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Remaining Usage</span>
                  <span className="font-semibold">{remainingUsage}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Per User Limit</span>
                  <span className="font-semibold">
                    {coupon.per_user_limit || 1}
                  </span>
                </div>

                {coupon.updated_at && (
                  <div className="flex items-center justify-between">
                    <span className="text-gray-500">Last Updated</span>
                    <span className="font-semibold">
                      {formatDate(coupon.updated_at)}
                    </span>
                  </div>
                )}

                <div className="mt-6 flex items-center justify-between">
                  <span className="text-gray-500">Current Status</span>
                  <span
                    className={`rounded-full px-4 py-2 text-sm font-semibold ${getStatusColor()}`}
                  >
                    {getStatus()}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t px-8 py-5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#C9A227] px-6 py-3 font-semibold text-white transition hover:bg-[#b08d1f]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default ViewCouponModal;