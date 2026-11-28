// 2D cartoon crab (matches the 3D one) for the loader and the no-3D fallback.
export function LoaderCrab({ size = 64, running = true }: { size?: number; running?: boolean }) {
  return (
    <svg className={`lcrab ${running ? "is-running" : ""}`} width={size} height={size * 0.8} viewBox="0 0 120 96" aria-hidden>
      <defs>
        <radialGradient id="lc-body" cx="50%" cy="35%" r="70%"><stop offset="0" stopColor="#ff8a5e" /><stop offset=".7" stopColor="#ff6a43" /><stop offset="1" stopColor="#e9542f" /></radialGradient>
      </defs>
      <g className="lc-bob">
        {[-1, 1].map((s) => (
          <g key={s} transform={s > 0 ? "translate(120 0) scale(-1 1)" : undefined} stroke="#ff7a4e" strokeWidth={6} strokeLinecap="round" fill="none">
            <path className={s > 0 ? "lc-leg lc-b" : "lc-leg lc-a"} style={{ transformOrigin: "34px 66px" }} d="M34 66 L20 70 L14 84" />
            <path className={s > 0 ? "lc-leg lc-a" : "lc-leg lc-b"} style={{ transformOrigin: "38px 72px" }} d="M38 72 L27 80 L24 92" />
            <path d="M34 54 L22 44" />
            <g className="lc-claw" style={{ transformOrigin: "20px 40px" }}>
              <circle cx={16} cy={34} r={12} fill="#ff5a36" stroke="none" />
              <path d="M10 26 Q16 16 26 22" stroke="#ff5a36" strokeWidth={8} />
            </g>
          </g>
        ))}
        <ellipse cx={60} cy={62} rx={32} ry={22} fill="url(#lc-body)" />
        <ellipse cx={60} cy={74} rx={22} ry={8} fill="#ffe2c4" opacity={0.7} />
        <g stroke="#ff6a43" strokeWidth={6} strokeLinecap="round"><line x1={50} y1={46} x2={47} y2={34} /><line x1={70} y1={46} x2={73} y2={34} /></g>
        {[47, 73].map((x) => (
          <g key={x} className="lc-eye"><circle cx={x} cy={28} r={11} fill="white" /><circle cx={x + 1} cy={30} r={6} fill="#1c120e" /><circle cx={x + 3} cy={27} r={2} fill="white" /></g>
        ))}
        <circle cx={42} cy={64} r={5} fill="#ff97a0" opacity={0.6} /><circle cx={78} cy={64} r={5} fill="#ff97a0" opacity={0.6} />
        <path d="M54 64 Q60 70 66 64" stroke="#5e1d10" strokeWidth={3} fill="none" strokeLinecap="round" />
      </g>
    </svg>
  );
}
