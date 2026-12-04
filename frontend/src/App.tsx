import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from "react-router";
import Header from "./components/Header";
import type { FeedPage } from "./api/posts";

import PostsPage from "./pages/PostsPage";
import PostsDetailPage from "./pages/PostsDetailPage";
import ChatsPage from "./pages/ChatsPage";
import ChatDetailPage from "./pages/ChatDetailPage";
import ProfilePage from "./pages/ProfilePage";
import AddPostPage from "./pages/AddPostPage";
import RegisterPage from "./pages/RegisterPage";
import LoginPage from "./pages/LoginPage";

function App() {
  const [status, setStatus] = useState<'loading' | 'connected' | 'error'>('loading');
  const [response, setResponse] = useState<FeedPage | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    fetch('/api/v1/posts', { signal: controller.signal })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`GET /api/v1/posts: HTTP ${res.status}`);
        }
        return res.json() as Promise<FeedPage>;
      })
      .then((data) => {
        setResponse(data);
        setStatus('connected');
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : String(err));
        setStatus('error');
      });

    return () => controller.abort();
  }, []);

  return (




    <div>
      <Header />
      <p>
        Статус:{' '}
        {status === 'loading' && 'Проверяем...'}
        {status === 'connected' && 'Соединение установлено'}
        {status === 'error' && 'Ошибка соединения'}
        {error && <pre>{error}</pre>}
      </p>
      <Routes>

        <Route path={"/"} element={<Navigate to={"/posts"} replace />} />
        <Route path={"posts"} element={<PostsPage response={response} />} />
        <Route path={"posts/:id"} element={< PostsDetailPage />} />
        <Route path={"chats"} element={< ChatsPage />} />
        <Route path={"chats/:id"} element={< ChatDetailPage />} />
        <Route path={"profile"} element={< ProfilePage />} />
        <Route path={"add-post"} element={< AddPostPage />} />

        <Route path={"register"} element={< RegisterPage />} />
        <Route path={"login"} element={< LoginPage />} />

        <Route path={"*"} element={<h2>Not found!</h2>} />

      </Routes>
    </div>
  );
}

export default App;
