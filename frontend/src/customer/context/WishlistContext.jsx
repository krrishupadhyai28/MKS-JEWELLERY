import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

import { useCustomerAuth } from "./CustomerAuthContext";
import api from "../../services/api";

const WishlistContext = createContext();

const normalizeWishlistItems = (items = []) =>
  items.map((item) => ({
    ...item,
    id: item.product_id,
    product_id: item.product_id,
    name: item.product_name || item.title || "Product",
    title: item.product_name || item.title || "Product",
    image: item.primary_image || item.image_url || "",
    image_url: item.primary_image || item.image_url || "",
    category: item.category_name || item.category || "",
    category_name: item.category_name || item.category || "",
    price: Number(item.price || 0),
    discounted_price: item.discounted_price ? Number(item.discounted_price) : null,
    discount_price: item.discount_price ? Number(item.discount_price) : null,
    discount_percent: Number(item.discount_percent || 0),
    quantity: Number(item.quantity ?? item.stock ?? 0),
    stock: Number(item.stock ?? item.quantity ?? 0),
  }));

export function WishlistProvider({ children }) {
  const [wishlist, setWishlist] = useState([]);
  const [wishlistLoading, setWishlistLoading] = useState(false);
  const [wishlistActionLoading, setWishlistActionLoading] = useState(false);

  const navigate = useNavigate();
  const { isAuthenticated } = useCustomerAuth();
  const refreshPromiseRef = useRef(null);

  const refreshWishlist = async (options = {}) => {
    if (!isAuthenticated) {
      setWishlist([]);
      return [];
    }

    if (refreshPromiseRef.current) {
      return refreshPromiseRef.current;
    }

    const request = (async () => {
      try {
        if (!options.skipLoadingState) {
          setWishlistLoading(true);
        }

        const response = await api.get("/api/wishlist");
        const normalizedItems = normalizeWishlistItems(response.data);
        setWishlist(normalizedItems);
        return normalizedItems;
      } catch (error) {
        if (!options.silent) {
          toast.error(error.response?.data?.error || "Failed to load wishlist.");
        }
        return [];
      } finally {
        if (!options.skipLoadingState) {
          setWishlistLoading(false);
        }
        refreshPromiseRef.current = null;
      }
    })();

    refreshPromiseRef.current = request;
    return request;
  };

  useEffect(() => {
    if (!isAuthenticated) {
      setWishlist([]);
      setWishlistLoading(false);
      return;
    }

    refreshWishlist({
      silent: true,
    });
  }, [isAuthenticated]);

  const addToWishlist = async (product) => {
    if (!isAuthenticated) {
      toast.error("Please login to use Wishlist.");
      navigate("/login");
      return false;
    }

    try {
      setWishlistActionLoading(true);

      const response = await api.post("/api/wishlist", {
        product_id: product.product_id || product.id,
      });

      setWishlist(normalizeWishlistItems(response.data.items || []));
      toast.success(response.data.message || "Added to wishlist");
      return true;
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to update wishlist.");
      return false;
    } finally {
      setWishlistActionLoading(false);
    }
  };

  const removeFromWishlist = async (productId) => {
    try {
      setWishlistActionLoading(true);

      const response = await api.delete(`/api/wishlist/${productId}`);
      setWishlist(normalizeWishlistItems(response.data.items || []));
      toast.success(response.data.message || "Removed from wishlist");
      return true;
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to remove wishlist item.");
      return false;
    } finally {
      setWishlistActionLoading(false);
    }
  };

  const toggleWishlist = async (product) => {
    const productId = product.product_id || product.id;
    const exists = wishlist.some((item) => String(item.product_id) === String(productId));

    if (exists) {
      return removeFromWishlist(productId);
    }

    return addToWishlist(product);
  };

  const clearWishlist = () => {
    setWishlist([]);
  };

  return (
    <WishlistContext.Provider
      value={{
        wishlist,
        wishlistLoading,
        wishlistActionLoading,
        refreshWishlist,
        toggleWishlist,
        addToWishlist,
        removeFromWishlist,
        clearWishlist,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  return useContext(WishlistContext);
}
