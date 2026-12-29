// Sector applications are our research templates. References explain the underlying methods.
const book = "https://pages.stern.nyu.edu/~adamodar/New_Home_Page/Inv2ed.htm";
const cyclical =
  "https://pages.stern.nyu.edu/~adamodar/New_Home_Page/littlebook/commoditycompanies.htm";
const growth =
  "https://pages.stern.nyu.edu/~adamodar/pdfiles/papers/younggrowth09.pdf";
const insurance =
  "https://cfoforum.eu/mediaitem/3b8d66a9-7752-497e-8f71-2d0804ae9e73/CFO-Forum_MCEV_Principles_and_Guidance_April_2016.pdf";
const rnpv = "https://pmc.ncbi.nlm.nih.gov/articles/PMC12985023/";

export const industryLibrary = [
  {
    slug: "insurance-ev",
    industry: "寿险",
    model: "P/EV",
    name: "寿险 · 内含价值",
    lead: "适用于披露内含价值的寿险业务。先统一归属股东和每股口径，再比较 P/EV。",
    inputs:
      "取年报内含价值与对应股数，复核有效业务价值、投资回报和贴现假设。EV 在这里指内含价值。",
    review:
      "观察新业务价值、退保和利率敏感性；综合保险集团需要拆分财险与资管。",
    source: insurance,
  },
  {
    slug: "broker-pb",
    industry: "证券",
    model: "PB",
    name: "证券 · 穿越周期的 ROE",
    lead: "以净资产和可持续 ROE 校准 PB，把经纪、投行和资本交易收益分开。",
    inputs:
      "用归母每股净资产作为起点，比较相似杠杆、资本约束下的 ROE 和业务结构。",
    review: "复核成交额、自营收益与减值；单季市场上涨带来的盈利需要单列。",
    source: book,
  },
  {
    slug: "resources-cycle",
    industry: "煤炭、有色、钢铁、基础化工",
    model: "正常化PE",
    name: "资源与材料 · 中周期盈利",
    lead: "用中周期产品价格、产量和单位成本重建每股盈利，再讨论正常化 PE。",
    inputs:
      "按产品列正常价格、销量、开采成本或价差，扣税、利息及少数股东损益后除以股数。",
    review:
      "比较价格下行、成本抬升和储量消耗；若跨周期盈利仍为负，改做资产或现金流研究。",
    source: cyclical,
  },
  {
    slug: "property-nav",
    industry: "房地产、持有型物业",
    model: "P/NAV",
    name: "地产 · 重估净资产",
    lead: "对持有型物业用租金和资本化率估值；开发项目按权益比例折算预期回款和剩余支出。",
    inputs:
      "汇总资产价值，扣净债务、税费及少数股东权益后除以股数，核查与账面净资产的差异。",
    review:
      "复核去化、租金、空置率及融资成本；开发企业需逐项目检查完工资金缺口。",
    source: "https://www.epra.com/finance/guidelines",
  },
  {
    slug: "consumer-pe",
    industry: "食品饮料、家电、日用品",
    model: "PE",
    name: "品牌消费 · 盈利兑现",
    lead: "适用于盈利稳定的品牌企业。比较毛利、增长和资本回报相近的公司，再设定 PE。",
    inputs:
      "使用行情 TTM PE 对应的每股盈利，以同店或终端销量、渠道库存和自由现金流交叉检查。",
    review:
      "复核提价后的销量、促销折扣和经销商回款；渠道补库需与终端增长区别。",
    source: book,
  },
  {
    slug: "manufacturing-cycle",
    industry: "机械、汽车、电力设备",
    model: "正常化PE",
    name: "先进制造 · 产能与订单",
    lead: "将可交付订单、合理产能利用率和正常毛利率还原为中周期盈利。",
    inputs:
      "从产销量、单位毛利及费用推导正常化 EPS，检查营运资本、扩产投入及稀释。",
    review: "追踪订单转收入、库存、应收款及价格竞争，验证增长所需的再投资。",
    source: cyclical,
  },
  {
    slug: "chip-cycle",
    industry: "半导体、电子元器件",
    model: "EV/EBITDA",
    name: "芯片制造 · 产能利用率",
    lead: "对有正 EBITDA 的重资产厂商比较 EV/EBITDA，并用维持性资本开支校验。",
    inputs:
      "取同一期间 EBITDA、净债务和其他非普通股索偿；分别换算到每股再从企业价值转回股权。",
    review:
      "复核晶圆价格、库存天数、产能利用率和补贴。设备折旧与更新支出差异大时降低倍数权重。",
    source: book,
  },
  {
    slug: "software-sales",
    industry: "软件、订阅服务",
    model: "EV/Sales",
    name: "软件 · 收入质量与利润率",
    lead: "对盈利尚未稳定但已有可核验收入的公司，用 EV/Sales 比较增长和长期利润率。",
    inputs:
      "取可比口径收入和股数、净债务等索偿，检查续费、递延收入、获客成本与最终利润率。",
    review:
      "检验留存、研发资本化和现金消耗；收入缺乏可重复性时重新选择可比组。",
    source: growth,
  },
  {
    slug: "utilities-dcf",
    industry: "电力、公用事业、收费公路",
    model: "DCF",
    name: "公用事业 · 项目现金流",
    lead: "按电价或费率、利用小时和特许经营期限预测自由现金流。",
    inputs:
      "以 EBIT 税后利润加折旧、减资本开支及营运资本增加构建 FCFF，以 WACC 折现并扣净索偿。",
    review:
      "复核核准电价、燃料成本、维护改造和剩余经营期；有限经营权到期价值应单独论证。",
    source: book,
  },
  {
    slug: "telecom-ebitda",
    industry: "电信运营、网络基础设施",
    model: "EV/EBITDA",
    name: "通信 · 网络资本开支",
    lead: "对网络型运营商比较 EV/EBITDA，另用扣资本开支后的现金流核验。",
    inputs: "统一 EBITDA、租赁负债的计入口径，调整净债务、其他索偿与股数。",
    review:
      "观察每用户收入、用户流失和新网络建设支出；资本强度上升时重审倍数。",
    source: book,
  },
  {
    slug: "biopharma-rnpv",
    industry: "创新药、生物科技",
    model: "rNPV",
    name: "创新药 · 管线风险调整现值",
    lead: "逐适应症按临床阶段给研发成本和销售现金流加权，再按时间折现。",
    inputs:
      "列出成功概率、上市时间、市场规模、药价和专利期；分别估计后续阶段成本，避免对同一失败风险重复折价。",
    review:
      "临床读出、竞品、医保谈判或权益授权变化时重估管线，加净现金并扣总部费用。",
    source: rnpv,
  },
  {
    slug: "group-sotp",
    industry: "多元化集团",
    model: "SOTP",
    name: "综合集团 · 分部加总",
    lead: "按业务分部选模型，区分企业价值与股权价值，按持股比例汇总。",
    inputs:
      "逐项列分部利润、资产和价值口径，扣集团层净债务、总部费用及其他索偿，抵销内部往来。",
    review:
      "检查重复计价、关联交易和分部披露不足；只有明确依据才设置控股折价。",
    source: book,
  },
];
