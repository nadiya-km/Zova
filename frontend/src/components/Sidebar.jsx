import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Home,
  Compass,
  PlaySquare,
  Clock,
  ThumbsUp,
  History,
  MonitorPlay,
  Flame,
  Music2,
  Gamepad2,
  Trophy,
  User
} from 'lucide-react';
import './Sidebar.css';

const Sidebar = ({ expanded, user, openLoginModal }) => {
  const mainLinks = [
    { icon: <Home size={22} />, label: 'Home', path: '/' },
    { icon: <Compass size={22} />, label: 'Explore', path: '/explore' },
    ...(user ? [{ icon: <PlaySquare size={22} />, label: 'Subscriptions', path: '/feed/subscriptions' }] : []),
  ];

  const libraryLinks = [
    { icon: <History size={22} />, label: 'History', path: '/feed/history' },
    { icon: <MonitorPlay size={22} />, label: 'Your Videos', path: '/channel/me' },
    { icon: <Clock size={22} />, label: 'Watch Later', path: '/playlist?list=WL' },
    { icon: <ThumbsUp size={22} />, label: 'Liked Videos', path: '/playlist?list=LL' },
  ];

  const exploreLinks = [
    { icon: <Flame size={22} />, label: 'Trending', path: '/feed/trending' },
    { icon: <Music2 size={22} />, label: 'Music', path: '/channel/music' },
    { icon: <Gamepad2 size={22} />, label: 'Gaming', path: '/channel/gaming' },
    { icon: <Trophy size={22} />, label: 'Sports', path: '/channel/sports' },
  ];

  // Mobile-specific Bottom Nav Items
  const mobileLinks = [
    { icon: <Home size={22} />, label: 'Home', path: '/' },
    { icon: <Compass size={22} />, label: 'Explore', path: '/explore' },
    ...(user ? [
      { icon: <PlaySquare size={22} />, label: 'Subscriptions', path: '/feed/subscriptions' },
      { icon: <MonitorPlay size={22} />, label: 'Library', path: '/feed/library' }
    ] : [
      { isAction: true, icon: <User size={22} />, label: 'You', onClick: openLoginModal }
    ])
  ];

  const renderLinks = (links) => {
    return links.map((link) => (
      <NavLink
        key={link.label}
        to={link.path}
        className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
        title={!expanded ? link.label : ''}
      >
        <div className="sidebar-icon">{link.icon}</div>
        <span className="sidebar-label">{link.label}</span>
      </NavLink>
    ));
  };

  return (
    <>
      <aside className={`sidebar desktop-sidebar ${expanded ? 'expanded' : 'collapsed'}`}>
        <div className="sidebar-section">
          {renderLinks(mainLinks)}
        </div>

        {expanded && (
          <>
            <div className="sidebar-divider" />

            {user ? (
              <div className="sidebar-section">
                <h3 className="sidebar-subtitle">Library</h3>
                {renderLinks(libraryLinks)}
              </div>
            ) : (
              <div className="sidebar-section sign-in-promo">
                <p>Sign in to like videos, comment, and subscribe.</p>
                <button className="sign-in-btn sidebar-signin" onClick={openLoginModal}>
                  <User size={20} />
                  <span>Sign in</span>
                </button>
              </div>
            )}

            <div className="sidebar-divider" />
            <div className="sidebar-section">
              <h3 className="sidebar-subtitle">Explore</h3>
              {renderLinks(exploreLinks)}
            </div>
          </>
        )}
      </aside>

      <nav className="mobile-bottom-nav">
        {mobileLinks.map((link, idx) => (
          link.isAction ? (
            <button key={idx} className="mobile-nav-item" onClick={link.onClick}>
              <div className="mobile-nav-icon">{link.icon}</div>
              <span className="mobile-nav-label">{link.label}</span>
            </button>
          ) : (
            <NavLink key={idx} to={link.path} className={({ isActive }) => `mobile-nav-item ${isActive ? 'active' : ''}`}>
              <div className="mobile-nav-icon">{link.icon}</div>
              <span className="mobile-nav-label">{link.label}</span>
            </NavLink>
          )
        ))}
      </nav>
    </>
  );
};

export default Sidebar;
