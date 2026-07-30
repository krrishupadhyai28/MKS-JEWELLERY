import { useState, useEffect } from "react";
import { FaTimes } from "react-icons/fa";

const statusOptions = [
  { label: "Pending", value: "pending" },
  { label: "Processing", value: "confirmed" },
  { label: "Shipped", value: "shipped" },
  { label: "Delivered", value: "delivered" },
  { label: "Cancelled", value: "cancelled" },
];

function UpdateStatusModal({ open, onClose, order, onSave }) {
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (order) {
      const initialStatus =
        order.status === "Processing"
          ? "confirmed"
          : order.status?.toLowerCase();
      setStatus(initialStatus || "pending");
    }
  }, [order]);

  // 1. Reset saving state whenever modal closes
  useEffect(() => {
    if (!open) {
      setSaving(false);
    }
  }, [open]);

  if (!open || !order) return null;

  // Safe handler to prevent closing while request is in flight
  const handleSafeClose = () => {
    if (saving) return; // 2. Guard against closing during save operation
    onClose();
  };

  const currentStatus =
    order.status === "Processing"
      ? "confirmed"
      : order.status?.toLowerCase();
  const isChanged = status !== currentStatus;

  // Try-Catch error boundary logic
  const handleSubmit = async () => {
    setSaving(true);
    try {
      await onSave({
        ...order,
        status,
      });
    } catch (error) {
      console.error("Failed to update status:", error);
    } finally {
      setSaving(false);
    }
  };

  const currentOrderId = order.order_id || order.id;

  const pipelineSteps = statusOptions.filter((s) => s.value !== "cancelled");
  const currentStepIndex = pipelineSteps.findIndex((s) => s.value === status);

  return (
    /* Backdrop click locked when saving */
    <div
      onClick={handleSafeClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()} // Stop propagation so modal content click doesn't trigger close
        className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b px-6 py-5">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">
              Update Order Status
            </h2>
            <p className="mt-2 text-sm text-gray-500">
              Order #MK{String(currentOrderId).padStart(6, "0")}
            </p>
          </div>
          <button
            onClick={handleSafeClose}
            disabled={saving}
            title="Close"
            aria-label="Close update status dialog"
            className="rounded-xl p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#C9A227] disabled:opacity-50"
          >
            <FaTimes />
          </button>
        </div>

        {/* Modal Body */}
        <div className="space-y-5 p-6">
          {/* Customer Card */}
          <div className="rounded-xl border border-gray-100 bg-gray-50 p-5">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#C9A227] font-bold text-white shadow-sm">
                {(order.customer_name || "U")
                  .split(" ")
                  .map((word) => word[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </div>

              <div>
                <h3 className="font-semibold text-gray-900">
                  {order.customer_name || "Guest Customer"}
                </h3>
                <p className="text-sm text-gray-500">
                  {order.customer_email || "No email provided"}
                </p>
                <p className="text-sm text-gray-500">
                  {order.customer_phone || "N/A"}
                </p>
              </div>
            </div>
          </div>

          {/* Lifecycle Progress Bar */}
          <div className="rounded-xl border border-gray-100 bg-gray-50 p-4">
            <p className="mb-3 text-xs font-semibold tracking-wider text-gray-400 uppercase">
              Order Lifecycle
            </p>
            <div className="flex items-center justify-between">
              {pipelineSteps.map((step, idx) => {
                const isActive = status === step.value;
                const isPassed =
                  currentStepIndex > idx && status !== "cancelled";

                return (
                  <div key={step.value} className="flex flex-1 items-center">
                    <div className="flex flex-col items-center">
                      <div
                        className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold transition-all ${
                          isActive
                            ? "scale-110 bg-[#C9A227] text-white ring-4 ring-[#C9A227]/20"
                            : isPassed
                            ? "bg-[#C9A227]/80 text-white"
                            : "bg-gray-200 text-gray-500"
                        }`}
                      >
                        {idx + 1}
                      </div>
                      <span
                        className={`mt-1.5 text-[10px] font-semibold ${
                          isActive
                            ? "text-[#C9A227]"
                            : isPassed
                            ? "text-gray-700"
                            : "text-gray-400"
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>
                    {idx < pipelineSteps.length - 1 && (
                      <div
                        className={`mx-1 h-0.5 flex-1 transition-all ${
                          isPassed || (isActive && currentStepIndex > idx)
                            ? "bg-[#C9A227]"
                            : "bg-gray-200"
                        }`}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {status === "cancelled" && (
              <div className="mt-3 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-3 py-2">
                <span className="text-xs font-semibold text-red-700">
                  ⛔ Order Cancelled (Outside Standard Pipeline)
                </span>
              </div>
            )}
          </div>

          {/* Status Select */}
          <div>
            <label className="mb-2 block text-sm font-semibold text-gray-700">
              Order Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              disabled={saving}
              className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 font-medium outline-none transition-all focus:border-[#C9A227] focus:ring-2 focus:ring-[#C9A227]/20 disabled:cursor-not-allowed disabled:bg-gray-100"
            >
              {statusOptions.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          {/* Status Preview */}
          <div className="rounded-xl border border-amber-100 bg-[#FFF8E5] p-4">
            <p className="text-sm font-medium text-amber-800">
              Selected Status:
            </p>
            <div className="mt-2">
              <span
                className={`inline-block rounded-full px-4 py-1 text-xs font-bold text-white shadow-sm ${
                  status === "cancelled" ? "bg-red-600" : "bg-[#C9A227]"
                }`}
              >
                {statusOptions.find((s) => s.value === status)?.label}
              </span>
            </div>
          </div>

          {/* Warning Message */}
          {status === "cancelled" ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4">
              <p className="text-sm font-medium text-red-700">
                ⚠️ Cancelling this order may not be reversible. Please confirm
                before updating.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
              <p className="text-sm text-blue-700">
                Updating the order status will be reflected in the customer's
                account immediately.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t bg-gray-50 px-6 py-5">
          <p className="hidden text-sm text-gray-500 sm:block">
            Confirm before updating.
          </p>
          <div className="flex w-full justify-end gap-3 sm:w-auto">
            <button
              onClick={handleSafeClose}
              disabled={saving}
              className="rounded-xl border border-gray-300 px-5 py-3 font-medium text-gray-700 transition hover:bg-gray-100 disabled:opacity-50"
            >
              Cancel
            </button>

            {/* 3. Spinner Loading State */}
            <button
              onClick={handleSubmit}
              disabled={!isChanged || saving}
              className={`rounded-xl px-6 py-3 font-semibold transition ${
                isChanged && !saving
                  ? "bg-[#C9A227] text-white shadow-md hover:bg-[#b08d1f] active:scale-95"
                  : "cursor-not-allowed bg-gray-300 text-gray-500"
              }`}
            >
              {saving ? (
                <span className="flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Updating...
                </span>
              ) : (
                "Update Status"
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default UpdateStatusModal;