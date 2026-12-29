import React, { useState } from "react";
import { useResearch } from "./useResearch.js";
import { Button, Icon, Badge, Empty, Drawer, fmt } from "./components.jsx";
import { Overview, Financials, Theses, News, Jobs, History } from "./views.jsx";
import { SkillsView } from "./skills-view.jsx";
import { Conversation } from "./conversation.jsx";
import { PriceChart } from "./charts.jsx";
import { Watchlist } from "./watchlist.jsx";
import css from "./styles.css";
const tabs = [
  "概览",
  "财报趋势",
  "行情 K 线",
  "持续观察",
  "新闻与证据",
  "估值 Skill",
  "追踪任务",
  "历史",
];
export function Page({ api }) {
  const r = useResearch(api),
    c = r.company;
  const [tab, setTab] = useState("概览"),
    [drawer, setDrawer] = useState(null),
    [view, setView] = useState("home"),
    [code, setCode] = useState("");
  function openCompany(id) {
    setDrawer(null);
    setTab("概览");
    setView("company");
    r.select(id);
  }
  function home() {
    setDrawer(null);
    setView("home");
    r.select(null);
  }
  const pending =
    c?.proposals.filter((p) => p.status === "pending_confirmation").length ?? 0;
  const discuss = (initial = "") =>
      setDrawer({
        kind: "chat",
        initial: typeof initial === "string" ? initial : "",
      }),
    review = () => setDrawer({ kind: "chat", review: true });
  return (
    <div className="er-app">
      <style>{css}</style>
      <div className="er-workspace">
        <header className="er-topbar">
          <div className="er-brandmark">
            <Icon size={20} />
          </div>
          <span className="er-brandname">
            财报研究<span>RESEARCH DESK</span>
          </span>
          <div className="er-company-switch">
            <Button disabled={!!r.busy} onClick={home}>
              追踪首页
            </Button>
            <select
              aria-label="选择公司"
              value={c?.id ?? ""}
              disabled={!!r.busy}
              onChange={(e) => {
                openCompany(e.target.value);
              }}
            >
              <option value="" disabled>
                选择公司
              </option>
              {r.companies.map((v) => (
                <option value={v.id} key={v.id}>
                  {v.name} · {v.id}
                </option>
              ))}
            </select>
            <Button
              icon="plus"
              aria-label="添加公司"
              disabled={!!r.busy}
              onClick={() => setDrawer({ kind: "add" })}
            />
          </div>
        </header>
        {r.error && (
          <div role="alert" className="er-alert">
            {r.error}
          </div>
        )}
        {r.notice && !r.busy && (
          <div role="status" className="er-notice">
            {r.notice}
          </div>
        )}
        {r.busy && (
          <div role="status" className="er-progress">
            <span />
            <b>
              {r.busy === "discuss"
                ? "正在讨论"
                : r.busy === "analyze"
                  ? "正在解读财报"
                  : r.busy === "refresh" || r.busy === "add"
                    ? "正在读取公开数据"
                    : "正在保存"}
            </b>
            <small>这可能需要数分钟</small>
          </div>
        )}
        {view === "home" ? (
          <Watchlist
            companies={r.companies}
            loading={r.loadingList}
            busy={!!r.busy}
            version={r.capabilities?.version}
            onOpen={openCompany}
            onAdd={() => setDrawer({ kind: "add" })}
          />
        ) : c ? (
          <>
            <section className="er-company-heading">
              <div>
                <div className="er-company-caption">
                  <span>A 股研究</span>
                  <span>{c.kind === "bank" ? "银行" : "上市公司"}</span>
                  <Badge>v{c.revision}</Badge>
                </div>
                <h1>
                  {c.name}
                  <span>{c.id}</span>
                </h1>
                <p>
                  最新财报 {c.latestReports[0]?.period ?? "未获取"}{" "}
                  <span>·</span>{" "}
                  {c.activeSkill?.definition.name ?? "尚未启用行业估值 Skill"}
                </p>
              </div>
              <div className="er-company-actions">
                <Button
                  disabled={!!r.busy}
                  icon="refresh"
                  aria-label="刷新公开数据"
                  onClick={() => r.call("refresh", { id: c.id, kind: "all" })}
                >
                  更新
                </Button>
                <Button
                  disabled={!!r.busy}
                  onClick={async () => {
                    const v = await r.call("analyze", { id: c.id });
                    if (v?.proposal) review();
                  }}
                >
                  解读财报
                </Button>
                <Button
                  className="primary"
                  icon="chat"
                  onClick={() => discuss()}
                >
                  讨论{pending > 0 && <b className="er-count">{pending}</b>}
                </Button>
              </div>
            </section>
            <nav className="er-tabs" aria-label="研究导航">
              {tabs.map((t) => (
                <button
                  key={t}
                  aria-current={tab === t ? "page" : undefined}
                  onClick={() => setTab(t)}
                >
                  {t}
                </button>
              ))}
            </nav>
            <main className="er-main" key={c.id}>
              <div className="er-content">
                {tab === "概览" && (
                  <Overview
                    c={c}
                    onSkill={() => setTab("估值 Skill")}
                    onDiscuss={discuss}
                  />
                )}
                {tab === "行情 K 线" && (
                  <PriceChart
                    c={c}
                    refresh={() =>
                      r.call("refresh", { id: c.id, kind: "quote" })
                    }
                    busy={r.busy}
                  />
                )}
                {tab === "财报趋势" && <Financials c={c} />}
                {tab === "持续观察" && <Theses c={c} onDiscuss={discuss} />}
                {tab === "新闻与证据" && <News c={c} />}
                {tab === "估值 Skill" && (
                  <SkillsView
                    c={c}
                    invoke={r.invoke}
                    call={r.call}
                    busy={r.busy}
                    onReview={review}
                    onDiscuss={discuss}
                  />
                )}
                {tab === "追踪任务" && (
                  <Jobs c={c} call={r.call} busy={r.busy} />
                )}
                {tab === "历史" && <History c={c} invoke={r.invoke} />}
                <footer>
                  公开资料 · 可追溯判断 · 用户确认后采用修订
                  <span>DSH Research / {r.capabilities?.version ?? "…"}</span>
                </footer>
              </div>
            </main>
            {pending > 0 && (
              <button className="er-pending-float" onClick={review}>
                <span>{pending}</span> 项研究修订待确认 <Icon name="arrow" />
              </button>
            )}
            {drawer?.kind === "chat" && (
              <Conversation
                key={c.id}
                c={c}
                call={r.call}
                busy={r.busy}
                initial={drawer.initial}
                review={drawer.review}
                error={r.error}
                onClose={() => setDrawer(null)}
              />
            )}
          </>
        ) : (
          <Empty
            title={r.error ? "公司档案暂时不可用" : "正在打开公司档案"}
            action={<Button onClick={home}>返回追踪首页</Button>}
          />
        )}
        {drawer?.kind === "add" && (
          <Drawer title="添加公司" onClose={() => setDrawer(null)}>
            <div className="er-drawer-content">
              <p>输入六位 A 股代码，获取财报、行情和近期公开事件。</p>
              <label className="er-field">
                证券代码
                <input
                  aria-label="A股证券代码"
                  autoFocus
                  value={code}
                  placeholder="如 600036"
                  onChange={(e) => setCode(e.target.value)}
                />
              </label>
              <Button
                className="primary"
                disabled={!!r.busy || !code.trim()}
                onClick={async () => {
                  const v = await r.call("add", { code });
                  if (v) {
                    setDrawer(null);
                    setCode("");
                    setTab("概览");
                    setView("company");
                  }
                }}
              >
                建立档案
              </Button>
              {r.error && (
                <p role="alert" className="er-alert">
                  {r.error}
                </p>
              )}
              {r.busy && <p>正在读取公开数据，请稍候…</p>}
            </div>
          </Drawer>
        )}
      </div>
    </div>
  );
}
