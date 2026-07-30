import {
  FaEye,
  FaEdit,
  FaTrash,
} from "react-icons/fa";
import { format } from "date-fns";

const isCouponExpired = (coupon) => {
  if (!coupon.expiry_date) return false;

  const expiryDate = new Date(coupon.expiry_date);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return expiryDate < today;
};

function CouponRow({
  coupon,
  onView,
  onEdit,
  onDelete,
  onToggleStatus,
}) {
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

  const formatDiscount = () => {
    if (coupon.discount_type === "percentage") {
      return `${coupon.discount_value}%`;
    }

    return `₹${formatCurrency(coupon.discount_value)}`;
  };

  const expiryDate = coupon.expiry_date
    ? format(new Date(coupon.expiry_date), "dd MMM yyyy")
    : "No Expiry";

  // Usage Logic
  const usageText =
    coupon.usage_limit === null || coupon.usage_limit === undefined
      ? "Unlimited"
      : `${coupon.used_count || 0} / ${coupon.usage_limit}`;

  const usageLimitReached =
    coupon.usage_limit !== null &&
    coupon.usage_limit !== undefined &&
    Number(coupon.used_count || 0) >= Number(coupon.usage_limit);

  return (
    <tr className="border-b transition hover:bg-gray-50">
      <td className="px-6 py-4">
        <div>
          <h3 className="font-semibold text-gray-900">{coupon.code}</h3>
          <p className="mt-1 text-xs text-gray-500">
            ID: {coupon.coupon_id?.slice(0, 8)}...
          </p>
        </div>
      </td>

      <td className="px-6 py-4 text-center capitalize">{coupon.discount_type}</td>

      <td className="px-6 py-4 text-center font-semibold text-[#C9A227]">
        {formatDiscount()}
      </td>

      <td className="px-6 py-4 text-center">₹{formatCurrency(coupon.min_order_amount || 0)}</td>

      <td className="px-6 py-4 text-center text-sm">{expiryDate}</td>

      {/* Usage Column */}
      <td className="px-6 py-4 text-center">
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            usageLimitReached
              ? "bg-red-100 text-red-700"
              : coupon.usage_limit
              ? "bg-blue-100 text-blue-700"
              : "bg-gray-100 text-gray-700"
          }`}
        >
          {usageText}
        </span>
      </td>

      <td className="px-6 py-4 text-center">
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusColor()}`}>
          {getStatus()}
        </span>
      </td>

      <td className="px-6 py-4">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => onToggleStatus(coupon)}
            aria-label={`Toggle ${coupon.code} status`}
            aria-pressed={coupon.is_active}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition ${
              coupon.is_active ? "bg-[#C9A227]" : "bg-gray-300"
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                coupon.is_active ? "translate-x-5" : "translate-x-1"
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => onView(coupon)}
            className="rounded-lg bg-blue-50 p-2 text-blue-600 transition hover:bg-blue-100"
            title="View"
          >
            <FaEye />
          </button>

          <button
            type="button"
            onClick={() => onEdit(coupon)}
            className="rounded-lg bg-yellow-50 p-2 text-yellow-600 transition hover:bg-yellow-100"
            title="Edit"
          >
            <FaEdit />
          </button>

          <button
            type="button"
            onClick={() => onDelete(coupon)}
            className="rounded-lg bg-red-50 p-2 text-red-600 transition hover:bg-red-100"
            title="Delete"
          >
            <FaTrash />
          </button>
        </div>
      </td>
    </tr>
  );
}

export default CouponRow;