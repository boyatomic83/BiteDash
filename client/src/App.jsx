import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import Home from "./pages/customer/Home";
import Search from "./pages/customer/Search";
import Restaurant from "./pages/customer/Restaurant";
import Cart from "./pages/customer/Cart";
import Checkout from "./pages/customer/Checkout";
import Track from "./pages/customer/Track";
import Orders from "./pages/customer/Orders";
import GroupCart from "./pages/customer/GroupCart";
import OrdersBoard from "./pages/restaurant/OrdersBoard";
import MenuManager from "./pages/restaurant/MenuManager";
import Stats from "./pages/restaurant/Stats";
import Available from "./pages/driver/Available";
import ActiveDelivery from "./pages/driver/ActiveDelivery";

const customer = (el) => <ProtectedRoute roles={["customer"]}>{el}</ProtectedRoute>;
const owner = (el) => <ProtectedRoute roles={["restaurant"]}>{el}</ProtectedRoute>;
const driver = (el) => <ProtectedRoute roles={["driver"]}>{el}</ProtectedRoute>;

export default function App() {
  const { pathname } = useLocation();
  const bare = pathname === "/login" || pathname === "/register";
  return (
    <div className="min-h-screen">
      {!bare && <Navbar />}
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        <Route path="/" element={customer(<Home />)} />
        <Route path="/search" element={customer(<Search />)} />
        <Route path="/r/:id" element={customer(<Restaurant />)} />
        <Route path="/cart" element={customer(<Cart />)} />
        <Route path="/checkout" element={customer(<Checkout />)} />
        <Route path="/orders" element={customer(<Orders />)} />
        <Route path="/orders/:id" element={customer(<Track />)} />
        <Route path="/group/:code" element={customer(<GroupCart />)} />

        <Route path="/restaurant" element={owner(<OrdersBoard />)} />
        <Route path="/restaurant/menu" element={owner(<MenuManager />)} />
        <Route path="/restaurant/stats" element={owner(<Stats />)} />

        <Route path="/driver" element={driver(<Available />)} />
        <Route path="/driver/delivery/:id" element={driver(<ActiveDelivery />)} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
