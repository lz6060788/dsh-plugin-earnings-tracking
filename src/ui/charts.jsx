import React, { useEffect, useRef, useState } from "react";
import { init, use } from "echarts/core";
import { BarChart, LineChart, CandlestickChart } from "echarts/charts";
import {
  GridComponent,
  TooltipComponent,
  DataZoomComponent,
  LegendComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import { movingAverage, periodBars } from "../core/candles.js";
import { Empty, fmt, when, Button } from "./components.jsx";

use([
  CanvasRenderer,
  GridComponent,
  TooltipComponent,
  DataZoomComponent,
  LegendComponent,
  BarChart,
  LineChart,
  CandlestickChart,
]);
const tooltip = {
  trigger: "axis",
  triggerOn: "mousemove|click",
  confine: true,
  transitionDuration: 0,
  axisPointer: { type: "cross" },
  textStyle: { fontSize: 12 },
};
const axisLabel = { color: "#687489", fontSize: 11, hideOverlap: true };
const yAxis = {
  type: "value",
  axisLabel,
  splitLine: { lineStyle: { color: "#ecedf3" } },
};

function Chart({ option, title, length, height = 228 }) {
  const element = useRef(null),
    chart = useRef(null),
    cursor = useRef(null);
  useEffect(() => {
    const instance = init(element.current);
    chart.current = instance;
    const observer = new ResizeObserver(() => instance.resize());
    observer.observe(element.current);
    return () => {
      observer.disconnect();
      instance.dispose();
      chart.current = null;
    };
  }, []);
  useEffect(() => {
    const instance = chart.current;
    // A background archive refresh should preserve the range the reader zoomed into.
    const zoom = instance.getOption()?.dataZoom?.[0];
    const dataZoom =
      zoom && option.dataZoom
        ? option.dataZoom.map((z) => ({
            ...z,
            start: zoom.start,
            end: zoom.end,
          }))
        : option.dataZoom;
    instance.setOption(
      { animation: false, ...option, ...(dataZoom && { dataZoom }) },
      { notMerge: true },
    );
  }, [option]);
  const onKey = (e) => {
    if (e.key === "Escape") {
      chart.current.dispatchAction({ type: "hideTip" });
      return;
    }
    if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    cursor.current = Math.min(
      length - 1,
      Math.max(
        0,
        (cursor.current ?? length - 1) + (e.key === "ArrowRight" ? 1 : -1),
      ),
    );
    chart.current.dispatchAction({
      type: "showTip",
      seriesIndex: 0,
      dataIndex: cursor.current,
    });
  };
  return (
    <div
      ref={element}
      className="er-interactive-chart"
      style={{ height }}
      tabIndex={0}
      role="group"
      aria-label={title + "，悬停、点击或用方向键查看数值"}
      onKeyDown={onKey}
    />
  );
}

export function TrendChart({
  rows,
  field,
  title,
  unit = "",
  color = "#5364ce",
  bar = false,
  scale = 1,
}) {
  const values = rows.map((row) =>
    Number.isFinite(row[field]) ? row[field] / scale : null,
  );
  if (!values.some(Number.isFinite))
    return <Empty title={title + "暂无有效数据"} />;
  const option = {
    grid: { left: 8, right: 16, top: 30, bottom: 12, containLabel: true },
    tooltip: {
      ...tooltip,
      valueFormatter: (v) =>
        Number.isFinite(v) ? fmt(v) + " " + unit : "未披露",
    },
    xAxis: {
      type: "category",
      data: rows.map((r) => r.period ?? r.date),
      axisLabel,
      boundaryGap: bar,
    },
    yAxis: { ...yAxis, name: unit, scale: !bar, nameTextStyle: axisLabel },
    series: [
      {
        name: title,
        type: bar ? "bar" : "line",
        data: values,
        itemStyle: { color },
        barMaxWidth: 30,
        showSymbol: values.length <= 25,
        connectNulls: false,
      },
    ],
  };
  return (
    <div>
      <div className="er-chart-readout">
        <strong>{title}</strong>
      </div>
      <Chart title={title} length={rows.length} option={option} />
    </div>
  );
}

const windows = [5, 10, 20];
const palette = ["#be8531", "#596dc6", "#9570ac"];
const rise = "#c8554a",
  fall = "#268172";
function candleOption(bars) {
  const dates = bars.map((b) => b.date),
    averages = windows.map((w) => movingAverage(bars, w));
  const zoom = {
    xAxisIndex: [0, 1],
    start: Math.max(0, (1 - 70 / bars.length) * 100),
    end: 100,
  };
  const categories = {
    type: "category",
    data: dates,
    axisLabel,
    boundaryGap: true,
    axisTick: { show: false },
  };
  function readout(items) {
    const i = items[0]?.dataIndex;
    if (!bars[i]) return "";
    const b = bars[i],
      box = document.createElement("div");
    box.className = "er-candle-tip";
    box.textContent = [
      b.from && b.from !== b.date ? b.from + " 至 " + b.date : b.date,
      "开 " + fmt(b.open) + "    收 " + fmt(b.close),
      "高 " + fmt(b.high) + "    低 " + fmt(b.low),
      "成交量 " + fmt(b.volume) + " 手",
      ...windows.map((w, k) => "MA" + w + "  " + fmt(averages[k][i])),
    ].join("\n");
    return box;
  }
  return {
    tooltip: { ...tooltip, formatter: readout },
    axisPointer: { link: [{ xAxisIndex: "all" }] },
    legend: {
      data: windows.map((w) => "MA" + w),
      top: 0,
      textStyle: axisLabel,
    },
    grid: [
      { top: 40, bottom: 150, left: 62, right: 16 },
      { height: 60, bottom: 64, left: 62, right: 16 },
    ],
    xAxis: [
      { ...categories, axisLabel: { show: false } },
      { ...categories, gridIndex: 1 },
    ],
    yAxis: [
      { ...yAxis, scale: true },
      {
        ...yAxis,
        gridIndex: 1,
        splitNumber: 2,
        axisLabel: { ...axisLabel, formatter: (v) => fmt(v / 1e4, 1) + "万" },
      },
    ],
    dataZoom: [
      { ...zoom, type: "inside" },
      { ...zoom, type: "slider", height: 20, bottom: 10 },
    ],
    series: [
      {
        name: "K线",
        type: "candlestick",
        data: bars.map((b) => [b.open, b.close, b.low, b.high]),
        itemStyle: {
          color: rise,
          color0: fall,
          borderColor: rise,
          borderColor0: fall,
        },
      },
      ...windows.map((w, k) => ({
        name: "MA" + w,
        type: "line",
        showSymbol: false,
        data: averages[k],
        itemStyle: { color: palette[k] },
        lineStyle: { width: 1.4 },
      })),
      {
        name: "成交量",
        type: "bar",
        xAxisIndex: 1,
        yAxisIndex: 1,
        data: bars.map((b) => ({
          value: b.volume,
          itemStyle: { color: b.close >= b.open ? rise : fall },
        })),
      },
    ],
  };
}

export function PriceChart({ c, refresh, busy }) {
  const [period, setPeriod] = useState("day");
  const history = c.candles,
    bars = periodBars(history?.bars ?? [], period);
  const error = c.health?.candles?.error;
  return (
    <section className="er-card">
      <div className="er-section-head">
        <h2>价格与成交量</h2>
        <div className="er-segment">
          {[
            ["day", "日 K"],
            ["week", "周 K"],
            ["month", "月 K"],
          ].map(([id, label]) => (
            <button
              key={id}
              aria-pressed={period === id}
              onClick={() => setPeriod(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {error && <p className="er-alert">最近更新失败 · {error}</p>}
      {bars.length ? (
        <>
          <Chart
            key={period}
            option={candleOption(bars)}
            title="价格与成交量"
            length={bars.length}
            height={435}
          />
          <p className="er-hint">
            {history.source} · {history.adjustment} · 成交量（手） · 覆盖{" "}
            {history.bars[0].date} 至 {bars.at(-1).date}
            。均线按所选周期计算。周、月线仅汇总覆盖内的交易日，首尾周期可能不完整。
          </p>
        </>
      ) : (
        <Empty title="尚无 K 线数据">
          更新行情后即可查看该公司的价格与成交量。
        </Empty>
      )}
      <div className="er-section-head">
        <small>{history && "获取于 " + when(history.observedAt)}</small>
        <Button icon="refresh" onClick={refresh} disabled={!!busy}>
          更新行情
        </Button>
      </div>
    </section>
  );
}
