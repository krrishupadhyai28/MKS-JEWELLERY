import { useState } from "react";
import { FaTimes, FaPrint, FaDownload, FaSpinner, FaImage } from "react-icons/fa";
import toast from "react-hot-toast";
import adminApi from "../../../services/adminApi";

function InvoiceModal({ open, onClose, order }) {
  const [downloading, setDownloading] = useState(false);

  if (!open || !order) return null;

  const orderId = order.order_id || order.id;
  const subtotal = Number(order.total_amount || 0);
  const discountAmount = Number(order.discount_amount || 0);
  const finalAmount = Number(order.final_amount ?? subtotal);

  // Dynamic Payment Badge Colors
  const getPaymentStatusBadge = (status) => {
    const s = status?.toLowerCase();
    if (s === "paid" || s === "completed") {
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    }
    if (s === "pending") {
      return "bg-amber-50 text-amber-700 border-amber-200";
    }
    return "bg-rose-50 text-rose-700 border-rose-200";
  };

  const downloadInvoice = async () => {
    if (downloading) return;
    setDownloading(true);
    
    try {
      const response = await adminApi.get(
        `/api/admin/orders/${orderId}/invoice`,
        { responseType: "blob" }
      );

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.download = `Invoice-MK${String(orderId).padStart(6, "0")}.pdf`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(url);
      toast.success("Invoice downloaded successfully");
    } catch (err) {
      console.error(err);
      toast.error("Failed to download invoice");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 transition-all">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col rounded-2xl bg-white shadow-2xl overflow-hidden">
        
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white px-8 py-5">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#C9A227]">
              MK JEWELLERS
            </h2>
            <p className="text-xs text-gray-500 font-medium">
              Premium Jewellery Collection
            </p>
          </div>

          <button
            onClick={onClose}
            title="Close"
            aria-label="Close invoice"
            className="rounded-xl p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
          >
            <FaTimes className="text-lg" />
          </button>
        </div>

        {/* Invoice Body (Scrollable) */}
        <div className="flex-1 overflow-y-auto p-8 space-y-8">
          
          {/* Bill To & Invoice Info */}
          <div className="grid gap-8 md:grid-cols-2">
            <div className="space-y-1 text-sm text-gray-600">
              <h3 className="mb-3 text-lg font-semibold text-gray-900">Bill To</h3>
              <p className="text-base font-semibold text-gray-900">
                {order.customer_name || "N/A"}
              </p>
              <p>{order.customer_email || "N/A"}</p>
              <p>{order.customer_phone || "N/A"}</p>

              <div className="mt-4 pt-3 border-t border-gray-100">
                <h4 className="font-medium text-gray-900 mb-1">
                  Shipping Address
                </h4>
                <p>{order.shipping_address_line1}</p>
                {order.shipping_address_line2 && <p>{order.shipping_address_line2}</p>}
                <p>
                  {order.shipping_city}, {order.shipping_state}
                </p>
                <p>
                  {order.shipping_pincode}, {order.shipping_country || "India"}
                </p>
              </div>
            </div>

            <div className="text-right space-y-2 text-sm text-gray-600">
              <h3 className="mb-3 text-lg font-semibold text-gray-900">Invoice Details</h3>
              <p>
                <span className="font-medium text-gray-700">Invoice No:</span>{" "}
                <span className="font-semibold text-gray-900">
                  INV-MK{String(orderId).padStart(6, "0")}
                </span>
              </p>
              <p>
                <span className="font-medium text-gray-700">Date:</span>{" "}
                {order.created_at
                  ? new Date(order.created_at).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })
                  : "N/A"}
              </p>
              <div className="flex items-center justify-end gap-2 pt-1">
                <span className="font-medium text-gray-700">Payment Status:</span>
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${getPaymentStatusBadge(
                    order.payment_status
                  )}`}
                >
                  {order.payment_status || "Pending"}
                </span>
              </div>
            </div>
          </div>

          {/* Table Section */}
          <div className="overflow-x-auto rounded-xl border border-gray-200">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-[#F8F6F2] text-xs font-semibold uppercase tracking-wider text-gray-700">
                <tr>
                  <th className="px-5 py-3.5 text-left">Product</th>
                  <th className="px-5 py-3.5 text-center">Qty</th>
                  <th className="px-5 py-3.5 text-center">Price</th>
                  <th className="px-5 py-3.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white text-sm">
                {order.items && order.items.length > 0 ? (
                  order.items.map((item) => {
                    const imgSrc = item.image_url || item.primary_image;
                    return (
                      <tr key={item.order_item_id || item.id}>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-4">
                            {imgSrc ? (
                              <img
                                src={imgSrc}
                                alt={item.product_name || "Product"}
                                className="h-16 w-16 rounded-lg border object-cover bg-gray-50"
                                onError={(e) => {
                                  e.target.onerror = null;
                                  e.target.style.display = "none";
                                  e.target.nextSibling.style.display = "flex";
                                }}
                              />
                            ) : null}
                            <div
                              className="hidden h-16 w-16 items-center justify-center rounded-lg border bg-gray-100 text-gray-400"
                              style={{ display: imgSrc ? "none" : "flex" }}
                            >
                              <FaImage />
                            </div>
                            <div>
                              <h4 className="font-semibold text-gray-900">
                                {item.product_name}
                              </h4>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4 text-center align-middle font-medium text-gray-700">
                          {item.quantity}
                        </td>
                        <td className="px-5 py-4 text-center align-middle text-gray-700">
                          ₹{Number(item.price || 0).toLocaleString("en-IN")}
                        </td>
                        <td className="px-5 py-4 text-right font-semibold align-middle text-gray-900">
                          ₹{(
                            Number(item.price || 0) * item.quantity
                          ).toLocaleString("en-IN")}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="4" className="px-5 py-8 text-center text-gray-500">
                      No items found in this order.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Summary Box */}
          <div className="ml-auto w-full max-w-sm rounded-xl border border-gray-200 bg-gray-50/50 p-5 space-y-3 text-sm">
            <div className="flex justify-between text-gray-600">
              <span>Subtotal</span>
              <span className="font-medium text-gray-900">
                ₹{subtotal.toLocaleString("en-IN")}
              </span>
            </div>

            <div className="flex justify-between text-gray-600">
              <span>Coupon Applied</span>
              <span className="font-medium text-gray-800">
                {order.coupon_code || "N/A"}
              </span>
            </div>

            <div className="flex justify-between text-gray-600">
              <span>Discount</span>
              <span className="font-medium text-emerald-600">
                -₹{discountAmount.toLocaleString("en-IN")}
              </span>
            </div>

            <div className="flex justify-between text-gray-600">
              <span>GST</span>
              <span className="text-gray-500">Included</span>
            </div>

            <div className="flex justify-between text-gray-600">
              <span>Shipping</span>
              <span className="font-medium text-emerald-600">Free</span>
            </div>

            <hr className="border-gray-200" />

            <div className="flex justify-between text-base font-bold text-[#C9A227]">
              <span>Final Total</span>
              <span>₹{finalAmount.toLocaleString("en-IN")}</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 z-10 flex items-center justify-between border-t bg-white px-8 py-4">
          <p className="text-xs text-gray-400 hidden sm:block">
            Thank you for shopping with MK Jewellers.
          </p>

          <div className="flex items-center gap-3 ml-auto">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-2 rounded-xl border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 transition-all hover:bg-gray-100 hover:shadow-sm active:scale-95"
            >
              <FaPrint />
              Print
            </button>

            <button
              type="button"
              onClick={downloadInvoice}
              disabled={downloading}
              className="flex items-center gap-2 rounded-xl bg-[#C9A227] px-6 py-2.5 text-sm font-semibold text-white transition-all hover:bg-[#b08d1f] hover:shadow-md active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {downloading ? (
                <>
                  <FaSpinner className="animate-spin" />
                  Downloading...
                </>
              ) : (
                <>
                  <FaDownload />
                  Download PDF
                </>
              )}
            </button>
          </div>
        </div>

      </div>
      
    </div>
  );
}

export default InvoiceModal;