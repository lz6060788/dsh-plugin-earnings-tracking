import React, { useState, useEffect } from "react";
import { Button, Badge, Icon, Empty } from "./components.jsx";
import { download } from "./views.jsx";
export function SkillsView({ c, invoke, call, busy, onReview, onDiscuss }) {
  const [templates, setTemplates] = useState([]),
    [markdown, setMarkdown] = useState(""),
    [error, setError] = useState(""),
    [query, setQuery] = useState("");
  useEffect(() => {
    invoke("skillTemplates")
      .then(setTemplates)
      .catch((e) => setError(e.message));
  }, []);
  async function importText(text) {
    const result = await call("importSkill", {
      id: c.id,
      markdown: text,
      expectedRevision: c.revision,
    });
    if (result) onReview();
  }
  return (
    <>
      <div className="er-page-heading">
        <div>
          <h2>行业估值 Skill</h2>
          <p>把方法保存下来，在每次研究中持续使用和修订。</p>
        </div>
        <Button
          icon="chat"
          onClick={() =>
            onDiscuss(
              "我想调整当前行业估值 Skill，请先讨论适用性与需要修改的假设。",
            )
          }
        >
          讨论方法
        </Button>
      </div>
      {error && <div className="er-alert">{error}</div>}
      <section className="er-card er-active-skill">
        <div className="er-section-head">
          <Icon name="skill" size={25} />
          <Badge tone={c.activeSkill ? "brand" : ""}>
            {c.activeSkill ? "当前启用" : "未启用"}
          </Badge>
        </div>
        {c.activeSkill ? (
          <>
            <h3>{c.activeSkill.definition.name}</h3>
            <p>
              {c.activeSkill.definition.industry} ·{" "}
              {c.activeSkill.definition.model} · v
              {c.activeSkill.definition.version}
            </p>
            <details className="er-disclosure">
              <summary>查看方法说明</summary>
              <p className="er-prewrap">
                {c.activeSkill.definition.instructions}
              </p>
            </details>
            <div className="er-toolbar">
              <Button
                disabled={!!busy}
                onClick={async () => {
                  const r = await call("setSkill", {
                    id: c.id,
                    skillId: c.activeSkillId,
                    enabled: false,
                    expectedRevision: c.revision,
                  });
                  if (r) onReview();
                }}
              >
                停用此 Skill
              </Button>
              <Button
                onClick={() =>
                  download("SKILL.md", asMarkdown(c.activeSkill.definition))
                }
              >
                导出 SKILL.md
              </Button>
            </div>
          </>
        ) : (
          <>
            <h3>选择适合这家公司的研究方法</h3>
            <p>导入行业 Skill 后先审阅方法和情景，再确认启用。</p>
          </>
        )}
      </section>
      <div className="er-section-head">
        <h3>行业起始模板</h3>
        <span className="er-subtle">导入后可通过对话调整</span>
      </div>
      <input
        aria-label="搜索行业方法"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="搜索行业、方法或模型"
      />
      <div className="er-skill-grid">
        {templates
          .filter((t) =>
            (t.industry + t.name + t.model)
              .toLowerCase()
              .includes(query.trim().toLowerCase()),
          )
          .map((t) => (
            <section className="er-card" key={t.name}>
              <Badge tone="brand">{t.model}</Badge>
              <h3>{t.name}</h3>
              <p>{t.instructions.split("\n")[0]}</p>
              <details className="er-disclosure">
                <summary>输入、复核与来源</summary>
                {t.instructions
                  .split("\n")
                  .slice(1)
                  .map((line) =>
                    line.startsWith("方法参考：https://") ? (
                      <a
                        key={line}
                        href={line.slice(5)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        方法参考 ↗
                      </a>
                    ) : (
                      <p key={line}>{line}</p>
                    ),
                  )}
                <p>
                  {t.framework
                    ? "含待审阅的起始情景。"
                    : ["DCF", "rNPV", "SOTP"].includes(t.model)
                      ? "研究模板，需逐项建模；面板仅保存方法与判断。"
                      : "可在讨论中补入公司基准和情景，再确认生成区间。"}
                </p>
              </details>
              <Button
                disabled={!!busy}
                icon="plus"
                onClick={() => importText(t.markdown)}
              >
                导入并审阅
              </Button>
            </section>
          ))}
      </div>
      <section className="er-card">
        <div className="er-section-head">
          <h3>导入自己的 Skill</h3>
          <label className="er-file-button">
            <Icon name="plus" />
            选择 SKILL.md
            <input
              type="file"
              accept=".md,.markdown,text/markdown,text/plain"
              aria-label="导入 Skill 文件"
              disabled={!!busy}
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                if (f.size > 96000) {
                  setError("文件过大，请选择 24 KB 字符以内的 Skill。");
                  return;
                }
                setMarkdown(await f.text());
                e.target.value = "";
              }}
            />
          </label>
        </div>
        <textarea
          aria-label="Skill Markdown"
          rows={7}
          value={markdown}
          onChange={(e) => setMarkdown(e.target.value)}
          placeholder={
            "---\nname: 我的行业研究方法\nindustry: 银行\nversion: 1.0.0\nmodel: PB\n---\n描述适用范围、关键指标、假设和反向证据。"
          }
        />
        <div className="er-section-head">
          <small>
            只读取研究方法，不执行脚本。可选 valuation JSON 指定情景倍数。
          </small>
          <Button
            className="primary"
            disabled={!!busy || !markdown.trim()}
            onClick={() => importText(markdown)}
          >
            生成导入提案
          </Button>
        </div>
      </section>
      {!!c.skills.length && (
        <section className="er-card">
          <h3>已保存版本</h3>
          {[...c.skills].reverse().map((s) => (
            <div className="er-skill-row" key={s.id}>
              <div>
                <strong>{s.definition.name}</strong>
                <small>
                  v{s.definition.version} · {s.definition.industry}
                </small>
              </div>
              <Badge>{s.status === "active" ? "使用中" : "已停用"}</Badge>
              {s.status !== "active" && (
                <Button
                  disabled={!!busy}
                  onClick={async () => {
                    const r = await call("setSkill", {
                      id: c.id,
                      skillId: s.id,
                      enabled: true,
                      expectedRevision: c.revision,
                    });
                    if (r) onReview();
                  }}
                >
                  重新启用
                </Button>
              )}
            </div>
          ))}
        </section>
      )}
    </>
  );
}
function asMarkdown(d) {
  return `---\nname: ${d.name}\nindustry: ${d.industry}\nversion: ${d.version}\nmodel: ${d.model}\n---\n${d.instructions}\n${d.framework ? "\n```valuation\n" + JSON.stringify(d.framework, null, 2) + "\n```" : ""}`;
}
