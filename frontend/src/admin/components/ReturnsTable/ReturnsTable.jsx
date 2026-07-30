import { useState } from "react";
import {
  FaEye,
  FaSyncAlt,
  FaBoxOpen,
  FaCopy,
  FaCheck,
} from "react-icons/fa";

// ===========================================
// Helper: Reusable Date Formatter
// ===========================================
const formatDate = (date) => {
  if (!date) return "N/A";

  const parsedDate = new Date(date);
  if (isNaN(parsedDate.getTime())) return "N/A";

  return parsedDate.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

// ===========================================
// Status Badge
// ===========================================
const getStatusBadge = (status = "") => {
  const value = status.toLowerCase();

  const styles = {
    requested: "bg-blue-100 text-blue-700 border-blue-200",
    under_review: "bg-amber-100 text-amber-700 border-amber-200",
    approved: "bg-green-100 text-green-700 border-green-200",
    pickup_scheduled: "bg-purple-100 text-purple-700 border-purple-200",
    received: "bg-indigo-100 text-indigo-700 border-indigo-200",
    refund_completed: "bg-emerald-100 text-emerald-700 border-emerald-200",
    rejected: "bg-red-100 text-red-700 border-red-200",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${
        styles[value] || "bg-gray-100 text-gray-700 border-gray-200"
      }`}
    >
      {value
        .replaceAll("_", " ")
        .replace(/\b\w/g, (c) => c.toUpperCase())}
    </span>
  );
};

// ===========================================
// Reason Badge
// ===========================================
const getReasonBadge = (reason = "") => {
  return (
    <span className="inline-flex rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700">
      {reason || "No Reason"}
    </span>
  );
};

// ===========================================
// Sub-component: Copyable Return ID
// ===========================================
function ReturnIdBadge({ returnId }) {
  const [copied, setCopied] = useState(false);
  const formattedId = `RTN${String(returnId).padStart(6, "0")}`;

  const handleCopy = async (e) => {
    e.stopPropagation();

    try {
      await navigator.clipboard.writeText(formattedId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error("Failed to copy Return ID:", error);
    }
  };

  return (
    <div className="group/copy flex items-center gap-1.5">
      <p className="font-semibold text-gray-900">{formattedId}</p>
      <button
        type="button"
        onClick={handleCopy}
        title="Copy Return ID"
        aria-label="Copy Return ID"
        className="text-gray-400 opacity-100 transition-opacity hover:text-[#C9A227] md:opacity-0 md:group-hover/copy:opacity-100"
      >
        {copied ? (
          <FaCheck className="text-xs text-green-600" />
        ) : (
          <FaCopy className="text-xs" />
        )}
      </button>
      {copied && (
        <span className="text-[10px] font-bold text-green-600">Copied!</span>
      )}
    </div>
  );
}

// ===========================================
// Main Component
// ===========================================
function ReturnsTable({
  returns = [],
  loading = false,
  onView,
  onStatus,
}) {
  // ===========================
  // Loading State
  // ===========================
  if (loading) {
    return (
      <div className="rounded-3xl border border-gray-200 bg-white p-16 shadow-sm">
        <div className="flex flex-col items-center justify-center">
          <div className="h-14 w-14 animate-spin rounded-full border-4 border-gray-200 border-t-[#C9A227] shadow-lg" />
          <p className="mt-6 text-lg font-semibold text-gray-700">
            Loading Return Requests...
          </p>
          <p className="mt-2 text-sm text-gray-500">
            Please wait while we fetch the latest data.
          </p>
        </div>
      </div>
    );
  }

  // ===========================
  // Empty State
  // ===========================
  if (!returns || !returns.length) {
    return (
      <div className="rounded-3xl border border-dashed border-gray-300 bg-white p-20 text-center shadow-sm">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-gray-100">
          <FaBoxOpen className="text-3xl text-gray-400" />
        </div>
        <h3 className="mt-6 text-2xl font-bold text-gray-900">
          No Return Requests
        </h3>
        <p className="mx-auto mt-3 max-w-md text-gray-500">
          There are currently no customer return requests.
          New requests will automatically appear here.
        </p>
      </div>
    );
  }

  // ===========================
  // Main Table
  // ===========================
  return (
    <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="min-w-full border-collapse">
          {/* Header */}
          <thead className="sticky top-0 z-10 border-b border-gray-200 bg-gray-50">
            <tr>
              <th className="px-6 py-4 text-left text-xs font-bold uppercase tracking-wider text-gray-500">
                Return
              </th>
              <th className="px-6 py-4 text-left text-xs font-bold uppercase tracking-wider text-gray-500">
                Customer
              </th>
              <th className="px-6 py-4 text-left text-xs font-bold uppercase tracking-wider text-gray-500">
                Reason
              </th>
              <th className="px-6 py-4 text-left text-xs font-bold uppercase tracking-wider text-gray-500">
                Status
              </th>
              <th className="px-6 py-4 text-left text-xs font-bold uppercase tracking-wider text-gray-500">
                Requested
              </th>
              <th className="px-6 py-4 text-right text-xs font-bold uppercase tracking-wider text-gray-500">
                Actions
              </th>
            </tr>
          </thead>

          {/* Body */}
          <tbody className="divide-y divide-gray-100">
            {returns.map((item) => {
              const initials =
                item.customer_name
                  ?.split(" ")
                  .map((word) => word[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase() || "CU";

              const rawDate = item.requested_at || item.created_at;

              return (
                <tr
                  key={item.return_id}
                  className="cursor-default transition-colors hover:bg-[#FFF9EC]"
                >
                  {/* Return ID */}
                  <td className="px-6 py-5">
                    <div className="space-y-1">
                      <ReturnIdBadge returnId={item.return_id} />
                      <p className="text-sm text-gray-500">
                        Order #MK{String(item.order_id).padStart(6, "0")}
                      </p>
                    </div>
                  </td>

                  {/* Customer */}
                  <td className="px-6 py-5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#D4AF37] to-[#B8860B] text-sm font-bold text-white shadow-sm">
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-gray-900">
                          {item.customer_name || "Unknown"}
                        </p>
                        <p className="truncate text-sm text-gray-500">
                          {item.customer_email || "N/A"}
                        </p>
                      </div>
                    </div>
                  </td>

                  {/* Reason */}
                  <td className="px-6 py-5">
                    {getReasonBadge(item.reason)}
                  </td>

                  {/* Status */}
                  <td className="px-6 py-5">
                    {getStatusBadge(item.status)}
                  </td>

                  {/* Date */}
                  <td className="px-6 py-5">
                    <p className="text-sm text-gray-700">
                      {formatDate(rawDate)}
                    </p>
                  </td>

                  {/* Actions */}
                  <td className="whitespace-nowrap px-6 py-5">
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => onView?.(item)}
                        className="inline-flex items-center gap-2 rounded-xl border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100 active:scale-95"
                      >
                        <FaEye />
                        View Details
                      </button>

                      <button
                        type="button"
                        onClick={() => onStatus?.(item)}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#C9A227] px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-[#B8860B] hover:shadow-md active:scale-95"
                      >
                        <FaSyncAlt />
                        Update Status
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default ReturnsTable;