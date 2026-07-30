import {
  FaTachometerAlt,
  FaGem,
  FaShoppingBag,
  FaUsers,
  FaTags,
  FaWarehouse,
  FaTicketAlt,
  FaChartBar,
  FaCog,
  FaUndo,
  FaStar,
  FaImages,
  FaBell,
  FaPhotoVideo,
  FaUserShield,
  FaFileAlt,
} from "react-icons/fa";

const sidebarData = [
  {
    title: "Dashboard",
    icon: FaTachometerAlt,
    path: "/admin/dashboard",
  },
  {
    title: "Products",
    icon: FaGem,
    path: "/admin/products",
  },
  {
    title: "Orders",
    icon: FaShoppingBag,
    path: "/admin/orders",
  },
  {
    title: "Customers",
    icon: FaUsers,
    path: "/admin/users",
  },
  {
    title: "Categories",
    icon: FaTags,
    path: "/admin/categories",
  },
  {
    title: "Inventory",
    icon: FaWarehouse,
    path: "/admin/inventory",
  },
  {
    title: "Coupons",
    icon: FaTicketAlt,
    path: "/admin/coupons",
  },
  {
    title: "Returns",
    icon: FaUndo,
    path: "/admin/returns",
  },
  {
    title: "Reviews",
    icon: FaStar,
    path: "/admin/reviews",
  },
  {
    title: "Banners",
    icon: FaImages,
    path: "/admin/banners",
  },
  {
    title: "Notifications",
    icon: FaBell,
    path: "/admin/notifications",
  },
  {
    title: "Media Library",
    icon: FaPhotoVideo,
    path: "/admin/media-library",
  },
  {
    title: "Roles & Permissions",
    icon: FaUserShield,
    path: "/admin/roles-permissions",
  },
  {
    title: "CMS",
    icon: FaFileAlt,
    path: "/admin/cms",
  },
  {
    title: "Reports",
    icon: FaChartBar,
    path: "/admin/reports",
  },
  {
    title: "Settings",
    icon: FaCog,
    path: "/admin/settings",
  },
];

export default sidebarData;