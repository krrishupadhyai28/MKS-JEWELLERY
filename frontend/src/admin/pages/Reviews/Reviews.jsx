import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import reviewService from "../../../services/reviewService";

function Reviews() {
  const [loading, setLoading] = useState(true);
  const [reviews, setReviews] = useState([]);
  const [active, setActive] = useState(null);
  const [reply, setReply] = useState("");
  const [rejectReason, setRejectReason] = useState("");

  const loadReviews = async () => {
    try {
      setLoading(true);
      const data = await reviewService.getAdminReviews();
      setReviews(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to load reviews");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReviews();
  }, []);

  const pendingCount = useMemo(
    () => reviews.filter((r) => String(r.status || "").toLowerCase() === "pending").length,
    [reviews]
  );

  const approve = async (reviewId) => {
    try {
      await reviewService.approveReview(reviewId);
      toast.success("Review approved");
      await loadReviews();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to approve review");
    }
  };

  const reject = async (reviewId) => {
    try {
      await reviewService.rejectReview(reviewId, rejectReason);
      toast.success("Review rejected");
      setRejectReason("");
      await loadReviews();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to reject review");
    }
  };

  const sendReply = async (reviewId) => {
    if (!reply.trim()) {
      toast.error("Reply is required");
      return;
    }
    try {
      await reviewService.replyToReview(reviewId, reply);
      toast.success("Reply posted");
      setReply("");
      await loadReviews();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to send reply");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Reviews</h1>
          <p className="mt-2 text-gray-500">Moderate reviews, approve content and reply to customers.</p>
        </div>
        <div className="rounded-xl bg-amber-100 px-4 py-2 text-amber-700">
          Pending: <span className="font-bold">{pendingCount}</span>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-[#F8F6F2]">
              <tr>
                <th className="px-5 py-3 text-left text-sm font-semibold">ID</th>
                <th className="px-5 py-3 text-left text-sm font-semibold">Product</th>
                <th className="px-5 py-3 text-left text-sm font-semibold">Customer</th>
                <th className="px-5 py-3 text-left text-sm font-semibold">Rating</th>
                <th className="px-5 py-3 text-left text-sm font-semibold">Status</th>
                <th className="px-5 py-3 text-left text-sm font-semibold">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-6 text-center text-gray-500">
                    Loading reviews...
                  </td>
                </tr>
              ) : reviews.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-6 text-center text-gray-500">
                    No reviews available.
                  </td>
                </tr>
              ) : (
                reviews.map((item) => (
                  <tr key={item.id} className="border-t border-gray-100">
                    <td className="px-5 py-3">#{item.id}</td>
                    <td className="px-5 py-3">{item.product_title}</td>
                    <td className="px-5 py-3">{item.customer_name}</td>
                    <td className="px-5 py-3">{item.rating}/5</td>
                    <td className="px-5 py-3 capitalize">{item.status || "approved"}</td>
                    <td className="px-5 py-3">
                      <button
                        onClick={() => setActive(item)}
                        className="rounded-lg bg-[#C9A227] px-4 py-2 text-sm font-semibold text-white"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {active && (
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">Review #{active.id}</h2>
            <button onClick={() => setActive(null)} className="rounded-lg border px-3 py-1 text-sm">
              Close
            </button>
          </div>

          <p className="mt-3 text-gray-700">{active.review || "-"}</p>

          <div className="mt-5 flex flex-wrap gap-3">
            <button onClick={() => approve(active.id)} className="rounded-lg bg-green-600 px-4 py-2 text-white">
              Approve
            </button>
            <input
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Rejection reason"
              className="rounded-lg border border-gray-300 px-3 py-2"
            />
            <button onClick={() => reject(active.id)} className="rounded-lg bg-red-600 px-4 py-2 text-white">
              Reject
            </button>
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            <input
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder="Reply to customer"
              className="min-w-[280px] flex-1 rounded-lg border border-gray-300 px-3 py-2"
            />
            <button onClick={() => sendReply(active.id)} className="rounded-lg bg-black px-4 py-2 text-white">
              Send Reply
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default Reviews;
