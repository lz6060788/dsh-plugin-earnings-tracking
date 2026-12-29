import React, { useState } from "react";
import { Button, Badge, Empty, Icon, fmt, when } from "./components.jsx";

export function Watchlist({
  companies,
  loading,
  busy,
  version,
  onOpen,
  onAdd,
}) {
  const [query, setQuery] = useState("");
  const term = query.trim().toUpperCase();
  const rows = companies.filter(
    (c) => c.name.toUpperCase().includes(term) || c.id.includes(term),
  );
  return (
    <main className="er-main">
      <div className="er-content er-watchlist">
        <div className="er-page-heading">
          <div>
            <h1>我的追踪</h1>
            <p>
              {companies.length} 家公司 ·{" "}
              {companies.filter((c) => c.tracking).length} 家已开启定时追踪
            </p>
          </div>
          <Button
            className="primary"
            icon="plus"
            disabled={busy}
            onClick={onAdd}
          >
            添加公司
          </Button>
        </div>
        {!!companies.length && (
          <input
            aria-label="搜索追踪公司"
            placeholder="搜索名称或代码"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        )}
        <div className="er-watch-grid">
          {rows.map((c) => {
            const quote = c.quote;
            const change =
              quote?.previousClose > 0 && quote.price > 0
                ? (quote.price / quote.previousClose - 1) * 100
                : null;
            return (
              <button
                key={c.id}
                disabled={busy}
                className="er-watch-card"
                onClick={() => onOpen(c.id)}
              >
                <div className="er-watch-title">
                  <div>
                    <strong>{c.name}</strong>
                    <small>{c.id}</small>
                  </div>
                  <Icon name="arrow" />
                </div>
                <div className="er-watch-price">
                  <b>{fmt(quote?.price)}</b>
                  <span
                    className={change > 0 ? "rise" : change < 0 ? "fall" : ""}
                  >
                    {change == null
                      ? "—"
                      : (change > 0 ? "+" : "") + fmt(change) + "%"}
                  </span>
                </div>
                <dl>
                  <div>
                    <dt>PE · TTM</dt>
                    <dd>{fmt(c.pe)}</dd>
                  </div>
                  <div>
                    <dt>PB</dt>
                    <dd>{fmt(c.pb)}</dd>
                  </div>
                  <div>
                    <dt>最新财报</dt>
                    <dd>{c.latestPeriod ?? "—"}</dd>
                  </div>
                </dl>
                <div className="er-watch-status">
                  <Badge>{c.valuation?.position ?? "待估值"}</Badge>
                  {!!c.pending && (
                    <Badge tone="warning">{c.pending} 待确认</Badge>
                  )}
                  {c.tracking && <Badge tone="brand">追踪中</Badge>}
                </div>
                <small>行情 {quote?.asOf ? when(quote.asOf) : "待获取"}</small>
              </button>
            );
          })}
        </div>
        {!rows.length && (
          <Empty
            title={
              loading
                ? "正在读取公司档案"
                : companies.length
                  ? "没有匹配的公司"
                  : "还没有追踪公司"
            }
          >
            {loading
              ? ""
              : companies.length
                ? "试试证券代码或公司简称。"
                : "点击「添加公司」，输入六位 A 股代码建立第一份档案。"}
          </Empty>
        )}
        <footer>
          <span>DSH Research / {version ?? "…"}</span>
        </footer>
      </div>
    </main>
  );
}
