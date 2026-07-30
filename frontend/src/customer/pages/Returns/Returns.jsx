import { useEffect, useState } from "react";
import MainLayout from "../../layouts/MainLayout";
import toast from "react-hot-toast";
import returnService from "../../../services/returnService";

const initialForm = {
  order_id: "",
  reason: "",
  details: "",
  image_url: "",
};

function Returns() {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [returns, setReturns] = useState([]);
  const [form, setForm] = useState(initialForm);

  const loadReturns = async () => {
    try {
      setLoading(true);
      const data = await returnService.getCustomerReturns();
      setReturns(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to load return history");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReturns();
  }, []);

  return (
    <MainLayout>
      <section className="min-h-screen bg-[#FAF7F2] py-20">
        <div className="mx-auto max-w-7xl px-6">
          <h1 className="text-5xl font-bold">Returns</h1>
          <p className="mt-3 text-gray-500">Track return requests and refund status.</p>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                setSubmitting(true);
                const payload = {
                  order_id: Number(form.order_id),
                  reason: form.reason,
                  details: form.details,
                  images: form.image_url.trim() ? [form.image_url.trim()] : [],
                };

                await returnService.createReturnRequest(payload);
                toast.success("Return request submitted");
                setForm(initialForm);
                await loadReturns();
              } catch (err) {
                toast.error(err.response?.data?.error || "Failed to submit return request");
              } finally {
                setSubmitting(false);
              }
            }}
            className="mt-8 rounded-3xl bg-white p-8 shadow"
          >
            <h2 className="text-2xl font-bold">Create Return Request</h2>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <input
                type="number"
                value={form.order_id}
                onChange={(e) => setForm({ ...form, order_id: e.target.value })}
                placeholder="Order ID"
                className="rounded-xl border border-gray-300 px-4 py-3"
                required
              />
              <input
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                placeholder="Return reason"
                className="rounded-xl border border-gray-300 px-4 py-3"
                required
              />
              <textarea
                rows={4}
                value={form.details}
                onChange={(e) => setForm({ ...form, details: e.target.value })}
                placeholder="Additional details"
                className="rounded-xl border border-gray-300 px-4 py-3 md:col-span-2"
              />
              <input
                value={form.image_url}
                onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                placeholder="Image URL (optional)"
                className="rounded-xl border border-gray-300 px-4 py-3 md:col-span-2"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="mt-5 rounded-xl bg-black px-6 py-3 text-white disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Submit Return"}
            </button>
          </form>

          <div className="mt-8 rounded-3xl bg-white p-8 shadow">
            <h2 className="text-2xl font-bold">Return History</h2>
            {loading ? (
              <p className="mt-5 text-gray-500">Loading return history...</p>
            ) : returns.length === 0 ? (
              <p className="mt-5 text-gray-500">No return requests found.</p>
            ) : (
              <div className="mt-5 space-y-4">
                {returns.map((item) => (
                  <div key={item.return_id} className="rounded-2xl border border-gray-200 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="font-semibold text-gray-900">
                        Return #{item.return_id} · Order #{item.order_id}
                      </h3>
                      <span className="rounded-full bg-gray-100 px-3 py-1 text-sm capitalize">{item.status}</span>
                    </div>
                    <p className="mt-2 text-sm text-gray-600">{item.reason}</p>
                    <p className="mt-2 text-xs text-gray-500 capitalize">Refund: {item.refund_status}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </MainLayout>
  );
}

export default Returns;
