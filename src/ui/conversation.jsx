import React, { useState, useEffect, useRef } from "react";
import {
  Drawer,
  Button,
  Badge,
  Empty,
  ValuationChart,
  when,
  concise,
  Source,
} from "./components.jsx";
export function Conversation({
  c,
  call,
  busy,
  onClose,
  initial = "",
  review = false,
  error = "",
}) {
  const [message, setMessage] = useState(initial),
    [mode, setMode] = useState(review ? "review" : "chat");
  const bottom = useRef(null);
  const pending = c.proposals.filter(
    (p) => p.status === "pending_confirmation",
  );
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [c.discussions.length, busy, mode]);
  async function send() {
    if (!message.trim() || busy) return;
    const r = await call("discuss", { id: c.id, message });
    if (r) {
      setMessage("");
      if (r.proposal) setMode("review");
    }
  }
  return (
    <Drawer title={`${c.name} · 研究讨论`} onClose={onClose}>
      <div className="er-drawer-tabs">
        <button aria-pressed={mode === "chat"} onClick={() => setMode("chat")}>
          对话
        </button>
        <button
          aria-pressed={mode === "review"}
          onClick={() => setMode("review")}
        >
          待确认 <b>{pending.length}</b>
        </button>
      </div>
      <div className="er-drawer-content">
        {error && (
          <p role="alert" className="er-alert">
            {error}
          </p>
        )}
        {mode === "chat" ? (
          <>
            {!c.discussions.length && (
              <Empty title="把问题留在研究上下文里">
                讨论财报、观察点或行业方法。形成修订后，在这里审阅再采用。
              </Empty>
            )}
            {c.discussions.slice(-15).map((d) => (
              <div className="er-exchange" key={d.id}>
                <div className="er-bubble user">{d.question}</div>
                <div className="er-bubble assistant">
                  {d.answer}
                  {d.proposalId && (
                    <Button className="quiet" onClick={() => setMode("review")}>
                      查看对应提案 →
                    </Button>
                  )}
                </div>
                <small>
                  {when(d.at)} · {d.model?.model}
                  {d.stale ? " · 证据已更新，请重新讨论" : ""}
                </small>
              </div>
            ))}
            {busy === "discuss" && (
              <div className="er-thinking">
                <i />
                <i />
                <i /> 正在结合现有研究与 Skill 思考
              </div>
            )}
            <div ref={bottom} />
          </>
        ) : (
          <>
            {pending.map((p) => (
              <Proposal key={p.id} p={p} c={c} call={call} busy={busy} />
            ))}
            {!pending.length && (
              <Empty title="暂无待确认修订">
                已采用和已拒绝的提案仍保存在档案中。
              </Empty>
            )}
            {c.proposals
              .filter((p) => p.status !== "pending_confirmation")
              .slice(-5)
              .reverse()
              .map((p) => (
                <div className="er-proposal-receipt" key={p.id}>
                  <Badge>
                    {
                      {
                        applied: "已采用",
                        rejected: "已拒绝",
                        superseded: "已过期",
                      }[p.status]
                    }
                  </Badge>
                  <span>{concise(p.reason, 65)}</span>
                </div>
              ))}
          </>
        )}
      </div>
      {mode === "chat" && (
        <div className="er-composer">
          <textarea
            aria-label="研究讨论内容"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="讨论这家公司，或调整行业估值方法…"
            rows={3}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                send();
              }
            }}
          />
          <div>
            <small>修改先暂存，确认后生效 · Ctrl + Enter</small>
            <Button
              className="primary"
              disabled={!!busy || !message.trim()}
              icon="arrow"
              onClick={send}
            >
              发送
            </Button>
          </div>
        </div>
      )}
    </Drawer>
  );
}
function Proposal({ p, c, call, busy }) {
  const stale =
    p.baseRevision !== c.revision ||
    (p.baseEvidenceRevision ?? 0) !== (c.evidenceRevision ?? 0);
  async function decide(decision) {
    await call("decide", {
      id: c.id,
      proposalId: p.id,
      digest: p.digest,
      expectedRevision: p.baseRevision,
      decision,
    });
  }
  return (
    <article className="er-proposal">
      <div className="er-section-head">
        <Badge tone="warning">待确认 · 基于 v{p.baseRevision}</Badge>
        <small>{when(p.createdAt)}</small>
      </div>
      <h3>{concise(p.reason, 100)}</h3>
      {p.change.skill && (
        <section className="er-change-block">
          <h4>行业方法</h4>
          <div className="er-before-after">
            <div>
              <small>当前</small>
              <strong>
                {p.before.activeSkill?.definition.name ?? "未启用 Skill"}
              </strong>
              <p>
                {p.before.activeSkill?.definition.instructions ??
                  "尚无行业方法"}
              </p>
            </div>
            <div>
              <small>采用后</small>
              <strong>
                {p.change.skill.action === "disable"
                  ? "停用，暂停情景估值"
                  : (p.change.skill.definition?.name ??
                    c.skills.find((s) => s.id === p.change.skill.id)?.definition
                      .name)}
              </strong>
              <p className="er-prewrap">
                {p.change.skill.definition?.instructions ??
                  (p.change.skill.action === "disable"
                    ? "历史方法与估值记录仍然保留。"
                    : c.skills.find((s) => s.id === p.change.skill.id)
                        ?.definition.instructions)}
              </p>
            </div>
          </div>
        </section>
      )}
      {Object.hasOwn(p.change, "framework") && (
        <section className="er-change-block">
          <h4>估值变化</h4>
          <details className="er-disclosure">
            <summary>查看采用前区间</summary>
            <ValuationChart value={p.before.valuation} compact />
          </details>
          <ValuationChart value={p.afterValuation} />
        </section>
      )}
      {p.change.research && (
        <section className="er-change-block">
          <h4>研究判断</h4>
          <div className="er-before-after">
            <div>
              <small>当前</small>
              <p>{concise(p.before.research?.summary ?? "无", 160)}</p>
            </div>
            <div>
              <small>采用后</small>
              <p>{p.change.research.summary}</p>
            </div>
          </div>
          {[
            ["positives", "支持因素", "positive"],
            ["risks", "风险因素", "negative"],
          ].map(([key, label, tone]) => (
            <div key={key}>
              <Badge tone={tone}>{label}</Badge>
              {p.change.research[key].map((v, i) => (
                <div key={i}>
                  <p>{v.text}</p>
                  <Source ids={v.evidenceIds} company={c} />
                </div>
              ))}
            </div>
          ))}
          {p.change.research.reviews?.map((r) => (
            <p key={r.thesisId + r.period}>
              {r.period} · {r.state} · {r.comment}
            </p>
          ))}
          {p.change.research.events?.length > 0 && (
            <p>
              {p.change.research.events.length} 条新闻影响标签将随此次确认采用。
            </p>
          )}
        </section>
      )}
      {p.change.theses && (
        <section className="er-change-block">
          <h4>观察点变化</h4>
          <div className="er-before-after">
            <div>
              <small>当前</small>
              {p.before.theses.map((t) => (
                <p key={t.id}>{t.text}</p>
              ))}
            </div>
            <div>
              <small>采用后</small>
              {p.change.theses.map((t) => (
                <p key={t.id}>
                  <strong>{t.text}</strong>
                  <br />
                  {t.watchFor}
                </p>
              ))}
            </div>
          </div>
        </section>
      )}
      <details className="er-disclosure">
        <summary>查看完整结构化修订</summary>
        <pre>{JSON.stringify(p.change, null, 2)}</pre>
      </details>
      {stale && <p className="er-alert">研究或证据已变化，请重新生成提案。</p>}
      <div className="er-proposal-actions">
        <Button disabled={!!busy || stale} onClick={() => decide("reject")}>
          拒绝
        </Button>
        <Button
          className="primary"
          disabled={!!busy || stale}
          icon="check"
          onClick={() => decide("apply")}
        >
          确认采用
        </Button>
      </div>
    </article>
  );
}
