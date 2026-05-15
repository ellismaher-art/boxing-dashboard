import { useState, useEffect, useRef } from "react";

// ── Set your password here ─────────────────────────────────────
// Change "BOXING2024" to whatever you want
const PASSWORD = "BOXING2024";
const SESSION_KEY = "bm_auth";
const SESSION_HOURS = 24; // how long before it asks again

// ── colours (match dashboard) ─────────────────────────────────
const C = {
  bg: "#0a0a0a", card: "#111111", border: "#222222",
  gold: "#D4AF37", goldDim: "#8a7220", red: "#C0392B",
  white: "#F5F5F0", muted: "#555555",
};

export default function LoginScreen({ onAuth }) {
  const [value, setValue]     = useState("");
  const [error, setError]     = useState(false);
  const [shake, setShake]     = useState(false);
  const [visible, setVisible] = useState(false);
  const [ready, setReady]     = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    // staggered entrance
    const t = setTimeout(() => setReady(true), 100);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (ready) inputRef.current?.focus();
  }, [ready]);

  function attempt(pw) {
    if (pw === PASSWORD) {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ ts: Date.now() }));
      onAuth();
    } else {
      setError(true);
      setShake(true);
      setValue("");
      setTimeout(() => setShake(false), 600);
      setTimeout(() => setError(false), 2000);
    }
  }

  function handleKey(e) {
    if (e.key === "Enter") attempt(value);
  }

  // ── glyphs for background decoration ─────────────────────
  const glyphs = ["▲","◆","●","■","▼","◇","○","□"];

  return (
    <div style={{
      background: C.bg,
      minHeight: "100dvh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: "'DM Mono','Courier New',monospace",
      overflow: "hidden",
      position: "relative",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@300;400;500&family=Bebas+Neue&display=swap');
        *{box-sizing:border-box;margin:0;padding:0;}

        .login-bg-glyph {
          position: absolute;
          font-size: clamp(60px, 10vw, 120px);
          font-family: 'Bebas Neue', sans-serif;
          color: #ffffff04;
          user-select: none;
          pointer-events: none;
          animation: drift linear infinite;
        }

        @keyframes drift {
          from { transform: translateY(0px) rotate(0deg); opacity: 0.02; }
          50%  { opacity: 0.05; }
          to   { transform: translateY(-60px) rotate(8deg); opacity: 0.02; }
        }

        .login-card {
          opacity: 0;
          transform: translateY(20px);
          transition: opacity 0.6s ease, transform 0.6s ease;
        }
        .login-card.ready {
          opacity: 1;
          transform: translateY(0);
        }

        @keyframes shake {
          0%,100% { transform: translateX(0); }
          20%     { transform: translateX(-8px); }
          40%     { transform: translateX(8px); }
          60%     { transform: translateX(-6px); }
          80%     { transform: translateX(6px); }
        }
        .shake { animation: shake 0.5s ease; }

        .pw-input {
          background: #0f0f0f;
          border: 1px solid ${C.border};
          color: ${C.white};
          font-family: 'DM Mono', monospace;
          font-size: 18px;
          letter-spacing: .2em;
          padding: 14px 50px 14px 18px;
          border-radius: 2px;
          width: 100%;
          outline: none;
          transition: border-color .2s;
          -webkit-text-security: disc;
        }
        .pw-input[data-visible="true"] {
          -webkit-text-security: none;
          letter-spacing: .12em;
        }
        .pw-input:focus {
          border-color: ${C.goldDim};
        }
        .pw-input.error {
          border-color: ${C.red};
          color: ${C.red};
        }

        .enter-btn {
          background: ${C.gold};
          color: #000;
          border: none;
          font-family: 'DM Mono', monospace;
          font-size: 11px;
          font-weight: 500;
          letter-spacing: .2em;
          text-transform: uppercase;
          padding: 14px 28px;
          cursor: pointer;
          border-radius: 2px;
          width: 100%;
          margin-top: 12px;
          transition: opacity .2s, transform .1s;
        }
        .enter-btn:hover { opacity: .88; }
        .enter-btn:active { transform: scale(.98); }

        .toggle-vis {
          position: absolute;
          right: 14px;
          top: 50%;
          transform: translateY(-50%);
          background: none;
          border: none;
          color: ${C.muted};
          cursor: pointer;
          font-size: 12px;
          padding: 4px;
          transition: color .2s;
        }
        .toggle-vis:hover { color: ${C.white}; }

        @keyframes errorfade {
          0%   { opacity: 1; }
          80%  { opacity: 1; }
          100% { opacity: 0; }
        }
        .error-msg {
          animation: errorfade 2s ease forwards;
          color: ${C.red};
          font-size: 10px;
          letter-spacing: .15em;
          text-transform: uppercase;
          text-align: center;
          margin-top: 10px;
        }

        .gold-line {
          height: 1px;
          background: linear-gradient(90deg, transparent, ${C.goldDim}, transparent);
          width: 100%;
          margin: 20px 0;
          opacity: 0.6;
        }

        @keyframes pulse {
          0%,100% { opacity: 1; }
          50%      { opacity: .3; }
        }
      `}</style>

      {/* ── background decoration ── */}
      {["BOXING","MEDIA","ANALYTICS","STATS","GROWTH","INSIGHT"].map((word, i) => (
        <div key={word} className="login-bg-glyph" style={{
          top:  `${10 + i * 15}%`,
          left: `${-5 + (i % 3) * 38}%`,
          animationDuration: `${8 + i * 2}s`,
          animationDelay: `${-i * 1.5}s`,
          fontSize: `clamp(40px,8vw,90px)`,
        }}>{word}</div>
      ))}

      {/* ── diagonal gold stripe ── */}
      <div style={{
        position: "absolute",
        top: 0, left: 0, right: 0, bottom: 0,
        background: `repeating-linear-gradient(
          -45deg,
          transparent,
          transparent 80px,
          rgba(212,175,55,0.015) 80px,
          rgba(212,175,55,0.015) 82px
        )`,
        pointerEvents: "none",
      }}/>

      {/* ── login card ── */}
      <div className={`login-card${ready?" ready":""}`} style={{
        width: "100%",
        maxWidth: 360,
        padding: "0 24px",
        position: "relative",
        zIndex: 10,
      }}>
        {/* logo block */}
        <div style={{ textAlign: "center", marginBottom: 36 }}>
          {/* corner marks */}
          <div style={{ position: "relative", display: "inline-block" }}>
            <div style={{
              position: "absolute", top: -8, left: -8,
              width: 14, height: 14,
              borderTop: `2px solid ${C.goldDim}`,
              borderLeft: `2px solid ${C.goldDim}`,
            }}/>
            <div style={{
              position: "absolute", top: -8, right: -8,
              width: 14, height: 14,
              borderTop: `2px solid ${C.goldDim}`,
              borderRight: `2px solid ${C.goldDim}`,
            }}/>

            <div style={{
              fontFamily: "'Bebas Neue', sans-serif",
              fontSize: "clamp(36px, 10vw, 52px)",
              letterSpacing: ".08em",
              lineHeight: 1,
              color: C.white,
              padding: "8px 16px",
            }}>
              BOXING<br/>
              <span style={{ color: C.gold }}>MEDIA</span>
            </div>

            <div style={{
              position: "absolute", bottom: -8, left: -8,
              width: 14, height: 14,
              borderBottom: `2px solid ${C.goldDim}`,
              borderLeft: `2px solid ${C.goldDim}`,
            }}/>
            <div style={{
              position: "absolute", bottom: -8, right: -8,
              width: 14, height: 14,
              borderBottom: `2px solid ${C.goldDim}`,
              borderRight: `2px solid ${C.goldDim}`,
            }}/>
          </div>

          <div style={{
            fontSize: 9,
            color: C.muted,
            letterSpacing: ".25em",
            textTransform: "uppercase",
            marginTop: 14,
          }}>
            Analytics Dashboard
          </div>
        </div>

        <div className="gold-line" />

        {/* input block */}
        <div className={shake ? "shake" : ""}>
          <div style={{
            fontSize: 9,
            color: C.muted,
            letterSpacing: ".2em",
            textTransform: "uppercase",
            marginBottom: 8,
          }}>
            Access Code
          </div>

          <div style={{ position: "relative" }}>
            <input
              ref={inputRef}
              className={`pw-input${error ? " error" : ""}`}
              data-visible={String(visible)}
              type={visible ? "text" : "password"}
              value={value}
              onChange={e => { setValue(e.target.value); setError(false); }}
              onKeyDown={handleKey}
              placeholder="••••••••"
              autoComplete="current-password"
              spellCheck={false}
            />
            <button
              className="toggle-vis"
              onClick={() => setVisible(v => !v)}
              tabIndex={-1}
              title={visible ? "Hide" : "Show"}
            >
              {visible ? "HIDE" : "SHOW"}
            </button>
          </div>

          {error && (
            <div key={Date.now()} className="error-msg">
              Incorrect access code
            </div>
          )}

          <button className="enter-btn" onClick={() => attempt(value)}>
            Enter Dashboard →
          </button>
        </div>

        <div className="gold-line" />

        <div style={{
          fontSize: 9,
          color: C.muted,
          letterSpacing: ".12em",
          textAlign: "center",
          lineHeight: 1.6,
        }}>
          Private access only<br/>
          Session expires after {SESSION_HOURS}h
        </div>
      </div>
    </div>
  );
}
