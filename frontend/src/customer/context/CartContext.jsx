import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

import { useCustomerAuth } from "./CustomerAuthContext";
import api from "../../services/api";

const CartContext = createContext();
const APPLIED_COUPON_STORAGE_KEY = "appliedCoupon";

const parseStoredCoupon = () => {
  const savedCoupon = localStorage.getItem(APPLIED_COUPON_STORAGE_KEY);

  if (!savedCoupon) {
    return null;
  }

  try {
    return JSON.parse(savedCoupon);
  } catch {
    localStorage.removeItem(APPLIED_COUPON_STORAGE_KEY);
    return null;
  }
};

const normalizeCartItems = (items = []) =>
  items.map((item) => ({
    ...item,
    id: item.id,
    product_id: item.product_id,
    name: item.name || item.title || "Product",
    title: item.title || item.name || "Product",
    image: item.image || item.image_url || "https://placehold.co/300x400",
    image_url: item.image_url || item.image || "https://placehold.co/300x400",
    category: item.category || "",
    price: Number(item.price_at_time || item.discounted_price || item.price || 0),
    price_at_time: Number(item.price_at_time || item.price || 0),
    quantity: Number(item.quantity || 0),
    subtotal: Number(item.subtotal || 0),
  }));

export default function CartProvider({ children }) {
  const navigate = useNavigate();
  const { isAuthenticated } = useCustomerAuth();

  const [cart, setCart] = useState([]);
  const [cartLoading, setCartLoading] = useState(false);
  const [couponLoading, setCouponLoading] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState(parseStoredCoupon);
  const refreshPromiseRef = useRef(null);

  const subtotal = useMemo(
    () =>
      parseFloat(
        cart
          .reduce(
            (total, item) =>
              total + Number(item.price_at_time || item.price || 0) * Number(item.quantity || 0),
            0
          )
          .toFixed(2)
      ),
    [cart]
  );

  const totalItems = useMemo(
    () => cart.reduce((total, item) => total + Number(item.quantity || 0), 0),
    [cart]
  );

  const discountAmount = Number(appliedCoupon?.discount_amount || 0);
  const finalAmount = Number(appliedCoupon?.final_amount ?? subtotal);

  useEffect(() => {
    if (appliedCoupon) {
      localStorage.setItem(APPLIED_COUPON_STORAGE_KEY, JSON.stringify(appliedCoupon));
    } else {
      localStorage.removeItem(APPLIED_COUPON_STORAGE_KEY);
    }
  }, [appliedCoupon]);

  const clearCouponState = (shouldNotify = false) => {
    setAppliedCoupon(null);

    if (shouldNotify) {
      toast.success("Coupon removed");
    }
  };

  const syncCouponWithCart = async (items, options = {}) => {
    const couponCode = options.couponCode ?? appliedCoupon?.code;

    if (!couponCode) {
      return null;
    }

    const nextSubtotal = parseFloat(
      items
        .reduce(
          (total, item) =>
            total + Number(item.price_at_time || item.price || 0) * Number(item.quantity || 0),
          0
        )
        .toFixed(2)
    );

    if (nextSubtotal <= 0) {
      clearCouponState(false);
      return null;
    }

    try {
      setCouponLoading(true);

      const response = await api.post("/api/coupons/validate", {
        code: couponCode,
        cart_total: nextSubtotal,
      });

      const nextCoupon = {
        code: response.data.coupon?.code || couponCode,
        coupon: response.data.coupon,
        discount_amount: Number(response.data.discount_amount || 0),
        final_amount: Number(response.data.final_amount || nextSubtotal),
      };

      setAppliedCoupon(nextCoupon);
      return nextCoupon;
    } catch (error) {
      setAppliedCoupon(null);

      if (!options.silent) {
        toast.error(error.response?.data?.error || "Applied coupon is no longer valid.");
      }

      return null;
    } finally {
      setCouponLoading(false);
    }
  };

  const setCartFromResponse = async (payload, options = {}) => {
    const responseItems = Array.isArray(payload) ? payload : payload?.items || [];
    const normalizedItems = normalizeCartItems(responseItems);

    setCart(normalizedItems);

    if ((options.revalidateCoupon ?? true) && (options.couponCode || appliedCoupon?.code)) {
      await syncCouponWithCart(normalizedItems, {
        silent: options.silentCoupon,
        couponCode: options.couponCode,
      });
    } else if (normalizedItems.length === 0) {
      setAppliedCoupon(null);
    }

    return normalizedItems;
  };

  const refreshCart = async (options = {}) => {
    if (!isAuthenticated) {
      setCart([]);
      setAppliedCoupon(null);
      return [];
    }

    if (refreshPromiseRef.current) {
      return refreshPromiseRef.current;
    }

    const request = (async () => {
      try {
        if (!options.skipLoadingState) {
          setCartLoading(true);
        }

        const response = await api.get("/api/cart");
        return await setCartFromResponse(response.data, {
          revalidateCoupon: options.revalidateCoupon,
          silentCoupon: options.silentCoupon,
          couponCode: options.couponCode,
        });
      } catch (error) {
        if (!options.silent) {
          toast.error(error.response?.data?.error || "Failed to load cart.");
        }
        return [];
      } finally {
        if (!options.skipLoadingState) {
          setCartLoading(false);
        }
        refreshPromiseRef.current = null;
      }
    })();

    refreshPromiseRef.current = request;
    return request;
  };

  useEffect(() => {
    if (!isAuthenticated) {
      setCart([]);
      setAppliedCoupon(null);
      setCartLoading(false);
      return;
    }

    refreshCart({
      silent: true,
      silentCoupon: true,
    });
  }, [isAuthenticated]);

  const addToCart = async (product) => {
    if (!isAuthenticated) {
      toast.error("Please login to add items to your cart.");
      navigate("/login");
      return false;
    }

    try {
      setCartLoading(true);

      const response = await api.post("/api/cart", {
        product_id: product.id,
        quantity: product.quantity || 1,
      });

      await setCartFromResponse(response.data, {
        revalidateCoupon: true,
        silentCoupon: true,
      });

      toast.success("Added to cart");
      return true;
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to add to cart.");
      return false;
    } finally {
      setCartLoading(false);
    }
  };

  const removeFromCart = async (cartItemId) => {
    try {
      setCartLoading(true);

      const response = await api.delete(`/api/cart/${cartItemId}`);

      await setCartFromResponse(response.data, {
        revalidateCoupon: true,
        silentCoupon: true,
      });

      toast.success("Removed from cart");
      return true;
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to remove item.");
      return false;
    } finally {
      setCartLoading(false);
    }
  };

  const updateCartQuantity = async (cartItemId, quantity) => {
    try {
      setCartLoading(true);

      const response = await api.put(`/api/cart/${cartItemId}`, {
        quantity,
      });

      await setCartFromResponse(response.data, {
        revalidateCoupon: true,
        silentCoupon: true,
      });

      return true;
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to update quantity.");
      return false;
    } finally {
      setCartLoading(false);
    }
  };

  const increaseQuantity = async (cartItemId) => {
    const currentItem = cart.find((item) => item.id === cartItemId);

    if (!currentItem) {
      return false;
    }

    return updateCartQuantity(cartItemId, currentItem.quantity + 1);
  };

  const decreaseQuantity = async (cartItemId) => {
    const currentItem = cart.find((item) => item.id === cartItemId);

    if (!currentItem) {
      return false;
    }

    if (currentItem.quantity <= 1) {
      return removeFromCart(cartItemId);
    }

    return updateCartQuantity(cartItemId, currentItem.quantity - 1);
  };

  const applyCoupon = async (couponCode) => {
    const normalizedCode = couponCode?.trim().toUpperCase();

    if (!normalizedCode) {
      toast.error("Coupon code is required.");
      return false;
    }

    if (subtotal <= 0) {
      toast.error("Add items to cart before applying a coupon.");
      return false;
    }

    try {
      setCouponLoading(true);

      const response = await api.post("/api/coupons/validate", {
        code: normalizedCode,
        cart_total: subtotal,
      });

      setAppliedCoupon({
        code: response.data.coupon?.code || normalizedCode,
        coupon: response.data.coupon,
        discount_amount: Number(response.data.discount_amount || 0),
        final_amount: Number(response.data.final_amount || subtotal),
      });

      toast.success("Coupon applied successfully");
      return true;
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to apply coupon.");
      return false;
    } finally {
      setCouponLoading(false);
    }
  };

  const clearCart = () => {
    setCart([]);
    setAppliedCoupon(null);
  };

  return (
    <CartContext.Provider
      value={{
        cart,
        cartLoading,
        couponLoading,
        subtotal,
        totalItems,
        discountAmount,
        finalAmount,
        appliedCoupon,
        refreshCart,
        addToCart,
        removeFromCart,
        updateCartQuantity,
        increaseQuantity,
        decreaseQuantity,
        applyCoupon,
        removeCoupon: clearCouponState,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
