import couponService from "../services/couponService";

export const applyCoupon = async (code, cartTotal) => {
  if (!code) {
    throw new Error("Coupon code is required");
  }

  try {
    const response = await couponService.validateCoupon(code, cartTotal);
    return response;
  } catch (error) {
    throw new Error(error.response?.data?.error || "Invalid coupon code");
  }
};

export const calculateDiscount = (cartTotal, coupon) => {
  if (!coupon) return 0;

  const safeCartTotal = Number(cartTotal) || 0;
  let discountAmount = 0;

  if (coupon.discount_type === "percentage") {
    discountAmount = (safeCartTotal * coupon.discount_value) / 100;
    if (coupon.max_discount) {
      discountAmount = Math.min(discountAmount, coupon.max_discount);
    }
  } else if (coupon.discount_type === "fixed") {
    discountAmount = coupon.discount_value;
  }

  discountAmount = Math.min(discountAmount, safeCartTotal);
  return parseFloat(Math.max(0, discountAmount).toFixed(2));
};

export const getFinalAmount = (cartTotal, discountAmount = 0) => {
  const safeCartTotal = Number(cartTotal) || 0;
  const safeDiscountAmount = Number(discountAmount) || 0;
  return parseFloat(Math.max(0, safeCartTotal - safeDiscountAmount).toFixed(2));
};

export const formatCouponError = (error) => {
  if (error.response?.data?.error) {
    return error.response.data.error;
  }
  return error.message || "Failed to apply coupon";
};
