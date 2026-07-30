import { FaTimes } from "react-icons/fa";

// Helper functions for Status mapping
const formatOrderStatus = (status) => {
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

const formatPaymentStatus = (status) => {
  switch (status) {
    case "completed":
      return "Paid";
    case "pending":
      return "Pending";
    case "refunded":
      return "Refunded";
    case "failed":
      return "Failed";
    default:
      return status;
  }
};

// Helper for dynamic order status styling
const getStatusColor = (status) => {
  switch (status) {
    case "delivered":
      return "bg-emerald-100 text-emerald-800 border border-emerald-200";
    case "shipped":
      return "bg-blue-100 text-blue-800 border border-blue-200";
    case "confirmed":
      return "bg-indigo-100 text-indigo-800 border border-indigo-200";
    case "pending":
      return "bg-amber-100 text-amber-800 border border-amber-200";
    case "cancelled":
      return "bg-rose-100 text-rose-800 border border-rose-200";
    default:
      return "bg-gray-100 text-gray-800 border border-gray-200";
  }
};

function OrderDetailsModal({ open, onClose, order }) {
  if (!open || !order) return null;

  const subtotal = Number(order.total_amount || 0);
  const discountAmount = Number(order.discount_amount || 0);
  const finalAmount = Number(order.final_amount ?? subtotal);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 transition-all">
      <div className="w-full max-w-4xl overflow-hidden rounded-2xl bg-white shadow-2xl transition-all">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-100 px-8 py-6">
          <div>
            <h2 className="text-3xl font-bold text-gray-900">Order Details</h2>
            <p className="mt-2 text-sm text-gray-500">
              Order #MK{String(order.order_id).padStart(6, "0")}
            </p>
          </div>

          <button
            onClick={onClose}
            title="Close"
            aria-label="Close order details"
            className="rounded-xl p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-colors focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
          >
            <FaTimes size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="max-h-[75vh] overflow-y-auto space-y-6 p-8">
          
          {/* Status & Payment Badges */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-gray-50 p-4 border border-gray-100">
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wider font-semibold">Order Date</p>
              <h4 className="font-semibold text-gray-800 mt-0.5">
                {new Date(order.created_at).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </h4>
            </div>

            <div className="flex flex-wrap gap-3">
              <span className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wide ${getStatusColor(order.status)}`}>
                {formatOrderStatus(order.status)}
              </span>

              <span
                className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wide border ${
                  order.payment_status === "completed"
                    ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                    : order.payment_status === "pending"
                    ? "bg-amber-100 text-amber-800 border-amber-200"
                    : order.payment_status === "failed"
                    ? "bg-rose-100 text-rose-800 border-rose-200"
                    : "bg-blue-100 text-blue-800 border-blue-200"
                }`}
              >
                {formatPaymentStatus(order.payment_status)}
              </span>
            </div>
          </div>

          {/* Customer Avatar & Info */}
          <div>
            <div className="flex items-center gap-4 mb-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#C9A227] text-lg font-bold text-white shadow">
                {(order.customer_name || "U")
                  .split(" ")
                  .map((word) => word[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </div>

              <div>
                <h3 className="text-lg font-bold text-gray-900">
                  {order.customer_name}
                </h3>
                <p className="text-sm text-gray-500">
                  Customer Information
                </p>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-gray-100 bg-gray-50 p-4">
                <p className="text-xs text-gray-500">Customer Name</p>
                <h4 className="font-semibold text-gray-800 mt-1">{order.customer_name}</h4>
              </div>

              <div className="rounded-xl border border-gray-100 bg-gray-50 p-4">
                <p className="text-xs text-gray-500">Email</p>
                <h4 className="font-semibold text-gray-800 mt-1 truncate">{order.customer_email}</h4>
              </div>

              <div className="rounded-xl border border-gray-100 bg-gray-50 p-4">
                <p className="text-xs text-gray-500">Phone</p>
                <h4 className="font-semibold text-gray-800 mt-1">
                  {order.customer_phone || "N/A"}
                </h4>
              </div>
            </div>
          </div>

          {/* Shipping Address */}
          <div>
            <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">Shipping Details</h3>
            <div className="rounded-xl border border-amber-100/60 bg-[#FCFBF8] p-5 leading-7 font-medium text-gray-700">
              <p className="font-semibold text-gray-900 mb-1">{order.customer_name}</p>
              {order.shipping_address_line1}
              {order.shipping_address_line2 && (
                <>
                  <br />
                  {order.shipping_address_line2}
                </>
              )}
              <br />
              {order.shipping_city}, {order.shipping_state} - <span className="font-semibold">{order.shipping_pincode}</span>
              <br />
              {order.shipping_country}
            </div>
          </div>

          {/* Product List Section */}
          {order.items && order.items.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400">
                  Products
                </h3>
                <span className="text-xs font-semibold bg-gray-100 text-gray-600 px-2.5 py-1 rounded-md">
                  {order.items.length} {order.items.length === 1 ? 'Item' : 'Items'}
                </span>
              </div>

              {/* Step 3: Scroll Behaviour added with max-h-80 overflow-y-auto */}
              <div className="max-h-80 overflow-y-auto rounded-xl border border-gray-100 bg-white">
                {order.items.map((item, index) => {
                  const unitPrice = Number(item.price || 0);
                  const qty = Number(item.quantity || 1);
                  const itemTotal = unitPrice * qty;
                  const imageUrl = item.image_url || item.primary_image;

                  return (
                    <div
                      key={item.order_item_id || item.id || index}
                      className="flex items-center justify-between border-b border-gray-100 p-4 last:border-b-0 hover:bg-gray-50/50 transition-colors"
                    >
                      <div className="flex items-center gap-4">
                        {/* Step 1: Optional Product Image */}
                        {imageUrl ? (
                          <img
                            src={imageUrl}
                            alt={item.product_name}
                            className="h-14 w-14 rounded-lg border border-gray-200 object-cover bg-gray-50 shrink-0"
                          />
                        ) : (
                          <div className="h-14 w-14 rounded-lg border border-gray-200 bg-gray-100 flex items-center justify-center text-xs text-gray-400 font-semibold shrink-0">
                            No Img
                          </div>
                        )}

                        <div>
                          <h4 className="font-semibold text-gray-900">
                            {item.product_name}
                          </h4>
                          <p className="text-sm text-gray-500 mt-0.5">
                            Qty: <span className="font-medium text-gray-700">{qty}</span>
                          </p>
                        </div>
                      </div>

                      {/* Step 2: Unit Price Breakdown & Total */}
                      <div className="text-right">
                        <div className="font-bold text-gray-900">
                          ₹{itemTotal.toLocaleString("en-IN")}
                        </div>
                        {qty > 1 && (
                          <p className="text-xs text-gray-500 mt-0.5">
                            ₹{unitPrice.toLocaleString("en-IN")} × {qty}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Payment & Order Summary */}
          <div>
            <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">Payment Summary</h3>
            <div className="rounded-xl border border-gray-100 bg-gray-50 p-5 space-y-3">
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-500">Subtotal</span>
                <span className="font-semibold text-gray-800">₹{subtotal.toLocaleString("en-IN")}</span>
              </div>

              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-500">
                  Coupon Code {order.coupon_code && <span className="ml-1 rounded bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">{order.coupon_code}</span>}
                </span>
                <span className="font-semibold text-gray-800">{order.coupon_code || "N/A"}</span>
              </div>

              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-500">Discount</span>
                <span className="font-semibold text-emerald-600">
                  -₹{discountAmount.toLocaleString("en-IN")}
                </span>
              </div>

              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Shipping</span>
                <span className="font-semibold text-emerald-600">FREE</span>
              </div>

              <div className="flex justify-between text-sm">
                <span className="text-gray-500">GST</span>
                <span className="font-semibold text-gray-800">Included</span>
              </div>

              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Payment Method</span>
                <span className="font-semibold capitalize text-gray-800">
                  {order.payment_method || "Online"}
                </span>
              </div>

              <hr className="border-gray-200/80 my-2" />

              <div className="flex justify-between items-center">
                <span className="font-bold text-gray-900">Final Total</span>
                <span className="text-2xl font-bold text-[#C9A227]">
                  ₹{finalAmount.toLocaleString("en-IN")}
                </span>
              </div>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-gray-100 bg-gray-50/50 px-8 py-5">
          <p className="text-sm text-gray-500 font-medium">Customer Order Information</p>
          <button
            onClick={onClose}
            className="rounded-xl bg-[#C9A227] px-6 py-2.5 font-semibold text-white shadow-md hover:bg-[#b08d1f] active:scale-95 transition-all focus:outline-none focus:ring-2 focus:ring-[#C9A227] focus:ring-offset-2"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
}

export default OrderDetailsModal;