---
name: 盈利企业 · 盈利质量与 PE
industry: 通用盈利企业
version: 1.0.0
model: PE
---
先判断盈利可持续性，综合收入增长、利润率、现金流与竞争格局。周期行业不要机械采用峰值利润，亏损企业停用 PE。倍数须逐公司论证，下列情景仅为待审阅起点。
方法参考：https://pages.stern.nyu.edu/~adamodar/New_Home_Page/Inv2ed.htm

```valuation
{
  "model": "PE",
  "basis": "行情价格 / 来源 TTM PE 推导每股盈利",
  "horizonMonths": 12,
  "assumptions": "通用盈利企业 PE 情景为研究起点，需按行业、增长、现金流和周期位置调整；亏损或周期异常时停用。",
  "scenarios": [
    {
      "name": "悲观",
      "low": 8,
      "mid": 10,
      "high": 12
    },
    {
      "name": "合理",
      "low": 12,
      "mid": 16,
      "high": 20
    },
    {
      "name": "乐观",
      "low": 20,
      "mid": 25,
      "high": 30
    }
  ]
}
```

