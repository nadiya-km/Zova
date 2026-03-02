import React from "react";
import "./Login.css";
import { GoogleLogin } from "@react-oauth/google";
import api from '../services/api'


const Login = ({ isOpen, onClose, setUser }) => {
  if (!isOpen) return null;

  const handleLogin = () => {
    setUser(true);
    onClose();
  };

  return (
    <div className="auth-overlay" onClick={onClose}>
      <div className="auth-card" onClick={(e) => e.stopPropagation()}>
        <div className="auth-logo">
          <div className="play-icon"></div>
        </div>

        <h1>Welcome back</h1>
        <p className="subtitle">Sign in to continue to Zova</p>
        <GoogleLogin
          onSuccess={async (credentialResponse) => {
            try {
              const res = await api.post("/auth/login", {
                token: credentialResponse.credential,
              });

              console.log("Backend response:", res.data);

              localStorage.setItem("token", res.data.token);
              localStorage.setItem("user", JSON.stringify(res.data.user));

              setUser(res.data.user);
              onClose();

            } catch (error) {
              console.error("Login error:", error.response?.data || error.message);
            }
          }}
          onError={() => {
            console.log("Login Failed");
          }}
        />

        <p className="terms">
          By continuing, you agree to our Terms of Service and Privacy Policy.
        </p>
      </div>
    </div>
  );
};

export default Login;