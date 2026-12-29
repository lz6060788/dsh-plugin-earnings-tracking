export const manualBasis = Object.freeze({
  正常化PE: "正常化每股盈利",
  "P/EV": "每股内含价值",
  "P/NAV": "每股重估净资产",
  "EV/EBITDA": "每股 EBITDA",
  "EV/Sales": "每股营业收入",
});
export const numericModels = ["PE", "PB", ...Object.keys(manualBasis)];
export const skillModels = [...numericModels, "DCF", "rNPV", "SOTP"];
export const isEnterpriseMultiple = (model) =>
  ["EV/EBITDA", "EV/Sales"].includes(model);
