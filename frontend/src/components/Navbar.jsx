import React, { useState, useEffect } from 'react';
import { Menu, Search, Mic, Upload, Bell, User } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import './Navbar.css';

const Navbar = ({ toggleSidebar, user, setUser, openLoginModal }) => {
    const [searchQuery, setSearchQuery] = useState('');
    const navigate = useNavigate();

    useEffect(() => {
        const storedUser = localStorage.getItem("user");
        if (storedUser) {
            setUser(JSON.parse(storedUser));
        }
    }, []);

    const handleSearch = (e) => {
        e.preventDefault();
        if (searchQuery.trim()) {
            navigate(`/?search=${encodeURIComponent(searchQuery)}`);
        }
    };

    const handleLogout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        setUser(null);
    };

    return (
        <nav className="navbar">
            <div className="nav-left">
                <button className="icon-btn menu-btn" onClick={toggleSidebar}>
                    <Menu size={24} />
                </button>
                <Link to="/" className="logo-link flex items-center">
                    <div className="logo-icon">
                        <div className="play-triangle"></div>
                    </div>
                    <span className="logo-text">Zova</span>
                </Link>
            </div>

            <div className="nav-center">
                <form className="search-form" onSubmit={handleSearch}>
                    <div className="search-input-container">
                        <input
                            type="text"
                            placeholder="Search"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="search-input"
                        />
                    </div>
                    <button type="submit" className="search-btn">
                        <Search size={20} />
                    </button>
                </form>
                <button className="icon-btn mic-btn">
                    <Mic size={20} />
                </button>
            </div>

            <div className="nav-right">
                {user ? (
                    <>
                        <Link to="/upload" className="icon-btn">
                            <Upload size={24} />
                        </Link>

                        <img
                            src={user.dp || "https://ui-avatars.com/api/?name=" + user.name}
                            alt={user.name}
                            className="avatar-img"
                            onClick={handleLogout}
                            title="Sign out"
                        />
                    </>
                ) : (
                    <button className="sign-in-btn" onClick={openLoginModal}>
                        <User size={20} />
                        <span>Sign in</span>
                    </button>
                )}
            </div>
        </nav>
    );
};

export default Navbar;