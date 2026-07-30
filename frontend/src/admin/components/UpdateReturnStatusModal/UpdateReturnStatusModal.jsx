import { useEffect, useMemo, useState } from "react";
import { FaTimes, FaExclamationTriangle } from "react-icons/fa";

// ===========================================
// Status Options
// ===========================================

const STATUS_OPTIONS = [
  { value: "requested", label: "Requested" },
  { value: "under_review", label: "Under Review" },
  { value: "approved", label: "Approved" },
  { value: "pickup_scheduled", label: "Pickup Scheduled" },
  { value: "received", label: "Received" },
  { value: "refund_completed", label: "Refund Completed" },
  { value: "rejected", label: "Rejected" },
];

// Valid Status Transition Flow Rules (State Machine)
const ALLOWED_TRANSITIONS = {
  requested: ["under_review", "rejected"],
  under_review: ["approved", "rejected"],
  approved: ["pickup_scheduled", "rejected"],
  pickup_scheduled: ["received"],
  received: ["refund_completed"],
  refund_completed: [], // Terminal State
  rejected: [], // Terminal State
};

// ===========================================
// Status Badge Helper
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
      className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${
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
// Main Modal Component
// ===========================================

function UpdateReturnStatusModal({
  isOpen,
  onClose,
  returnData,
  onSave,
  loading = false,
}) {
  const [status, setStatus] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [refundAmount, setRefundAmount] = useState("");
  const [refundStatus, setRefundStatus] = useState("Pending");

  const currentStatus = useMemo(
    () => returnData?.status || "",
    [returnData]
  );

  // Allowed target statuses based on state machine rules
  const allowedNextStatuses = useMemo(() => {
    if (!currentStatus) return [];
    return ALLOWED_TRANSITIONS[currentStatus] || [];
  }, [currentStatus]);

  const isTerminalState = allowedNextStatuses.length === 0;

  // ===========================================
  // Initialize Form & Auto-Select Next Valid Step
  // ===========================================

  useEffect(() => {
    if (!returnData) return;

    const initialStatus = returnData.status || "";
    const nextValidOptions = ALLOWED_TRANSITIONS[initialStatus] || [];

    // Auto pre-select the logical next step if available, else keep current
    setStatus(nextValidOptions[0] || initialStatus);
    setAdminNotes(returnData.admin_notes || "");
    setRefundAmount(returnData.refund_amount ?? "");
    setRefundStatus(returnData.refund_status || "Pending");
  }, [returnData]);

  // ===========================================
  // Event Listeners (ESC & Scroll Lock)
  // ===========================================

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };

    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [isOpen, onClose]);

  // ===========================================
  // Form Validation
  // ===========================================

  const isRefundRequired = status === "refund_completed";

  const isFormValid = useMemo(() => {
    // Basic presence & state change check
    if (!status || status === currentStatus) return false;

    // Transition validation check
    if (!allowedNextStatuses.includes(status)) {
      return false;
    }

    // Refund validation if switching to refund_completed
    if (
      isRefundRequired &&
      (!refundAmount || Number(refundAmount) <= 0)
    ) {
      return false;
    }

    return true;
  }, [status, currentStatus, allowedNextStatuses, isRefundRequired, refundAmount]);

  // ===========================================
  // Submit Handler (with Defensive Guards)
  // ===========================================

  const handleSubmit = () => {
    // Double-layer protection: check validity AND explicitly verify status transition
    if (!isFormValid || !allowedNextStatuses.includes(status)) {
      return;
    }

    onSave?.({
      return_id: returnData.return_id,
      status,
      admin_notes: adminNotes.trim(),
      refund_amount: isRefundRequired ? Number(refundAmount) : null,
      refund_status: isRefundRequired ? refundStatus : null,
    });
  };

  if (!isOpen || !returnData) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-200 bg-white px-8 py-6">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">
              Update Return Status
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Review and update return request transition
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-gray-300 p-3 text-gray-600 transition hover:bg-gray-100"
          >
            <FaTimes />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-8">
          {/* Current Status Overview */}
          <div className="rounded-2xl border border-gray-200 bg-gray-50 p-6">
            <h3 className="mb-5 text-lg font-bold text-gray-900">
              Current Status
            </h3>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Existing Status</p>
                <div className="mt-2">{getStatusBadge(currentStatus)}</div>
              </div>
              <div className="text-right">
                <p className="text-sm text-gray-500">Return ID</p>
                <p className="mt-2 font-semibold text-gray-900">
                  RTN{String(returnData.return_id).padStart(6, "0")}
                </p>
              </div>
            </div>
          </div>

          {/* New Status Select */}
          <div className="mt-6">
            <label className="mb-2 block text-sm font-semibold text-gray-700">
              New Status
            </label>
            <select
              value={status}
              disabled={isTerminalState}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 outline-none transition focus:border-[#C9A227] focus:ring-2 focus:ring-[#C9A227]/20 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:opacity-75"
            >
              {STATUS_OPTIONS.map((option) => {
                const isCurrent = option.value === currentStatus;
                const isAllowed = allowedNextStatuses.includes(option.value);

                return (
                  <option
                    key={option.value}
                    value={option.value}
                    disabled={isCurrent || !isAllowed}
                  >
                    {option.label}{" "}
                    {isCurrent
                      ? "(Current)"
                      : !isAllowed
                      ? "(Invalid Transition)"
                      : ""}
                  </option>
                );
              })}
            </select>

            {/* Terminal State Alert Banner */}
            {isTerminalState && (
              <div className="mt-3 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                <FaExclamationTriangle className="h-5 w-5 shrink-0 text-amber-600" />
                <p>
                  This return has reached its final state (<strong>{currentStatus.replaceAll("_", " ")}</strong>) and cannot be updated further.
                </p>
              </div>
            )}
          </div>

          {/* Live Preview */}
          <div className="mt-5 rounded-xl border border-dashed border-[#C9A227]/40 bg-[#FFFBEF] p-5">
            <p className="text-sm text-gray-500">Updated Status Preview</p>
            <div className="mt-3">{getStatusBadge(status)}</div>
          </div>

          {/* Admin Notes */}
          <div className="mt-6">
            <label className="mb-2 block text-sm font-semibold text-gray-700">
              Admin Notes
            </label>
            <textarea
              rows={5}
              maxLength={500}
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              placeholder="Write internal notes..."
              className="w-full resize-none rounded-xl border border-gray-300 px-4 py-3 outline-none transition focus:border-[#C9A227] focus:ring-2 focus:ring-[#C9A227]/20"
            />
            <div className="mt-2 flex justify-end">
              <span className="text-xs text-gray-400">
                {adminNotes.length}/500
              </span>
            </div>
          </div>

          {/* Refund Details Section */}
          {status === "refund_completed" && (
            <div className="mt-6 rounded-2xl border border-green-200 bg-green-50 p-6">
              <h3 className="mb-5 text-lg font-bold text-gray-900">
                Refund Details
              </h3>
              <div className="space-y-5">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Refund Amount
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(e.target.value)}
                    placeholder="Enter refund amount (e.g. 1499.50)"
                    className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none transition focus:border-[#C9A227] focus:ring-2 focus:ring-[#C9A227]/20"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Refund Status
                  </label>
                  <select
                    value={refundStatus}
                    onChange={(e) => setRefundStatus(e.target.value)}
                    className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none transition focus:border-[#C9A227] focus:ring-2 focus:ring-[#C9A227]/20"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Processing">Processing</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="sticky bottom-0 flex flex-col-reverse justify-end gap-3 border-t border-gray-200 bg-white px-8 py-5 md:flex-row">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-xl border border-gray-300 px-6 py-3 font-medium text-gray-700 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={!isFormValid || loading || isTerminalState}
            className="flex min-w-[170px] items-center justify-center rounded-xl bg-[#C9A227] px-6 py-3 font-medium text-white shadow-sm transition hover:bg-[#B8860B] hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <svg
                  className="mr-2 h-5 w-5 animate-spin"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <circle
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                    className="opacity-25"
                  />
                  <path
                    fill="currentColor"
                    className="opacity-75"
                    d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                  />
                </svg>
                Updating...
              </>
            ) : (
              "Update Status"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default UpdateReturnStatusModal;