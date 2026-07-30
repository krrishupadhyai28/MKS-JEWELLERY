import { FaEye, FaSyncAlt, FaFileInvoice } from "react-icons/fa";

// Status Text Mapping
const formatStatus = (status) => {
  switch (status) {
    case "pending":
      return "Pending";
    case "confirmed":
      return "Processing";
    case "shipped":
      return "Shipped";
    case "delivered":
      return "Delivered";
    case "cancelled":
      return "Cancelled";
    default:
      return status;
  }
};

// Status Color Mapping
const getStatusColor = (status) => {
  switch (status) {
    case "pending":
      return "bg-orange-100 text-orange-700";
    case "confirmed":
      return "bg-yellow-100 text-yellow-700";
    case "shipped":
      return "bg-blue-100 text-blue-700";
    case "delivered":
      return "bg-green-100 text-green-700";
    case "cancelled":
      return "bg-red-100 text-red-700";
    default:
      return "bg-gray-100 text-gray-700";
  }
};

function OrderRow({ order, onView, onStatus, onInvoice }) {
  return (
    <tr className="border-b border-gray-100 transition-all duration-200 hover:bg-[#FCFBF8]">
      {/* Order ID */}
      <td className="px-6 py-4 font-semibold text-[#C9A227]">
        #MK{String(order.order_id).padStart(6, "0")}
      </td>

      {/* Customer Avatar & Details */}
      <td className="px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#C9A227] text-sm font-bold text-white">
            {(order.customer_name || "U")
              .split(" ")
              .map((word) => word[0])
              .join("")
              .slice(0, 2)
              .toUpperCase()}
          </div>

          <div>
            <h3 className="font-semibold text-gray-900">
              {order.customer_name}
            </h3>
            <p className="text-xs text-gray-500">{order.customer_email}</p>
          </div>
        </div>
      </td>

      {/* Amount */}
      <td className="px-6 py-4">
        <span className="text-lg font-bold text-gray-900">
          ₹
          {Number(
            order.final_amount ?? order.total_amount ?? 0
          ).toLocaleString("en-IN")}
        </span>
      </td>

      {/* Status */}
      <td className="px-6 py-4">
        <span
          className={`inline-flex items-center rounded-full px-4 py-2 text-xs font-bold shadow-sm ${getStatusColor(
            order.status
          )}`}
        >
          {formatStatus(order.status)}
        </span>
      </td>

      {/* Date */}
      <td className="px-6 py-4 text-gray-600">
        {new Date(order.created_at).toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })}
      </td>

      {/* Actions */}
      <td className="px-6 py-4">
        <div className="flex justify-center gap-3">
          <button
            onClick={() => onView(order)}
            className="rounded-xl bg-blue-50 p-2.5 text-blue-600 transition-all duration-200 hover:scale-105 hover:bg-blue-100"
            title="View Details"
          >
            <FaEye />
          </button>

          <button
            onClick={() => onStatus(order)}
            className="rounded-xl bg-[#FFF8E5] p-2.5 text-[#C9A227] transition-all duration-200 hover:scale-105 hover:bg-[#F5E8B2]"
            title="Update Status"
          >
            <FaSyncAlt />
          </button>

          <button
            onClick={() => onInvoice(order)}
            className="rounded-xl bg-green-50 p-2.5 text-green-600 transition-all duration-200 hover:scale-105 hover:bg-green-100"
            title="Generate Invoice"
          >
            <FaFileInvoice />
          </button>
        </div>
      </td>
    </tr>
  );
}

export default OrderRow;