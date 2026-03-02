import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import Home from './pages/Home';
import Watch from './pages/Watch';
import Channel from './pages/Channel';
import Upload from './pages/Upload';
import Login from './pages/Login';

function App() {
  const [sidebarExpanded, setSidebarExpanded] = useState(true);
  const [user, setUser] = useState(() => {
    const storedUser = localStorage.getItem("user");
    return storedUser ? JSON.parse(storedUser) : null;
  });
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  const toggleSidebar = () => {
    setSidebarExpanded(!sidebarExpanded);
  };

  return (
    <Router>
      <div className="main-layout">
        <Navbar
          toggleSidebar={toggleSidebar}
          user={user}
          setUser={setUser}
          openLoginModal={() => setIsLoginModalOpen(true)}
        />
        <div className="content-area">
          <Sidebar
            expanded={sidebarExpanded}
            user={user}
            openLoginModal={() => setIsLoginModalOpen(true)}
          />
          <main className="main-content">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/watch/:id" element={<Watch />} />
              <Route path="/channel/:id" element={<Channel />} />
              <Route path="/upload" element={<Upload />} />
            </Routes>
          </main>
        </div>
        <Login
          isOpen={isLoginModalOpen}
          onClose={() => setIsLoginModalOpen(false)}
          setUser={setUser}
        />
      </div>
    </Router>
  );
}

export default App;
