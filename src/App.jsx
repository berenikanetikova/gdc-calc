import { useState, useRef, useEffect, useCallback } from "react";
import * as math from "mathjs";
import "./App.css";

function fmtNum(n) {
  if (!isFinite(n)) return n > 0 ? "∞" : "-∞";
  return String(parseFloat(n.toPrecision(10)));
}

function toFrac(num) {
  const r = parseFloat(num.toPrecision(10));
  const f = math.fraction(r);
  const s = Number(f.s), n = Number(f.n), d = Number(f.d);
  if (d > 1e8) throw new Error("irrational");
  if (d === 1) return String(s * n);
  return (s < 0 ? "-" : "") + n + "/" + d;
}

function FracDisplay({ str }) {
  const m = /^(-?)(\d+)\/(\d+)$/.exec(str);
  if (!m) return <span>{str}</span>;
  const [, sign, n, d] = m;
  return (
    <span className="fwrap">
      {sign && <span>{sign}</span>}
      <span className="finn">
        <span className="fnum">{n}</span>
        <span className="fden">{d}</span>
      </span>
    </span>
  );
}

const ROWS = [
  [{ l: "AC", a: "clear", c: "danger" }, { l: "DEL", a: "del", c: "fn" }, { l: "(", a: "ins", v: "(", c: "fn" }, { l: ")", a: "ins", v: ")", c: "fn" }, { l: "xʸ", a: "ins", v: "^", c: "fn" }],
  [{ l: "S↔D", a: "sd", c: "amber" }, { l: "x²", a: "ins", v: "^2", c: "fn" }, { l: "a/b", a: "ins", v: "/", c: "fn" }, { l: "×", a: "ins", v: "×", c: "op" }, { l: "÷", a: "ins", v: "÷", c: "op" }],
  [{ l: "7", a: "ins", v: "7", c: "num" }, { l: "8", a: "ins", v: "8", c: "num" }, { l: "9", a: "ins", v: "9", c: "num" }, { l: "+", a: "ins", v: "+", c: "op" }, { l: "−", a: "ins", v: "-", c: "op" }],
  [{ l: "4", a: "ins", v: "4", c: "num" }, { l: "5", a: "ins", v: "5", c: "num" }, { l: "6", a: "ins", v: "6", c: "num" }, { l: "(−)", a: "negate", c: "fn" }, { l: "=", a: "eq", c: "eq" }],
  [{ l: "1", a: "ins", v: "1", c: "num" }, { l: "2", a: "ins", v: "2", c: "num" }, { l: "3", a: "ins", v: "3", c: "num" }, { l: "◀", a: "left", c: "nav" }, { l: "▶", a: "right", c: "nav" }],
  [{ l: ".", a: "ins", v: ".", c: "num" }, { l: "0", a: "ins", v: "0", c: "num" }, { l: "", a: "", c: "num", disabled: true }, { l: "", a: "", c: "num", disabled: true }, { l: "", a: "", c: "num", disabled: true }],
];

export default function App() {
  const [expr, setExpr] = useState("");
  const [cur, setCur] = useState(0);
  const [history, setHistory] = useState([]);
  const [toast, setToast] = useState(null);
  const histRef = useRef(null);
  const toastTimer = useRef(null);

  useEffect(() => {
    if (histRef.current) histRef.current.scrollTop = histRef.current.scrollHeight;
  }, [history]);

  const showToast = useCallback((msg) => {
    clearTimeout(toastTimer.current);
    setToast(msg);
    toastTimer.current = setTimeout(() => setToast(null), 1300);
  }, []);

  const dispatch = useCallback((btn) => {
    if (btn.disabled || !btn.a) return;

    setExpr(e => {
      let newExpr = e;
      let newCur = cur;

      switch (btn.a) {
        case "clear": newExpr = ""; newCur = 0; break;
        case "del":
          if (cur > 0) { newExpr = e.slice(0, cur - 1) + e.slice(cur); newCur = cur - 1; }
          break;
        case "ins":
          newExpr = e.slice(0, cur) + btn.v + e.slice(cur);
          newCur = cur + btn.v.length;
          break;
        case "negate":
          newExpr = e.slice(0, cur) + "(-" + e.slice(cur);
          newCur = cur + 2;
          break;
        case "left": newCur = Math.max(0, cur - 1); break;
        case "right": newCur = Math.min(e.length, cur + 1); break;
        case "sd":
          setHistory(h => {
            if (!h.length) return h;
            const last = h[h.length - 1];
            if (last.mode === "decimal") {
              try { const fs = toFrac(last.rawNum); return [...h.slice(0, -1), { ...last, display: fs, mode: "fraction" }]; }
              catch { showToast("Cannot convert"); return h; }
            } else {
              return [...h.slice(0, -1), { ...last, display: fmtNum(last.rawNum), mode: "decimal" }];
            }
          });
          break;
        case "eq":
          if (!e.trim()) break;
          try {
            const raw = math.evaluate(e.replace(/×/g, "*").replace(/÷/g, "/"));
            const num = typeof raw === "number" ? raw : Number(raw);
            if (!isFinite(num) || isNaN(num)) { showToast("Math error"); break; }
            setHistory(h => [...h, { id: Date.now(), expr: e, rawNum: num, display: fmtNum(num), mode: "decimal" }]);
            newExpr = ""; newCur = 0;
          } catch { showToast("Syntax error"); }
          break;
        default: break;
      }

      setCur(newCur);
      return newExpr;
    });
  }, [cur, showToast]);

  useEffect(() => {
    const h = e => {
      if (e.key === "Enter") { dispatch({ a: "eq" }); return; }
      if (e.key === "Backspace") { dispatch({ a: "del" }); return; }
      if (e.key === "Escape") { dispatch({ a: "clear" }); return; }
      if (e.key === "ArrowLeft") { dispatch({ a: "left" }); return; }
      if (e.key === "ArrowRight") { dispatch({ a: "right" }); return; }
      if ("0123456789.+-*/^()".includes(e.key)) dispatch({ a: "ins", v: e.key });
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [dispatch]);

  const insertResult = useCallback((entry) => {
    const v = entry.display.replace(/\s/g, "");
    setExpr(e => { const ne = e.slice(0, cur) + v + e.slice(cur); setCur(c => c + v.length); return ne; });
    showToast("Inserted");
  }, [cur, showToast]);

  const copyResult = useCallback((entry) => {
    navigator.clipboard?.writeText(entry.display);
    showToast("Copied!");
  }, [showToast]);

  const before = expr.slice(0, cur);
  const after = expr.slice(cur);

  return (
    <div className="calc">
      <div className="history" ref={histRef}>
        {history.length === 0
          ? <p className="hempty">no calculations yet</p>
          : history.map(e => (
            <div key={e.id} className="hentry">
              <span className="hexpr">{e.expr}</span>
              <div className="hrow">
                <button className="hresult" onClick={() => insertResult(e)}>
                  <FracDisplay str={e.display} />
                </button>
                <button className="hcopy" onClick={() => copyResult(e)} title="copy">
                  <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <rect x={9} y={9} width={13} height={13} rx={2} />
                    <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
                  </svg>
                </button>
              </div>
            </div>
          ))}
      </div>

      <div className="display">
        <div className="dinput">
          {expr.length === 0
            ? <span className="dph">0</span>
            : <span><span>{before}</span><span className="cursor" /><span>{after}</span></span>}
        </div>
      </div>

      <div className="keypad">
        {ROWS.map((row, ri) => (
          <div key={ri} className="krow">
            {row.map((btn, bi) => (
              <button
                key={bi}
                className={"k " + (btn.c || "num")}
                style={btn.disabled ? { opacity: 0, pointerEvents: "none" } : {}}
                onPointerDown={e => { e.preventDefault(); dispatch(btn); }}
              >{btn.l}</button>
            ))}
          </div>
        ))}
      </div>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
