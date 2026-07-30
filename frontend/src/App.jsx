import { Routes, Route } from "react-router-dom";

import CustomerRoutes from "./customer/router/CustomerRoutes";
import AdminRoutes from "./admin/routes/AdminRoutes";

import ScrollToTop from "./customer/components/ScrollToTopButton/ScrollToTop";
import ScrollToTopButton from "./customer/components/ScrollToTopButton/ScrollToTopButton";

function App() {
  return (
    <>
      <ScrollToTop />
      <ScrollToTopButton />

      <Routes>
        {/* Admin FIRST */}
        <Route path="/admin/*" element={<AdminRoutes />} />

        {/* Customer */}
        <Route path="/*" element={<CustomerRoutes />} />
      </Routes>
    </>
  );
}

export default App;