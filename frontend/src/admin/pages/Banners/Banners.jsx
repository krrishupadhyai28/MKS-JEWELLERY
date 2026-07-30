import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import bannerService from "../../../services/bannerService";

const defaultForm = {
  title: "",
  banner_type: "hero",
  image_url: "",
  target_url: "",
  target_type: "custom",
  target_value: "",
  schedule_start: "",
  schedule_end: "",
  is_active: true,
};

function Banners() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [banners, setBanners] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(defaultForm);

  const loadBanners = async () => {
    try {
      setLoading(true);
      const data = await bannerService.getAdminBanners();
      setBanners(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to load banners");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBanners();
  }, []);

  const onSubmit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      if (editingId) {
        await bannerService.updateBanner(editingId, form);
        toast.success("Banner updated");
      } else {
        await bannerService.createBanner(form);
        toast.success("Banner created");
      }
      setForm(defaultForm);
      setEditingId(null);
      await loadBanners();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to save banner");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Banner Management</h1>
        <p className="mt-2 text-gray-500">Manage hero, offer, festival and collection banners with schedule.</p>
      </div>

      <form onSubmit={onSubmit} className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="grid gap-4 md:grid-cols-2">
          <input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Banner title"
            className="rounded-xl border border-gray-300 px-4 py-3"
            required
          />
          <select
            value={form.banner_type}
            onChange={(e) => setForm({ ...form, banner_type: e.target.value })}
            className="rounded-xl border border-gray-300 px-4 py-3"
          >
            <option value="hero">hero</option>
            <option value="offer">offer</option>
            <option value="festival">festival</option>
            <option value="collection">collection</option>
          </select>
          <input
            value={form.image_url}
            onChange={(e) => setForm({ ...form, image_url: e.target.value })}
            placeholder="Image URL"
            className="rounded-xl border border-gray-300 px-4 py-3 md:col-span-2"
            required
          />
          <input
            value={form.target_url}
            onChange={(e) => setForm({ ...form, target_url: e.target.value })}
            placeholder="Target URL"
            className="rounded-xl border border-gray-300 px-4 py-3"
          />
          <select
            value={form.target_type}
            onChange={(e) => setForm({ ...form, target_type: e.target.value })}
            className="rounded-xl border border-gray-300 px-4 py-3"
          >
            <option value="custom">custom</option>
            <option value="product">product</option>
            <option value="category">category</option>
            <option value="collection">collection</option>
          </select>
          <input
            type="datetime-local"
            value={form.schedule_start}
            onChange={(e) => setForm({ ...form, schedule_start: e.target.value })}
            className="rounded-xl border border-gray-300 px-4 py-3"
          />
          <input
            type="datetime-local"
            value={form.schedule_end}
            onChange={(e) => setForm({ ...form, schedule_end: e.target.value })}
            className="rounded-xl border border-gray-300 px-4 py-3"
          />
        </div>

        <div className="mt-4 flex gap-3">
          <button type="submit" disabled={saving} className="rounded-xl bg-black px-6 py-3 text-white disabled:opacity-60">
            {saving ? "Saving..." : editingId ? "Update Banner" : "Create Banner"}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(defaultForm);
              }}
              className="rounded-xl border border-gray-300 px-6 py-3"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-[#F8F6F2]">
              <tr>
                <th className="px-5 py-3 text-left text-sm font-semibold">Title</th>
                <th className="px-5 py-3 text-left text-sm font-semibold">Type</th>
                <th className="px-5 py-3 text-left text-sm font-semibold">Schedule</th>
                <th className="px-5 py-3 text-left text-sm font-semibold">Active</th>
                <th className="px-5 py-3 text-left text-sm font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-6 text-center text-gray-500">
                    Loading banners...
                  </td>
                </tr>
              ) : banners.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-6 text-center text-gray-500">
                    No banners found.
                  </td>
                </tr>
              ) : (
                banners.map((item) => (
                  <tr key={item.banner_id} className="border-t border-gray-100">
                    <td className="px-5 py-3">{item.title}</td>
                    <td className="px-5 py-3 capitalize">{item.banner_type}</td>
                    <td className="px-5 py-3 text-sm">
                      {item.schedule_start ? new Date(item.schedule_start).toLocaleString() : "Always"} -{" "}
                      {item.schedule_end ? new Date(item.schedule_end).toLocaleString() : "No End"}
                    </td>
                    <td className="px-5 py-3">{item.is_active ? "Yes" : "No"}</td>
                    <td className="px-5 py-3">
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => {
                            setEditingId(item.banner_id);
                            setForm({
                              title: item.title || "",
                              banner_type: item.banner_type || "hero",
                              image_url: item.image_url || "",
                              target_url: item.target_url || "",
                              target_type: item.target_type || "custom",
                              target_value: item.target_value || "",
                              schedule_start: item.schedule_start
                                ? new Date(item.schedule_start).toISOString().slice(0, 16)
                                : "",
                              schedule_end: item.schedule_end
                                ? new Date(item.schedule_end).toISOString().slice(0, 16)
                                : "",
                              is_active: item.is_active,
                            });
                          }}
                          className="rounded-lg border border-gray-300 px-3 py-1 text-sm"
                        >
                          Edit
                        </button>
                        <button
                          onClick={async () => {
                            await bannerService.toggleBanner(item.banner_id);
                            await loadBanners();
                          }}
                          className="rounded-lg border border-[#C9A227] px-3 py-1 text-sm text-[#C9A227]"
                        >
                          Toggle
                        </button>
                        <button
                          onClick={async () => {
                            await bannerService.deleteBanner(item.banner_id);
                            toast.success("Banner deleted");
                            await loadBanners();
                          }}
                          className="rounded-lg border border-red-500 px-3 py-1 text-sm text-red-500"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default Banners;
