import axiosInstance from "./axiosInstance";

const couponService = {
  getAllCoupons: async () => {
    const response = await axiosInstance.get("/api/admin/coupons");
    return response.data;
  },

  getCouponById: async (id) => {
    const response = await axiosInstance.get(`/api/admin/coupons/${id}`);
    return response.data;
  },

  createCoupon: async (couponData) => {
    const response = await axiosInstance.post("/api/admin/coupons", couponData);
    return response.data;
  },

  updateCoupon: async (id, couponData) => {
    const response = await axiosInstance.put(`/api/admin/coupons/${id}`, couponData);
    return response.data;
  },

  deleteCoupon: async (id) => {
    const response = await axiosInstance.delete(`/api/admin/coupons/${id}`);
    return response.data;
  },

  toggleCouponStatus: async (id) => {
    const response = await axiosInstance.patch(`/api/admin/coupons/${id}/status`);
    return response.data;
  },

  getCouponStats: async () => {
    const response = await axiosInstance.get("/api/admin/coupons/stats");
    return response.data;
  },

  validateCoupon: async (code, cartTotal = 0) => {
    const response = await axiosInstance.post("/api/coupons/validate", {
      code,
      cart_total: cartTotal,
    });

    return response.data;
  },

  searchCoupons: async (keyword) => {
    const response = await axiosInstance.get(
      `/api/admin/coupons/search/${encodeURIComponent(keyword)}`
    );

    return response.data;
  },

  filterCouponsByStatus: async (status) => {
    const response = await axiosInstance.get(
      `/api/admin/coupons/filter/status/${encodeURIComponent(status)}`
    );

    return response.data;
  },
};

export default couponService;