import {
  FaEye,
  FaEdit,
  FaTrash,
} from "react-icons/fa";
import { format } from "date-fns";

function CouponRow({
  coupon,
  onView,
  onEdit,
  onDelete,
}) {
  const getStatusColor = (coupon) => {
    if (!coupon.is_active) {
      return "bg-gray-100 text-gray-700";
    }
    
    if (coupon.expiry_date && new Date(coupon.expiry_date) < new Date()) {
      return "bg-red-100 text-red-700";
    }

    return "bg-green-100 text-green-700";
  };

  const getStatus = (coupon) => {
    if (!coupon.is_active) {
      return "Inactive";
    }
    
    if (coupon.expiry_date && new Date(coupon.expiry_date) < new Date()) {
      return "Expired";
    }

    return "Active";
  };

  const formatCurrency = (value) => {
    return parseFloat(value).toLocaleString("en-IN");
  };

  const formatDiscount = () => {
    if (coupon.discount_type === "percentage") {
      return `${coupon.discount_value}%`;
    } else {
      return `₹${formatCurrency(coupon.discount_value)}`;
    }
  };

  const expiryDate = coupon.expiry_date
    ? format(new Date(coupon.expiry_date), "dd MMM yyyy")
    : "No Expiry";

  return (
    <tr className="border-b transition hover:bg-gray-50">

      {/* Coupon Code */}

      <td className="px-6 py-4">

        <div>

          <h3 className="font-semibold text-gray-900">
            {coupon.code}
          </h3>

          <p className="text-xs text-gray-500">
            ID : {coupon.coupon_id.substring(0, 8)}...
          </p>

        </div>

      </td>

      {/* Type */}

      <td className="px-6 py-4 text-center capitalize">
        {coupon.discount_type}
      </td>

      {/* Discount */}

      <td className="px-6 py-4 text-center font-semibold text-[#C9A227]">
        {formatDiscount()}
      </td>

      {/* Minimum Order */}

      <td className="px-6 py-4 text-center">
        ₹{formatCurrency(coupon.min_order_amount || 0)}
      </td>

      {/* Expiry */}

      <td className="px-6 py-4 text-center text-sm">
        {expiryDate}
      </td>

      {/* Status */}

      <td className="px-6 py-4 text-center">

        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusColor(
            coupon
          )}`}
        >
          {getStatus(coupon)}
        </span>

      </td>

      {/* Actions */}

      <td className="px-6 py-4">

        <div className="flex justify-center gap-3">

          <button
            onClick={() => onView(coupon)}
            className="rounded-lg bg-blue-50 p-2 text-blue-600 transition hover:bg-blue-100"
            title="View"
          >
            <FaEye />
          </button>

          <button
            onClick={() => onEdit(coupon)}
            className="rounded-lg bg-yellow-50 p-2 text-yellow-600 transition hover:bg-yellow-100"
            title="Edit"
          >
            <FaEdit />
          </button>

          <button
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