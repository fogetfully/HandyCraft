import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router";
import Header from "./components/Header";
import { useCurrentUser } from "./hooks/useCurrentUser";

import HomePage from "./pages/StartPage";
import PostsPage from "./pages/PostsPage";
import PostsDetailPage from "./pages/PostsDetailPage";
import ChatsPage from "./pages/ChatsPage";
import ChatDetailPage from "./pages/ChatDetailPage";
import ProfilePage from "./pages/ProfilePage";
import UserProfilePage from "./pages/UserProfilePage";
import EditProfilePage from "./pages/EditProfilePage";
import AddPostPage from "./pages/AddPostPage";
import RegisterPage from "./pages/RegisterPage";
import LoginPage from "./pages/LoginPage";

function HomeRoute() {
  const { data: user } = useCurrentUser();
  return user ? <Navigate to="/about" replace /> : <HomePage />;
}

function ScrollToTop() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname, search]);
  return null;
}

function App() {

  return (
    <div>
      <ScrollToTop />
      <Header />

      <Routes>

        <Route path={"/"} element={<HomeRoute />} />
        <Route path={"about"} element={<HomePage />} />
        <Route path={"posts"} element={<PostsPage />} />
        <Route path={"posts/:id"} element={< PostsDetailPage />} />
        <Route path={"chats"} element={< ChatsPage />} />
        <Route path={"chats/:id"} element={< ChatDetailPage />} />
        <Route path={"profile"} element={< ProfilePage />} />
        <Route path={"profile/edit"} element={< EditProfilePage />} />
        <Route path={"users/:id"} element={< UserProfilePage />} />
        <Route path={"add-post"} element={< AddPostPage />} />

        <Route path={"register"} element={< RegisterPage />} />
        <Route path={"login"} element={< LoginPage />} />

        <Route path={"*"} element={<h2>Not found!</h2>} />

      </Routes>
    </div>
  );
}

export default App;
