import { Link } from "react-router";
import "./Header.css";
import "./Button.css";


type HeaderProps = {};

export default function Header({ }: HeaderProps) {
    return (
        <header className="header">
            <Link to={"/"} className="header-logo">
                <h1>HandyCraft</h1>
            </Link>
            <nav className="header-actions" aria-label="Main navigation">
                <label className="button header-button header-search">
                    <svg className="header-search-icon" viewBox="0 0 31 29" fill="none" aria-hidden="true">
                        <circle cx="11.5" cy="11.5" r="10" strokeWidth="3" stroke="var(--header-logo-bg)" />
                        <path d="M29.5 27.5L18 18" strokeWidth="3" stroke="var(--header-logo-bg)" opacity="0.3" />
                    </svg>
                    <input type="search" aria-label="Search" placeholder="Поиск" />
                </label>
                <Link to={"/chats"} className="button header-button">
                    <span className="header-button-label">Chats</span>
                </Link>
                <Link to={"/register"} className="button header-button">
                    <span className="header-button-label">Profile</span>
                </Link>
            </nav>
        </header>
    )
}