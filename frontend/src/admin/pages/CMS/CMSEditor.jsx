import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import cmsService from "../../../services/cmsService";

function CMSEditor() {
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const [pages, setPages] = useState([]);
  const [form, setForm] = useState({
    title: "",
    content: "",
    seo_title: "",
    seo_description: "",
    status: "draft",
  });

  const page = useMemo(() => pages.find((item) => String(item.page_id) === String(id)), [pages, id]);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const data = await cmsService.getAdminPages();
        const list = Array.isArray(data) ? data : [];
        setPages(list);
        const found = list.find((item) => String(item.page_id) === String(id));
        if (found) {
          setForm({
            title: found.title || "",
            content: found.content || "",
            seo_title: found.seo_title || "",
            seo_description: found.seo_description || "",
            status: found.status || "draft",
          });
        }
      } catch (err) {
        toast.error(err.response?.data?.error || "Failed to load page");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  if (loading) {
    return <div className="text-gray-500">Loading CMS editor...</div>;
  }

  if (!page) {
    return (
      <div className="space-y-4">
        <p className="text-red-500">CMS page not found.</p>
        <Link to="/admin/cms" className="rounded-lg border border-gray-300 px-4 py-2">
          Back
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Edit CMS Page</h1>
          <p className="mt-2 text-gray-500">Slug: {page.slug}</p>
        </div>
        <Link to="/admin/cms" className="rounded-lg border border-gray-300 px-4 py-2">
          Back
        </Link>
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await cmsService.updatePage(id, form);
            toast.success("CMS page updated");
          } catch (err) {
            toast.error(err.response?.data?.error || "Failed to update CMS page");
          }
        }}
        className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
      >
        <div className="grid gap-4 md:grid-cols-2">
          <input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Title"
            className="rounded-xl border border-gray-300 px-4 py-3"
          />
          <select
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
            className="rounded-xl border border-gray-300 px-4 py-3"
          >
            <option value="draft">draft</option>
            <option value="published">published</option>
          </select>
          <textarea
            rows={10}
            value={form.content}
            onChange={(e) => setForm({ ...form, content: e.target.value })}
            className="rounded-xl border border-gray-300 px-4 py-3 md:col-span-2"
            placeholder="Page content"
          />
          <input
            value={form.seo_title}
            onChange={(e) => setForm({ ...form, seo_title: e.target.value })}
            placeholder="SEO title"
            className="rounded-xl border border-gray-300 px-4 py-3"
          />
          <input
            value={form.seo_description}
            onChange={(e) => setForm({ ...form, seo_description: e.target.value })}
            placeholder="SEO description"
            className="rounded-xl border border-gray-300 px-4 py-3"
          />
        </div>
        <div className="mt-4 flex gap-3">
          <button type="submit" className="rounded-xl bg-black px-6 py-3 text-white">
            Save Changes
          </button>
          {form.status !== "published" && (
            <button
              type="button"
              onClick={async () => {
                await cmsService.publishPage(id);
                setForm((prev) => ({ ...prev, status: "published" }));
                toast.success("CMS page published");
              }}
              className="rounded-xl bg-[#C9A227] px-6 py-3 text-white"
            >
              Publish
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

export default CMSEditor;
