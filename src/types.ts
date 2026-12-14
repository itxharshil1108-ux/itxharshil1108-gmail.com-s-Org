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

export interface QuotaStatus {
  planId: PlanId;
  planName: string;
  quotaLimit: number;
  quotaPeriod: 'daily' | 'monthly';
  used: number;
  remaining: number;
  maxMcqQuestions: number;
  maxPdfMb: number;
}

export interface UserInfo {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  authProvider: string;
  avatarUrl?: string | null;
  createdAt?: string;
}

export interface UserProfile {
  id: number;
  userId: number;
  educationLevel: string;
  institution: string;
  targetExam: string;
  preferredLanguage: string;
  subjects: string;
  studyGoal: string;
}

export interface UserSubscription {
  id: number;
  userId: number;
  planId: PlanId;
  status: string;
  razorpayOrderId?: string | null;
  razorpayPaymentId?: string | null;
  billingPeriodStart: string;
  billingPeriodEnd?: string | null;
}

export interface AssignmentItem {
  id: number;
  title: string;
  subject: string;
  description: string;
  deadline: string;
  priority: 'Low' | 'Medium' | 'High';
  status: 'Pending' | 'In Progress' | 'Completed';
  reminderEnabled: boolean;
  createdAt: string;
}

export interface GeneratedAnswerItem {
  id: number;
  question: string;
  subject: string;
  answerLength: 'Short' | 'Medium' | 'Detailed';
  language: 'English' | 'Hindi' | 'Gujarati';
  answerMarkdown: string;
  createdAt: string;
}

export interface PdfSummaryItem {
  id: number;
  fileName: string;
  fileSizeBytes: number;
  pageCount: number;
  extractedTextPreview: string;
  summaryMarkdown: string;
  chapterNotes: Array<{ chapter: string; notes: string }>;
  importantPoints: string[];
  importantQuestions: Array<{ question: string; hint: string }>;
  createdAt: string;
}

export interface McqQuestion {
  id: number;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface McqQuizItem {
  id: number;
  subject: string;
  topic: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  questionCount: number;
  questionsJson: McqQuestion[];
  lastScore: number | null;
  lastAttemptedAt: string | null;
  createdAt: string;
}

export interface GeneratedNoteItem {
  id: number;
  subject: string;
  topic: string;
  sourceMaterial: string;
  shortNotes: string;
  detailedNotes: string;
  definitionsJson: Array<{ term: string; definition: string }>;
  formulasJson: Array<{ name: string; formula: string; note: string }>;
  importantPointsJson: string[];
  examNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudyChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface StudyChatThread {
  id: number;
  title: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  messagesJson: StudyChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface AiUsageItem {
  id: number;
  toolType: string;
  summary: string;
  creditsUsed: number;
  createdAt: string;
}

export interface DashboardResponse {
  stats: {
    totalAssignments: number;
    completedAssignments: number;
    pendingAssignments: number;
    overdueAssignments: number;
    answersGenerated: number;
    pdfsSummarized: number;
    mcqsGenerated: number;
    notesSaved: number;
  };
  quota: QuotaStatus;
  upcomingDeadlines: AssignmentItem[];
  recentActivity: AiUsageItem[];
}

export type DashboardTab =
  | 'overview'
  | 'answers'
  | 'pdf'
  | 'mcq'
  | 'notes'
  | 'assignments'
  | 'assistant'
  | 'history'
  | 'subscription'
  | 'settings';
