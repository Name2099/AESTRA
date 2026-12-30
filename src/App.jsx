
import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import "./App.css";

import Navbar from "./components/Navbar";
import Hero from "./components/Hero";
import SearchBar from "./components/SearchBar";
import FeedTabs from "./components/FeedTabs";
import SavedImages from "./components/SavedImages";
import Login from "./components/Login";
import Signup from "./components/Signup";
import ForgotPassword from "./components/ForgotPassword";
import ProtectedRoute from "./components/ProtectedRoute";
import FeaturedCategories from "./components/FeaturedCategories";
import ImageDetails from "./components/ImageDetails";
import Profile from "./components/Profile";
import Explore from "./components/Explore";
import UploadStudio from "./components/UploadStudio";
import CinematicEnding from "./components/CinematicEnding";
import CreatorProfile from "./components/CreatorProfile";
import Moodboards from "./components/Moodboards";
import AdminDashboard from "./components/AdminDashboard";

function Home() {
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    const target = sessionStorage.getItem("aestraScrollTarget");

    if (target === "search") {
      sessionStorage.removeItem("aestraScrollTarget");

      const timer = setTimeout(() => {
        document.getElementById("search")?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 150);

      return () => clearTimeout(timer);
    }
  }, []);

  return (
    <div className="home-page">
      <Hero />

      <FeaturedCategories
        setSearchTerm={setSearchTerm}
      />

      <SearchBar
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
      />

      <FeedTabs searchTerm={searchTerm} />

      <CinematicEnding />
    </div>
  );
}

function Collections() {
  return (
    <main className="home-page">
      <SavedImages />
    </main>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Navbar />

      <Routes>

        {/* PUBLIC ROUTES */}

        <Route path="/" element={<Home />} />

        <Route path="/explore" element={<Explore />} />

        <Route path="/image/:id" element={<ImageDetails />} />

        <Route path="/login" element={<Login />} />

        <Route path="/signup" element={<Signup />} />

        {/* FORGOT PASSWORD ROUTE */}

        <Route
          path="/forgot-password"
          element={<ForgotPassword />}
        />

        <Route path="/creator/:id" element={<CreatorProfile />} />

        <Route path="/moodboards" element={<Moodboards />} />

        {/* PROTECTED ROUTES */}

        <Route element={<ProtectedRoute />}>
          <Route path="/profile" element={<Profile />} />
          <Route path="/upload" element={<UploadStudio />} />
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/collections" element={<Collections />} />
        </Route>

      </Routes>
    </BrowserRouter>
  );
}

export default App;
