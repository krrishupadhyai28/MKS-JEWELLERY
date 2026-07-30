import { useEffect } from "react";
import MainLayout from "../../layouts/MainLayout";
import { useWishlist } from "../../context/WishlistContext";
import { useCart } from "../../context/CartContext";

function Wishlist() {
  const {
    wishlist,
    wishlistLoading,
    wishlistActionLoading,
    removeFromWishlist,
    refreshWishlist,
  } = useWishlist();
  const { addToCart, cartLoading } = useCart();

  useEffect(() => {
    refreshWishlist({
      silent: true,
    });
  }, []);

  return (
    <MainLayout>
      <section className="min-h-screen bg-[#FAF7F2] py-20">
        <div className="mx-auto max-w-7xl px-6">
          <h1 className="text-5xl font-bold text-[#111111]">My Wishlist</h1>

          <p className="mt-3 text-gray-600">Save your favourite jewellery items.</p>

          {wishlistLoading ? (
            <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <div
                  key={`wishlist-skeleton-${index}`}
                  className="overflow-hidden rounded-3xl bg-white shadow-lg"
                >
                  <div className="h-80 animate-pulse bg-gray-100" />
                  <div className="space-y-4 p-6">
                    <div className="h-5 animate-pulse rounded bg-gray-100" />
                    <div className="h-4 w-2/3 animate-pulse rounded bg-gray-100" />
                    <div className="h-10 animate-pulse rounded bg-gray-100" />
                  </div>
                </div>
              ))}
            </div>
          ) : wishlist.length === 0 ? (
            <div className="mt-16 rounded-3xl bg-white p-12 text-center shadow">
              <h2 className="text-3xl font-semibold">Your Wishlist is Empty</h2>
              <p className="mt-4 text-gray-500">
                Add your favourite jewellery to see them here.
              </p>
            </div>
          ) : (
            <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {wishlist.map((product) => {
                const originalPrice = Number(
                  product.discount_price ?? product.discounted_price ?? 0
                );
                const currentPrice = Number(product.price || 0);
                const isDiscounted = originalPrice > currentPrice;
                const inStock = Number(product.stock || 0) > 0;

                return (
                  <div
                    key={product.product_id}
                    className="overflow-hidden rounded-3xl bg-white shadow-lg"
                  >
                    <img
                      src={product.image_url}
                      alt={product.name}
                      className="h-80 w-full object-cover"
                    />

                    <div className="p-6">
                      <p className="text-xs font-semibold uppercase tracking-[2px] text-[#C9A227]">
                        {product.category_name}
                      </p>

                      <h3 className="mt-2 text-xl font-semibold">{product.name}</h3>

                      <div className="mt-4 flex items-center gap-2">
                        <p className="text-2xl font-bold">
                          ₹{currentPrice.toLocaleString("en-IN")}
                        </p>
                        {isDiscounted ? (
                          <p className="text-sm text-gray-400 line-through">
                            ₹{originalPrice.toLocaleString("en-IN")}
                          </p>
                        ) : null}
                      </div>

                      {Number(product.discount_percent || 0) > 0 ? (
                        <p className="mt-2 text-sm font-medium text-green-600">
                          {product.discount_percent}% OFF
                        </p>
                      ) : null}

                      <p
                        className={`mt-3 text-sm font-semibold ${
                          inStock ? "text-green-600" : "text-red-500"
                        }`}
                      >
                        {inStock ? `In Stock (${product.stock})` : "Out of Stock"}
                      </p>

                      <div className="mt-6 space-y-3">
                        <button
                          type="button"
                          disabled={!inStock || cartLoading || wishlistActionLoading}
                          onClick={() =>
                            addToCart({
                              ...product,
                              id: product.product_id,
                              quantity: 1,
                            })
                          }
                          className="w-full rounded-xl bg-black py-3 text-white transition hover:bg-[#C9A227] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          Add To Cart
                        </button>

                        <button
                          type="button"
                          disabled={wishlistActionLoading}
                          onClick={() => removeFromWishlist(product.product_id)}
                          className="w-full rounded-xl border border-red-500 py-3 text-red-500 transition hover:bg-red-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </MainLayout>
  );
}

export default Wishlist;
