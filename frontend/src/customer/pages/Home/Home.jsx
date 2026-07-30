import MainLayout from "../../layouts/MainLayout";
import Hero from "../../components/Hero/Hero";
import TrustStrip from "../../components/TrustStrip/TrustStrip";
import Categories from "../../components/Categories/Categories";
import FeaturedProducts from "../../components/FeaturedProducts/FeaturedProducts";
import OffersBanner from "../../components/OffersBanner/OffersBanner";
import WhyChoose from "../../components/WhyChoose/WhyChoose";
import Testimonials from "../../components/Testimonials/Testimonials";
import InstagramSection from "../../components/InstagramSection/InstagramSection";
import Newsletter from "../../components/Newsletter/Newsletter";
import Footer from "../../components/Footer/Footer";
import { useEffect, useState } from "react";
import bannerService from "../../../services/bannerService";

function Home() {
  const [banners, setBanners] = useState([]);

  useEffect(() => {
    const fetchBanners = async () => {
      try {
        const data = await bannerService.getActiveBanners();
        setBanners(Array.isArray(data) ? data : []);
      } catch {
        setBanners([]);
      }
    };
    fetchBanners();
  }, []);

  return (
    <MainLayout>
      {banners.length > 0 && (
        <section className="bg-[#111111] py-3">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-6">
            {banners.map((banner) => (
              <a
                key={banner.banner_id}
                href={banner.target_url || "/shop"}
                className="rounded-full bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white transition hover:bg-[#C9A227]"
              >
                {banner.banner_type}: {banner.title}
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Hero Section */}
      <Hero />

      {/* Trust Badges */}
      <TrustStrip />

      {/* Shop by Category */}
      <Categories />

      {/* Featured Products */}
      <FeaturedProducts />

      {/* Limited Time Offer */}
      <OffersBanner />

      {/* Why Choose MK Jewellers */}
      <WhyChoose />

      {/* Customer Reviews */}
      <Testimonials />

      {/* Instagram Gallery */}
      <InstagramSection />

      {/* Newsletter */}
      <Newsletter />

      {/* Footer */}
      <Footer />
    </MainLayout>
  );
}

export default Home;