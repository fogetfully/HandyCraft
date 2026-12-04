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
                <Link to={"/chats"} className="button header-button">
                    <span className="header-button-label">Chats</span>
                </Link>
                <Link to={"/register"} className="button header-button">
                    <span className="header-button-label">Sign up</span>
                </Link>
                <Link to={"/login"} className="button header-button">
                    <span className="header-button-label">Log in</span>
                </Link>
            </nav>
        </header>
    )
}