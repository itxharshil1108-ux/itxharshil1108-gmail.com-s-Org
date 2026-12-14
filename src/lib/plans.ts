export type PlanId = 'free' | 'basic' | 'pro';

export interface PlanDefinition {
  id: PlanId;
  name: string;
  priceInr: number;
  amountPaise: number;
  cadenceLabel: string;
  quotaLimit: number;
  quotaPeriod: 'daily' | 'monthly';
  maxMcqQuestions: number;
  maxPdfMb: number;
  audience: string;
  features: string[];
}

export const PLANS: Record<PlanId, PlanDefinition> = {
  free: {
    id: 'free',
    name: 'Free Plan',
    priceInr: 0,
    amountPaise: 0,
    cadenceLabel: '₹0 / month',
    quotaLimit: 5,
    quotaPeriod: 'daily',
    maxMcqQuestions: 5,
    maxPdfMb: 5,
    audience: 'For getting started with daily study tasks',
    features: [
      '5 AI requests per day',
      'Basic answer generator (English, Hindi, Gujarati)',
      'Up to 5 MCQs per quiz',
      'PDF summaries up to 5 MB',
      'Full assignment & deadline manager',
    ],
  },
  basic: {
    id: 'basic',
    name: 'Basic Plan',
    priceInr: 99,
    amountPaise: 9900,
    cadenceLabel: '₹99 / month',
    quotaLimit: 100,
    quotaPeriod: 'monthly',
    maxMcqQuestions: 15,
    maxPdfMb: 12,
    audience: 'For regular coursework and exam prep',
    features: [
      '100 AI requests per month',
      'Full detailed answer generator',
      'PDF summaries up to 12 MB with chapter notes',
      'Up to 15 MCQs per quiz with explanations',
      'Smart Notes Maker with PDF export',
    ],
  },
  pro: {
    id: 'pro',
    name: 'Pro Plan',
    priceInr: 199,
    amountPaise: 19900,
    cadenceLabel: '₹199 / month',
    quotaLimit: 500,
    quotaPeriod: 'monthly',
    maxMcqQuestions: 25,
    maxPdfMb: 25,
    audience: 'For competitive exams and heavy semesters',
    features: [
      '500 AI requests per month',
      'All AI study tools unlocked with priority speed',
      'Large PDF processing up to 25 MB',
      'Up to 25 MCQs per quiz & full study assistant',
      'Unlimited saved notes, answers & PDF exports',
    ],
  },
};

export function getPlan(planId: string | null | undefined): PlanDefinition {
  if (planId === 'basic') return PLANS.basic;
  if (planId === 'pro') return PLANS.pro;
  return PLANS.free;
}
