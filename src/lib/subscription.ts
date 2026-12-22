// Subscription tiers (KES). M-Pesa Daraja is the default (one month, no auto-renew); Paystack is card/international + auto-recurring.
// Feature lists describe only what the platform actually provides today.
// Anything not yet built is explicitly marked "(coming soon)" and is not
// part of what the price buys. CV export is charged separately at KES 10
// per CV for every plan, including Premium (see PricingSection).
export const SUBSCRIPTION_TIERS = {
  free: {
    name: "Free",
    price: "KES 0",
    period: "/month",
    description: "Get started with basic access",
    features: [
      "Browse job listings",
      "1 basic CV template",
      "First 3 Academy lessons",
      "Job alerts (coming soon)",
    ],
    limits: {
      jobViewsPerDay: 5,
      cvTemplates: 1,
      academyLessons: 3,
      canApply: true,
      atsScore: false,
      cvReview: false,
      prioritySupport: false,
    },
  },
  basic: {
    name: "Basic",
    price: "KES 999",
    period: "/month",
    description: "Full access for active job seekers",
    features: [
      "Unlimited job listings",
      "All CV templates",
      "First 10 Academy lessons unlocked",
      "Apply to unlimited jobs",
      "Job alerts (coming soon)",
    ],
    limits: {
      jobViewsPerDay: Infinity,
      cvTemplates: Infinity,
      academyLessons: 10,
      canApply: true,
      atsScore: false,
      cvReview: false,
      prioritySupport: false,
    },
  },
  premium: {
    name: "Premium",
    price: "KES 1,999",
    period: "/month",
    description: "Full power for serious job seekers",
    features: [
      "Everything in Basic",
      "ATS score reports",
      "All Academy lessons (36, across 8 courses)",
      "Verifiable Academy certificate on completing all 36 lessons",
      "Priority support",
      "CV review & feedback (coming soon)",
      "Mock interview practice (coming soon)",
    ],
    limits: {
      jobViewsPerDay: Infinity,
      cvTemplates: Infinity,
      academyLessons: Infinity,
      canApply: true,
      atsScore: true,
      cvReview: false,
      prioritySupport: true,
    },
  },
} as const;

export type SubscriptionTier = keyof typeof SUBSCRIPTION_TIERS;
