import axiosInstance from "./axiosInstance";

const buildDateParams = (filters = {}) => {
  const params = {};

  if (filters.startDate) {
    params.start_date = filters.startDate;
  }

  if (filters.endDate) {
    params.end_date = filters.endDate;
  }

  return params;
};

const reportService = {
  getSalesReport: async (filters = {}) => {
    const response = await axiosInstance.get("/api/admin/reports/sales", {
      params: buildDateParams(filters),
    });

    return response.data;
  },

  getRevenueReport: async (filters = {}) => {
    const response = await axiosInstance.get("/api/admin/reports/revenue", {
      params: buildDateParams(filters),
    });

    return response.data;
  },

  getOrdersReport: async (filters = {}) => {
    const response = await axiosInstance.get("/api/admin/reports/orders", {
      params: buildDateParams(filters),
    });

    return response.data;
  },

  getProductsReport: async (filters = {}) => {
    const response = await axiosInstance.get("/api/admin/reports/products", {
      params: buildDateParams(filters),
    });

    return response.data;
  },

  getCustomersReport: async (filters = {}) => {
    const response = await axiosInstance.get("/api/admin/reports/customers", {
      params: buildDateParams(filters),
    });

    return response.data;
  },

  getCouponsReport: async (filters = {}) => {
    const response = await axiosInstance.get("/api/admin/reports/coupons", {
      params: buildDateParams(filters),
    });

    return response.data;
  },

  getAllReports: async (filters = {}) => {
    const [sales, revenue, orders, products, customers, coupons] = await Promise.all([
      reportService.getSalesReport(filters),
      reportService.getRevenueReport(filters),
      reportService.getOrdersReport(filters),
      reportService.getProductsReport(filters),
      reportService.getCustomersReport(filters),
      reportService.getCouponsReport(filters),
    ]);

    return {
      sales,
      revenue,
      orders,
      products,
      customers,
      coupons,
    };
  },

  exportReport: async (format, type, filters = {}) => {
    const response = await axiosInstance.get(`/api/admin/reports/export/${format}`, {
      params: {
        type,
        ...buildDateParams(filters),
      },
      responseType: "blob",
    });

    return response;
  },
};

export default reportService;
