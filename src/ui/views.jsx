import React, { useState } from "react";
import {
  Button,
  Badge,
  Icon,
  Empty,
  Source,
  Ring,
  ValuationChart,
  fmt,
  when,
  concise,
} from "./components.jsx";
import { TrendChart } from "./charts.jsx";
export function Factors({ c }) {
  return (
    <div className="er-factors">
      {[
        ["positives", "支持因素", "up", "positive"],
        ["risks", "风险因素", "down", "negative"],
      ].map(([key, label, icon, tone]) => (
        <section key={key} className={`er-factor ${tone}`}>
          <h3>
            <Icon name={icon} />
            {label}
            <span>{c.research?.[key]?.length ?? 0}</span>
          </h3>
          {c.research?.[key]?.length ? (
            c.research[key].slice(0, 5).map((p, i) => (
              <article key={p.id ?? i}>
                <span className="er-point">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <p>{concise(p.text, 110)}</p>
                  <Source ids={p.evidenceIds} company={c}>
                    {p.text.length > 110 && <p>{p.text}</p>}
                  </Source>
                </div>
              </article>
            ))
          ) : (
            <p className="er-subtle">运行财报解读，生成有证据的简短判断。</p>
          )}
        </section>
      ))}
    </div>
  );
}
const healthNames = {
  financial: "财务数据",
  quote: "实时行情",
  history: "历史估值",
  candles: "历史 K 线",
  news: "公司新闻",
  announcements: "公司公告",
  analysis: "研究解读",
};
export function Health({ c }) {
  const rows = Object.entries(c.health ?? {}),
    ok = rows.filter(
      ([k, v]) => !v.error && v.lastSuccess && !(k === "quote" && c.quoteStale),
    ).length;
  return (
    <section className="er-card er-health">
      <div className="er-section-head">
        <h3>数据健康</h3>
        <Badge tone={ok === rows.length ? "good" : "warning"}>
          {ok === rows.length ? "来源运行正常" : "有待处理项"}
        </Badge>
      </div>
      <div className="er-health-score">
        <Ring
          value={rows.length ? (ok / rows.length) * 100 : null}
          label="正常来源比例"
        />
        <div>
          <strong>
            {ok}
            <small> / {rows.length}</small>
          </strong>
          <p>来源可用</p>
        </div>
      </div>
      <div className="er-health-grid">
        {rows.map(([k, v]) => (
          <details key={k}>
            <summary>
              <i
                className={
                  !v.error && v.lastSuccess && !(k === "quote" && c.quoteStale)
                    ? "ok"
                    : "warn"
                }
              />
              <span>{healthNames[k] ?? "财报原文"}</span>
              <small>
                {v.error
                  ? "异常"
                  : k === "quote" && c.quoteStale
                    ? "过期"
                    : "正常"}
              </small>
            </summary>
            <p>{v.error ?? `最近成功：${when(v.lastSuccess)}`}</p>
          </details>
        ))}
      </div>
      <p className="er-hint">
        来源失败会保留上一次有效数据。点击状态查看详情。
      </p>
    </section>
  );
}
export function Overview({ c, onSkill, onDiscuss }) {
  const [window, setWindow] = useState("threeYears"),
    [field, setField] = useState("pe");
  const p = (field === "pe" ? c.percentiles : c.pbPercentiles)[window];
  const history = (c.peHistory?.observations ?? [])
    .filter((o) => o.date >= p.since)
    .map((o) => (o[field] > 0 ? o : { ...o, [field]: null }));
  return (
    <>
      <div className="er-metrics">
        <section className="er-metric">
          <span>
            股价 <small>元 / 股</small>
          </span>
          <strong>{fmt(c.quote?.price)}</strong>
          <small>{c.quoteStale ? "行情待更新" : when(c.quote?.asOf)}</small>
        </section>
        <section className="er-metric">
          <span>
            PE <small>TTM</small>
          </span>
          <strong>
            {fmt(c.fundamentals.pe)}
            <em>倍</em>
          </strong>
          <small>滚动盈利估值</small>
        </section>
        <section className="er-metric">
          <span>PB</span>
          <strong>
            {fmt(c.fundamentals.pb)}
            <em>倍</em>
          </strong>
          <small>基于最新每股净资产</small>
        </section>
        {[
          ["PE", c.percentiles.threeYears],
          ["PB", c.pbPercentiles.threeYears],
        ].map(([label, rank]) => (
          <section className="er-metric er-metric-percentile" key={label}>
            <div>
              <span>近 3 年 {label} 分位</span>
              <strong>
                {rank.available ? fmt(rank.value, 1) : "—"}
                <em>%</em>
              </strong>
              <small>{rank.count} 个有效交易日</small>
            </div>
            <Ring value={rank.value} label={label + "分位"} size={48} />
          </section>
        ))}
      </div>
      <section className="er-card">
        <div className="er-section-head">
          <div>
            <span className="er-eyebrow">VALUATION</span>
            <h3>三情景估值</h3>
          </div>
          <Button icon="skill" onClick={onSkill}>
            {c.activeSkill?.definition.name ?? "选择估值 Skill"}
          </Button>
        </div>
        <ValuationChart value={c.valuation} />
      </section>
      <section className="er-card er-research">
        <div className="er-section-head">
          <div>
            <span className="er-eyebrow">INVESTMENT THESIS</span>
            <h3>本期判断</h3>
          </div>
          <Button className="quiet" icon="chat" onClick={onDiscuss}>
            继续讨论
          </Button>
        </div>
        <p className="er-summary">
          {concise(
            c.research?.summary ?? "尚未形成研究判断，先获取财报并进行解读。",
            150,
          )}
        </p>
        <Factors c={c} />
        <details className="er-disclosure">
          <summary>查看解读范围与完整摘要</summary>
          <p>{c.research?.summary}</p>
          <p>{c.research?.limitations}</p>
        </details>
      </section>
      <div className="er-overview-bottom">
        <section className="er-card">
          <div className="er-section-head">
            <h3>历史估值位置</h3>
            <div className="er-segment">
              {[
                ["threeYears", "3 年"],
                ["fiveYears", "5 年"],
              ].map(([v, l]) => (
                <button
                  key={v}
                  aria-pressed={window === v}
                  onClick={() => setWindow(v)}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div className="er-segment">
            {["pe", "pb"].map((key) => (
              <button
                key={key}
                aria-pressed={key === field}
                onClick={() => setField(key)}
              >
                {key.toUpperCase()}
              </button>
            ))}
          </div>
          <div className="er-percentile-head">
            <strong>{p.available ? `${fmt(p.value, 1)}%` : "暂无分位"}</strong>
            <span>
              {p.available
                ? field.toUpperCase() +
                  "（" +
                  fmt(p.current) +
                  " 倍）在有效交易日中的分位"
                : p.reason}
            </span>
          </div>
          <div className="er-percentile-track">
            {p.available && (
              <i
                style={{ left: `${Math.min(100, Math.max(0, p.value ?? 0))}%` }}
              />
            )}
          </div>
          <div className="er-scale">
            <span>低分位</span>
            <span>50%</span>
            <span>高分位</span>
          </div>
          <TrendChart
            rows={history}
            field={field}
            title={field.toUpperCase() + " 历史轨迹"}
            unit="倍"
          />
          <details className="er-disclosure">
            <summary>计算口径与覆盖范围</summary>
            <p>{p.method ?? p.reason}</p>
            <p>
              {p.from} 至 {p.to} · {p.count} 个样本 · 截至 {p.asOf}
            </p>
            <p>{p.sourceMethod}</p>
          </details>
        </section>
        <Health c={c} />
      </div>
    </>
  );
}
export function Financials({ c }) {
  const [mode, setMode] = useState("quarter"),
    [size, setSize] = useState(12);
  const rows = (
    mode === "quarter"
      ? c.quarterly
      : c.latestReports
          .filter((r) => r.period.endsWith("12-31"))
          .map((r) => ({ period: r.period, ...r.metrics }))
  )
    .slice(0, size)
    .reverse();
  const month = c.latestReports[0]?.period.slice(5),
    ratios = c.latestReports
      .filter((r) => r.period.slice(5) === month)
      .slice(0, 8)
      .reverse()
      .map((r) => ({ period: r.period, ...r.metrics }));
  return (
    <>
      <div className="er-page-heading">
        <div>
          <h2>财务趋势</h2>
          <p>从变化看经营，用图表回到原始披露。</p>
        </div>
        <div className="er-toolbar">
          <div className="er-segment">
            <button
              aria-pressed={mode === "quarter"}
              onClick={() => setMode("quarter")}
            >
              单季
            </button>
            <button
              aria-pressed={mode === "annual"}
              onClick={() => setMode("annual")}
            >
              年度
            </button>
          </div>
          <select
            aria-label="显示期数"
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
          >
            <option value="8">最近 8 期</option>
            <option value="12">最近 12 期</option>
            <option value="20">最近 20 期</option>
          </select>
        </div>
      </div>
      <div className="er-charts-grid">
        <section className="er-card">
          <TrendChart
            rows={rows}
            field="revenue"
            title="营业收入"
            unit="亿元"
            scale={1e8}
            bar
          />
        </section>
        <section className="er-card">
          <TrendChart
            rows={rows}
            field="profit"
            title="归母净利润"
            unit="亿元"
            scale={1e8}
            color="#32877e"
            bar
          />
        </section>
        <section className="er-card">
          <TrendChart
            rows={ratios}
            field="roe"
            title="加权 ROE · 历年同期"
            unit="%"
          />
          <p className="er-hint">
            同报告期累计口径比较，不把累计 ROE 相减为单季。
          </p>
        </section>
        <section className="er-card">
          <TrendChart
            rows={ratios}
            field="bps"
            title="每股净资产"
            unit="元"
            color="#b78947"
          />
        </section>
      </div>
      <p className="er-hint">
        单季收入与利润由累计值推导；第四季度 = 年报 − 前三季累计。缺失值不补零。
      </p>
      <section className="er-card">
        <h3>财报原文</h3>
        <div className="er-document-list">
          {c.documents.map((d) => (
            <a
              key={d.id}
              href={d.documentUrl ?? d.url}
              target="_blank"
              rel="noreferrer"
            >
              <Icon name="source" />
              <span>
                {d.title}
                <small>
                  {d.pageCount ?? "—"} 页 · {d.bodyScope}
                </small>
              </span>
              <span>↗</span>
            </a>
          ))}
        </div>
      </section>
    </>
  );
}
export function Theses({ c, onDiscuss }) {
  return (
    <>
      <div className="er-page-heading">
        <div>
          <h2>持续观察</h2>
          <p>保留当时的判断，用后续事实持续检验。</p>
        </div>
        <Button
          icon="chat"
          onClick={() =>
            onDiscuss("我想调整持续观察点。请先和我讨论，不直接修改。")
          }
        >
          调整观察点
        </Button>
      </div>
      {c.theses.map((t, i) => {
        const results = c.validations
            .filter((v) => v.thesisId === t.id)
            .reverse(),
          last = results[0];
        return (
          <article className="er-card er-thesis" key={t.id}>
            <div className="er-section-head">
              <span className="er-step">{String(i + 1).padStart(2, "0")}</span>
              <Badge
                tone={
                  last?.state === "支持"
                    ? "positive"
                    : last?.state === "反证"
                      ? "negative"
                      : "warning"
                }
              >
                {last?.state ?? "等待下期披露"}
              </Badge>
            </div>
            <h3>{t.text}</h3>
            <p>{t.watchFor ?? "结合经营变化与反向证据进行综合评价。"}</p>
            <div className="er-thesis-foot">
              <span>始于 {t.baselinePeriod}</span>
              <Source ids={t.evidenceIds ?? []} company={c} />
            </div>
            {results.length > 0 && (
              <div className="er-timeline">
                {results.slice(0, 4).map((v) => (
                  <div key={v.period}>
                    <i />
                    <span>{v.period}</span>
                    <strong>{v.state}</strong>
                    <p>{v.comment ?? v.note}</p>
                    <Source ids={v.evidenceIds ?? [v.reportId]} company={c} />
                  </div>
                ))}
              </div>
            )}
          </article>
        );
      })}
      {!c.theses.length && (
        <Empty
          title="尚无观察点"
          action={
            <Button
              onClick={() => onDiscuss("请提出值得跨季度持续验证的观察点。")}
            >
              讨论观察点
            </Button>
          }
        />
      )}
    </>
  );
}
export function News({ c }) {
  const [filter, setFilter] = useState("全部"),
    [limit, setLimit] = useState(24);
  const items = [...c.events].sort((a, b) =>
    (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""),
  );
  const selected = items.filter(
    (e) => filter === "全部" || (e.sentiment ?? "待研判") === filter,
  );
  return (
    <>
      <div className="er-page-heading">
        <div>
          <h2>新闻与证据</h2>
          <p>区分事实与影响，让每次判断都有出处。</p>
        </div>
        <Badge>{items.length} 条记录</Badge>
      </div>
      <div className="er-filter">
        {["全部", "利好", "利空", "中性", "待研判"].map((f) => (
          <button
            key={f}
            aria-pressed={f === filter}
            onClick={() => {
              setFilter(f);
              setLimit(24);
            }}
          >
            {f}
            <span>
              {f === "全部"
                ? items.length
                : items.filter((e) => (e.sentiment ?? "待研判") === f).length}
            </span>
          </button>
        ))}
      </div>
      <div className="er-news-list">
        {selected.slice(0, limit).map((e) => (
          <article className="er-news-card" key={e.id}>
            <div className="er-news-meta">
              <Badge
                tone={
                  e.sentiment === "利好"
                    ? "positive"
                    : e.sentiment === "利空"
                      ? "negative"
                      : ""
                }
              >
                {e.sentiment ?? "待研判"}
              </Badge>
              <span>
                {e.source ?? (e.kind === "news" ? "新闻" : "公司公告")}
              </span>
              <time>{e.publishedAt?.slice(0, 10)}</time>
            </div>
            <h3>{e.title}</h3>
            {(e.comment || e.snippet) && (
              <p>{concise(e.comment ?? e.snippet, 110)}</p>
            )}
            <div className="er-news-foot">
              <span>
                <i className={e.bodyStatus === "retrieved" ? "ok" : "muted"} />
                {e.bodyStatus === "retrieved"
                  ? "已读取正文"
                  : "索引记录 · 未作影响判断"}
              </span>
              <Source ids={[e.id]} company={c}>
                {e.body && <p>{concise(e.body, 600)}</p>}
              </Source>
            </div>
          </article>
        ))}
      </div>
      {!selected.length && <Empty title="暂时没有此类记录" />}
      {selected.length > limit && (
        <Button onClick={() => setLimit(limit + 24)}>查看更多</Button>
      )}
      <p className="er-hint">
        利好 /
        利空是研究判断。未经确认的更新保留在侧边提案；公开检索不保证完整覆盖。
      </p>
    </>
  );
}
export function Jobs({ c, call, busy }) {
  return (
    <>
      <div className="er-page-heading">
        <div>
          <h2>追踪任务</h2>
          <p>使用 DSH 原生调度，时间按北京时间。</p>
        </div>
        <Badge tone="brand">
          <Icon name="clock" size={12} />{" "}
          {c.jobs.filter((j) => j.enabled).length} 个任务运行中
        </Badge>
      </div>
      <div className="er-job-grid">
        {[
          ["all", "综合追踪", "同时更新财报、行情和公司新闻"],
          ["reports", "财报追踪", "发现新披露后，核对旧判断"],
          ["news", "新闻追踪", "获取公司新事件并提出研究修订"],
          ["quote", "行情更新", "更新 PE、PB 和估值位置"],
        ].map(([kind, title, note]) => (
          <Job
            key={kind}
            job={c.jobs.find((j) => j.kind === kind)}
            kind={kind}
            title={title}
            note={note}
            c={c}
            call={call}
            busy={busy}
          />
        ))}
      </div>
      <section className="er-card">
        <h3>执行动态</h3>
        <div className="er-run-list">
          {[...c.runs]
            .reverse()
            .slice(0, 12)
            .map((r) => (
              <details key={r.id}>
                <summary>
                  <i
                    className={
                      r.status === "succeeded"
                        ? "ok"
                        : r.status === "running"
                          ? "working"
                          : "warn"
                    }
                  />
                  <b>
                    {
                      {
                        all: "综合追踪",
                        reports: "财报追踪",
                        news: "新闻追踪",
                        quote: "行情更新",
                      }[r.kind]
                    }
                  </b>
                  <span>{when(r.startedAt)}</span>
                  <Badge>
                    {{
                      succeeded: "成功",
                      partial: "部分成功",
                      failed: "失败",
                      running: "执行中",
                      cancelled: "已取消",
                      interrupted: "已中断",
                    }[r.status] ?? r.status}
                  </Badge>
                </summary>
                <p>
                  新增财报 {r.newReports ?? 0} · 新事件 {r.newEvents ?? 0} ·
                  解读 {r.analysisStatus ?? "无需执行"}
                </p>
                {r.errors?.map((e, i) => (
                  <p key={i}>
                    {e.source}：{e.message}
                  </p>
                ))}
                {r.analysisError && <p>{r.analysisError}</p>}
              </details>
            ))}
        </div>
      </section>
      <p className="er-hint">
        DSH 需要保持运行。关闭任务会删除相应计划，历史回执仍然保留。
      </p>
    </>
  );
}
function Job({ job, kind, title, note, c, call, busy }) {
  const [time, setTime] = useState(job?.time ?? "18:00");
  return (
    <section className={`er-card er-job ${job?.enabled ? "enabled" : ""}`}>
      <div className="er-section-head">
        <Icon name="clock" />
        <button
          role="switch"
          aria-checked={Boolean(job?.enabled)}
          aria-label={`${title}开关`}
          className="er-switch"
          disabled={!!busy}
          onClick={() =>
            call("configureJob", {
              id: c.id,
              kind,
              enabled: !job?.enabled,
              time,
              ...(job ? { expectedGeneration: job.generation } : {}),
            })
          }
        >
          <i />
        </button>
      </div>
      <h3>{title}</h3>
      <p>{note}</p>
      <div className="er-job-time">
        <label>
          每天{" "}
          <input
            type="time"
            aria-label={`${title}时间`}
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        </label>
        <Button
          disabled={!!busy || !job?.enabled || job.time === time}
          onClick={() =>
            call("configureJob", {
              id: c.id,
              kind,
              enabled: true,
              time,
              expectedGeneration: job.generation,
            })
          }
        >
          保存时间
        </Button>
      </div>
      <small>
        {job?.enabled
          ? `下次：${when(job.scheduledAt)}`
          : (job?.error ?? "未启用")}
      </small>
    </section>
  );
}
export function History({ c, invoke }) {
  const [error, setError] = useState("");
  return (
    <>
      <div className="er-page-heading">
        <div>
          <h2>研究沿革</h2>
          <p>每次采用都留下版本，事实与判断可以回溯。</p>
        </div>
        <Button
          onClick={async () => {
            try {
              download(
                `${c.id}-research.json`,
                JSON.stringify(
                  await invoke("exportCompany", { id: c.id }),
                  null,
                  2,
                ),
                "application/json",
              );
            } catch (e) {
              setError(e.message);
            }
          }}
        >
          导出档案
        </Button>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="er-history">
        {[...c.revisions].reverse().map((r) => (
          <details key={r.id} className="er-card">
            <summary>
              <span className="er-version">v{r.revision}</span>
              <div>
                <strong>{r.reason}</strong>
                <small>{when(r.at)}</small>
              </div>
              <span>查看 ↗</span>
            </summary>
            <p>{concise(r.research?.summary ?? "财报事实更新", 180)}</p>
            <ValuationChart value={r.valuation} compact />
            <p className="er-hint">
              当时观察点 {r.theses.length} 条 · 验证记录 {r.validations.length}{" "}
              条
            </p>
          </details>
        ))}
      </div>
    </>
  );
}
export function download(name, text, type = "text/markdown") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
