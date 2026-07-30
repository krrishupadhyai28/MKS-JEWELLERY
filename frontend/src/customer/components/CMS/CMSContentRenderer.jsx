import { useEffect, useState } from "react";
import MainLayout from "../../layouts/MainLayout";
import cmsService from "../../../services/cmsService";

function CMSContentRenderer({ slug, fallbackTitle }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(null);

  useEffect(() => {
    const fetchPage = async () => {
      try {
        setLoading(true);
        setError("");
        const data = await cmsService.getPublishedPage(slug);
        setPage(data);
      } catch (err) {
        setError(err.response?.data?.error || "Page not found.");
      } finally {
        setLoading(false);
      }
    };

    fetchPage();
  }, [slug]);

  return (
    <MainLayout>
      <section className="min-h-screen bg-[#FAF7F2] py-20">
        <div className="mx-auto max-w-5xl px-6">
          {loading ? (
            <div className="rounded-3xl bg-white p-10 shadow">
              <p className="text-gray-500">Loading content...</p>
            </div>
          ) : error ? (
            <div className="rounded-3xl bg-white p-10 shadow">
              <h1 className="text-4xl font-bold text-[#111111]">{fallbackTitle}</h1>
              <p className="mt-4 text-gray-500">{error}</p>
            </div>
          ) : (
            <article className="rounded-3xl bg-white p-10 shadow">
              <h1 className="text-4xl font-bold text-[#111111]">{page.title}</h1>
              <div className="mt-6 whitespace-pre-wrap leading-8 text-gray-700">{page.content}</div>
            </article>
          )}
        </div>
      </section>
    </MainLayout>
  );
}

export default CMSContentRenderer;
