import { useState, useEffect, useRef, useCallback } from "react";

// ─── PERSISTENT STORAGE LAYER (localStorage as real DB) ──────────────────────
const DB = {
  get: (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
  set: (key, val) => { try { localStorage.setItem(key, JSON.stringify(val)); } catch {} },
  del: (key) => { try { localStorage.removeItem(key); } catch {} },
};

const initDB = () => {
  if (!DB.get("dp_initialized")) {
    DB.set("dp_users", [
      { id: "admin", name: "Admin", phone: "9000000000", password: "admin123",
        diamonds: 0, referralCode: "ADMIN00", referredBy: null, totalDeposited: 0,
        totalWithdrawn: 0, gamesPlayed: 0, joinedAt: new Date().toISOString(), isAdmin: true, email: "admin@diamondplay.in" }
    ]);
    DB.set("dp_transactions", []);
    DB.set("dp_notifications_admin", []);
    DB.set("dp_platform_config", {
      siteName: "DiamondPlay",
      upiId: "diamondplay@upi",
      upiName: "DiamondPlay Gaming",
      minDeposit: 100,
      minWithdraw: 200,
      withdrawFeePercent: 5,
      welcomeBonus: 50,
      dailyReward: 25,
      bannerText: "🎉 Deposit ₹1000+ get 20% bonus diamonds!",
      maintenanceMode: false,
      gameCost: 5,
      scratchCost: 10,
    });
    DB.set("dp_diamond_packs", [
      { id: "p1", diamonds: 100, price: 100, bonus: 0, popular: false, label: "Starter" },
      { id: "p2", diamonds: 500, price: 490, bonus: 10, popular: false, label: "Basic" },
      { id: "p3", diamonds: 1000, price: 950, bonus: 50, popular: true, label: "Popular" },
      { id: "p4", diamonds: 2500, price: 2300, bonus: 200, popular: false, label: "Pro" },
      { id: "p5", diamonds: 5000, price: 4500, bonus: 500, popular: false, label: "Elite" },
      { id: "p6", diamonds: 10000, price: 8500, bonus: 1500, popular: false, label: "VIP" },
    ]);
    DB.set("dp_initialized", true);
  }
};

// ─── REAL-TIME ADMIN ALERTS ───────────────────────────────────────────────────
const pushAdminAlert = (type, data) => {
  const alerts = DB.get("dp_notifications_admin") || [];
  const alert = { id: `a_${Date.now()}`, type, data, time: new Date().toISOString(), read: false };
  DB.set("dp_notifications_admin", [alert, ...alerts].slice(0, 100));
};

// ─── UTILS ────────────────────────────────────────────────────────────────────
const fmt = (n) => n?.toLocaleString("en-IN") ?? "0";
const fmtINR = (n) => `₹${n?.toLocaleString("en-IN") ?? "0"}`;
const rnd = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const uid = () => `u_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
const tid = () => `t_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
const timeAgo = (iso) => {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
};

// ─── STYLES ───────────────────────────────────────────────────────────────────
const S = {
  app: { minHeight: "100vh", maxWidth: 430, margin: "0 auto", background: "#0a0a1a", color: "#fff", fontFamily: "'Inter',-apple-system,sans-serif", position: "relative" },
  page: { paddingBottom: 90, minHeight: "100vh" },
  neonBlue: "#00d4ff", neonPurple: "#b537f2", neonGold: "#ffd700",
  neonGreen: "#00ff88", neonPink: "#ff3d9a", neonOrange: "#ff6b35",
  bg1: "#0a0a1a", bg2: "#0f0f2e",
  glass: "rgba(255,255,255,0.07)",
  gradBlue: "linear-gradient(135deg,#00d4ff,#b537f2)",
  gradGold: "linear-gradient(135deg,#ffd700,#ff6b35)",
  gradGreen: "linear-gradient(135deg,#00ff88,#00d4ff)",
  gradPink: "linear-gradient(135deg,#ff3d9a,#b537f2)",
  gradDark: "linear-gradient(180deg,#0f0f2e,#0a0a1a)",
};

// ─── BASE COMPONENTS ─────────────────────────────────────────────────────────
const Btn = ({ children, onClick, variant = "primary", disabled, full, sm, style = {} }) => {
  const base = {
    border: "none", cursor: disabled ? "not-allowed" : "pointer", fontWeight: 700,
    borderRadius: 14, display: "inline-flex", alignItems: "center", justifyContent: "center",
    gap: 8, width: full ? "100%" : "auto", opacity: disabled ? 0.5 : 1,
    padding: sm ? "8px 18px" : "14px 24px", fontSize: sm ? 13 : 15, transition: "all 0.2s", ...style,
  };
  const v = {
    primary: { background: S.gradBlue, color: "#fff", boxShadow: "0 4px 20px rgba(0,212,255,0.3)" },
    gold: { background: S.gradGold, color: "#000", boxShadow: "0 4px 20px rgba(255,215,0,0.3)" },
    green: { background: S.gradGreen, color: "#000" },
    ghost: { background: "rgba(255,255,255,0.08)", color: "#fff", border: "1px solid rgba(255,255,255,0.15)" },
    danger: { background: "linear-gradient(135deg,#ff3d9a,#ff6b35)", color: "#fff" },
    pink: { background: S.gradPink, color: "#fff" },
    outline: { background: "transparent", color: S.neonBlue, border: `1px solid ${S.neonBlue}` },
  };
  return <button onClick={disabled ? undefined : onClick} style={{ ...base, ...v[variant] }}>{children}</button>;
};

const Card = ({ children, style = {}, glow, onClick }) => (
  <div onClick={onClick} style={{
    background: S.glass, borderRadius: 20, padding: 16,
    border: `1px solid rgba(255,255,255,${glow ? 0.2 : 0.07})`,
    backdropFilter: "blur(12px)", cursor: onClick ? "pointer" : "default",
    boxShadow: glow ? `0 0 20px ${S.neonBlue}33` : "0 4px 16px rgba(0,0,0,0.3)", ...style,
  }}>{children}</div>
);

const Badge = ({ label, color = S.neonBlue }) => (
  <span style={{ background: `${color}22`, color, border: `1px solid ${color}44`, borderRadius: 20, padding: "2px 10px", fontSize: 11, fontWeight: 700 }}>{label}</span>
);

const Input = ({ label, placeholder, value, onChange, type = "text", icon, readOnly }) => (
  <div style={{ marginBottom: 14 }}>
    {label && <div style={{ fontSize: 13, color: "rgba(255,255,255,0.6)", marginBottom: 6, fontWeight: 600 }}>{label}</div>}
    <div style={{ position: "relative" }}>
      {icon && <span style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", fontSize: 18 }}>{icon}</span>}
      <input
        type={type} placeholder={placeholder} value={value}
        onChange={e => onChange && onChange(e.target.value)}
        readOnly={readOnly}
        style={{
          width: "100%", background: readOnly ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.06)",
          border: "1px solid rgba(255,255,255,0.12)", borderRadius: 12,
          padding: icon ? "13px 14px 13px 44px" : "13px 14px",
          color: "#fff", fontSize: 15, outline: "none", boxSizing: "border-box",
        }}
        onFocus={e => !readOnly && (e.target.style.borderColor = S.neonBlue)}
        onBlur={e => e.target.style.borderColor = "rgba(255,255,255,0.12)"}
      />
    </div>
  </div>
);

const Modal = ({ open, onClose, title, children }) => {
  if (!open) return null;
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", zIndex: 1000, display: "flex", alignItems: "flex-end", justifyContent: "center", backdropFilter: "blur(4px)" }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ background: "#13132e", borderRadius: "24px 24px 0 0", width: "100%", maxWidth: 430, maxHeight: "92vh", overflow: "auto", padding: 24, border: "1px solid rgba(255,255,255,0.1)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <div style={{ fontSize: 18, fontWeight: 800 }}>{title}</div>
          <button onClick={onClose} style={{ background: "rgba(255,255,255,0.1)", border: "none", color: "#fff", borderRadius: 50, width: 32, height: 32, cursor: "pointer", fontSize: 16 }}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
};

const Toast = ({ msg, type }) => {
  if (!msg) return null;
  const bg = type === "success" ? "rgba(0,255,136,0.15)" : type === "error" ? "rgba(255,61,154,0.15)" : "rgba(0,212,255,0.15)";
  const border = type === "success" ? S.neonGreen : type === "error" ? S.neonPink : S.neonBlue;
  return (
    <div style={{ position: "fixed", top: 20, left: "50%", transform: "translateX(-50%)", zIndex: 9999, background: bg, border: `1px solid ${border}`, borderRadius: 14, padding: "12px 22px", color: "#fff", fontWeight: 700, fontSize: 14, backdropFilter: "blur(10px)", maxWidth: 360, textAlign: "center", whiteSpace: "pre-wrap" }}>
      {msg}
    </div>
  );
};

const Spinner = () => (
  <div style={{ display: "flex", justifyContent: "center", padding: 40 }}>
    <div style={{ width: 36, height: 36, border: `3px solid rgba(0,212,255,0.2)`, borderTop: `3px solid ${S.neonBlue}`, borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
  </div>
);

const TopBar = ({ title, onBack, right }) => (
  <div style={{ display: "flex", alignItems: "center", padding: "16px 20px", gap: 12, background: "rgba(10,10,26,0.95)", backdropFilter: "blur(10px)", position: "sticky", top: 0, zIndex: 100 }}>
    {onBack && <button onClick={onBack} style={{ background: "rgba(255,255,255,0.08)", border: "none", color: "#fff", borderRadius: 50, width: 36, height: 36, cursor: "pointer", fontSize: 18 }}>←</button>}
    <div style={{ flex: 1, fontSize: 18, fontWeight: 800 }}>{title}</div>
    {right}
  </div>
);

const DiamondChip = ({ amount }) => (
  <span style={{ background: S.gradBlue, borderRadius: 50, fontWeight: 800, color: "#fff", display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 12px", fontSize: 14, boxShadow: "0 2px 12px rgba(0,212,255,0.3)" }}>
    💎 {fmt(amount)}
  </span>
);

const ProgressBar = ({ value, max, color = S.neonBlue }) => (
  <div style={{ background: "rgba(255,255,255,0.08)", borderRadius: 99, height: 7, overflow: "hidden" }}>
    <div style={{ width: `${Math.min(100, (value / max) * 100)}%`, background: color, height: "100%", borderRadius: 99, transition: "width 0.4s" }} />
  </div>
);

// ─── BOTTOM NAV ───────────────────────────────────────────────────────────────
const BottomNav = ({ page, setPage, isAdmin }) => {
  const items = isAdmin
    ? [{ id: "admin", label: "Overview", icon: "📊" }, { id: "admin_users", label: "Users", icon: "👥" }, { id: "admin_deposits", label: "Deposits", icon: "💰" }, { id: "admin_withdraw", label: "Payouts", icon: "⬆️" }, { id: "admin_config", label: "Settings", icon: "⚙️" }]
    : [{ id: "home", label: "Home", icon: "🏠" }, { id: "games", label: "Games", icon: "🎮" }, { id: "wallet", label: "Wallet", icon: "💼" }, { id: "leaderboard", label: "Top", icon: "🏆" }, { id: "profile", label: "Profile", icon: "👤" }];
  return (
    <div style={{ position: "fixed", bottom: 0, left: "50%", transform: "translateX(-50%)", width: "100%", maxWidth: 430, background: "rgba(10,10,26,0.97)", borderTop: "1px solid rgba(255,255,255,0.08)", display: "flex", backdropFilter: "blur(20px)", zIndex: 200, padding: "4px 0" }}>
      {items.map(item => (
        <button key={item.id} onClick={() => setPage(item.id)} style={{ flex: 1, background: "none", border: "none", cursor: "pointer", color: page === item.id ? S.neonBlue : "rgba(255,255,255,0.35)", display: "flex", flexDirection: "column", alignItems: "center", gap: 2, padding: "6px 0", fontSize: 9, fontWeight: 700, transition: "color 0.2s" }}>
          <span style={{ fontSize: 20 }}>{item.icon}</span>
          {item.label}
          {page === item.id && <div style={{ width: 3, height: 3, background: S.neonBlue, borderRadius: "50%" }} />}
        </button>
      ))}
    </div>
  );
};

// ─── LANDING PAGE ─────────────────────────────────────────────────────────────
const LandingPage = ({ setPage, setAuthMode }) => {
  const cfg = DB.get("dp_platform_config") || {};
  return (
    <div style={{ minHeight: "100vh", background: "radial-gradient(ellipse at 50% 0%,#1a0a3e 0%,#0a0a1a 70%)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 24, position: "relative", overflow: "hidden" }}>
      <div style={{ position: "absolute", width: 220, height: 220, borderRadius: "50%", background: "radial-gradient(#b537f233,transparent)", top: "5%", left: "50%", transform: "translateX(-50%)" }} />
      <div style={{ textAlign: "center", position: "relative", zIndex: 1, width: "100%" }}>
        <div style={{ fontSize: 80, marginBottom: 8, filter: "drop-shadow(0 0 24px #b537f2)" }}>💎</div>
        <div style={{ fontSize: 34, fontWeight: 900, background: S.gradBlue, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", marginBottom: 4 }}>{cfg.siteName || "DiamondPlay"}</div>
        <div style={{ color: S.neonGold, fontSize: 13, fontWeight: 700, letterSpacing: 3, marginBottom: 8 }}>PLAY • WIN • EARN</div>
        <div style={{ color: "rgba(255,255,255,0.5)", fontSize: 14, maxWidth: 280, margin: "0 auto 32px" }}>India's most exciting Diamond gaming platform. Real rewards every day!</div>
        {cfg.bannerText && (
          <div style={{ background: "rgba(255,215,0,0.1)", border: "1px solid rgba(255,215,0,0.3)", borderRadius: 12, padding: "10px 16px", marginBottom: 24, fontSize: 13, color: S.neonGold, fontWeight: 600 }}>{cfg.bannerText}</div>
        )}
        <Btn full onClick={() => { setAuthMode("register"); setPage("auth"); }} style={{ marginBottom: 12 }}>💎 Start Playing Free</Btn>
        <Btn full variant="ghost" onClick={() => { setAuthMode("login"); setPage("auth"); }}>Already have account? Login</Btn>
        <div style={{ marginTop: 16, color: "rgba(255,255,255,0.25)", fontSize: 11 }}>By continuing you agree to our Terms & Privacy Policy</div>
      </div>
    </div>
  );
};

// ─── AUTH PAGE (Real Register / Login) ────────────────────────────────────────
const AuthPage = ({ mode, setUser, setPage, showToast }) => {
  const [step, setStep] = useState("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [referral, setReferral] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [resendTimer, setResendTimer] = useState(0);
  const [generatedOtp, setGeneratedOtp] = useState("");
  const otpRefs = useRef([]);
  const isRegister = mode === "register";
  const cfg = DB.get("dp_platform_config") || {};

  useEffect(() => {
    if (resendTimer > 0) { const t = setTimeout(() => setResendTimer(r => r - 1), 1000); return () => clearTimeout(t); }
  }, [resendTimer]);

  const sendOTP = async () => {
    if (phone.length !== 10) { setError("Enter valid 10-digit number"); return; }
    const users = DB.get("dp_users") || [];
    const existing = users.find(u => u.phone === phone);
    if (!isRegister && !existing) { setError("No account found. Please register."); return; }
    if (isRegister && existing) { setError("Account already exists. Please login."); return; }
    setError(""); setLoading(true);
    await sleep(800);
    // Generate 6-digit OTP (shown to user in real app via SMS; here we show it for demo)
    const code = String(rnd(100000, 999999));
    setGeneratedOtp(code);
    setLoading(false);
    setStep("otp");
    setResendTimer(30);
    showToast(`OTP: ${code} (SMS send hoga real app mein)`, "info");
  };

  const verifyOTP = async () => {
    const code = otp.join("");
    if (code.length !== 6) { setError("Enter 6-digit OTP"); return; }
    if (code !== generatedOtp) { setError("Wrong OTP. Try again."); return; }
    setError(""); setLoading(true);
    await sleep(600);
    setLoading(false);
    if (isRegister) { setStep("name"); }
    else {
      const users = DB.get("dp_users") || [];
      const user = users.find(u => u.phone === phone);
      // Update last login
      const updated = users.map(u => u.phone === phone ? { ...u, lastLogin: new Date().toISOString() } : u);
      DB.set("dp_users", updated);
      DB.set("dp_session", { userId: user.id, loginTime: new Date().toISOString() });
      pushAdminAlert("login", { userName: user.name, phone: user.phone, time: new Date().toISOString() });
      setUser({ ...user, lastLogin: new Date().toISOString() });
      setPage(user.isAdmin ? "admin" : "home");
    }
  };

  const completeRegister = async () => {
    if (!name.trim()) { setError("Enter your name"); return; }
    if (name.trim().length < 3) { setError("Name must be at least 3 characters"); return; }
    setLoading(true);
    await sleep(800);
    const users = DB.get("dp_users") || [];
    const refCode = `${name.toUpperCase().replace(/\s/g, "").slice(0, 5)}${rnd(10, 99)}`;
    // Check referral
    const referrer = referral ? users.find(u => u.referralCode === referral.toUpperCase()) : null;
    const welcomeBonus = cfg.welcomeBonus || 50;
    const newUser = {
      id: uid(), name: name.trim(), phone, email: "",
      password: "", diamonds: welcomeBonus,
      referralCode: refCode,
      referredBy: referrer ? referral.toUpperCase() : null,
      totalDeposited: 0, totalWithdrawn: 0, gamesPlayed: 0,
      joinedAt: new Date().toISOString(), isAdmin: false,
      lastLogin: new Date().toISOString(),
    };
    DB.set("dp_users", [...users, newUser]);
    // Give referrer bonus
    if (referrer) {
      const updatedUsers = DB.get("dp_users").map(u =>
        u.id === referrer.id ? { ...u, diamonds: u.diamonds + 30 } : u
      );
      DB.set("dp_users", updatedUsers);
    }
    // Log transaction
    const txns = DB.get("dp_transactions") || [];
    DB.set("dp_transactions", [{ id: tid(), userId: newUser.id, type: "bonus", amount: 0, diamonds: welcomeBonus, status: "success", date: new Date().toISOString(), method: "system", note: "Welcome Bonus" }, ...txns]);
    DB.set("dp_session", { userId: newUser.id, loginTime: new Date().toISOString() });
    pushAdminAlert("new_user", { userName: newUser.name, phone: newUser.phone, time: new Date().toISOString() });
    setLoading(false);
    setUser(newUser);
    setPage("home");
    showToast(`Welcome ${newUser.name}! 💎 ${welcomeBonus} Diamonds credited!`, "success");
  };

  const handleOtpChange = (val, idx) => {
    const newOtp = [...otp];
    newOtp[idx] = val.slice(-1).replace(/\D/, "");
    setOtp(newOtp);
    if (val && idx < 5) otpRefs.current[idx + 1]?.focus();
    if (!val && idx > 0) otpRefs.current[idx - 1]?.focus();
  };

  return (
    <div style={{ minHeight: "100vh", background: "radial-gradient(ellipse at 50% 0%,#1a0a3e,#0a0a1a)", display: "flex", flexDirection: "column", padding: 24 }}>
      <button onClick={() => setPage("landing")} style={{ background: "none", border: "none", color: "rgba(255,255,255,0.5)", fontSize: 24, cursor: "pointer", alignSelf: "flex-start", marginBottom: 24 }}>←</button>
      <div style={{ marginBottom: 28 }}>
        <div style={{ fontSize: 28, fontWeight: 900, marginBottom: 6 }}>
          {step === "phone" && (isRegister ? "Create Account 🚀" : "Welcome Back 👋")}
          {step === "otp" && "Verify OTP 📱"}
          {step === "name" && "Almost Done! 🎉"}
        </div>
        <div style={{ color: "rgba(255,255,255,0.5)", fontSize: 14 }}>
          {step === "phone" && "Enter your mobile number"}
          {step === "otp" && `OTP sent to +91 ${phone}`}
          {step === "name" && "Enter your name to complete registration"}
        </div>
      </div>

      {step === "phone" && (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: 10, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 12, padding: "13px 14px", marginBottom: 14 }}>
            <span style={{ color: "rgba(255,255,255,0.6)", fontWeight: 600 }}>🇮🇳 +91</span>
            <div style={{ width: 1, height: 20, background: "rgba(255,255,255,0.15)" }} />
            <input type="tel" placeholder="Mobile Number" value={phone} onChange={e => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
              style={{ flex: 1, background: "none", border: "none", color: "#fff", fontSize: 16, outline: "none" }} />
          </div>
          {error && <div style={{ color: "#ff6b6b", fontSize: 13, marginBottom: 10 }}>{error}</div>}
          <Btn full onClick={sendOTP} disabled={loading || phone.length !== 10}>{loading ? "Sending..." : "Send OTP →"}</Btn>
          {!isRegister && (
            <div style={{ textAlign: "center", marginTop: 14, fontSize: 13, color: "rgba(255,255,255,0.4)" }}>
              Admin login: 9000000000
            </div>
          )}
        </>
      )}

      {step === "otp" && (
        <>
          <div style={{ display: "flex", gap: 8, justifyContent: "center", marginBottom: 20 }}>
            {otp.map((digit, i) => (
              <input key={i} ref={el => otpRefs.current[i] = el} maxLength={1}
                value={digit} onChange={e => handleOtpChange(e.target.value, i)}
                onKeyDown={e => e.key === "Backspace" && !otp[i] && i > 0 && otpRefs.current[i - 1]?.focus()}
                style={{ width: 46, height: 56, textAlign: "center", fontSize: 22, fontWeight: 800, background: "rgba(255,255,255,0.06)", border: `2px solid ${digit ? S.neonBlue : "rgba(255,255,255,0.15)"}`, borderRadius: 12, color: "#fff", outline: "none" }} />
            ))}
          </div>
          {generatedOtp && <div style={{ textAlign: "center", background: "rgba(255,215,0,0.1)", borderRadius: 10, padding: "8px 12px", marginBottom: 12, fontSize: 13, color: S.neonGold }}>Demo OTP: <strong>{generatedOtp}</strong></div>}
          {error && <div style={{ color: "#ff6b6b", fontSize: 13, marginBottom: 10, textAlign: "center" }}>{error}</div>}
          <Btn full onClick={verifyOTP} disabled={loading || otp.join("").length !== 6}>{loading ? "Verifying..." : "Verify OTP ✓"}</Btn>
          <div style={{ textAlign: "center", marginTop: 14, fontSize: 13, color: "rgba(255,255,255,0.4)" }}>
            {resendTimer > 0 ? `Resend in ${resendTimer}s` : <span style={{ color: S.neonBlue, cursor: "pointer" }} onClick={sendOTP}>Resend OTP</span>}
          </div>
        </>
      )}

      {step === "name" && (
        <>
          <Input label="Full Name" placeholder="Your full name" value={name} onChange={setName} icon="👤" />
          <Input label="Referral Code (optional)" placeholder="Friend's code for 50💎 bonus" value={referral} onChange={setReferral} icon="🎁" />
          {error && <div style={{ color: "#ff6b6b", fontSize: 13, marginBottom: 10 }}>{error}</div>}
          <Btn full onClick={completeRegister} disabled={loading}>{loading ? "Creating..." : "🎉 Start Playing!"}</Btn>
          <Card style={{ marginTop: 16, textAlign: "center" }}>
            <div style={{ color: S.neonGold, fontWeight: 700 }}>🎁 Welcome Bonus!</div>
            <div style={{ fontSize: 13, color: "rgba(255,255,255,0.6)", marginTop: 4 }}>Get {(DB.get("dp_platform_config") || {}).welcomeBonus || 50} FREE Diamonds on signup</div>
          </Card>
        </>
      )}
    </div>
  );
};

// ─── HOME PAGE ────────────────────────────────────────────────────────────────
const HomePage = ({ user, setUser, setPage, setNotifOpen, notifications }) => {
  const [dailyOpen, setDailyOpen] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [bannerIdx, setBannerIdx] = useState(0);
  const cfg = DB.get("dp_platform_config") || {};

  const banners = [
    { bg: S.gradBlue, emoji: "💎", title: "Buy Diamonds", sub: cfg.bannerText || "Get bonus diamonds!", action: () => setPage("buy") },
    { bg: S.gradGold, emoji: "🏆", title: "Weekly Tournament", sub: "Top 10 win extra Diamonds!", action: () => setPage("leaderboard") },
    { bg: S.gradPink, emoji: "🎁", title: "Daily Reward", sub: `Claim ${cfg.dailyReward || 25} free Diamonds!`, action: () => setDailyOpen(true) },
  ];

  useEffect(() => {
    const i = setInterval(() => setBannerIdx(b => (b + 1) % banners.length), 3500);
    return () => clearInterval(i);
  }, []);

  const claimDaily = () => {
    if (claimed) return;
    const reward = cfg.dailyReward || 25;
    const users = DB.get("dp_users") || [];
    const updated = users.map(u => u.id === user.id ? { ...u, diamonds: u.diamonds + reward } : u);
    DB.set("dp_users", updated);
    const txns = DB.get("dp_transactions") || [];
    DB.set("dp_transactions", [{ id: tid(), userId: user.id, type: "bonus", amount: 0, diamonds: reward, status: "success", date: new Date().toISOString(), method: "system", note: "Daily Login Reward" }, ...txns]);
    setUser(u => ({ ...u, diamonds: u.diamonds + reward }));
    setClaimed(true);
  };

  const games = [
    { id: "color", name: "Color Predict", emoji: "🎨", cost: cfg.gameCost || 5, hot: true },
    { id: "dice", name: "Dice Roll", emoji: "🎲", cost: cfg.gameCost || 5 },
    { id: "number", name: "Number Pick", emoji: "🔢", cost: cfg.gameCost || 5 },
    { id: "scratch", name: "Scratch Card", emoji: "🃏", cost: cfg.scratchCost || 10, hot: true },
  ];

  const unread = notifications.filter(n => !n.read).length;

  // Get fresh user data
  const freshUser = (DB.get("dp_users") || []).find(u => u.id === user.id) || user;
  const txns = (DB.get("dp_transactions") || []).filter(t => t.userId === user.id);

  return (
    <div style={S.page}>
      <div style={{ background: "linear-gradient(180deg,#13132e,transparent)", padding: "16px 20px 10px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ fontSize: 13, color: "rgba(255,255,255,0.5)" }}>Welcome back 👋</div>
            <div style={{ fontSize: 20, fontWeight: 800 }}>{freshUser.name.split(" ")[0]}</div>
          </div>
          <button onClick={() => setNotifOpen(true)} style={{ position: "relative", background: "rgba(255,255,255,0.08)", border: "none", color: "#fff", borderRadius: 50, width: 40, height: 40, cursor: "pointer", fontSize: 18 }}>
            🔔
            {unread > 0 && <span style={{ position: "absolute", top: 4, right: 4, background: "#ff3d9a", borderRadius: "50%", width: 14, height: 14, fontSize: 9, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800 }}>{unread}</span>}
          </button>
        </div>

        <Card glow style={{ marginTop: 14, background: "linear-gradient(135deg,rgba(0,212,255,0.12),rgba(181,55,242,0.12))" }}>
          <div style={{ fontSize: 12, color: "rgba(255,255,255,0.5)", marginBottom: 4 }}>Your Diamond Balance</div>
          <div style={{ fontSize: 36, fontWeight: 900, display: "flex", alignItems: "center", gap: 8 }}>
            💎 <span style={{ background: S.gradBlue, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>{fmt(freshUser.diamonds)}</span>
          </div>
          <div style={{ fontSize: 12, color: "rgba(255,255,255,0.4)", marginBottom: 14 }}>≈ {fmtINR(Math.floor(freshUser.diamonds * 0.9))} cashout value</div>
          <div style={{ display: "flex", gap: 8 }}>
            <Btn variant="gold" sm onClick={() => setPage("buy")}>+ Buy</Btn>
            <Btn variant="ghost" sm onClick={() => setPage("wallet")}>💳 Wallet</Btn>
            <Btn variant="ghost" sm onClick={() => setPage("profile")}>↗ Withdraw</Btn>
          </div>
        </Card>
      </div>

      <div style={{ padding: "8px 20px" }}>
        <div style={{ borderRadius: 18, overflow: "hidden", position: "relative", height: 110 }}>
          {banners.map((b, i) => (
            <div key={i} onClick={b.action} style={{ position: "absolute", inset: 0, background: b.bg, padding: "18px 20px", display: "flex", alignItems: "center", gap: 16, cursor: "pointer", transition: "opacity 0.5s", opacity: i === bannerIdx ? 1 : 0 }}>
              <div style={{ fontSize: 44 }}>{b.emoji}</div>
              <div>
                <div style={{ fontSize: 18, fontWeight: 800 }}>{b.title}</div>
                <div style={{ fontSize: 13, opacity: 0.8 }}>{b.sub}</div>
              </div>
            </div>
          ))}
          <div style={{ position: "absolute", bottom: 10, right: 14, display: "flex", gap: 4 }}>
            {banners.map((_, i) => <div key={i} style={{ width: i === bannerIdx ? 16 : 5, height: 5, borderRadius: 99, background: "rgba(255,255,255,0.8)", transition: "width 0.3s" }} />)}
          </div>
        </div>
      </div>

      <div style={{ padding: "8px 20px" }}>
        <div style={{ display: "flex", gap: 8 }}>
          {[["Games", freshUser.gamesPlayed], ["Transactions", txns.length], ["Referrals", "Code: " + freshUser.referralCode]].map(([l, v]) => (
            <Card key={l} style={{ flex: 1, textAlign: "center", padding: 10 }}>
              <div style={{ fontSize: l === "Referrals" ? 11 : 17, fontWeight: 800, color: S.neonBlue }}>{v}</div>
              <div style={{ fontSize: 10, color: "rgba(255,255,255,0.45)" }}>{l}</div>
            </Card>
          ))}
        </div>
      </div>

      <div style={{ padding: "8px 20px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <div style={{ fontSize: 17, fontWeight: 800 }}>🎮 Mini Games</div>
          <span style={{ color: S.neonBlue, fontSize: 13, cursor: "pointer" }} onClick={() => setPage("games")}>See all →</span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          {games.map(g => (
            <Card key={g.id} onClick={() => setPage(`game_${g.id}`)} style={{ textAlign: "center", padding: 18, position: "relative" }}>
              {g.hot && <div style={{ position: "absolute", top: 10, right: 10, background: S.gradPink, borderRadius: 6, padding: "2px 7px", fontSize: 10, fontWeight: 700 }}>🔥 HOT</div>}
              <div style={{ fontSize: 38, marginBottom: 8 }}>{g.emoji}</div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{g.name}</div>
              <div style={{ fontSize: 12, color: S.neonBlue, marginTop: 4 }}>💎 {g.cost} to play</div>
            </Card>
          ))}
        </div>
      </div>

      <div style={{ padding: "8px 20px 20px" }}>
        <Card onClick={() => setDailyOpen(true)} glow style={{ background: "linear-gradient(135deg,rgba(255,215,0,0.1),rgba(255,107,53,0.1))", cursor: "pointer" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ fontSize: 40 }}>🎁</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 800 }}>Daily Login Reward</div>
              <div style={{ fontSize: 13, color: "rgba(255,255,255,0.5)" }}>Claim {cfg.dailyReward || 25} free Diamonds today!</div>
            </div>
            <Btn variant="gold" sm>Claim</Btn>
          </div>
        </Card>
      </div>

      <Modal open={dailyOpen} onClose={() => setDailyOpen(false)} title="🎁 Daily Reward">
        <div style={{ textAlign: "center", padding: "20px 0" }}>
          <div style={{ fontSize: 64, marginBottom: 12 }}>🎁</div>
          <div style={{ fontSize: 22, fontWeight: 800, marginBottom: 6 }}>Daily Login Reward!</div>
          <DiamondChip amount={cfg.dailyReward || 25} />
          <div style={{ marginTop: 24 }}>
            {claimed ? <div style={{ color: S.neonGreen, fontWeight: 700 }}>✓ Claimed! Come back tomorrow.</div>
              : <Btn full variant="gold" onClick={claimDaily}>💎 Claim {cfg.dailyReward || 25} Diamonds</Btn>}
          </div>
        </div>
      </Modal>
    </div>
  );
};

// ─── GAMES PAGE ───────────────────────────────────────────────────────────────
const GamesPage = ({ setPage }) => {
  const cfg = DB.get("dp_platform_config") || {};
  const games = [
    { id: "color", name: "Color Prediction", emoji: "🎨", cost: cfg.gameCost || 5, desc: "Predict the next color and win 1.9x!", tag: "Popular" },
    { id: "dice", name: "Dice Roll", emoji: "🎲", cost: cfg.gameCost || 5, desc: "Roll the dice, pick your number!", tag: "Classic" },
    { id: "number", name: "Number Pick", emoji: "🔢", cost: cfg.gameCost || 5, desc: "Pick a number 1-10 and win big!", tag: "Easy" },
    { id: "scratch", name: "Scratch Card", emoji: "🃏", cost: cfg.scratchCost || 10, desc: "Scratch & reveal your prize!", tag: "Lucky" },
  ];
  return (
    <div style={S.page}>
      <TopBar title="🎮 Game Lobby" />
      <div style={{ padding: "12px 20px" }}>
        {games.map(g => (
          <Card key={g.id} onClick={() => setPage(`game_${g.id}`)} style={{ marginBottom: 12, cursor: "pointer" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div style={{ fontSize: 48 }}>{g.emoji}</div>
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 3 }}>
                  <div style={{ fontWeight: 800, fontSize: 16 }}>{g.name}</div>
                  <Badge label={g.tag} />
                </div>
                <div style={{ fontSize: 13, color: "rgba(255,255,255,0.5)", marginBottom: 6 }}>{g.desc}</div>
                <DiamondChip amount={g.cost} />
              </div>
              <div style={{ fontSize: 24, color: "rgba(255,255,255,0.3)" }}>›</div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};

// ─── GAME HELPERS ─────────────────────────────────────────────────────────────
const saveGameResult = (userId, diamonds, note) => {
  const users = DB.get("dp_users") || [];
  const updated = users.map(u => u.id === userId ? { ...u, diamonds: u.diamonds + diamonds, gamesPlayed: u.gamesPlayed + 1 } : u);
  DB.set("dp_users", updated);
  const txns = DB.get("dp_transactions") || [];
  DB.set("dp_transactions", [{ id: tid(), userId, type: diamonds > 0 ? "game_win" : "game_spend", amount: 0, diamonds, status: "success", date: new Date().toISOString(), method: "game", note }, ...txns]);
};

// ─── COLOR GAME ───────────────────────────────────────────────────────────────
const ColorGame = ({ user, setUser, setPage, showToast }) => {
  const [bet, setBet] = useState(null);
  const [result, setResult] = useState(null);
  const [spinning, setSpinning] = useState(false);
  const [history, setHistory] = useState(["green", "red", "violet", "red", "green"]);
  const [msg, setMsg] = useState("");
  const cfg = DB.get("dp_platform_config") || {};
  const COST = cfg.gameCost || 5;
  const colors = [
    { id: "red", label: "Red", bg: "linear-gradient(135deg,#ff3d3d,#ff6b6b)", mult: 2 },
    { id: "green", label: "Green", bg: "linear-gradient(135deg,#00c853,#00ff88)", mult: 2 },
    { id: "violet", label: "Violet", bg: "linear-gradient(135deg,#b537f2,#8b00ff)", mult: 4.5 },
  ];
  const colorMap = { red: "#ff4444", green: "#00c853", violet: "#b537f2" };
  const play = async () => {
    if (!bet) { setMsg("Pick a color!"); return; }
    if (user.diamonds < COST) { showToast("Not enough Diamonds!", "error"); return; }
    setMsg(""); setSpinning(true);
    const spendDiamonds = -COST;
    saveGameResult(user.id, spendDiamonds, `Color Prediction - bet ${bet}`);
    setUser(u => ({ ...u, diamonds: u.diamonds - COST, gamesPlayed: u.gamesPlayed + 1 }));
    await sleep(1800);
    const outcomes = ["red", "green", "violet", "red", "green", "red", "green"];
    const win = outcomes[rnd(0, outcomes.length - 1)];
    setResult(win); setHistory(h => [win, ...h.slice(0, 9)]); setSpinning(false);
    const col = colors.find(c => c.id === win);
    if (win === bet) {
      const prize = Math.floor(COST * col.mult);
      saveGameResult(user.id, prize, `Color Prediction Win - ${win}`);
      setUser(u => ({ ...u, diamonds: u.diamonds + prize }));
      setMsg(`🎉 ${col.label} wins! +${prize} Diamonds`);
    } else {
      setMsg(`😞 ${col.label} wins. Try again!`);
    }
  };
  return (
    <div style={S.page}>
      <TopBar title="🎨 Color Prediction" onBack={() => setPage("games")} right={<DiamondChip amount={user.diamonds} />} />
      <div style={{ padding: 20 }}>
        <div style={{ textAlign: "center", marginBottom: 20 }}>
          {spinning ? <Spinner /> : result ?
            <div><div style={{ width: 80, height: 80, borderRadius: "50%", background: colorMap[result], margin: "0 auto 12px", boxShadow: `0 0 30px ${colorMap[result]}` }} /><div style={{ fontWeight: 800, fontSize: 20, color: colorMap[result] }}>{result.toUpperCase()}</div></div>
            : <div style={{ width: 80, height: 80, borderRadius: "50%", background: "rgba(255,255,255,0.06)", margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 32 }}>?</div>}
        </div>
        <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
          {colors.map(c => (
            <button key={c.id} onClick={() => { setBet(c.id); setResult(null); setMsg(""); }} style={{ flex: 1, background: c.bg, border: `3px solid ${bet === c.id ? "#fff" : "transparent"}`, borderRadius: 14, padding: "14px 0", cursor: "pointer", color: "#fff", fontWeight: 800, fontSize: 14, boxShadow: bet === c.id ? `0 0 20px ${colorMap[c.id]}` : "none", transition: "all 0.2s" }}>
              {c.label}<br /><span style={{ fontSize: 11, opacity: 0.8 }}>{c.mult}x</span>
            </button>
          ))}
        </div>
        {msg && <Card style={{ textAlign: "center", marginBottom: 14, background: msg.includes("🎉") ? "rgba(0,255,136,0.1)" : "rgba(255,61,154,0.1)" }}><div style={{ fontWeight: 700, fontSize: 16 }}>{msg}</div></Card>}
        <Btn full onClick={play} disabled={spinning || !bet}>{spinning ? "Drawing..." : `💎 Bet ${COST} Diamonds`}</Btn>
        <div style={{ marginTop: 20 }}>
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10, color: "rgba(255,255,255,0.5)" }}>Recent Results</div>
          <div style={{ display: "flex", gap: 6 }}>{history.map((h, i) => <div key={i} style={{ width: 28, height: 28, borderRadius: "50%", background: colorMap[h] }} />)}</div>
        </div>
      </div>
    </div>
  );
};

// ─── DICE GAME ────────────────────────────────────────────────────────────────
const DiceGame = ({ user, setUser, setPage, showToast }) => {
  const [pick, setPick] = useState(null);
  const [rolled, setRolled] = useState(null);
  const [spinning, setSpinning] = useState(false);
  const [msg, setMsg] = useState("");
  const cfg = DB.get("dp_platform_config") || {};
  const COST = cfg.gameCost || 5;
  const diceEmoji = ["", "1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣"];
  const play = async () => {
    if (!pick) { setMsg("Pick a number 1-6!"); return; }
    if (user.diamonds < COST) { showToast("Not enough Diamonds!", "error"); return; }
    setMsg(""); setSpinning(true);
    saveGameResult(user.id, -COST, `Dice Roll - pick ${pick}`);
    setUser(u => ({ ...u, diamonds: u.diamonds - COST, gamesPlayed: u.gamesPlayed + 1 }));
    await sleep(1500);
    const r = rnd(1, 6);
    setRolled(r); setSpinning(false);
    if (r === pick) {
      saveGameResult(user.id, 30, `Dice Win - rolled ${r}`);
      setUser(u => ({ ...u, diamonds: u.diamonds + 30 }));
      setMsg("🎉 PERFECT ROLL! +30 Diamonds!");
    } else { setMsg(`Rolled ${r}. Try again!`); }
  };
  return (
    <div style={S.page}>
      <TopBar title="🎲 Dice Roll" onBack={() => setPage("games")} right={<DiamondChip amount={user.diamonds} />} />
      <div style={{ padding: 20, textAlign: "center" }}>
        <div style={{ fontSize: 80, marginBottom: 8 }}>{spinning ? "🎲" : rolled ? diceEmoji[rolled] : "🎲"}</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10, marginBottom: 16 }}>
          {[1, 2, 3, 4, 5, 6].map(n => (
            <button key={n} onClick={() => { setPick(n); setRolled(null); setMsg(""); }} style={{ padding: 16, borderRadius: 14, background: pick === n ? S.gradBlue : "rgba(255,255,255,0.06)", border: `2px solid ${pick === n ? S.neonBlue : "rgba(255,255,255,0.1)"}`, color: "#fff", fontWeight: 800, fontSize: 20, cursor: "pointer" }}>{diceEmoji[n]}</button>
          ))}
        </div>
        {msg && <Card style={{ marginBottom: 14, background: msg.includes("🎉") ? "rgba(0,255,136,0.1)" : "rgba(255,61,154,0.1)" }}><div style={{ fontWeight: 700 }}>{msg}</div></Card>}
        <Btn full onClick={play} disabled={spinning}>{spinning ? "Rolling..." : `💎 Roll (${COST} Diamonds) · Win 30`}</Btn>
      </div>
    </div>
  );
};

// ─── NUMBER GAME ──────────────────────────────────────────────────────────────
const NumberGame = ({ user, setUser, setPage, showToast }) => {
  const [pick, setPick] = useState(null);
  const [result, setResult] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [msg, setMsg] = useState("");
  const cfg = DB.get("dp_platform_config") || {};
  const COST = cfg.gameCost || 5;
  const play = async () => {
    if (!pick) { setMsg("Pick a number!"); return; }
    if (user.diamonds < COST) { showToast("Not enough Diamonds!", "error"); return; }
    setMsg(""); setPlaying(true);
    saveGameResult(user.id, -COST, `Number Pick - pick ${pick}`);
    setUser(u => ({ ...u, diamonds: u.diamonds - COST, gamesPlayed: u.gamesPlayed + 1 }));
    await sleep(1200);
    const r = rnd(1, 10);
    setResult(r); setPlaying(false);
    if (r === pick) {
      saveGameResult(user.id, 45, `Number Win - exact ${r}`);
      setUser(u => ({ ...u, diamonds: u.diamonds + 45 }));
      setMsg("🎉 EXACT MATCH! +45 Diamonds!");
    } else if (Math.abs(r - pick) === 1) {
      saveGameResult(user.id, 8, `Number Near Win - ${r}`);
      setUser(u => ({ ...u, diamonds: u.diamonds + 8 }));
      setMsg(`Close! +8 Diamonds consolation!`);
    } else { setMsg(`Number was ${r}. Try again!`); }
  };
  return (
    <div style={S.page}>
      <TopBar title="🔢 Number Pick" onBack={() => setPage("games")} right={<DiamondChip amount={user.diamonds} />} />
      <div style={{ padding: 20 }}>
        <div style={{ fontSize: 64, textAlign: "center", marginBottom: 16 }}>{playing ? "🤔" : result ? `${result}` : "?"}</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: 8, marginBottom: 16 }}>
          {Array.from({ length: 10 }, (_, i) => i + 1).map(n => (
            <button key={n} onClick={() => { setPick(n); setResult(null); setMsg(""); }} style={{ padding: "14px 0", borderRadius: 12, fontWeight: 800, fontSize: 18, cursor: "pointer", background: pick === n ? S.gradBlue : "rgba(255,255,255,0.06)", border: `2px solid ${pick === n ? S.neonBlue : "rgba(255,255,255,0.1)"}`, color: "#fff" }}>{n}</button>
          ))}
        </div>
        {msg && <Card style={{ marginBottom: 14, textAlign: "center", background: msg.includes("🎉") ? "rgba(0,255,136,0.1)" : "rgba(255,61,154,0.1)" }}><div style={{ fontWeight: 700 }}>{msg}</div></Card>}
        <Btn full onClick={play} disabled={playing}>{playing ? "Revealing..." : `💎 Play (${COST} Diamonds)`}</Btn>
      </div>
    </div>
  );
};

// ─── SCRATCH GAME ─────────────────────────────────────────────────────────────
const ScratchGame = ({ user, setUser, setPage, showToast }) => {
  const [bought, setBought] = useState(false);
  const [scratched, setScratched] = useState(false);
  const [prize, setPrize] = useState(0);
  const [loading, setLoading] = useState(false);
  const cfg = DB.get("dp_platform_config") || {};
  const COST = cfg.scratchCost || 10;
  const buy = async () => {
    if (user.diamonds < COST) { showToast("Not enough Diamonds!", "error"); return; }
    setLoading(true);
    saveGameResult(user.id, -COST, "Scratch Card Buy");
    setUser(u => ({ ...u, diamonds: u.diamonds - COST, gamesPlayed: u.gamesPlayed + 1 }));
    await sleep(800);
    const prizes = [0, 0, 5, 0, 15, 0, 30, 50, 100];
    setPrize(prizes[rnd(0, prizes.length - 1)]);
    setBought(true); setScratched(false); setLoading(false);
  };
  const scratch = () => {
    if (!bought) return;
    setScratched(true);
    if (prize > 0) {
      saveGameResult(user.id, prize, `Scratch Card Win - ${prize}`);
      setUser(u => ({ ...u, diamonds: u.diamonds + prize }));
    }
  };
  return (
    <div style={S.page}>
      <TopBar title="🃏 Scratch Card" onBack={() => setPage("games")} right={<DiamondChip amount={user.diamonds} />} />
      <div style={{ padding: 20, textAlign: "center" }}>
        <Card style={{ padding: 40, marginBottom: 20, background: scratched ? (prize > 0 ? "rgba(0,255,136,0.1)" : "rgba(255,61,154,0.1)") : S.glass }}>
          {!bought ? <div style={{ fontSize: 60 }}>🃏</div>
            : scratched ? <div><div style={{ fontSize: 50 }}>{prize > 0 ? "🎉" : "😢"}</div><div style={{ fontSize: 28, fontWeight: 900, color: prize > 0 ? S.neonGreen : "#ff6b6b", marginTop: 8 }}>{prize > 0 ? `+${prize} 💎` : "No Prize"}</div></div>
              : <div style={{ cursor: "pointer" }} onClick={scratch}><div style={{ fontSize: 60 }}>✋</div><div style={{ marginTop: 10, color: S.neonBlue, fontWeight: 700 }}>Tap to Scratch!</div></div>}
        </Card>
        {!bought ? <Btn full variant="gold" onClick={buy} disabled={loading}>{loading ? "Getting card..." : `💎 Buy Card (${COST} Diamonds)`}</Btn>
          : scratched ? <Btn full onClick={() => { setBought(false); setScratched(false); setPrize(0); }}>🃏 Try Again</Btn>
            : <Btn full onClick={scratch}>✋ Scratch Now!</Btn>}
      </div>
    </div>
  );
};

// ─── WALLET / PAYMENT PAGE ────────────────────────────────────────────────────
const WalletPage = ({ user, setUser, setPage, showToast }) => {
  const [tab, setTab] = useState("deposit");
  const [selectedPack, setSelectedPack] = useState(null);
  const [payStep, setPayStep] = useState("select"); // select | instructions | utr
  const [utrNumber, setUtrNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [withdrawAmt, setWithdrawAmt] = useState("");
  const [upiId, setUpiId] = useState("");
  const [withdrawLoading, setWithdrawLoading] = useState(false);
  const cfg = DB.get("dp_platform_config") || {};
  const packs = DB.get("dp_diamond_packs") || [];
  const txns = (DB.get("dp_transactions") || []).filter(t => t.userId === user.id).slice(0, 20);

  const startPayment = (pack) => {
    setSelectedPack(pack);
    setPayStep("instructions");
  };

  const cancelDeposit = () => {
    setSelectedPack(null);
    setPayStep("select");
    setUtrNumber("");
  };

  const submitDepositRequest = async () => {
    const utr = utrNumber.trim();
    if (utr.length < 6) { showToast("Enter valid UTR / Transaction ID", "error"); return; }
    // Check for duplicate UTR
    const allTxns = DB.get("dp_transactions") || [];
    const duplicate = allTxns.find(t => t.utr === utr);
    if (duplicate) { showToast("This UTR was already submitted!", "error"); return; }
    setSubmitting(true);
    await sleep(800);
    const total = selectedPack.diamonds + selectedPack.bonus;
    const newTxn = {
      id: tid(),
      userId: user.id,
      type: "deposit",
      amount: selectedPack.price,
      diamonds: total,
      status: "pending",
      date: new Date().toISOString(),
      method: "UPI",
      note: `${selectedPack.label} Pack — UTR: ${utr}`,
      utr,
      packId: selectedPack.id,
      packLabel: selectedPack.label,
    };
    DB.set("dp_transactions", [newTxn, ...allTxns]);
    pushAdminAlert("deposit_pending", {
      txnId: newTxn.id,
      userName: user.name,
      phone: user.phone,
      amount: selectedPack.price,
      diamonds: total,
      utr,
      pack: selectedPack.label,
      time: new Date().toISOString(),
    });
    setSubmitting(false);
    cancelDeposit();
    showToast("✅ Deposit request submitted!\nAdmin will verify & credit diamonds within 30 min.", "success");
  };

  const submitWithdrawal = async () => {
    const amt = parseInt(withdrawAmt);
    const minW = cfg.minWithdraw || 200;
    if (!amt || amt < minW) { showToast(`Minimum withdrawal: ${minW} Diamonds`, "error"); return; }
    if (amt > user.diamonds) { showToast("Not enough Diamonds", "error"); return; }
    if (!upiId || !upiId.includes("@")) { showToast("Enter valid UPI ID (e.g. name@upi)", "error"); return; }
    setWithdrawLoading(true);
    await sleep(1000);
    const fee = Math.floor(amt * (cfg.withdrawFeePercent || 5) / 100);
    const net = amt - fee;
    const users = DB.get("dp_users") || [];
    const updated = users.map(u => u.id === user.id ? { ...u, diamonds: u.diamonds - amt, totalWithdrawn: u.totalWithdrawn + amt } : u);
    DB.set("dp_users", updated);
    const txnsNow = DB.get("dp_transactions") || [];
    DB.set("dp_transactions", [{ id: tid(), userId: user.id, type: "withdrawal", amount: net, diamonds: -amt, status: "pending", date: new Date().toISOString(), method: "UPI", note: `Withdraw to ${upiId}`, upiId, fee }, ...txnsNow]);
    pushAdminAlert("withdrawal", { userName: user.name, diamonds: amt, upiId, time: new Date().toISOString() });
    setUser(u => ({ ...u, diamonds: u.diamonds - amt, totalWithdrawn: u.totalWithdrawn + amt }));
    setWithdrawLoading(false);
    setWithdrawAmt(""); setUpiId("");
    showToast("Withdrawal request submitted! Admin will process within 24 hours.", "success");
  };

  // ── Deposit — Step 1: pack select
  const DepositSelectView = () => (
    <div>
      <Card style={{ marginBottom: 16, background: "rgba(0,212,255,0.06)", border: `1px solid rgba(0,212,255,0.2)` }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: S.neonBlue, marginBottom: 6 }}>💳 How it works</div>
        <div style={{ fontSize: 12, color: "rgba(255,255,255,0.6)", lineHeight: 1.7 }}>
          1️⃣ Select a Diamond pack<br />
          2️⃣ Pay to our UPI ID via GPay / PhonePe / Paytm<br />
          3️⃣ Submit your UTR / Transaction ID<br />
          4️⃣ Admin verifies & credits diamonds in ≤30 min ✅
        </div>
      </Card>
      <div style={{ fontSize: 14, fontWeight: 700, color: "rgba(255,255,255,0.6)", marginBottom: 12 }}>Choose a Diamond Pack</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {packs.map(p => (
          <Card key={p.id} onClick={() => startPayment(p)} style={{ position: "relative", cursor: "pointer", textAlign: "center", padding: 14, border: p.popular ? `1px solid ${S.neonGold}` : undefined }}>
            {p.popular && <div style={{ position: "absolute", top: -8, left: "50%", transform: "translateX(-50%)", background: S.gradGold, borderRadius: 20, padding: "2px 10px", fontSize: 10, fontWeight: 800, color: "#000" }}>⭐ POPULAR</div>}
            <div style={{ fontSize: 28, marginBottom: 4 }}>💎</div>
            <div style={{ fontSize: 18, fontWeight: 800 }}>{fmt(p.diamonds)}</div>
            {p.bonus > 0 && <div style={{ fontSize: 11, color: S.neonGreen }}>+{p.bonus} bonus</div>}
            <div style={{ fontSize: 16, fontWeight: 700, color: S.neonGold, marginTop: 6 }}>{fmtINR(p.price)}</div>
            <div style={{ fontSize: 10, color: "rgba(255,255,255,0.4)", marginTop: 3 }}>{p.label}</div>
          </Card>
        ))}
      </div>
    </div>
  );

  // ── Deposit — Step 2: UPI payment instructions
  const DepositInstructionsView = () => (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
        <button onClick={cancelDeposit} style={{ background: "rgba(255,255,255,0.08)", border: "none", color: "#fff", borderRadius: 50, width: 32, height: 32, cursor: "pointer", fontSize: 16 }}>←</button>
        <div style={{ fontSize: 16, fontWeight: 800 }}>Pay via UPI</div>
      </div>

      {/* Pack summary */}
      <Card style={{ textAlign: "center", marginBottom: 16, background: "linear-gradient(135deg,rgba(255,215,0,0.1),rgba(255,107,53,0.08))", border: `1px solid rgba(255,215,0,0.25)` }}>
        <div style={{ fontSize: 11, color: "rgba(255,255,255,0.5)", marginBottom: 2 }}>You're buying</div>
        <div style={{ fontSize: 28, fontWeight: 900 }}>💎 {fmt(selectedPack.diamonds + selectedPack.bonus)}</div>
        {selectedPack.bonus > 0 && <div style={{ fontSize: 12, color: S.neonGreen }}>({selectedPack.diamonds} + {selectedPack.bonus} bonus)</div>}
        <div style={{ fontSize: 26, fontWeight: 800, color: S.neonGold, marginTop: 6 }}>{fmtINR(selectedPack.price)}</div>
        <Badge label={selectedPack.label} color={S.neonGold} />
      </Card>

      {/* UPI details box */}
      <Card style={{ marginBottom: 16, background: "rgba(0,212,255,0.05)", border: `1px solid rgba(0,212,255,0.2)` }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: S.neonBlue, marginBottom: 12 }}>📲 Send payment to</div>
        <div style={{ background: "rgba(0,0,0,0.3)", borderRadius: 12, padding: 14, marginBottom: 12 }}>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,0.45)", marginBottom: 2 }}>UPI ID</div>
          <div style={{ fontSize: 18, fontWeight: 900, letterSpacing: 0.5, marginBottom: 4 }}>{cfg.upiId || "diamondplay@upi"}</div>
          <div style={{ fontSize: 12, color: "rgba(255,255,255,0.5)" }}>{cfg.upiName || "DiamondPlay Gaming"}</div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Btn full sm variant="outline" onClick={() => { navigator.clipboard?.writeText(cfg.upiId || "diamondplay@upi"); showToast("UPI ID copied! 📋", "success"); }}>📋 Copy UPI ID</Btn>
          <Btn full sm variant="primary" onClick={() => {
            const upiUrl = `upi://pay?pa=${encodeURIComponent(cfg.upiId || "diamondplay@upi")}&pn=${encodeURIComponent(cfg.upiName || "DiamondPlay")}&am=${selectedPack.price}&cu=INR`;
            window.open(upiUrl, "_blank");
          }}>🚀 Open GPay</Btn>
        </div>
      </Card>

      {/* Steps */}
      <Card style={{ marginBottom: 16, background: "rgba(255,255,255,0.03)" }}>
        <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10 }}>📋 Steps to complete</div>
        {[
          ["1", `Open GPay / PhonePe / Paytm`, S.neonBlue],
          ["2", `Send exactly ${fmtINR(selectedPack.price)} to the UPI ID above`, S.neonGold],
          ["3", "Note down your UTR / Transaction ID from payment receipt", S.neonGreen],
          ["4", "Tap 'I've Paid' below and enter the UTR number", S.neonPurple],
        ].map(([n, text, c]) => (
          <div key={n} style={{ display: "flex", gap: 12, alignItems: "flex-start", marginBottom: 10 }}>
            <div style={{ width: 24, height: 24, borderRadius: "50%", background: `${c}33`, border: `1px solid ${c}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 900, color: c, flexShrink: 0 }}>{n}</div>
            <div style={{ fontSize: 13, color: "rgba(255,255,255,0.7)", paddingTop: 3 }}>{text}</div>
          </div>
        ))}
      </Card>

      <Btn full variant="green" onClick={() => setPayStep("utr")}>✅ I've Paid — Enter UTR Number →</Btn>
      <div style={{ marginTop: 10, textAlign: "center", fontSize: 12, color: "rgba(255,255,255,0.3)" }}>Diamonds credited within 30 minutes after verification</div>
    </div>
  );

  // ── Deposit — Step 3: UTR submission
  const DepositUTRView = () => (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
        <button onClick={() => setPayStep("instructions")} style={{ background: "rgba(255,255,255,0.08)", border: "none", color: "#fff", borderRadius: 50, width: 32, height: 32, cursor: "pointer", fontSize: 16 }}>←</button>
        <div style={{ fontSize: 16, fontWeight: 800 }}>Submit Payment Proof</div>
      </div>

      <Card style={{ marginBottom: 16, background: "rgba(0,255,136,0.06)", border: `1px solid rgba(0,255,136,0.2)` }}>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontSize: 12, color: "rgba(255,255,255,0.5)" }}>Pack</div>
            <div style={{ fontWeight: 800 }}>💎 {fmt(selectedPack.diamonds + selectedPack.bonus)} Diamonds</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 12, color: "rgba(255,255,255,0.5)" }}>Amount Paid</div>
            <div style={{ fontWeight: 800, color: S.neonGold }}>{fmtINR(selectedPack.price)}</div>
          </div>
        </div>
      </Card>

      <div style={{ marginBottom: 6, fontSize: 13, fontWeight: 700, color: "rgba(255,255,255,0.7)" }}>🔢 UTR / Transaction ID</div>
      <div style={{ marginBottom: 6, fontSize: 12, color: "rgba(255,255,255,0.45)" }}>Find this in your GPay / PhonePe receipt (12-digit number)</div>
      <div style={{ marginBottom: 16 }}>
        <input
          type="text"
          placeholder="e.g. 425678901234"
          value={utrNumber}
          onChange={e => setUtrNumber(e.target.value.replace(/\s/g, "").slice(0, 22))}
          style={{ width: "100%", background: "rgba(255,255,255,0.07)", border: `1px solid ${utrNumber.length >= 6 ? S.neonGreen : "rgba(255,255,255,0.15)"}`, borderRadius: 12, padding: "14px 16px", color: "#fff", fontSize: 16, fontWeight: 700, outline: "none", boxSizing: "border-box", letterSpacing: 1 }}
        />
      </div>

      <Card style={{ marginBottom: 16, background: "rgba(255,215,0,0.06)", border: "1px solid rgba(255,215,0,0.2)" }}>
        <div style={{ fontSize: 12, color: "rgba(255,255,255,0.55)", lineHeight: 1.7 }}>
          ⚠️ <strong style={{ color: S.neonGold }}>Important:</strong> Enter the exact UTR from your payment app. Admin will cross-verify the transaction before crediting diamonds. Fake UTRs will result in a ban.
        </div>
      </Card>

      <Btn full variant="green" onClick={submitDepositRequest} disabled={submitting || utrNumber.trim().length < 6}>
        {submitting ? "Submitting..." : "📤 Submit Deposit Request"}
      </Btn>
      <div style={{ marginTop: 10, textAlign: "center", fontSize: 12, color: "rgba(255,255,255,0.3)" }}>Your diamonds will be credited after admin verification (≤30 min)</div>
    </div>
  );

  return (
    <div style={S.page}>
      <TopBar title="💼 Wallet" right={<DiamondChip amount={user.diamonds} />} />
      <div style={{ padding: "0 20px" }}>
        {/* If in deposit flow step 2/3, hide tabs */}
        {payStep === "select" && (
          <div style={{ display: "flex", background: "rgba(255,255,255,0.05)", borderRadius: 14, padding: 4, marginBottom: 20 }}>
            {["deposit", "withdraw", "history"].map(t => (
              <button key={t} onClick={() => setTab(t)} style={{ flex: 1, padding: "10px 0", background: tab === t ? S.gradBlue : "none", border: "none", color: "#fff", borderRadius: 10, fontWeight: 700, fontSize: 13, cursor: "pointer", textTransform: "capitalize" }}>{t === "deposit" ? "💎 Buy" : t === "withdraw" ? "⬆️ Withdraw" : "📜 History"}</button>
            ))}
          </div>
        )}

        {tab === "deposit" && (
          <>
            {payStep === "select" && <DepositSelectView />}
            {payStep === "instructions" && <DepositInstructionsView />}
            {payStep === "utr" && <DepositUTRView />}
          </>
        )}

        {tab === "withdraw" && payStep === "select" && (
          <div>
            <Card style={{ marginBottom: 16, background: "rgba(255,215,0,0.05)" }}>
              <div style={{ fontSize: 12, color: "rgba(255,255,255,0.5)", marginBottom: 4 }}>Available Balance</div>
              <div style={{ fontSize: 28, fontWeight: 800 }}>💎 {fmt(user.diamonds)}</div>
              <div style={{ fontSize: 12, color: "rgba(255,255,255,0.4)" }}>≈ {fmtINR(Math.floor(user.diamonds * 0.9))} after {cfg.withdrawFeePercent || 5}% fee</div>
            </Card>
            <Input label="Diamonds to Withdraw" placeholder={`Min ${cfg.minWithdraw || 200} Diamonds`} value={withdrawAmt} onChange={setWithdrawAmt} type="number" icon="💎" />
            <Input label="Your UPI ID" placeholder="yourname@upi" value={upiId} onChange={setUpiId} icon="📲" />
            {withdrawAmt && upiId && (
              <Card style={{ marginBottom: 14, background: "rgba(0,212,255,0.05)" }}>
                <div style={{ fontSize: 13, color: "rgba(255,255,255,0.5)" }}>Fee: 💎{Math.floor(parseInt(withdrawAmt) * (cfg.withdrawFeePercent || 5) / 100)} ({cfg.withdrawFeePercent || 5}%)</div>
                <div style={{ fontWeight: 700 }}>You receive: {fmtINR(Math.floor(parseInt(withdrawAmt) * (100 - (cfg.withdrawFeePercent || 5)) / 100))}</div>
              </Card>
            )}
            <Btn full variant="gold" onClick={submitWithdrawal} disabled={withdrawLoading}>{withdrawLoading ? "Submitting..." : "⬆️ Request Withdrawal"}</Btn>
            <div style={{ marginTop: 12, fontSize: 12, color: "rgba(255,255,255,0.35)", textAlign: "center" }}>Withdrawal processed within 24 hours after admin approval</div>
          </div>
        )}

        {tab === "history" && payStep === "select" && (
          <div>
            {txns.length === 0 ? <div style={{ textAlign: "center", padding: 40, color: "rgba(255,255,255,0.35)" }}>No transactions yet</div> :
              txns.map(t => (
                <Card key={t.id} style={{ marginBottom: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ flex: 1, paddingRight: 8 }}>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>{t.note}</div>
                      <div style={{ fontSize: 12, color: "rgba(255,255,255,0.4)" }}>{timeAgo(t.date)} · {t.method}</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontWeight: 800, color: t.diamonds > 0 ? S.neonGreen : "#ff6b6b" }}>{t.diamonds > 0 ? "+" : ""}{t.diamonds}💎</div>
                      {t.amount > 0 && <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)" }}>{fmtINR(t.amount)}</div>}
                      <Badge label={t.status} color={t.status === "success" ? S.neonGreen : t.status === "pending" ? S.neonGold : "#ff6b6b"} />
                    </div>
                  </div>
                </Card>
              ))}
          </div>
        )}
      </div>
    </div>
  );
};

// ─── BUY PAGE ─────────────────────────────────────────────────────────────────
const BuyPage = ({ user, setUser, setPage, showToast }) => {
  return <WalletPage user={user} setUser={setUser} setPage={setPage} showToast={showToast} />;
};

// ─── PROFILE PAGE ─────────────────────────────────────────────────────────────
const ProfilePage = ({ user, setUser, setPage, showToast, onLogout }) => {
  const [editMode, setEditMode] = useState(false);
  const [newName, setNewName] = useState(user.name);
  const [newEmail, setNewEmail] = useState(user.email || "");
  const txns = (DB.get("dp_transactions") || []).filter(t => t.userId === user.id);
  const freshUser = (DB.get("dp_users") || []).find(u => u.id === user.id) || user;

  const saveProfile = () => {
    if (!newName.trim()) { showToast("Name cannot be empty", "error"); return; }
    const users = DB.get("dp_users") || [];
    const updated = users.map(u => u.id === user.id ? { ...u, name: newName.trim(), email: newEmail } : u);
    DB.set("dp_users", updated);
    setUser(u => ({ ...u, name: newName.trim(), email: newEmail }));
    setEditMode(false);
    showToast("Profile updated!", "success");
  };

  const copyReferral = () => {
    navigator.clipboard?.writeText(freshUser.referralCode);
    showToast(`Referral code ${freshUser.referralCode} copied!`, "success");
  };

  return (
    <div style={S.page}>
      <TopBar title="👤 Profile" right={<Btn sm variant="danger" onClick={onLogout}>🚪 Logout</Btn>} />
      <div style={{ padding: "0 20px" }}>
        <Card glow style={{ textAlign: "center", marginBottom: 16 }}>
          <div style={{ width: 70, height: 70, borderRadius: "50%", background: S.gradBlue, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, fontWeight: 800, margin: "0 auto 12px" }}>{freshUser.name[0]}</div>
          {editMode ? (
            <>
              <Input label="Name" value={newName} onChange={setNewName} />
              <Input label="Email" value={newEmail} onChange={setNewEmail} placeholder="your@email.com" />
              <div style={{ display: "flex", gap: 8 }}>
                <Btn full sm variant="green" onClick={saveProfile}>Save</Btn>
                <Btn full sm variant="ghost" onClick={() => setEditMode(false)}>Cancel</Btn>
              </div>
            </>
          ) : (
            <>
              <div style={{ fontSize: 20, fontWeight: 800 }}>{freshUser.name}</div>
              <div style={{ fontSize: 13, color: "rgba(255,255,255,0.5)", marginBottom: 6 }}>📱 +91 {freshUser.phone}</div>
              {freshUser.email && <div style={{ fontSize: 13, color: "rgba(255,255,255,0.5)", marginBottom: 8 }}>✉️ {freshUser.email}</div>}
              <div style={{ fontSize: 11, color: "rgba(255,255,255,0.35)" }}>Joined {new Date(freshUser.joinedAt).toLocaleDateString("en-IN")}</div>
              <Btn sm variant="ghost" style={{ marginTop: 12 }} onClick={() => setEditMode(true)}>✏️ Edit Profile</Btn>
            </>
          )}
        </Card>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
          {[["💎 Balance", `${fmt(freshUser.diamonds)} 💎`], ["💰 Deposited", fmtINR(freshUser.totalDeposited)], ["⬆️ Withdrawn", fmtINR(freshUser.totalWithdrawn)], ["🎮 Games", freshUser.gamesPlayed]].map(([l, v]) => (
            <Card key={l} style={{ textAlign: "center", padding: 14 }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: S.neonBlue }}>{v}</div>
              <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)" }}>{l}</div>
            </Card>
          ))}
        </div>

        <Card style={{ marginBottom: 16, background: "rgba(255,215,0,0.06)" }}>
          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 8 }}>🎁 Your Referral Code</div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontSize: 22, fontWeight: 900, color: S.neonGold, letterSpacing: 2 }}>{freshUser.referralCode}</div>
            <Btn sm variant="gold" onClick={copyReferral}>📋 Copy</Btn>
          </div>
          <div style={{ fontSize: 12, color: "rgba(255,255,255,0.4)", marginTop: 6 }}>Share this code — you get 30💎, friend gets 50💎 bonus!</div>
        </Card>

        <Btn full variant="ghost" onClick={() => setPage("wallet")}>📜 Transaction History</Btn>
      </div>
    </div>
  );
};

// ─── LEADERBOARD ──────────────────────────────────────────────────────────────
const LeaderboardPage = ({ user }) => {
  const users = (DB.get("dp_users") || []).filter(u => !u.isAdmin).sort((a, b) => b.diamonds - a.diamonds).slice(0, 10);
  const medals = ["🥇", "🥈", "🥉"];
  return (
    <div style={S.page}>
      <TopBar title="🏆 Leaderboard" />
      <div style={{ padding: "0 20px" }}>
        {users.map((u, i) => (
          <Card key={u.id} style={{ marginBottom: 10, background: u.id === user.id ? "rgba(0,212,255,0.1)" : S.glass, border: u.id === user.id ? `1px solid ${S.neonBlue}` : undefined }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div style={{ fontSize: 22, width: 28 }}>{medals[i] || `#${i + 1}`}</div>
              <div style={{ width: 40, height: 40, borderRadius: "50%", background: S.gradBlue, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800 }}>{u.name[0]}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700 }}>{u.name} {u.id === user.id && <Badge label="You" color={S.neonGreen} />}</div>
                <div style={{ fontSize: 12, color: "rgba(255,255,255,0.45)" }}>{u.gamesPlayed} games played</div>
              </div>
              <div style={{ fontWeight: 800, color: S.neonGold }}>💎{fmt(u.diamonds)}</div>
            </div>
          </Card>
        ))}
        {users.length === 0 && <div style={{ textAlign: "center", padding: 40, color: "rgba(255,255,255,0.3)" }}>No players yet</div>}
      </div>
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// ADMIN PANEL
// ═══════════════════════════════════════════════════════════════════════════════

const AdminOverview = ({ setPage, onLogout }) => {
  const [alerts, setAlerts] = useState([]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const i = setInterval(() => setTick(t => t + 1), 3000); // Poll every 3s for new alerts
    return () => clearInterval(i);
  }, []);

  useEffect(() => {
    const raw = DB.get("dp_notifications_admin") || [];
    setAlerts(raw.slice(0, 20));
  }, [tick]);

  const users = DB.get("dp_users") || [];
  const txns = DB.get("dp_transactions") || [];
  const realUsers = users.filter(u => !u.isAdmin);
  const deposits = txns.filter(t => t.type === "deposit");
  const withdrawals = txns.filter(t => t.type === "withdrawal");
  const pending = withdrawals.filter(t => t.status === "pending");
  const pendingDeposits = deposits.filter(t => t.status === "pending");
  const totalRevenue = deposits.filter(t => t.status === "success").reduce((s, t) => s + (t.amount || 0), 0);
  const unreadAlerts = alerts.filter(a => !a.read).length;

  const markAllRead = () => {
    const updated = alerts.map(a => ({ ...a, read: true }));
    DB.set("dp_notifications_admin", updated);
    setAlerts(updated);
  };

  const alertIcon = { login: "🔓", new_user: "👤", deposit: "💰", deposit_pending: "⏳", withdrawal: "⬆️" };

  return (
    <div style={S.page}>
      <div style={{ background: "linear-gradient(180deg,#13132e,transparent)", padding: "16px 20px 10px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 900 }}>⚙️ Admin Panel</div>
            <div style={{ fontSize: 13, color: "rgba(255,255,255,0.5)" }}>DiamondPlay Dashboard</div>
          </div>
          <Btn sm variant="danger" onClick={onLogout}>🚪 Logout</Btn>
        </div>

        {/* Real-time Alert Banner */}
        {unreadAlerts > 0 && (
          <div style={{ background: "rgba(255,61,154,0.15)", border: `1px solid ${S.neonPink}44`, borderRadius: 14, padding: "10px 14px", marginBottom: 14, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontWeight: 700, fontSize: 14 }}>🔔 {unreadAlerts} new alert{unreadAlerts > 1 ? "s" : ""}</div>
            <button onClick={markAllRead} style={{ background: "none", border: "none", color: S.neonBlue, fontSize: 13, cursor: "pointer", fontWeight: 700 }}>Mark all read</button>
          </div>
        )}

        {/* Stats */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 8 }}>
          {[
            ["👥 Total Users", realUsers.length, S.neonBlue],
            ["💰 Revenue", fmtINR(totalRevenue), S.neonGreen],
            ["⏳ Pending Deposits", pendingDeposits.length, S.neonGold],
            ["⬆️ Pending Payouts", pending.length, S.neonOrange],
          ].map(([l, v, c]) => (
            <Card key={l} style={{ padding: 14 }}>
              <div style={{ fontSize: 20, fontWeight: 800, color: c }}>{v}</div>
              <div style={{ fontSize: 11, color: "rgba(255,255,255,0.45)" }}>{l}</div>
            </Card>
          ))}
        </div>
      </div>

      {/* Recent Alerts / Activity */}
      <div style={{ padding: "0 20px" }}>
        <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>🔔 Real-time Activity</div>
        {alerts.length === 0
          ? <Card style={{ textAlign: "center", padding: 30, color: "rgba(255,255,255,0.35)" }}>No activity yet. Waiting for users...</Card>
          : alerts.map(a => (
            <Card key={a.id} style={{ marginBottom: 8, background: a.read ? S.glass : "rgba(0,212,255,0.08)", border: a.read ? undefined : `1px solid ${S.neonBlue}33` }}>
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <div style={{ fontSize: 24 }}>{alertIcon[a.type] || "📢"}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>
                    {a.type === "new_user" && `New User: ${a.data?.userName}`}
                    {a.type === "login" && `Login: ${a.data?.userName}`}
                    {a.type === "deposit" && `Deposit: ${a.data?.userName} — ${fmtINR(a.data?.amount)}`}
                    {a.type === "deposit_pending" && `⏳ Pending Deposit: ${a.data?.userName} — ${fmtINR(a.data?.amount)} | UTR: ${a.data?.utr}`}
                    {a.type === "withdrawal" && `Withdrawal: ${a.data?.userName} — 💎${a.data?.diamonds}`}
                  </div>
                  <div style={{ fontSize: 12, color: "rgba(255,255,255,0.4)" }}>
                    {a.data?.phone && `📱 ${a.data.phone} · `}{timeAgo(a.time)}
                  </div>
                </div>
                {!a.read && <div style={{ width: 8, height: 8, borderRadius: "50%", background: S.neonBlue }} />}
              </div>
            </Card>
          ))}
      </div>
    </div>
  );
};

const AdminUsers = () => {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);
  const [giftAmt, setGiftAmt] = useState("");
  const [tick, setTick] = useState(0);
  const users = (DB.get("dp_users") || []).filter(u => !u.isAdmin).filter(u =>
    !search || u.name.toLowerCase().includes(search.toLowerCase()) || u.phone.includes(search)
  );

  const giftDiamonds = (userId) => {
    const amt = parseInt(giftAmt);
    if (!amt || amt <= 0) return;
    const allUsers = DB.get("dp_users") || [];
    const updated = allUsers.map(u => u.id === userId ? { ...u, diamonds: u.diamonds + amt } : u);
    DB.set("dp_users", updated);
    const txns = DB.get("dp_transactions") || [];
    DB.set("dp_transactions", [{ id: tid(), userId, type: "bonus", amount: 0, diamonds: amt, status: "success", date: new Date().toISOString(), method: "admin", note: `Admin Gift: ${amt} Diamonds` }, ...txns]);
    setGiftAmt(""); setSelected(null); setTick(t => t + 1);
  };

  const banUser = (userId) => {
    const allUsers = DB.get("dp_users") || [];
    const updated = allUsers.map(u => u.id === userId ? { ...u, banned: !u.banned } : u);
    DB.set("dp_users", updated);
    setTick(t => t + 1);
  };

  return (
    <div style={S.page}>
      <TopBar title="👥 Users" />
      <div style={{ padding: "0 20px" }}>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="🔍 Search by name or phone..." style={{ width: "100%", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 12, padding: "12px 14px", color: "#fff", fontSize: 14, outline: "none", boxSizing: "border-box", marginBottom: 14 }} />
        <div style={{ fontSize: 12, color: "rgba(255,255,255,0.4)", marginBottom: 10 }}>{users.length} user{users.length !== 1 ? "s" : ""} found</div>
        {users.map(u => (
          <Card key={u.id} style={{ marginBottom: 10 }}>
            <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 8 }}>
              <div style={{ width: 44, height: 44, borderRadius: "50%", background: S.gradBlue, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 18 }}>{u.name[0]}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700 }}>{u.name} {u.banned && <Badge label="Banned" color="#ff6b6b" />}</div>
                <div style={{ fontSize: 12, color: "rgba(255,255,255,0.4)" }}>📱 {u.phone} · {timeAgo(u.joinedAt)}</div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontWeight: 800, color: S.neonGold }}>💎{fmt(u.diamonds)}</div>
                <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)" }}>{u.gamesPlayed} games</div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <Btn sm variant="ghost" onClick={() => setSelected(selected?.id === u.id ? null : u)}>🎁 Gift</Btn>
              <Btn sm variant={u.banned ? "green" : "danger"} onClick={() => banUser(u.id)}>{u.banned ? "✓ Unban" : "🚫 Ban"}</Btn>
            </div>
            {selected?.id === u.id && (
              <div style={{ marginTop: 10, display: "flex", gap: 8 }}>
                <input type="number" placeholder="Diamonds to gift" value={giftAmt} onChange={e => setGiftAmt(e.target.value)} style={{ flex: 1, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.15)", borderRadius: 10, padding: "8px 12px", color: "#fff", fontSize: 13, outline: "none" }} />
                <Btn sm variant="gold" onClick={() => giftDiamonds(u.id)}>Send</Btn>
              </div>
            )}
          </Card>
        ))}
        {users.length === 0 && <div style={{ textAlign: "center", padding: 40, color: "rgba(255,255,255,0.3)" }}>No users found</div>}
      </div>
    </div>
  );
};

const AdminTxns = () => {
  const [filter, setFilter] = useState("all");
  const txns = (DB.get("dp_transactions") || []).filter(t => filter === "all" || t.type === filter).slice(0, 50);
  const users = DB.get("dp_users") || [];
  const getUserName = (id) => users.find(u => u.id === id)?.name || id;

  return (
    <div style={S.page}>
      <TopBar title="📜 Transactions" />
      <div style={{ padding: "0 20px" }}>
        <div style={{ display: "flex", gap: 6, marginBottom: 14, overflowX: "auto", paddingBottom: 4 }}>
          {["all", "deposit", "withdrawal", "game_win", "bonus"].map(f => (
            <button key={f} onClick={() => setFilter(f)} style={{ background: filter === f ? S.gradBlue : "rgba(255,255,255,0.06)", border: "none", color: "#fff", borderRadius: 20, padding: "6px 14px", fontSize: 12, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}>{f.replace("_", " ")}</button>
          ))}
        </div>
        {txns.length === 0 ? <div style={{ textAlign: "center", padding: 40, color: "rgba(255,255,255,0.3)" }}>No transactions</div> :
          txns.map(t => (
            <Card key={t.id} style={{ marginBottom: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{getUserName(t.userId)}</div>
                  <div style={{ fontSize: 12, color: "rgba(255,255,255,0.4)" }}>{t.note} · {timeAgo(t.date)}</div>
                  <Badge label={t.type.replace("_", " ")} color={t.type === "deposit" ? S.neonGreen : t.type === "withdrawal" ? S.neonGold : S.neonBlue} />
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontWeight: 800, color: t.diamonds > 0 ? S.neonGreen : "#ff6b6b" }}>{t.diamonds > 0 ? "+" : ""}{t.diamonds}💎</div>
                  {t.amount > 0 && <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)" }}>{fmtINR(t.amount)}</div>}
                  <Badge label={t.status} color={t.status === "success" ? S.neonGreen : t.status === "pending" ? S.neonGold : "#ff6b6b"} />
                </div>
              </div>
            </Card>
          ))}
      </div>
    </div>
  );
};

// ─── ADMIN DEPOSITS (manual payment approval) ─────────────────────────────────
const AdminDeposits = ({ showToast }) => {
  const [tick, setTick] = useState(0);
  const [filter, setFilter] = useState("pending");

  const allTxns = (DB.get("dp_transactions") || []).filter(t => t.type === "deposit");
  const txns = filter === "all" ? allTxns : allTxns.filter(t => t.status === filter);
  const users = DB.get("dp_users") || [];
  const getUserName = (id) => users.find(u => u.id === id)?.name || id;
  const getUserPhone = (id) => users.find(u => u.id === id)?.phone || "";

  const pendingCount = allTxns.filter(t => t.status === "pending").length;

  const approveDeposit = (txn) => {
    // Credit diamonds to user
    const allUsers = DB.get("dp_users") || [];
    const updatedUsers = allUsers.map(u =>
      u.id === txn.userId
        ? { ...u, diamonds: u.diamonds + txn.diamonds, totalDeposited: u.totalDeposited + txn.amount }
        : u
    );
    DB.set("dp_users", updatedUsers);
    // Update transaction status
    const allT = DB.get("dp_transactions") || [];
    const updatedT = allT.map(t =>
      t.id === txn.id ? { ...t, status: "success", approvedAt: new Date().toISOString() } : t
    );
    DB.set("dp_transactions", updatedT);
    // Push user notification (via their activity feed)
    const userTxns = DB.get("dp_transactions") || [];
    // Mark the txn note as approved
    const finalT = userTxns.map(t =>
      t.id === txn.id ? { ...t, note: t.note + " ✅ Approved" } : t
    );
    DB.set("dp_transactions", finalT);
    setTick(k => k + 1);
    showToast(`✅ Approved! 💎${fmt(txn.diamonds)} credited to ${getUserName(txn.userId)}`, "success");
  };

  const rejectDeposit = (txn) => {
    const allT = DB.get("dp_transactions") || [];
    const updatedT = allT.map(t =>
      t.id === txn.id ? { ...t, status: "rejected", rejectedAt: new Date().toISOString() } : t
    );
    DB.set("dp_transactions", updatedT);
    setTick(k => k + 1);
    showToast(`Deposit rejected — UTR: ${txn.utr}`, "info");
  };

  const statusColor = { pending: S.neonGold, success: S.neonGreen, rejected: "#ff6b6b" };

  return (
    <div style={S.page}>
      <TopBar title="💰 Deposit Requests" />
      <div style={{ padding: "0 20px" }}>
        {pendingCount > 0 && (
          <div style={{ background: "rgba(255,215,0,0.12)", border: `1px solid ${S.neonGold}44`, borderRadius: 14, padding: "10px 14px", marginBottom: 14, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontWeight: 800, color: S.neonGold }}>⏳ {pendingCount} pending verification{pendingCount > 1 ? "s" : ""}</div>
            <Badge label="Action needed" color={S.neonGold} />
          </div>
        )}

        <div style={{ display: "flex", gap: 6, marginBottom: 14 }}>
          {["pending", "success", "rejected", "all"].map(f => (
            <button key={f} onClick={() => setFilter(f)} style={{ background: filter === f ? S.gradBlue : "rgba(255,255,255,0.06)", border: "none", color: "#fff", borderRadius: 20, padding: "6px 14px", fontSize: 12, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", textTransform: "capitalize" }}>{f}</button>
          ))}
        </div>

        {txns.length === 0
          ? <Card style={{ textAlign: "center", padding: 40, color: "rgba(255,255,255,0.35)" }}>No {filter} deposits</Card>
          : txns.map(t => (
            <Card key={t.id} style={{ marginBottom: 12, border: t.status === "pending" ? `1px solid ${S.neonGold}44` : undefined, background: t.status === "pending" ? "rgba(255,215,0,0.04)" : S.glass }}>
              {/* Header row */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
                <div>
                  <div style={{ fontWeight: 800, fontSize: 15 }}>{getUserName(t.userId)}</div>
                  <div style={{ fontSize: 12, color: "rgba(255,255,255,0.45)" }}>📱 {getUserPhone(t.userId)}</div>
                </div>
                <Badge label={t.status} color={statusColor[t.status] || S.neonBlue} />
              </div>

              {/* Amount row */}
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                <div>
                  <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)" }}>Pack</div>
                  <div style={{ fontWeight: 700 }}>💎 {fmt(t.diamonds)} Diamonds</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)" }}>Amount</div>
                  <div style={{ fontWeight: 800, color: S.neonGold, fontSize: 18 }}>{fmtINR(t.amount)}</div>
                </div>
              </div>

              {/* UTR box */}
              {t.utr && (
                <div style={{ background: "rgba(0,0,0,0.3)", borderRadius: 10, padding: "8px 12px", marginBottom: 10, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <div style={{ fontSize: 11, color: "rgba(255,255,255,0.45)" }}>UTR / Transaction ID</div>
                    <div style={{ fontWeight: 800, fontSize: 15, color: S.neonBlue, letterSpacing: 1 }}>{t.utr}</div>
                  </div>
                  <button onClick={() => { navigator.clipboard?.writeText(t.utr); showToast("UTR copied!", "success"); }} style={{ background: "rgba(255,255,255,0.08)", border: "none", color: "#fff", padding: "6px 10px", borderRadius: 8, cursor: "pointer", fontSize: 12 }}>📋</button>
                </div>
              )}

              <div style={{ fontSize: 11, color: "rgba(255,255,255,0.3)", marginBottom: 10 }}>{timeAgo(t.date)}</div>

              {/* Action buttons — only for pending */}
              {t.status === "pending" && (
                <div style={{ display: "flex", gap: 8 }}>
                  <Btn full variant="green" sm onClick={() => approveDeposit(t)}>✅ Approve & Credit</Btn>
                  <Btn sm variant="danger" onClick={() => rejectDeposit(t)}>✕ Reject</Btn>
                </div>
              )}
              {t.status === "success" && t.approvedAt && (
                <div style={{ fontSize: 12, color: S.neonGreen }}>✅ Approved {timeAgo(t.approvedAt)}</div>
              )}
              {t.status === "rejected" && (
                <div style={{ fontSize: 12, color: "#ff6b6b" }}>✕ Rejected {t.rejectedAt ? timeAgo(t.rejectedAt) : ""}</div>
              )}
            </Card>
          ))}
      </div>
    </div>
  );
};

const AdminWithdrawals = ({ showToast }) => {  const [tick, setTick] = useState(0);
  const txns = (DB.get("dp_transactions") || []).filter(t => t.type === "withdrawal");
  const users = DB.get("dp_users") || [];
  const getUserName = (id) => users.find(u => u.id === id)?.name || id;

  const approve = (txnId) => {
    const all = DB.get("dp_transactions") || [];
    const updated = all.map(t => t.id === txnId ? { ...t, status: "success", approvedAt: new Date().toISOString() } : t);
    DB.set("dp_transactions", updated);
    setTick(t => t + 1);
    showToast("Withdrawal approved!", "success");
  };

  const reject = (txnId, userId, diamonds) => {
    const all = DB.get("dp_transactions") || [];
    const updated = all.map(t => t.id === txnId ? { ...t, status: "rejected" } : t);
    DB.set("dp_transactions", updated);
    // Refund diamonds
    const allUsers = DB.get("dp_users") || [];
    const updatedUsers = allUsers.map(u => u.id === userId ? { ...u, diamonds: u.diamonds + Math.abs(diamonds) } : u);
    DB.set("dp_users", updatedUsers);
    setTick(t => t + 1);
    showToast("Rejected & diamonds refunded", "info");
  };

  const latestTxns = (DB.get("dp_transactions") || []).filter(t => t.type === "withdrawal");

  return (
    <div style={S.page}>
      <TopBar title="⬆️ Payouts" />
      <div style={{ padding: "0 20px" }}>
        <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
          {[["Pending", latestTxns.filter(t => t.status === "pending").length, S.neonGold],
            ["Approved", latestTxns.filter(t => t.status === "success").length, S.neonGreen],
            ["Rejected", latestTxns.filter(t => t.status === "rejected").length, "#ff6b6b"]].map(([l, v, c]) => (
            <Card key={l} style={{ flex: 1, textAlign: "center", padding: 10 }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: c }}>{v}</div>
              <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)" }}>{l}</div>
            </Card>
          ))}
        </div>
        {latestTxns.length === 0 ? <div style={{ textAlign: "center", padding: 40, color: "rgba(255,255,255,0.3)" }}>No withdrawal requests yet</div> :
          latestTxns.map(t => (
            <Card key={t.id} style={{ marginBottom: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
                <div>
                  <div style={{ fontWeight: 700 }}>{getUserName(t.userId)}</div>
                  <div style={{ fontSize: 12, color: "rgba(255,255,255,0.4)" }}>{t.note} · {timeAgo(t.date)}</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontWeight: 800, color: "#ff6b6b" }}>{t.diamonds}💎</div>
                  <div style={{ fontSize: 12, color: S.neonGold }}>{fmtINR(t.amount || 0)} net</div>
                </div>
              </div>
              {t.status === "pending"
                ? <div style={{ display: "flex", gap: 8 }}>
                    <Btn sm full variant="green" onClick={() => approve(t.id)}>✓ Approve & Pay</Btn>
                    <Btn sm full variant="danger" onClick={() => reject(t.id, t.userId, t.diamonds)}>✕ Reject</Btn>
                  </div>
                : <Badge label={t.status === "success" ? "✓ Approved" : "✕ Rejected"} color={t.status === "success" ? S.neonGreen : "#ff6b6b"} />}
            </Card>
          ))}
      </div>
    </div>
  );
};

// ─── ADMIN CONFIG (Customize Everything) ──────────────────────────────────────
const AdminConfig = ({ showToast }) => {
  const [cfg, setCfg] = useState(DB.get("dp_platform_config") || {});
  const [packs, setPacks] = useState(DB.get("dp_diamond_packs") || []);
  const [tab, setTab] = useState("general");
  const [editPack, setEditPack] = useState(null);

  const saveCfg = () => {
    DB.set("dp_platform_config", cfg);
    showToast("Settings saved!", "success");
  };

  const savePacks = () => {
    DB.set("dp_diamond_packs", packs);
    showToast("Diamond packs updated!", "success");
  };

  const updatePack = (id, field, val) => {
    setPacks(prev => prev.map(p => p.id === id ? { ...p, [field]: field === "popular" ? val : (isNaN(val) ? val : Number(val)) } : p));
  };

  const addPack = () => {
    const newPack = { id: `p_${Date.now()}`, diamonds: 100, price: 100, bonus: 0, popular: false, label: "New Pack" };
    setPacks(prev => [...prev, newPack]);
    setEditPack(newPack.id);
  };

  const deletePack = (id) => { setPacks(prev => prev.filter(p => p.id !== id)); };

  return (
    <div style={S.page}>
      <TopBar title="⚙️ App Settings" />
      <div style={{ padding: "0 20px" }}>
        <div style={{ display: "flex", gap: 6, marginBottom: 16, overflowX: "auto" }}>
          {["general", "payment", "games", "packs"].map(t => (
            <button key={t} onClick={() => setTab(t)} style={{ background: tab === t ? S.gradBlue : "rgba(255,255,255,0.06)", border: "none", color: "#fff", borderRadius: 20, padding: "7px 16px", fontSize: 13, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", textTransform: "capitalize" }}>{t}</button>
          ))}
        </div>

        {tab === "general" && (
          <div>
            <Input label="Site Name" value={cfg.siteName || ""} onChange={v => setCfg(c => ({ ...c, siteName: v }))} icon="🏷️" />
            <Input label="Banner Text" value={cfg.bannerText || ""} onChange={v => setCfg(c => ({ ...c, bannerText: v }))} icon="📢" />
            <Input label="Welcome Bonus (Diamonds)" value={String(cfg.welcomeBonus || 50)} onChange={v => setCfg(c => ({ ...c, welcomeBonus: Number(v) }))} type="number" icon="🎁" />
            <Input label="Daily Reward (Diamonds)" value={String(cfg.dailyReward || 25)} onChange={v => setCfg(c => ({ ...c, dailyReward: Number(v) }))} type="number" icon="📅" />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "rgba(255,255,255,0.04)", borderRadius: 12, padding: "12px 14px", marginBottom: 14 }}>
              <div>
                <div style={{ fontWeight: 700 }}>Maintenance Mode</div>
                <div style={{ fontSize: 12, color: "rgba(255,255,255,0.4)" }}>Disable user access temporarily</div>
              </div>
              <button onClick={() => setCfg(c => ({ ...c, maintenanceMode: !c.maintenanceMode }))} style={{ width: 52, height: 28, borderRadius: 14, background: cfg.maintenanceMode ? S.neonPink : "rgba(255,255,255,0.15)", border: "none", cursor: "pointer", position: "relative", transition: "background 0.2s" }}>
                <div style={{ position: "absolute", top: 4, left: cfg.maintenanceMode ? 28 : 4, width: 20, height: 20, borderRadius: "50%", background: "#fff", transition: "left 0.2s" }} />
              </button>
            </div>
            <Btn full variant="green" onClick={saveCfg}>💾 Save General Settings</Btn>
          </div>
        )}

        {tab === "payment" && (
          <div>
            <Input label="UPI ID" value={cfg.upiId || ""} onChange={v => setCfg(c => ({ ...c, upiId: v }))} icon="📲" placeholder="yourapp@upi" />
            <Input label="UPI Name (shown to users)" value={cfg.upiName || ""} onChange={v => setCfg(c => ({ ...c, upiName: v }))} icon="🏷️" />
            <Input label="Minimum Deposit (₹)" value={String(cfg.minDeposit || 100)} onChange={v => setCfg(c => ({ ...c, minDeposit: Number(v) }))} type="number" icon="⬇️" />
            <Input label="Minimum Withdrawal (Diamonds)" value={String(cfg.minWithdraw || 200)} onChange={v => setCfg(c => ({ ...c, minWithdraw: Number(v) }))} type="number" icon="⬆️" />
            <Input label="Withdrawal Fee (%)" value={String(cfg.withdrawFeePercent || 5)} onChange={v => setCfg(c => ({ ...c, withdrawFeePercent: Number(v) }))} type="number" icon="💸" />
            <Card style={{ background: "rgba(255,215,0,0.05)", marginBottom: 14 }}>
              <div style={{ fontSize: 13, color: "rgba(255,255,255,0.5)" }}>💡 For real payment gateway, integrate Razorpay/Cashfree API keys here. Contact developer to enable webhook-based auto-verification.</div>
            </Card>
            <Btn full variant="green" onClick={saveCfg}>💾 Save Payment Settings</Btn>
          </div>
        )}

        {tab === "games" && (
          <div>
            <Input label="Game Cost (Diamonds per game)" value={String(cfg.gameCost || 5)} onChange={v => setCfg(c => ({ ...c, gameCost: Number(v) }))} type="number" icon="🎮" />
            <Input label="Scratch Card Cost (Diamonds)" value={String(cfg.scratchCost || 10)} onChange={v => setCfg(c => ({ ...c, scratchCost: Number(v) }))} type="number" icon="🃏" />
            <Card style={{ background: "rgba(0,212,255,0.05)", marginBottom: 14 }}>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>Game Multipliers</div>
              <div style={{ fontSize: 13, color: "rgba(255,255,255,0.5)" }}>Color Prediction: Red/Green = 2x, Violet = 4.5x<br />Dice: Exact = 6x (30💎 from 5💎)<br />Number: Exact = 9x, ±1 = 1.6x</div>
            </Card>
            <Btn full variant="green" onClick={saveCfg}>💾 Save Game Settings</Btn>
          </div>
        )}

        {tab === "packs" && (
          <div>
            {packs.map(p => (
              <Card key={p.id} style={{ marginBottom: 10 }}>
                {editPack === p.id ? (
                  <div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                      <Input label="Label" value={p.label} onChange={v => updatePack(p.id, "label", v)} />
                      <Input label="Price ₹" value={String(p.price)} onChange={v => updatePack(p.id, "price", v)} type="number" />
                      <Input label="Diamonds" value={String(p.diamonds)} onChange={v => updatePack(p.id, "diamonds", v)} type="number" />
                      <Input label="Bonus 💎" value={String(p.bonus)} onChange={v => updatePack(p.id, "bonus", v)} type="number" />
                    </div>
                    <div style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 10 }}>
                      <label style={{ fontSize: 13, color: "rgba(255,255,255,0.6)" }}>Popular:</label>
                      <input type="checkbox" checked={p.popular} onChange={e => updatePack(p.id, "popular", e.target.checked)} />
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <Btn sm full variant="green" onClick={() => { savePacks(); setEditPack(null); }}>✓ Save</Btn>
                      <Btn sm full variant="ghost" onClick={() => setEditPack(null)}>Cancel</Btn>
                      <Btn sm variant="danger" onClick={() => { deletePack(p.id); setEditPack(null); }}>🗑️</Btn>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <div style={{ fontWeight: 700 }}>{p.label} {p.popular && <Badge label="Popular" color={S.neonGold} />}</div>
                      <div style={{ fontSize: 13, color: "rgba(255,255,255,0.5)" }}>{fmt(p.diamonds + p.bonus)}💎 · {fmtINR(p.price)}</div>
                    </div>
                    <Btn sm variant="ghost" onClick={() => setEditPack(p.id)}>✏️ Edit</Btn>
                  </div>
                )}
              </Card>
            ))}
            <Btn full variant="primary" onClick={addPack} style={{ marginBottom: 10 }}>+ Add New Pack</Btn>
            <Btn full variant="green" onClick={savePacks}>💾 Save All Packs</Btn>
          </div>
        )}
      </div>
    </div>
  );
};

// ─── NOTIFICATION PANEL ───────────────────────────────────────────────────────
const NotifPanel = ({ open, onClose, userId }) => {
  const [notifs, setNotifs] = useState([]);
  useEffect(() => {
    if (open) {
      const txns = (DB.get("dp_transactions") || []).filter(t => t.userId === userId && (t.type === "bonus" || t.type === "deposit" || t.type === "withdrawal")).slice(0, 15);
      setNotifs(txns);
    }
  }, [open, userId]);
  if (!open) return null;
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", zIndex: 500 }} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ position: "absolute", top: 0, right: 0, bottom: 0, width: "85%", maxWidth: 360, background: "#13132e", padding: 20, overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <div style={{ fontSize: 18, fontWeight: 800 }}>🔔 Activity</div>
          <button onClick={onClose} style={{ background: "rgba(255,255,255,0.08)", border: "none", color: "#fff", borderRadius: 50, width: 32, height: 32, cursor: "pointer" }}>✕</button>
        </div>
        {notifs.length === 0
          ? <div style={{ textAlign: "center", padding: 40, color: "rgba(255,255,255,0.3)" }}>No recent activity</div>
          : notifs.map(n => (
            <div key={n.id} style={{ display: "flex", gap: 12, padding: "12px 0", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
              <div style={{ fontSize: 22 }}>{n.type === "deposit" ? "💰" : n.type === "withdrawal" ? "⬆️" : "🎁"}</div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{n.note}</div>
                <div style={{ fontSize: 12, color: n.diamonds > 0 ? S.neonGreen : "#ff6b6b", marginBottom: 2 }}>{n.diamonds > 0 ? "+" : ""}{n.diamonds}💎</div>
                <div style={{ fontSize: 11, color: "rgba(255,255,255,0.3)" }}>{timeAgo(n.date)}</div>
              </div>
            </div>
          ))}
      </div>
    </div>
  );
};

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
export default function App() {
  const [page, setPage] = useState("landing");
  const [user, setUser] = useState(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [toast, setToast] = useState({ msg: "", type: "info" });
  const toastRef = useRef(null);

  useEffect(() => { initDB(); }, []);

  // Restore session on reload
  useEffect(() => {
    const session = DB.get("dp_session");
    if (session) {
      const users = DB.get("dp_users") || [];
      const u = users.find(x => x.id === session.userId);
      if (u) { setUser(u); setPage(u.isAdmin ? "admin" : "home"); }
    }
  }, []);

  const showToast = (msg, type = "info") => {
    setToast({ msg, type });
    if (toastRef.current) clearTimeout(toastRef.current);
    toastRef.current = setTimeout(() => setToast({ msg: "", type: "info" }), 3200);
  };

  const logout = () => {
    DB.del("dp_session");
    setUser(null);
    setPage("landing");
    showToast("Logged out successfully", "info");
  };

  const isAdmin = user?.isAdmin;
  const cfg = DB.get("dp_platform_config") || {};

  // Maintenance check for non-admins
  if (cfg.maintenanceMode && user && !isAdmin) {
    return (
      <>
        <style>{CSS}</style>
        <div style={{ ...S.app, display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh" }}>
          <div style={{ textAlign: "center", padding: 40 }}>
            <div style={{ fontSize: 64, marginBottom: 16 }}>🔧</div>
            <div style={{ fontSize: 24, fontWeight: 800, marginBottom: 8 }}>Under Maintenance</div>
            <div style={{ color: "rgba(255,255,255,0.5)" }}>We'll be back soon! Check back later.</div>
            <Btn style={{ marginTop: 20 }} onClick={logout}>← Go Back</Btn>
          </div>
        </div>
      </>
    );
  }

  const renderPage = () => {
    if (!user) {
      if (page === "auth") return <AuthPage mode={page === "auth" ? (window.__authMode || "login") : "login"} setUser={setUser} setPage={setPage} showToast={showToast} />;
      return <LandingPage setPage={p => { if (p === "auth") {} setPage(p); }} setAuthMode={m => { window.__authMode = m; }} />;
    }
    if (isAdmin) {
      if (page === "admin_users") return <AdminUsers />;
      if (page === "admin_txn") return <AdminTxns />;
      if (page === "admin_deposits") return <AdminDeposits showToast={showToast} />;
      if (page === "admin_withdraw") return <AdminWithdrawals showToast={showToast} />;
      if (page === "admin_config") return <AdminConfig showToast={showToast} />;
      return <AdminOverview setPage={setPage} onLogout={logout} />;
    }
    const props = { user, setUser, setPage, showToast };
    switch (page) {
      case "home": return <HomePage {...props} setNotifOpen={setNotifOpen} notifications={[]} />;
      case "games": return <GamesPage setPage={setPage} />;
      case "game_color": return <ColorGame {...props} />;
      case "game_dice": return <DiceGame {...props} />;
      case "game_number": return <NumberGame {...props} />;
      case "game_scratch": return <ScratchGame {...props} />;
      case "wallet": case "buy": return <WalletPage {...props} />;
      case "profile": return <ProfilePage {...props} onLogout={logout} />;
      case "leaderboard": return <LeaderboardPage user={user} />;
      default: return <HomePage {...props} setNotifOpen={setNotifOpen} notifications={[]} />;
    }
  };

  const CSS = `
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800;900&display=swap');
    * { box-sizing: border-box; }
    body { margin: 0; background: #0a0a1a; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @keyframes slideUp { from { transform: translateY(100%); } to { transform: translateY(0); } }
    @keyframes pulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.05); } }
    ::-webkit-scrollbar { width: 0; }
    input, button { font-family: 'Inter', sans-serif; }
  `;

  // Handle landing page auth navigation
  const handleSetPage = (p) => {
    if (p === "auth") setPage("auth");
    else setPage(p);
  };

  return (
    <>
      <style>{CSS}</style>
      <Toast msg={toast.msg} type={toast.type} />
      <div style={S.app}>
        <div style={{ background: S.gradDark, minHeight: "100vh" }}>
          {!user ? (
            page === "auth"
              ? <AuthPage mode={window.__authMode || "login"} setUser={setUser} setPage={setPage} showToast={showToast} />
              : <LandingPage setPage={handleSetPage} setAuthMode={m => { window.__authMode = m; setPage("auth"); }} />
          ) : (
            <>
              {renderPage()}
              <BottomNav page={page} setPage={setPage} isAdmin={isAdmin} />
              <NotifPanel open={notifOpen} onClose={() => setNotifOpen(false)} userId={user.id} />
            </>
          )}
        </div>
      </div>
    </>
  );
}
