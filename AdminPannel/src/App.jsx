import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import MainLayout from "./Layout/MainLayout/MainLayout";
import Dashboard from "./Pages/Dashboard/Dashboard";
import Catagory from "./Components/Catagory/Catagory";
import AddPost from "./Components/AddPost/AddPost";
import ManageProduct from "./Components/ManageProduct/ManageProduct";
import MachineryEquipment from "./Components/MachineryEquipment/MachineryEquipment";
import EquipmentManagement from "./Components/EquipmentManagement/EquipmentManagement";
import TeamManagement from "./Components/TeamManagement/TeamManagement";
import BlogPosting from "./Components/BlogPosting/BlogPosting";
import BlogManagement from "./Components/BlogManagement/BlogManagement";
import ReviewManagement from "./Components/ReviewManagement/ReviewManagement";
import EnquiryManagement from "./Components/EnquiryManagement/EnquiryManagement";
import UserManagement from "./Components/UserManagement/UserManagement";
import ProductOrders from "./Components/ProductOrders/ProductOrders";
import MachineryOrders from "./Components/MachineryOrders/MachineryOrders";
import Login from "./Components/Login/Login";
import ProtectedRoutes from "./Components/ProtectedRoutes/ProtectedRoutes";
import ErrorBoundary from "./Components/ErrorBoundary/ErrorBoundary";
import ErrorToastHost from "./Components/ErrorToastHost/ErrorToastHost";

const App = () => {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Routes>
        {/* Public Login Route (No Sidebar/Topbar) */}
        <Route path="/login" element={<Login />} />

        {/* Protected Admin Panel Routes */}
        <Route element={<ProtectedRoutes />}>
          <Route path="/" element={<MainLayout />}>
            {/* Dashboard */}
            <Route index element={<Dashboard />} />
            <Route path="category" element={<Catagory />} />
            <Route path="products/add" element={<AddPost />} />
            <Route path="products" element={<ManageProduct />} />
            <Route path="machinery-equipment/add" element={<MachineryEquipment />} />
            <Route path="machinery-equipment" element={<EquipmentManagement />} />
            <Route path="product-orders" element={<ProductOrders />} />
            <Route path="machinery-orders" element={<MachineryOrders />} />
            <Route path="team" element={<TeamManagement />} />

            {/* Review & Enquiry Routes */}
            <Route path="review" element={<ReviewManagement />} />
            <Route path="reviews" element={<Navigate to="/review" replace />} />
            <Route path="enquiry" element={<EnquiryManagement />} />
            <Route path="enquiries" element={<Navigate to="/enquiry" replace />} />
            <Route path="users" element={<UserManagement />} />

            {/* Blog Routes */}
            <Route path="blog/category" element={<Navigate to="/category" replace />} />
            <Route path="blog" element={<BlogManagement />} />
            <Route path="blog/new" element={<BlogPosting />} />
            <Route path="blog/edit/:id" element={<BlogPosting />} />
          </Route>
        </Route>

        {/* Redirect /admin paths directly to root */}
        <Route path="/admin" element={<Navigate to="/" replace />} />
        <Route path="/admin/*" element={<Navigate to="/" replace />} />

        {/* Catch-all unknown routes */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ErrorToastHost />
    </BrowserRouter>
  </ErrorBoundary>
  );
};

export default App;