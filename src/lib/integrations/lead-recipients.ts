export function getSalesLeadEmail(env = process.env): string {
  return env.SALES_EMAIL?.trim() || "support@kubtel.ru";
}

export function getBudgetLeadEmail(env = process.env): string {
  return env.BUDGET_LEAD_EMAIL?.trim() || "tender@kubtel.ru";
}
