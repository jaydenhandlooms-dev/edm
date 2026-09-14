import React, { useState } from "react";
import { auth } from "./lib/api";

// Replaces the artifact's <PasscodeGate/> with real Supabase email + password auth.
export default function Login({ onClose, onSignedIn }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setErr(""); setBusy(true);
    const { error } = await auth.signIn(email.trim(), password);
    setBusy(false);
    if (error) return setErr(error.message);
    onSignedIn && onSignedIn();
  };

  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(22,15,46,.5)", display: "grid", placeItems: "center", zIndex: 50, padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: "#fff", borderRadius: 18, padding: 24, width: "100%", maxWidth: 360 }}>
        <h3 style={{ fontWeight: 700, fontSize: 18, textAlign: "center" }}>Admin sign in</h3>
        <p style={{ textAlign: "center", color: "#7a7591", fontSize: 13, margin: "6px 0 16px" }}>Log in to manage products, vendor ledger and settings.</p>
        <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" style={inp} />
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" onKeyDown={(e) => e.key === "Enter" && submit()} style={inp} />
        {err && <div style={{ color: "#b91c1c", fontSize: 12, marginBottom: 8 }}>{err}</div>}
        <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
          <button onClick={onClose} style={{ ...btn, background: "#eee", color: "#333" }}>Cancel</button>
          <button onClick={submit} disabled={busy} style={{ ...btn, background: "#6c4ce0", color: "#fff" }}>{busy ? "…" : "Sign in"}</button>
        </div>
      </div>
    </div>
  );
}
const inp = { width: "100%", borderRadius: 10, border: "1px solid #e7e3f2", background: "#f4f2fb", padding: "10px 12px", fontSize: 14, outline: "none", marginBottom: 8, boxSizing: "border-box" };
const btn = { flex: 1, padding: "10px 0", borderRadius: 10, fontSize: 14, fontWeight: 600, border: "none", cursor: "pointer" };
