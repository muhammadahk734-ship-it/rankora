/** Plans and limits, shared by the server (enforcement) and the app (display). */
export type PlanId = 'free' | 'pro' | 'agency'
export type Billing = 'monthly' | 'yearly'
export type Feature = 'audits' | 'keywords' | 'pagespeed' | 'ranks' | 'ai'

export const TRIAL_DAYS = 3

export const PLANS: Record<PlanId, { name: string; price: number; tagline: string; limits: Record<Feature, number>; ideas: number; features: string[] }> = {
  free: {
    name: 'Starter', price: 0, tagline: 'For trying Rankora on your own site.',
    limits: { audits: 3, keywords: 5, pagespeed: 0, ranks: 10, ai: 5 }, ideas: 50,
    features: ['3 site audits / day', '5 keyword searches / day', '10 rank checks / day', '5 AI requests / day', '50 keyword ideas / search', 'Content optimizer & SERP preview'],
  },
  pro: {
    name: 'Pro', price: 29, tagline: 'For marketers and growing businesses.',
    limits: { audits: 100, keywords: 200, pagespeed: 50, ranks: 300, ai: 150 }, ideas: 250,
    features: ['100 site audits / day', '200 keyword searches / day', '300 rank checks / day', '150 AI requests / day (reports, briefs, chat)', '250 keyword ideas / search', 'Google PageSpeed & Core Web Vitals', 'Exports & audit history', 'Priority support'],
  },
  agency: {
    name: 'Agency', price: 89, tagline: 'For teams managing many clients.',
    limits: { audits: 500, keywords: 1000, pagespeed: 200, ranks: 1500, ai: 600 }, ideas: 250,
    features: ['Everything in Pro', '500 site audits / day', '1,000 keyword searches / day', '200 PageSpeed tests / day', '600 AI requests / day', 'Client workspaces', 'White-label reports'],
  },
}

export const FEATURES: Record<Feature, { label: string; unit: string }> = {
  audits: { label: 'Site audits', unit: 'audits' },
  keywords: { label: 'Keyword searches', unit: 'searches' },
  pagespeed: { label: 'PageSpeed tests', unit: 'tests' },
  ranks: { label: 'Rank checks', unit: 'rank checks' },
  ai: { label: 'AI requests', unit: 'AI requests' },
}

export const priceFor = (plan: PlanId, billing: Billing) => (billing === 'yearly' ? Math.round(PLANS[plan].price * 0.8) : PLANS[plan].price)
/** Amount charged today: one month, or twelve discounted months up front. */
export const chargeFor = (plan: PlanId, billing: Billing) => (billing === 'yearly' ? priceFor(plan, 'yearly') * 12 : PLANS[plan].price)


/** Pro during the trial, the paid plan if any, otherwise Starter. */
export function effectivePlan(plan: PlanId, trialEndsAt: string | number | Date, now = Date.now()): PlanId {
  if (plan !== 'free') return plan
  return now < new Date(trialEndsAt).getTime() ? 'pro' : 'free'
}

/** Usage resets at midnight UTC, the same moment on the server and in every browser. */
export const usageDay = (d = new Date()) => d.toISOString().slice(0, 10)
