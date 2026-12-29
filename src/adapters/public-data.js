import { createHash } from "node:crypto";
import { securityId } from "../core/finance.js";
import { extractPdf } from "./pdf.js";

const hash = (value) =>
  createHash("sha256")
    .update(
      typeof value === "string" || value instanceof Uint8Array
        ? value
        : JSON.stringify(value),
    )
    .digest("hex");
const text = (value) =>
  String(value ?? "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
const number = (v) =>
  v === null || v === undefined || v === "" || v === "-"
    ? null
    : Number.isFinite(Number(v))
      ? Number(v)
      : null;
const date = (v) => String(v ?? "").slice(0, 10);
const ALLOWED = [
  "datacenter.eastmoney.com",
  "datacenter-web.eastmoney.com",
  "emweb.securities.eastmoney.com",
  "qt.gtimg.cn",
  "web.ifzq.gtimg.cn",
  "np-anotice-stock.eastmoney.com",
  "np-cnotice-stock.eastmoney.com",
  "search-api-web.eastmoney.com",
  "finance.eastmoney.com",
  "stock.eastmoney.com",
  "bank.eastmoney.com",
  "fund.eastmoney.com",
  "wap.eastmoney.com",
  "pdf.dfcfw.com",
  "vip.stock.finance.sina.com.cn",
  "finance.sina.com.cn",
];

export class PublicData {
  constructor({
    fetchImpl = fetch,
    now = () => new Date().toISOString(),
  } = {}) {
    this.fetch = fetchImpl;
    this.now = now;
  }
  async request(
    url,
    { encoding = "utf-8", signal, binary = false, maxBytes = 4_000_000 } = {},
  ) {
    const parsed = new URL(url);
    if (
      parsed.protocol !== "https:" ||
      !ALLOWED.includes(parsed.hostname) ||
      parsed.port ||
      parsed.username ||
      parsed.password
    )
      throw new Error("不支持的数据源地址");
    const response = await this.fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0", Accept: "*/*" },
      redirect: "manual",
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(30000)])
        : AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error(`数据源返回 HTTP ${response.status}`);
    const chunks = [];
    let length = 0;
    for await (const chunk of response.body) {
      length += chunk.length;
      if (length > maxBytes) throw new Error("数据源响应超过大小限制");
      chunks.push(chunk);
    }
    return binary
      ? Buffer.concat(chunks)
      : new TextDecoder(encoding).decode(Buffer.concat(chunks));
  }
  async json(url, opts) {
    const raw = await this.request(url, opts);
    return JSON.parse(raw);
  }
  async financials(input, signal) {
    const s = securityId(input);
    const url = new URL(
      "https://datacenter.eastmoney.com/securities/api/data/v1/get",
    );
    url.search = new URLSearchParams({
      reportName: "RPT_F10_FINANCE_MAINFINADATA",
      columns: "ALL",
      filter: `(SECUCODE="${s.id}")`,
      pageNumber: "1",
      pageSize: "80",
      sortTypes: "-1",
      sortColumns: "REPORT_DATE",
      source: "HSF10",
      client: "PC",
    }).toString();
    let data = await this.json(url.href, { signal });
    let rows = data.result?.data;
    let sourceUrl = url.href;
    if (!data.success || !Array.isArray(rows) || !rows.length) {
      sourceUrl = `https://emweb.securities.eastmoney.com/PC_HSF10/NewFinanceAnalysis/ZYZBAjaxNew?type=0&code=${s.exchange}${s.code}`;
      data = await this.json(sourceUrl, { signal });
      rows = data.data;
    }
    if (!Array.isArray(rows) || !rows.length)
      throw new Error("未找到该 A 股公司的财务数据");
    const observedAt = this.now();
    const reports = rows
      .map((row) => normalizeReport(row, sourceUrl, observedAt, s.id))
      .filter(
        (r) =>
          r.period <= observedAt.slice(0, 10) &&
          r.publishedAt <= observedAt.slice(0, 10) &&
          r.updatedAt <= observedAt.slice(0, 10),
      );
    if (!reports.length) throw new Error("没有截至当前时点可用的披露记录");
    return {
      name: rows[0].SECURITY_NAME_ABBR,
      kind: rows[0].ORG_TYPE === "银行" ? "bank" : "general",
      reports,
      sourceUrl,
    };
  }
  async quote(input, signal) {
    const s = securityId(input),
      url = `https://qt.gtimg.cn/q=${s.symbol}`;
    const raw = await this.request(url, { encoding: "gb18030", signal });
    const content = raw.match(/="([^"]*)"/);
    const a = content?.[1].split("~");
    if (!a || a[2] !== s.code || !(number(a[3]) > 0) || !/^\d{14}$/.test(a[30]))
      throw new Error("行情缺失或证券身份不匹配");
    const t = a[30];
    return {
      name: a[1],
      price: number(a[3]),
      previousClose: number(a[4]),
      peTtm: number(a[39]),
      pbSource: number(a[46]),
      asOf: `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}T${t.slice(8, 10)}:${t.slice(10, 12)}:${t.slice(12, 14)}+08:00`,
      observedAt: this.now(),
      url,
      source: "腾讯行情",
      currency: "CNY",
    };
  }
  async candles(input, signal) {
    const s = securityId(input);
    const url = `https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param=${s.symbol},day,,,800,`;
    const payload = await this.json(url, { signal });
    const raw = payload.data?.[s.symbol]?.day;
    if (payload.code !== 0 || !Array.isArray(raw) || !raw.length)
      throw new Error("该标的暂无可用的不复权日 K");
    const observedAt = this.now();
    const today = new Date(Date.parse(observedAt) + 8 * 3600000)
      .toISOString()
      .slice(0, 10);
    const bars = new Map();
    for (const row of raw) {
      if (!Array.isArray(row)) throw new Error("日 K 行格式异常");
      const day = row[0],
        [open, close, high, low, volume] = row.slice(1, 6).map(number);
      if (
        typeof day !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
        day > today ||
        ![open, close, high, low].every((v) => v > 0) ||
        low > Math.min(open, close) ||
        high < Math.max(open, close) ||
        volume == null ||
        volume < 0
      )
        throw new Error("日 K 日期、价格或成交量异常");
      bars.set(day, { date: day, open, close, high, low, volume });
    }
    return {
      source: "腾讯行情",
      url,
      observedAt,
      adjustment: "不复权",
      volumeUnit: "手",
      bars: [...bars.values()]
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-800),
    };
  }
  async history(input, signal) {
    const s = securityId(input);
    const results = [];
    let complete = false;
    const observedAt = this.now();
    const from = new Date(observedAt);
    from.setUTCFullYear(from.getUTCFullYear() - 5);
    const fromDate = from.toISOString().slice(0, 10);
    for (let page = 1; page <= 4; page++) {
      const url = new URL(
        "https://datacenter-web.eastmoney.com/api/data/v1/get",
      );
      url.search = new URLSearchParams({
        reportName: "RPT_VALUEANALYSIS_DET",
        columns: "ALL",
        filter: `(SECUCODE="${s.id}")`,
        sortColumns: "TRADE_DATE",
        sortTypes: "-1",
        pageSize: "500",
        pageNumber: String(page),
      }).toString();
      const data = await this.json(url.href, { signal });
      if (!data.success || !Array.isArray(data.result?.data))
        throw new Error("历史估值数据不可用");
      for (const row of data.result.data) {
        if (row.SECUCODE !== s.id) throw new Error("历史估值证券身份不匹配");
        if (date(row.TRADE_DATE) >= fromDate)
          results.push({
            date: date(row.TRADE_DATE),
            pe: number(row.PE_TTM),
            pb: number(row.PB_MRQ),
            close: number(row.CLOSE_PRICE),
          });
      }
      if (
        data.result.data.length === 0 ||
        date(data.result.data.at(-1).TRADE_DATE) < fromDate ||
        page >= data.result.pages
      ) {
        complete = true;
        break;
      }
    }
    return {
      observations: [...new Map(results.map((r) => [r.date, r])).values()].sort(
        (a, b) => a.date.localeCompare(b.date),
      ),
      fromDate,
      complete,
      observedAt,
      source: "东方财富历史 PE_TTM / PB_MRQ（日频）",
      url: `https://data.eastmoney.com/gzfx/detail/${s.code}.html`,
      method:
        "供应商历史 TTM PE；不以当前利润回填历史。供应商历史重述政策未独立核验。",
    };
  }
  async announcements(input, signal) {
    const s = securityId(input);
    const list = [];
    let truncated = true;
    for (let page = 1; page <= 4; page++) {
      const url = `https://np-anotice-stock.eastmoney.com/api/security/ann?sr=-1&page_size=100&page_index=${page}&ann_type=A&client_source=web&stock_list=${s.code}`;
      const result = await this.json(url, { signal });
      if (!Array.isArray(result.data?.list)) throw new Error("公告索引不可用");
      for (const item of result.data.list) {
        if (!item.codes?.some((c) => c.stock_code === s.code)) continue;
        list.push({
          id: `ann-${item.art_code}`,
          externalId: item.art_code,
          title: text(item.title),
          publishedAt: date(item.notice_date),
          url: `https://data.eastmoney.com/notices/detail/${s.code}/${item.art_code}.html`,
          source: "公司公告（东方财富转载原披露）",
          kind: "announcement",
          observedAt: this.now(),
        });
      }
      if (result.data.list.length < 100) {
        truncated = false;
        break;
      }
      // Enough coverage for latest report discovery; history availability is explicitly recorded.
      if (
        list.filter(
          (x) =>
            /\d{4}年?(?:年度|半年度|第一季度|第三季度)报告/.test(x.title) &&
            !/摘要|英文|H股|审计|更正|取消/.test(x.title),
        ).length >= 6
      )
        break;
    }
    return { items: list, truncated };
  }
  async announcementBody(item, signal) {
    if (!/^AN\d+$/.test(item.externalId)) throw new Error("公告标识无效");
    const url = `https://np-cnotice-stock.eastmoney.com/api/content/ann?art_code=${item.externalId}&client_source=web&page_index=1`;
    const result = await this.json(url, { signal });
    const d = result.data;
    if (!d || d.art_code !== item.externalId)
      throw new Error("公告正文身份不匹配");
    const documentUrl =
      typeof d.attach_url === "string" &&
      d.attach_url.startsWith("https://pdf.dfcfw.com/")
        ? d.attach_url
        : null;
    if (documentUrl) {
      const bytes = await this.request(documentUrl, {
        signal,
        binary: true,
        maxBytes: 60_000_000,
      });
      if (bytes.subarray(0, 5).toString() !== "%PDF-")
        throw new Error("报告附件不是 PDF");
      const parsed = await extractPdf(bytes, signal);
      return {
        ...item,
        ...parsed,
        ok: undefined,
        contentHash: hash(parsed.body),
        pdfHash: hash(bytes),
        documentUrl,
        bodyStatus: "retrieved",
        bodyScope: `PDF 文本已提取 ${parsed.extractedPages}/${parsed.pageCount} 页；模型使用带页码的关键段落，不代表逐字人工审计`,
        bodyUrl: documentUrl,
      };
    }
    const body = text(d.notice_content).slice(0, 40000);
    if (body.length < 40) throw new Error("公告正文不足，不能据此生成解读");
    return {
      ...item,
      body,
      excerpts: body,
      contentHash: hash(body),
      documentUrl: item.url,
      bodyStatus: "retrieved",
      bodyScope: "正文接口第 1 页，最多 40000 字；无 PDF 附件",
      bodyUrl: url,
    };
  }
  async news(company, signal) {
    let reason;
    try {
      const result = await this.eastmoneyNews(company, signal);
      if (result.items.some((e) => e.bodyStatus === "retrieved")) return result;
      reason = "东方财富没有可读取的相关正文";
    } catch (error) {
      reason = String(error.message);
    }
    const result = await this.sinaNews(company, signal);
    return { ...result, fallbackReason: reason };
  }
  async sinaNews(company, signal) {
    const s = securityId(company.id ?? company.code);
    const sourceUrl = `https://vip.stock.finance.sina.com.cn/corp/view/vCB_AllNewsStock.php?symbol=${s.symbol}`;
    const html = await this.request(sourceUrl, { encoding: "gb18030", signal });
    if (!html.includes(`(${s.code})`))
      throw new Error("新浪公司新闻身份校验失败");
    const list = html.match(/<div class="datelist">([\s\S]*?)<\/ul>/)?.[1];
    if (!list) throw new Error("新浪公司新闻列表结构已变化");
    const matches = [
      ...list.matchAll(
        /(\d{4}-\d{2}-\d{2})&nbsp;(\d{2}:\d{2})[\s\S]*?<a[^>]+href=['"]([^'"]+)['"][^>]*>([\s\S]*?)<\/a>/g,
      ),
    ].slice(0, 30);
    const items = [];
    const sorted = matches.sort(
      (a, b) =>
        Number(text(b[4]).includes(company.name)) -
        Number(text(a[4]).includes(company.name)),
    );
    for (const [i, m] of sorted.entries()) {
      const url = new URL(m[3]);
      if (url.hostname !== "finance.sina.com.cn") continue;
      url.protocol = "https:";
      const title = text(m[4]),
        event = {
          id: `news-sina-${hash(url.href).slice(0, 24)}`,
          title,
          publishedAt: `${m[1]}T${m[2]}:00+08:00`,
          url: url.href,
          source: "新浪财经公司新闻",
          kind: "news",
          observedAt: this.now(),
          snippet: "公司新闻索引，正文待读取",
          bodyStatus: "discovery-only",
          body: "",
          contentHash: hash(title.replace(/[\s，。！：:]/g, "")),
        };
      if (i < 10)
        try {
          const article = await this.request(url.href, { signal });
          const start = article.search(
            /<div[^>]+id=["'](?:artibody|article)["']/i,
          );
          if (start < 0) throw new Error("正文节点未找到");
          const section = article
            .slice(start, start + 100000)
            .split(
              /<!--\s*正文\s*(?:end|结束)|<p[^>]+class=["']article-editor|<div[^>]+class=["']article-notice/i,
            )[0];
          const paragraphs = [
            ...section.matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/gi),
          ]
            .map((p) => text(p[1]))
            .filter(Boolean);
          const body = paragraphs.join("\n").slice(0, 16000);
          if (body.length < 80) throw new Error("正文不足");
          if (
            !`${title} ${body}`.includes(company.name) &&
            !body.includes(company.code)
          )
            continue;
          Object.assign(event, {
            body,
            bodyStatus: "retrieved",
            bodyScope: "正文段落，最多 16000 字",
            contentHash: hash(body),
          });
        } catch (error) {
          event.fetchError = String(error.message).slice(0, 160);
        }
      items.push(event);
    }
    return { items, truncated: true, sourceUrl };
  }
  async eastmoneyNews(company, signal) {
    const query = {
      uid: "",
      keyword: company.name,
      type: ["cmsArticleWebOld"],
      client: "web",
      clientType: "web",
      clientVersion: "curr",
      param: {
        cmsArticleWebOld: {
          searchScope: "default",
          sort: "default",
          pageIndex: 1,
          pageSize: 30,
          preTag: "<em>",
          postTag: "</em>",
        },
      },
    };
    const url = `https://search-api-web.eastmoney.com/search/jsonp?cb=jQuery&param=${encodeURIComponent(JSON.stringify(query))}`;
    const raw = await this.request(url, { signal });
    const data = JSON.parse(
      raw.replace(/^jQuery[\d_]*\(/, "").replace(/\);?\s*$/, ""),
    );
    if (data.code !== 0 || !Array.isArray(data.result?.cmsArticleWebOld))
      throw new Error("新闻索引不可用");
    const items = [];
    for (const row of data.result.cmsArticleWebOld) {
      const title = text(row.title),
        snippet = text(row.content);
      if (
        !`${title} ${snippet}`.includes(company.name) &&
        !`${title} ${snippet}`.includes(company.code)
      )
        continue;
      let link;
      try {
        link = new URL(row.url);
        link.protocol = "https:";
        if (!ALLOWED.includes(link.hostname)) continue;
      } catch {
        continue;
      }
      const event = {
        id: `news-${row.code}`,
        title,
        publishedAt: String(row.date).replace(" ", "T") + "+08:00",
        url: link.href,
        source: text(row.mediaName) || "东方财富新闻",
        kind: "news",
        observedAt: this.now(),
        snippet,
        bodyStatus: "discovery-only",
        body: "",
        contentHash: hash(title.replace(/[\s，。！：:]/g, "")),
      };
      // Fetch a bounded selection of original article bodies; snippets never become confirmed facts.
      if (items.length < 6)
        try {
          const html = await this.request(link.href, { signal });
          const bodyHtml =
            html.match(
              /<div[^>]+id=["']ContentBody["'][^>]*>([\s\S]*?)(?:<div[^>]+class=["'](?:em_media|barmid|Body))/i,
            )?.[1] ??
            html.match(
              /<div[^>]+id=["']ContentBody["'][^>]*>([\s\S]*?)<\/div>/i,
            )?.[1];
          const body = text(bodyHtml);
          if (body.length >= 80) {
            event.body = body.slice(0, 12000);
            event.bodyStatus = "retrieved";
            event.contentHash = hash(body);
          }
        } catch (error) {
          event.fetchError = String(error.message).slice(0, 160);
        }
      items.push(event);
    }
    return { items, truncated: data.hitsTotal > items.length, sourceUrl: url };
  }
}
export function normalizeReport(row, url, observedAt, expectedId) {
  if (
    row.SECUCODE !== expectedId ||
    !/^[12]\d{3}-(03-31|06-30|09-30|12-31)/.test(row.REPORT_DATE) ||
    row.CURRENCY !== "CNY"
  )
    throw new Error("财报证券、期间或币种校验失败");
  const metrics = {
    revenue: number(row.TOTALOPERATEREVE),
    profit: number(row.PARENTNETPROFIT),
    adjustedProfit: number(row.KCFJCXSYJLR),
    eps: number(row.EPSJB),
    bps: number(row.BPS),
    roe: number(row.ROEJQ),
    revenueGrowth: number(row.TOTALOPERATEREVETZ),
    profitGrowth: number(row.PARENTNETPROFITTZ),
    npl: number(row.NONPERLOAN),
    netInterestMargin: number(row.NET_INTEREST_MARGIN),
    provisionCoverage: number(row.BLDKBBL),
    capitalAdequacy: number(row.HXYJBCZL),
    cashConversion: number(row.NCO_NETPROFIT),
    operatingCashFlow: null,
  };
  const body = {
    period: date(row.REPORT_DATE),
    publishedAt: date(row.NOTICE_DATE),
    updatedAt: date(row.UPDATE_DATE),
    metrics,
  };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(body.publishedAt))
    throw new Error("财报披露日期缺失");
  return {
    ...body,
    id: `report-${hash({ id: expectedId, ...body }).slice(0, 24)}`,
    observedAt,
    reportType: row.REPORT_TYPE,
    source: "东方财富 F10 结构化财务数据",
    url,
    currency: "CNY",
    scope:
      "合并；利润为归母；流量为年初累计，资产与 BPS 为期末值，ROE 为累计加权平均",
    units: "金额：人民币元；EPS/BPS：元；增速、ROE、不良率、息差：百分比",
  };
}
