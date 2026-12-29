// Bars arrive in trading-date order. Week boundaries use Monday in the exchange calendar.
function periodKey(date, period) {
  if (period === "month") return date.slice(0, 7);
  const day = new Date(date + "T00:00:00Z");
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  return day.toISOString().slice(0, 10);
}

export function periodBars(daily, period) {
  if (period === "day") return daily;
  const result = [];
  let previousKey;
  for (const bar of daily) {
    const key = periodKey(bar.date, period);
    if (key !== previousKey) {
      result.push({ ...bar, from: bar.date });
      previousKey = key;
    } else {
      const current = result.at(-1);
      current.date = bar.date;
      current.close = bar.close;
      current.high = Math.max(current.high, bar.high);
      current.low = Math.min(current.low, bar.low);
      current.volume += bar.volume;
    }
  }
  return result;
}

export function movingAverage(bars, periods) {
  let total = 0;
  return bars.map((bar, i) => {
    total += bar.close;
    if (i >= periods) total -= bars[i - periods].close;
    return i + 1 >= periods ? Number((total / periods).toFixed(3)) : null;
  });
}
