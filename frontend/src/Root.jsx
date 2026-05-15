import { useState, useEffect } from "react";
import LoginScreen from "./LoginScreen";
import App from "./App";

const SESSION_KEY = "bm_auth";
const SESSION_HOURS = 24;

function isAuthed() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return false;
    const { ts } = JSON.parse(raw);
    return Date.now() - ts < SESSION_HOURS * 60 * 60 * 1000;
  } catch { return false; }
}

export default function Root() {
  const [authed, setAuthed] = useState(isAuthed);

  function handleAuth() {
    setAuthed(true);
  }

  function handleLogout() {
    sessionStorage.removeItem(SESSION_KEY);
    setAuthed(false);
  }

  if (!authed) {
    return <LoginScreen onAuth={handleAuth} />;
  }

  return <App onLogout={handleLogout} />;
}
