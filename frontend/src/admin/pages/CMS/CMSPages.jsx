import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import cmsService from "../../../services/cmsService";

function CMSPages() {
  const [loading, setLoading] = useState(true);
  const [pages, setPages] = useState([]);
  const [form, setForm] = useState({
    slug: "",
    title: "",
    content: "",
    status: "draft",
  });

  const loadPages = async () => {
    try {
      setLoading(true);
      const data = await cmsService.getAdminPages();
      setPages(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to load CMS pages");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPages();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">CMS</h1>
        <p className="mt-2 text-gray-500">Manage About, Contact, FAQ and policy pages.</p>
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await cmsService.createPage(form);
            toast.success("CMS page created");
            setForm({ slug: "", title: "", content: "", status: "draft" });
            await loadPages();
          } catch (err) {
            toast.error(err.response?.data?.error || "Failed to create CMS page");
          }
        }}
        className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
      >
        <div className="grid gap-4 md:grid-cols-2">
          <input
            value={form.slug}
            onChange={(e) => setForm({ ...form, slug: e.target.value })}
            placeholder="slug (privacy-policy)"
            className="rounded-xl border border-gray-300 px-4 py-3"
            required
          />
          <input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Title"
            className="rounded-xl border border-gray-300 px-4 py-3"
            required
          />
          <textarea
            rows={6}
            value={form.content}
            onChange={(e) => setForm({ ...form, content: e.target.value })}
            placeholder="Content"
            className="rounded-xl border border-gray-300 px-4 py-3 md:col-span-2"
            required
          />
          <select
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
            className="rounded-xl border border-gray-300 px-4 py-3"
          >
            <option value="draft">draft</option>
            <option value="published">published</option>
          </select>
        </div>
        <button type="submit" className="mt-4 rounded-xl bg-black px-6 py-3 text-white">
          Create CMS Page
        </button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-[#F8F6F2]">
              <tr>
                <th className="px-5 py-3 text-left text-sm font-semibold">Slug</th>
                <th className="px-5 py-3 text-left text-sm font-semibold">Title</th>
                <th className="px-5 py-3 text-left text-sm font-semibold">Status</th>
                <th className="px-5 py-3 text-left text-sm font-semibold">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td className="px-5 py-6 text-center text-gray-500" colSpan={4}>
                    Loading pages...
                  </td>
                </tr>
              ) : pages.length === 0 ? (
                <tr>
                  <td className="px-5 py-6 text-center text-gray-500" colSpan={4}>
                    No CMS pages found.
                  </td>
                </tr>
              ) : (
                pages.map((page) => (
                  <tr key={page.page_id} className="border-t border-gray-100">
                    <td className="px-5 py-3">{page.slug}</td>
                    <td className="px-5 py-3">{page.title}</td>
                    <td className="px-5 py-3 capitalize">{page.status}</td>
                    <td className="px-5 py-3">
                      <div className="flex gap-2">
                        <Link
                          to={`/admin/cms/${page.page_id}`}
                          className="rounded-lg border border-gray-300 px-3 py-1 text-sm"
                        >
                          Edit
                        </Link>
                        {page.status !== "published" && (
                          <button
                            onClick={async () => {
                              await cmsService.publishPage(page.page_id);
                              toast.success("Page published");
                              await loadPages();
                            }}
                            className="rounded-lg border border-[#C9A227] px-3 py-1 text-sm text-[#C9A227]"
                          >
                            Publish
                          </button>
                        )}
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

export default CMSPages;
