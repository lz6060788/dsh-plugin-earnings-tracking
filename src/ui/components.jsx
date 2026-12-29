import React, { useState, useEffect, useRef } from "react";
export const fmt = (v, d = 2) =>
  typeof v === "number" && Number.isFinite(v)
    ? v.toLocaleString("zh-CN", { maximumFractionDigits: d })
    : "—";
export const when = (v) =>
  v
    ? new Date(v).toLocaleString("zh-CN", {
        timeZone: "Asia/Shanghai",
        hour12: false,
      })
    : "—";
export function concise(v = "", limit = 110) {
  const sentences = v.match(/[^。！？]+[。！？]?/g) ?? [];
  const s = sentences.slice(0, 2).join("");
  return s.length > limit ? s.slice(0, limit) + "…" : s;
}
export function Icon({ name = "chart", size = 18, ...props }) {
  const paths = {
    chart: "M3 17V7m6 10V3m6 14v-6m6 6V5",
    chat: "M21 11a8 8 0 0 1-8 8H5l-3 3V11a9 9 0 0 1 19 0Z",
    refresh: "M20 7V2l-3 3a8 8 0 1 0 3 10M20 7h-5",
    close: "m6 6 12 12M6 18 18 6",
    arrow: "M5 12h14m-5-5 5 5-5 5",
    plus: "M12 5v14M5 12h14",
    source:
      "M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2",
    check: "m5 12 4 4L19 6",
    clock: "M12 8v5l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0",
    skill: "m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3Z",
    up: "m5 15 5-5 4 4 6-9M15 5h5v5",
    down: "m5 9 5 5 4-4 6 9M15 19h5v-5",
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d={paths[name] ?? paths.chart} />
    </svg>
  );
}
export function Button({ children, icon, className = "", ...props }) {
  return (
    <button className={`er-btn ${className}`} {...props}>
      {icon && <Icon name={icon} />} {children}
    </button>
  );
}
export function Empty({ title = "暂无数据", children, action }) {
  return (
    <div className="er-empty">
      <Icon name="chart" size={28} />
      <strong>{title}</strong>
      <p>{children}</p>
      {action}
    </div>
  );
}
export function Badge({ tone = "", children }) {
  return <span className={`er-badge ${tone}`}>{children}</span>;
}
export function Source({ ids = [], company, children }) {
  const map = new Map(
    [...company.events, ...company.reports, ...company.documents].map((e) => [
      e.id,
      e,
    ]),
  );
  return (
    <details className="er-source">
      <summary>
        <Icon name="source" size={13} />
        依据{ids.length ? ` · ${ids.length}` : ""}
      </summary>
      <div className="er-source-body">
        {children}
        {ids.map((id) => {
          const e = map.get(id);
          const url = e?.documentUrl ?? e?.url;
          return (
            <a
              key={id}
              href={/^https:\/\//.test(url ?? "") ? url : undefined}
              target="_blank"
              rel="noreferrer"
            >
              {e?.title ?? e?.period ?? id} ↗
            </a>
          );
        })}
      </div>
    </details>
  );
}
export function Drawer({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    const node = ref.current;
    node?.querySelector("button")?.focus();
    const key = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab") {
        const items = [
          ...node.querySelectorAll(
            "button:not(:disabled),textarea,input,a[href],select",
          ),
        ].filter((e) => e.offsetParent !== null);
        if (!items.length) return;
        if (e.shiftKey && document.activeElement === items[0]) {
          e.preventDefault();
          items.at(-1).focus();
        } else if (!e.shiftKey && document.activeElement === items.at(-1)) {
          e.preventDefault();
          items[0].focus();
        }
      }
    };
    node?.addEventListener("keydown", key);
    return () => {
      node?.removeEventListener("keydown", key);
      previous?.focus?.();
    };
  }, []);
  return (
    <div className="er-overlay">
      <button
        className="er-scrim"
        aria-label="关闭侧边面板"
        onClick={onClose}
      />
      <section
        ref={ref}
        className="er-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header>
          <div>
            <span className="er-eyebrow">RESEARCH WORKSPACE</span>
            <h2>{title}</h2>
          </div>
          <Button aria-label="关闭" icon="close" onClick={onClose} />
        </header>
        {children}
      </section>
    </div>
  );
}
export function Ring({ value, label, size = 70 }) {
  const v = typeof value === "number" ? Math.max(0, Math.min(100, value)) : 0;
  return (
    <svg
      className="er-ring"
      width={size}
      height={size}
      viewBox="0 0 80 80"
      role="img"
      aria-label={`${label} ${value == null ? "暂无数据" : fmt(v, 1) + "%"}`}
    >
      <circle
        cx="40"
        cy="40"
        r="32"
        fill="none"
        stroke="var(--line)"
        strokeWidth="6"
      />
      <circle
        cx="40"
        cy="40"
        r="32"
        fill="none"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={`${v * 2.01} 201`}
        transform="rotate(-90 40 40)"
      />
      <text x="40" y="45" textAnchor="middle">
        {value == null ? "—" : fmt(v, 0)}
      </text>
    </svg>
  );
}
export function ValuationChart({ value, compact = false }) {
  if (!value?.available)
    return (
      <Empty title={value?.reason ?? "尚未启用估值 Skill"}>
        先选择行业方法，再确认适合这家公司的情景假设。
      </Empty>
    );
  const all = value.ranges.flatMap((r) => [r.low, r.high]);
  const lo = Math.max(0, Math.min(...all, value.price ?? Infinity) * 0.8),
    hi = Math.max(...all, value.price ?? 0) * 1.12;
  const x = (n) => 95 + ((n - lo) / (hi - lo || 1)) * 510;
  return (
    <div className="er-valuation">
      <div className="er-section-head">
        <span className="er-subtle">
          {value.model} · {value.horizonMonths} 个月 · 元 / 股
        </span>
        <Badge tone="brand">{value.position}</Badge>
      </div>
      <svg
        viewBox="0 0 650 170"
        role="img"
        aria-label={`三情景估值，当前价格 ${fmt(value.price)}`}
      >
        {value.ranges.map((r, i) => (
          <g key={r.name} className={`er-scenario s${i}`}>
            <text x="8" y={36 + i * 44}>
              {r.name}
            </text>
            <rect
              x={x(r.low)}
              y={20 + i * 44}
              width={Math.max(3, x(r.high) - x(r.low))}
              height="22"
              rx="6"
            />
            <line
              x1={x(r.mid)}
              x2={x(r.mid)}
              y1={20 + i * 44}
              y2={42 + i * 44}
              stroke="currentColor"
              strokeWidth="3"
            />
            <text x={x(r.low)} y={57 + i * 44}>
              {fmt(r.low)}
            </text>
            <text x={x(r.high)} y={57 + i * 44} textAnchor="end">
              {fmt(r.high)}
            </text>
            <title>
              {r.name}：{fmt(r.low)}–{fmt(r.high)}，参考 {fmt(r.mid)}
            </title>
          </g>
        ))}
        {value.price != null && (
          <g>
            <line
              x1={x(value.price)}
              x2={x(value.price)}
              y1="4"
              y2="140"
              stroke="var(--ink)"
              strokeDasharray="4 4"
            />
            <circle cx={x(value.price)} cy="6" r="4" fill="var(--ink)" />
            <text
              x={Math.max(55, Math.min(595, x(value.price)))}
              y="165"
              textAnchor="middle"
              className="er-current"
            >
              现价 {fmt(value.price)}
            </text>
          </g>
        )}
      </svg>
      {!compact && (
        <details className="er-disclosure">
          <summary>查看情景假设</summary>
          <p>{value.assumptions}</p>
          <small>
            {value.basis} {fmt(value.base, 4)} ·{" "}
            {value.input
              ? "基准日 " + value.input.asOf + " · " + value.input.source
              : "财报期 " + (value.reportPeriod ?? "—")}
            {value.input?.bridgePerShare != null &&
              " · 每股净索偿扣减 " + fmt(value.input.bridgePerShare)}{" "}
            · 行情 {when(value.priceAt)}
          </small>
        </details>
      )}
    </div>
  );
}
