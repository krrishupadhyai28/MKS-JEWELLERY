import axiosInstance from "./axiosInstance";

const couponService = {
  // ==========================
  // Get All Coupons (Admin)
  // ==========================
  getAllCoupons: async (params = {}) => {
    const response = await axiosInstance.get("/api/admin/coupons", {
      params,
    });

    return response.data;
  },

  // ==========================
  // Get Coupon By ID (Admin)
  // ==========================
  getCouponById: async (id) => {
    const response = await axiosInstance.get(
      `/api/admin/coupons/${id}`
    );

    return response.data;
  },

  // ==========================
  // Create Coupon (Admin)
  // ==========================
  createCoupon: async (couponData) => {
    const response = await axiosInstance.post(
      "/api/admin/coupons",
      couponData
    );

    return response.data;
  },

  // ==========================
  // Update Coupon (Admin)
  // ==========================
  updateCoupon: async (id, couponData) => {
    const response = await axiosInstance.put(
      `/api/admin/coupons/${id}`,
      couponData
    );

    return response.data;
  },

  // ==========================
  // Delete Coupon (Admin)
  // ==========================
  deleteCoupon: async (id) => {
    const response = await axiosInstance.delete(
      `/api/admin/coupons/${id}`
    );

    return response.data;
  },

  // ==========================
  // Validate Coupon (Customer)
  // ==========================
  validateCoupon: async (code, cartTotal = 0) => {
    const response = await axiosInstance.post(
      "/api/coupons/validate",
      {
        code,
        cart_total: cartTotal,
      }
    );

    return response.data;
  },

  // ==========================
  // Search Coupons (Admin)
  // ==========================
  searchCoupons: async (keyword) => {
    const response = await axiosInstance.get(
      `/api/admin/coupons/search/${keyword}`
    );

    return response.data;
  },

  // ==========================
  // Filter Coupons By Status (Admin)
  // ==========================
  filterCouponsByStatus: async (status) => {
    const response = await axiosInstance.get(
      `/api/admin/coupons/filter/status/${status}`
    );

    return response.data;
  },
};

export default couponService;