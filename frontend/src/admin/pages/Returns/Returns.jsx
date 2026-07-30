import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import returnService from "../../../services/returnService";

function Returns() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [returns, setReturns] = useState([]);
  const [selected, setSelected] = useState(null);
  const [status, setStatus] = useState("approved");
  const [remarks, setRemarks] = useState("");
  const [refundAmount, setRefundAmount] = useState("");
  const [refundReference, setRefundReference] = useState("");

  const loadReturns = async () => {
    try {
      setLoading(true);
      const list = await returnService.getAdminReturns();
      setReturns(Array.isArray(list) ? list : []);
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to load returns");
    } finally {
      setLoading(false);
    }
  };

  const openDetails = async (returnId) => {
    try {
      const data = await returnService.getAdminReturnById(returnId);
      setSelected(data);
      setStatus(data?.return?.status || "approved");
      setRemarks("");
      setRefundAmount(data?.refund?.amount || "");
      setRefundReference(data?.refund?.refund_reference || "");
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to load return details");
    }
  };

  const updateStatus = async () => {
    if (!selected?.return?.return_id) return;
    try {
      setSaving(true);
      await returnService.updateAdminReturnStatus(selected.return.return_id, {
        status,
        remarks,
        admin_note: remarks,
      });
      toast.success("Return status updated");
      await openDetails(selected.return.return_id);
      await loadReturns();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to update return status");
    } finally {
      setSaving(false);
    }
  };

  const processRefund = async () => {
    if (!selected?.return?.return_id) return;
    const amount = Number(refundAmount);
    if (!amount || amount <= 0) {
      toast.error("Enter valid refund amount");
      return;
    }

    try {
      setSaving(true);
      await returnService.processRefund(selected.return.return_id, {
        amount,
        refund_method: "original",
        refund_reference: refundReference,
      });
      toast.success("Refund processed");
      await openDetails(selected.return.return_id);
      await loadReturns();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to process refund");
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    loadReturns();
  }, []);

  const sorted = useMemo(
    () => [...returns].sort((a, b) => new Date(b.requested_at) - new Date(a.requested_at)),
    [returns]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Returns</h1>
        <p className="mt-2 text-gray-500">Manage return approvals, timeline and refunds.</p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-[#F8F6F2]">
              <tr>
                <th className="px-5 py-3 text-left text-sm font-semibold">Return ID</th>
                <th className="px-5 py-3 text-left text-sm font-semibold">Order</th>
                <th className="px-5 py-3 text-left text-sm font-semibold">Customer</th>
                <th className="px-5 py-3 text-left text-sm font-semibold">Status</th>
                <th className="px-5 py-3 text-left text-sm font-semibold">Refund</th>
                <th className="px-5 py-3 text-left text-sm font-semibold">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td className="px-5 py-6 text-center text-gray-500" colSpan={6}>
                    Loading returns...
                  </td>
                </tr>
              ) : sorted.length === 0 ? (
                <tr>
                  <td className="px-5 py-6 text-center text-gray-500" colSpan={6}>
                    No return requests found.
                  </td>
                </tr>
              ) : (
                sorted.map((item) => (
                  <tr key={item.return_id} className="border-t border-gray-100">
                    <td className="px-5 py-3">#{item.return_id}</td>
                    <td className="px-5 py-3">#{item.order_id}</td>
                    <td className="px-5 py-3">{item.customer_name || item.user_id}</td>
                    <td className="px-5 py-3 capitalize">{item.status}</td>
                    <td className="px-5 py-3 capitalize">{item.refund_status}</td>
                    <td className="px-5 py-3">
                      <button
                        onClick={() => openDetails(item.return_id)}
                        className="rounded-lg bg-[#C9A227] px-4 py-2 text-sm font-semibold text-white"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">Return #{selected.return.return_id}</h2>
            <button
              onClick={() => setSelected(null)}
              className="rounded-lg border border-gray-300 px-3 py-1 text-sm"
            >
              Close
            </button>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <p className="text-sm text-gray-500">Reason</p>
              <p className="font-medium">{selected.return.reason}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Details</p>
              <p className="font-medium">{selected.return.details || "-"}</p>
            </div>
          </div>

          <div className="mt-5">
            <p className="mb-2 text-sm font-semibold text-gray-600">Update Return Status</p>
            <div className="grid gap-3 md:grid-cols-3">
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="rounded-xl border border-gray-300 px-4 py-3"
              >
                <option value="requested">requested</option>
                <option value="approved">approved</option>
                <option value="rejected">rejected</option>
                <option value="received">received</option>
                <option value="refund_pending">refund_pending</option>
                <option value="refund_processed">refund_processed</option>
              </select>
              <input
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Remarks"
                className="rounded-xl border border-gray-300 px-4 py-3 md:col-span-2"
              />
            </div>
            <button
              onClick={updateStatus}
              disabled={saving}
              className="mt-3 rounded-xl bg-black px-5 py-2 text-white disabled:opacity-60"
            >
              {saving ? "Saving..." : "Update Status"}
            </button>
          </div>

          <div className="mt-6 border-t border-gray-100 pt-5">
            <p className="mb-2 text-sm font-semibold text-gray-600">Refund Processing</p>
            <div className="grid gap-3 md:grid-cols-3">
              <input
                type="number"
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                placeholder="Refund amount"
                className="rounded-xl border border-gray-300 px-4 py-3"
              />
              <input
                value={refundReference}
                onChange={(e) => setRefundReference(e.target.value)}
                placeholder="Refund reference"
                className="rounded-xl border border-gray-300 px-4 py-3 md:col-span-2"
              />
            </div>
            <button
              onClick={processRefund}
              disabled={saving}
              className="mt-3 rounded-xl bg-[#C9A227] px-5 py-2 text-white disabled:opacity-60"
            >
              {saving ? "Processing..." : "Process Refund"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default Returns;
