import adminApi from "./adminApi";
import api from "./api";

const reviewService = {
  getProductReviews: async (productId) => {
    const response = await api.get("/api/reviews", {
      params: { product_id: productId },
    });
    return response.data;
  },

  createReview: async (payload) => {
    const response = await api.post("/api/reviews", payload);
    return response.data;
  },

  updateReview: async (reviewId, payload) => {
    const response = await api.put(`/api/reviews/${reviewId}`, payload);
    return response.data;
  },

  deleteReview: async (reviewId) => {
    const response = await api.delete(`/api/reviews/${reviewId}`);
    return response.data;
  },

  uploadReviewImages: async (reviewId, images) => {
    const response = await api.post(`/api/reviews/${reviewId}/images`, { images });
    return response.data;
  },

  getAdminReviews: async () => {
    const response = await adminApi.get("/api/admin/reviews");
    return response.data;
  },

  approveReview: async (reviewId) => {
    const response = await adminApi.put(`/api/admin/reviews/${reviewId}/approve`);
    return response.data;
  },

  rejectReview: async (reviewId, rejectionReason) => {
    const response = await adminApi.put(`/api/admin/reviews/${reviewId}/reject`, {
      rejection_reason: rejectionReason,
    });
    return response.data;
  },

  replyToReview: async (reviewId, reply) => {
    const response = await adminApi.post(`/api/admin/reviews/${reviewId}/reply`, { reply });
    return response.data;
  },
};

export default reviewService;
