import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import reviewService from "../../../services/reviewService";
import { useCustomerAuth } from "../../context/CustomerAuthContext";

function ProductTabs({ product }) {
  const [activeTab, setActiveTab] = useState("description");
  const { isAuthenticated } = useCustomerAuth();
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [reviewList, setReviewList] = useState([]);
  const [summary, setSummary] = useState({ average_rating: 0, total_reviews: 0 });
  const [savingReview, setSavingReview] = useState(false);
  const [reviewImages, setReviewImages] = useState("");
  const [comment, setComment] = useState("");
  const [rating, setRating] = useState(5);

  const loadReviews = async () => {
    try {
      setLoadingReviews(true);
      const response = await reviewService.getProductReviews(product.id);
      setReviewList(Array.isArray(response?.reviews) ? response.reviews : []);
      setSummary(response?.summary || { average_rating: 0, total_reviews: 0 });
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to load reviews.");
    } finally {
      setLoadingReviews(false);
    }
  };

  useEffect(() => {
    loadReviews();
  }, [product.id]);

  const parsedImageLinks = useMemo(
    () =>
      reviewImages
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    [reviewImages]
  );

  const handleSubmitReview = async () => {
    if (!isAuthenticated) {
      toast.error("Please login to submit review.");
      return;
    }
    if (!comment.trim()) {
      toast.error("Review comment is required.");
      return;
    }

    try {
      setSavingReview(true);
      const created = await reviewService.createReview({
        product_id: product.id,
        rating,
        review: comment.trim(),
      });

      if (parsedImageLinks.length > 0) {
        await reviewService.uploadReviewImages(created.review.id, parsedImageLinks);
      }

      toast.success("Review submitted for approval.");
      setComment("");
      setRating(5);
      setReviewImages("");
      await loadReviews();
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to submit review.");
    } finally {
      setSavingReview(false);
    }
  };

  return (
    <section className="bg-white py-20">
      <div className="mx-auto max-w-7xl px-6">

        {/* Tabs */}
        <div className="flex flex-wrap gap-4 border-b">

          <button
            onClick={() => setActiveTab("description")}
            className={`border-b-2 px-6 py-4 font-semibold transition ${
              activeTab === "description"
                ? "border-[#C9A227] text-[#C9A227]"
                : "border-transparent text-gray-500"
            }`}
          >
            Description
          </button>

          <button
            onClick={() => setActiveTab("reviews")}
            className={`border-b-2 px-6 py-4 font-semibold transition ${
              activeTab === "reviews"
                ? "border-[#C9A227] text-[#C9A227]"
                : "border-transparent text-gray-500"
            }`}
          >
            Reviews
          </button>

          <button
            onClick={() => setActiveTab("shipping")}
            className={`border-b-2 px-6 py-4 font-semibold transition ${
              activeTab === "shipping"
                ? "border-[#C9A227] text-[#C9A227]"
                : "border-transparent text-gray-500"
            }`}
          >
            Shipping
          </button>

        </div>

        {/* Content */}
        <div className="mt-10">

          {/* Description */}
          {activeTab === "description" && (
            <div>

              <h3 className="text-2xl font-bold">
                Product Description
              </h3>

              <p className="mt-5 leading-8 text-gray-600">
                {product.description}
              </p>

            </div>
          )}

          {/* Reviews */}
          {activeTab === "reviews" && (
            <div>

              <h3 className="text-2xl font-bold">
                Customer Reviews
              </h3>

              <div className="mt-3 flex flex-wrap items-center gap-4">
                <span className="rounded-full bg-[#F8F6F2] px-4 py-2 text-sm font-semibold text-[#111111]">
                  Average Rating: {Number(summary.average_rating || 0).toFixed(2)} / 5
                </span>
                <span className="rounded-full bg-[#F8F6F2] px-4 py-2 text-sm font-semibold text-[#111111]">
                  Total Reviews: {summary.total_reviews || 0}
                </span>
              </div>

              {loadingReviews ? (
                <p className="mt-6 text-gray-500">Loading reviews...</p>
              ) : reviewList.length === 0 ? (

                <p className="mt-6 text-gray-500">
                  No reviews yet.
                </p>

              ) : (

                <div className="mt-8 space-y-6">

                  {reviewList.map((review) => (

                    <div
                      key={review.id}
                      className="rounded-2xl border p-6 shadow-sm"
                    >

                      <div className="flex items-center justify-between">

                        <h4 className="font-semibold">
                          {review.customer_name || `User #${review.user_id}`}
                        </h4>

                        <span className="text-sm text-gray-500">
                          {new Date(review.created_at).toLocaleDateString()}
                        </span>

                      </div>

                      <div className="mt-2 text-yellow-500">
                        {"⭐".repeat(review.rating)}
                      </div>

                      <p className="mt-4 leading-7 text-gray-600">
                        {review.review}
                      </p>

                      {Array.isArray(review.images) && review.images.length > 0 && (
                        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
                          {review.images.map((image) => (
                            <img
                              key={image.image_id}
                              src={image.image_url}
                              alt="Review"
                              className="h-20 w-full rounded-lg object-cover"
                            />
                          ))}
                        </div>
                      )}

                      {review.reply?.reply && (
                        <div className="mt-4 rounded-xl border border-gray-200 bg-[#FAF7F2] p-4">
                          <p className="text-xs uppercase tracking-wide text-gray-500">Store Reply</p>
                          <p className="mt-1 text-sm text-gray-700">{review.reply.reply}</p>
                        </div>
                      )}

                    </div>

                  ))}

                </div>

              )}

              {/* Write Review */}

              <div className="mt-12 rounded-3xl border p-6">

                <h3 className="text-2xl font-bold">
                  Write a Review
                </h3>

                <select
                  value={rating}
                  onChange={(e) =>
                    setRating(Number(e.target.value))
                  }
                  className="mt-4 w-full rounded-xl border p-4 outline-none focus:border-[#C9A227]"
                >
                  <option value={5}>⭐⭐⭐⭐⭐</option>
                  <option value={4}>⭐⭐⭐⭐</option>
                  <option value={3}>⭐⭐⭐</option>
                  <option value={2}>⭐⭐</option>
                  <option value={1}>⭐</option>
                </select>

                <textarea
                  rows="5"
                  placeholder="Write your review..."
                  value={comment}
                  onChange={(e) =>
                    setComment(e.target.value)
                  }
                  className="mt-4 w-full rounded-xl border p-4 outline-none focus:border-[#C9A227]"
                />

                <input
                  type="text"
                  placeholder="Review image URLs (comma separated, optional)"
                  value={reviewImages}
                  onChange={(e) => setReviewImages(e.target.value)}
                  className="mt-4 w-full rounded-xl border p-4 outline-none focus:border-[#C9A227]"
                />

                <button
                  onClick={handleSubmitReview}
                  disabled={savingReview}
                  className="mt-6 rounded-xl bg-black px-8 py-4 font-semibold text-white transition hover:bg-[#C9A227] disabled:opacity-60"
                >
                  {savingReview ? "Submitting..." : "Submit Review"}
                </button>

              </div>

            </div>
          )}

          {/* Shipping */}

          {activeTab === "shipping" && (
            <div>

              <h3 className="text-2xl font-bold">
                Shipping & Returns
              </h3>

              <ul className="mt-6 list-disc space-y-3 pl-6 text-gray-600">

                <li>
                  Free shipping across India.
                </li>

                <li>
                  Delivery within 3–7 business days.
                </li>

                <li>
                  Easy 7-day return policy.
                </li>

                <li>
                  100% Secure Payment.
                </li>

              </ul>

            </div>
          )}

        </div>

      </div>
    </section>
  );
}

export default ProductTabs;