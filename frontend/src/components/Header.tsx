import { Link, useLocation } from "react-router";
import { useCurrentUser } from "../hooks/useCurrentUser";
import "./Header.css";

export default function Header() {
  const { data: user, isLoading } = useCurrentUser();
  const { pathname } = useLocation();
  const chatsActive = pathname === "/chats" || pathname.startsWith("/chats/");

  return (
    <header className="header">
      <div className="header-inner">
        <Link to="/" className="header-logo">
          <h1>HandyCraft</h1>
        </Link>

        <label className="header-search">
          <svg
            className="header-search-icon"
            viewBox="0 0 31 29"
            fill="none"
            aria-hidden="true"
          >
            <circle
              cx="11.5"
              cy="11.5"
              r="10"
              strokeWidth="3"
              stroke="var(--header-nav-text)"
            />
            <path
              d="M29.5 27.5L18 18"
              strokeWidth="3"
              stroke="var(--header-nav-text)"
              opacity="0.65"
            />
          </svg>
          <input type="search" aria-label="Поиск" placeholder="Поиск" />
        </label>

        <nav className="header-actions" aria-label="Основная навигация">
          <Link to="/posts" className="header-button">
            Лента
          </Link>
          {user ? (
            <>
              <Link
                to="/chats"
                className={`header-button${chatsActive ? " is-active" : ""}`}
                aria-current={chatsActive ? "page" : undefined}
              >
                Чаты
              </Link>
              <Link
                to="/add-post"
                className="header-button header-button-create"
              >
                + Создать
              </Link>
              <Link
                to="/profile"
                className="header-button header-button-profile"
                title={user.name}
              >
                {user.name || "Профиль"}
              </Link>
            </>
          ) : isLoading ? null : (
            <>
              <Link
                to="/login"
                className="header-button header-button-login"
              >
                Войти
              </Link>
              <Link
                to="/register"
                className="header-button header-button-create"
              >
                Стать мастером
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}