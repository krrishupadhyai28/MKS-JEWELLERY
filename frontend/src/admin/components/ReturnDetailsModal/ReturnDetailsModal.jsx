import { useEffect, useState } from "react";
import { FaTimes, FaSearchPlus } from "react-icons/fa";

// ===========================================
// Helpers & Utility Functions
// ===========================================

// Date Formatter Helper
const formatDate = (dateString) => {
  if (!dateString) return "N/A";
  return new Date(dateString).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

// Currency Formatter Helper
const formatCurrency = (amount) => {
  return Number(amount || 0).toLocaleString("en-IN");
};

// Status Badge Helper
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

// Image Error Fallback Handler
const handleImageError = (e, fallbackText = "No Image") => {
  e.currentTarget.onerror = null;
  e.currentTarget.src = `https://placehold.co/160x160?text=${encodeURIComponent(
    fallbackText
  )}`;
};

// ===========================================
// Main Component
// ===========================================
function ReturnDetailsModal({
  isOpen,
  onClose,
  returnData,
  onUpdateStatus,
}) {
  // Lightbox Preview State
  const [previewImage, setPreviewImage] = useState(null);

  // ESC Key Support (Close preview first, then modal)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        if (previewImage) {
          setPreviewImage(null);
        } else {
          onClose?.();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose, previewImage]);

  // Prevent Body Scroll
  useEffect(() => {
    if (!isOpen) return;

    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!isOpen || !returnData) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="relative flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
        >
          {/* ===========================================
              Header
          =========================================== */}
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-200 bg-white px-8 py-6">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Return Details</h2>
              <p className="mt-1 text-sm text-gray-500">
                Review customer return request
              </p>
            </div>

            <div className="flex items-center gap-4">
              {getStatusBadge(returnData.status)}

              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-gray-300 p-3 transition hover:bg-gray-100"
              >
                <FaTimes />
              </button>
            </div>
          </div>

          {/* ===========================================
              Scrollable Body (Sleek Scrollbar Styling)
          =========================================== */}
          <div className="flex-1 overflow-y-auto p-8 [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-track]:bg-transparent">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Customer Info */}
              <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                <h3 className="mb-5 text-lg font-bold text-gray-900">
                  Customer Information
                </h3>
                <div className="flex items-center gap-4">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-[#D4AF37] to-[#B8860B] text-xl font-bold text-white">
                    {returnData.customer_name
                      ?.split(" ")
                      .map((name) => name[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase() || "CU"}
                  </div>
                  <div>
                    <h4 className="text-lg font-semibold text-gray-900">
                      {returnData.customer_name || "Unknown Customer"}
                    </h4>
                    <p className="text-gray-500">
                      {returnData.customer_email || "N/A"}
                    </p>
                    <p className="mt-1 text-sm text-gray-500">
                      {returnData.customer_phone || "No Phone Number"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Return Info */}
              <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                <h3 className="mb-5 text-lg font-bold text-gray-900">
                  Return Information
                </h3>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-gray-500">Return ID</span>
                    <span className="font-semibold">
                      RTN{String(returnData.return_id).padStart(6, "0")}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-gray-500">Order ID</span>
                    <span className="font-semibold">
                      MK{String(returnData.order_id).padStart(6, "0")}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-gray-500">Status</span>
                    {getStatusBadge(returnData.status)}
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-gray-500">Requested On</span>
                    <span className="font-medium">
                      {formatDate(returnData.requested_at)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Product Info */}
              <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm lg:col-span-2">
                <h3 className="mb-5 text-lg font-bold text-gray-900">
                  Product Information
                </h3>
                <div className="flex flex-col gap-5 md:flex-row">
                  <div
                    className="group relative cursor-pointer overflow-hidden rounded-xl border"
                    onClick={() =>
                      returnData.product_image &&
                      setPreviewImage(returnData.product_image)
                    }
                  >
                    <img
                      src={returnData.product_image}
                      onError={(e) => handleImageError(e, "Product")}
                      alt={returnData.product_name || "Product"}
                      className="h-36 w-36 object-cover transition duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition duration-300 group-hover:opacity-100">
                      <FaSearchPlus className="text-xl text-white" />
                    </div>
                  </div>

                  <div className="flex-1">
                    <h4 className="text-xl font-semibold text-gray-900">
                      {returnData.product_name || "Product Name"}
                    </h4>
                    <p className="mt-2 text-gray-500">
                      SKU : {returnData.sku || "N/A"}
                    </p>
                    <p className="mt-2 text-gray-500">
                      Quantity : {returnData.quantity || 1}
                    </p>
                    <p className="mt-2 text-xl font-bold text-[#B8860B]">
                      ₹{formatCurrency(returnData.price)}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Reason & Notes */}
            <div className="mt-6 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <h3 className="mb-4 text-lg font-bold text-gray-900">
                Return Reason
              </h3>
              <p className="leading-7 text-gray-600">
                {returnData.reason || "No reason provided by customer."}
              </p>
            </div>

            <div className="mt-6 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <h3 className="mb-4 text-lg font-bold text-gray-900">
                Customer Notes
              </h3>
              <p className="leading-7 text-gray-600">
                {returnData.customer_notes || "No customer notes available."}
              </p>
            </div>

            {/* Uploaded Images with Lightbox Click */}
            <div className="mt-6 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <h3 className="mb-5 text-lg font-bold text-gray-900">
                Uploaded Images
              </h3>
              {returnData.images?.length ? (
                <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                  {returnData.images.map((image, index) => (
                    <div
                      key={index}
                      className="group relative cursor-pointer overflow-hidden rounded-xl border"
                      onClick={() => setPreviewImage(image)}
                    >
                      <img
                        src={image}
                        onError={(e) => handleImageError(e, "Image Error")}
                        alt={`Return proof ${index + 1}`}
                        className="h-32 w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition duration-300 group-hover:opacity-100">
                        <FaSearchPlus className="text-xl text-white" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-gray-300 py-10 text-center text-gray-400">
                  No images uploaded
                </div>
              )}
            </div>

            {/* Refund & Admin Notes */}
            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                <h3 className="mb-5 text-lg font-bold text-gray-900">
                  Refund Information
                </h3>
                <div className="space-y-4">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Refund Amount</span>
                    <span className="font-bold text-[#B8860B]">
                      ₹{formatCurrency(returnData.refund_amount)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Refund Status</span>
                    <span className="font-medium">
                      {returnData.refund_status || "Pending"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Payment Method</span>
                    <span className="font-medium">
                      {returnData.payment_method || "N/A"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                <h3 className="mb-5 text-lg font-bold text-gray-900">
                  Admin Notes
                </h3>
                <p className="leading-7 text-gray-600">
                  {returnData.admin_notes || "No internal notes added yet."}
                </p>
              </div>
            </div>
          </div>

          {/* ===========================================
              Footer
          =========================================== */}
          <div className="sticky bottom-0 flex flex-col-reverse justify-end gap-3 border-t border-gray-200 bg-white px-8 py-5 md:flex-row">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-gray-300 px-6 py-3 font-medium text-gray-700 transition hover:bg-gray-100"
            >
              Close
            </button>

            <button
              type="button"
              onClick={() => onUpdateStatus?.(returnData)}
              className="rounded-xl bg-[#C9A227] px-6 py-3 font-medium text-white shadow-sm transition hover:bg-[#B8860B] hover:shadow-md"
            >
              Update Status
            </button>
          </div>
        </div>
      </div>

      {/* ===========================================
          Full-Screen Image Lightbox Modal
      =========================================== */}
      {previewImage && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={() => setPreviewImage(null)}
        >
          <div className="relative max-h-[90vh] max-w-[90vw]">
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              className="absolute -top-12 right-0 rounded-full bg-white/20 p-2 text-white transition hover:bg-white/40"
            >
              <FaTimes className="text-xl" />
            </button>
            <img
              src={previewImage}
              alt="High Resolution Preview"
              className="max-h-[85vh] max-w-[85vw] rounded-2xl border border-white/10 object-contain shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}
    </>
  );
}

export default ReturnDetailsModal;