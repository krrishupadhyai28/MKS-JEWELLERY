import { FaExclamationTriangle } from "react-icons/fa";
import { format } from "date-fns";

function DeleteCouponModal({
  open,
  onClose,
  coupon,
  onDelete,
  loading = false,
}) {
  if (!open || !coupon) return null;

  const formatCurrency = (value) => {
    return parseFloat(value).toLocaleString("en-IN");
  };

  const formatDate = (dateString) => {
    if (!dateString) return "No Expiry";
    return format(new Date(dateString), "dd MMM yyyy");
  };

  const formatDiscount = () => {
    if (coupon.discount_type === "percentage") {
      return `${coupon.discount_value}%`;
    } else {
      return `₹${formatCurrency(coupon.discount_value)}`;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">

      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl">

        {/* Header */}

        <div className="flex flex-col items-center border-b px-8 py-6">

          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-red-100">

            <FaExclamationTriangle
              size={36}
              className="text-red-600"
            />

          </div>

          <h2 className="mt-5 text-2xl font-bold text-gray-900">
            Delete Coupon
          </h2>

          <p className="mt-3 text-center text-gray-500">
            Are you sure you want to delete
            <span className="font-semibold">
              {" "}
              "{coupon.code}"{" "}
            </span>
            ?
          </p>

          <p className="mt-2 text-center text-sm text-red-500">
            This action cannot be undone.
          </p>

        </div>

        {/* Coupon Details */}

        <div className="space-y-4 px-8 py-6">

          <div className="flex justify-between">

            <span className="text-gray-500">
              Discount
            </span>

            <span className="font-medium">
              {formatDiscount()}
            </span>

          </div>

          <div className="flex justify-between">

            <span className="text-gray-500">
              Type
            </span>

            <span className="capitalize font-medium">
              {coupon.discount_type}
            </span>

          </div>

          <div className="flex justify-between">

            <span className="text-gray-500">
              Status
            </span>

            <span className="font-medium">
              {coupon.is_active ? "Active" : "Inactive"}
            </span>

          </div>

          <div className="flex justify-between">

            <span className="text-gray-500">
              Expiry
            </span>

            <span className="font-medium">
              {formatDate(coupon.expiry_date)}
            </span>

          </div>

        </div>

        {/* Footer */}

        <div className="flex justify-end gap-4 border-t px-8 py-5">

          <button
            onClick={onClose}
            className="rounded-xl border border-gray-300 px-6 py-3 font-medium transition hover:bg-gray-100 disabled:opacity-50"
            disabled={loading}
          >
            Cancel
          </button>

          <button
            onClick={() => onDelete(coupon)}
            className="rounded-xl bg-red-600 px-6 py-3 font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
            disabled={loading}
          >
            {loading ? "Deleting..." : "Delete Coupon"}
          </button>

        </div>

      </div>

    </div>
  );
}

export default DeleteCouponModal;