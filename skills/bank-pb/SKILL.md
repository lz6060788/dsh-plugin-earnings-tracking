---
name: 银行 · 可持续 ROE 与 PB
industry: 银行
version: 1.0.0
model: PB
---
以可持续 ROE、股权成本、资本约束解释 PB；观察净息差、不良生成、拨备、信用成本与分红。年化 ROE 与累计 ROE 分开。新闻只有形成可核验证据并改变假设时才建议修订。下列倍数是待审阅的起点，不能当作行业合理倍数定论。
方法参考：https://pages.stern.nyu.edu/~adamodar/New_Home_Page/papers.html

```valuation
{
  "model": "PB",
  "basis": "最新归母每股净资产",
  "horizonMonths": 12,
  "assumptions": "银行 PB 情景为研究起点，需结合可持续 ROE、净息差、资产质量与资本约束调整；不是目标价承诺。",
  "scenarios": [
    {
      "name": "悲观",
      "low": 0.55,
      "mid": 0.7,
      "high": 0.85
    },
    {
      "name": "合理",
      "low": 0.85,
      "mid": 1,
      "high": 1.15
    },
    {
      "name": "乐观",
      "low": 1.15,
      "mid": 1.35,
      "high": 1.55
    }
  ]
}
```

