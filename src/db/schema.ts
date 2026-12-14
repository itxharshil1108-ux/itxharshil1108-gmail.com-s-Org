import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  fullName: text('full_name').notNull().default('Student'),
  passwordHash: text('password_hash'),
  authProvider: text('auth_provider').notNull().default('google'),
  resetTokenHash: text('reset_token_hash'),
  resetExpiresAt: timestamp('reset_expires_at'),
  avatarUrl: text('avatar_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userProfiles = pgTable('user_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  educationLevel: text('education_level').notNull().default('College / University'),
  institution: text('institution').notNull().default(''),
  targetExam: text('target_exam').notNull().default('Semester Exams'),
  preferredLanguage: text('preferred_language').notNull().default('English'),
  subjects: text('subjects').notNull().default('Mathematics, Computer Science, Physics'),
  studyGoal: text('study_goal').notNull().default('Complete assignments on time and ace upcoming exams'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const assignments = pgTable('assignments', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  subject: text('subject').notNull(),
  description: text('description').notNull().default(''),
  deadline: text('deadline').notNull(), // YYYY-MM-DD
  priority: text('priority').notNull().default('Medium'), // Low | Medium | High
  status: text('status').notNull().default('Pending'), // Pending | In Progress | Completed
  reminderEnabled: boolean('reminder_enabled').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const generatedAnswers = pgTable('generated_answers', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  question: text('question').notNull(),
  subject: text('subject').notNull(),
  answerLength: text('answer_length').notNull(), // Short | Medium | Detailed
  language: text('language').notNull().default('English'), // English | Hindi | Gujarati
  answerMarkdown: text('answer_markdown').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const pdfSummaries = pgTable('pdf_summaries', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  fileName: text('file_name').notNull(),
  fileSizeBytes: integer('file_size_bytes').notNull().default(0),
  pageCount: integer('page_count').notNull().default(1),
  extractedTextPreview: text('extracted_text_preview').notNull().default(''),
  summaryMarkdown: text('summary_markdown').notNull(),
  chapterNotes: jsonb('chapter_notes').$type<Array<{ chapter: string; notes: string }>>().notNull().default([]),
  importantPoints: jsonb('important_points').$type<string[]>().notNull().default([]),
  importantQuestions: jsonb('important_questions').$type<Array<{ question: string; hint: string }>>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const mcqQuizzes = pgTable('mcq_quizzes', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  subject: text('subject').notNull(),
  topic: text('topic').notNull(),
  difficulty: text('difficulty').notNull(), // Easy | Medium | Hard
  questionCount: integer('question_count').notNull(),
  questionsJson: jsonb('questions_json')
    .$type<
      Array<{
        id: number;
        question: string;
        options: string[];
        correctIndex: number;
        explanation: string;
      }>
    >()
    .notNull(),
  lastScore: integer('last_score'),
  lastAttemptedAt: timestamp('last_attempted_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const generatedNotes = pgTable('generated_notes', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  subject: text('subject').notNull(),
  topic: text('topic').notNull(),
  sourceMaterial: text('source_material').notNull().default(''),
  shortNotes: text('short_notes').notNull(),
  detailedNotes: text('detailed_notes').notNull(),
  definitionsJson: jsonb('definitions_json').$type<Array<{ term: string; definition: string }>>().notNull().default([]),
  formulasJson: jsonb('formulas_json').$type<Array<{ name: string; formula: string; note: string }>>().notNull().default([]),
  importantPointsJson: jsonb('important_points_json').$type<string[]>().notNull().default([]),
  examNotes: text('exam_notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userSubscriptions = pgTable('user_subscriptions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  planId: text('plan_id').notNull().default('free'), // free | basic | pro
  status: text('status').notNull().default('active'),
  razorpayOrderId: text('razorpay_order_id'),
  razorpayPaymentId: text('razorpay_payment_id'),
  billingPeriodStart: timestamp('billing_period_start').defaultNow().notNull(),
  billingPeriodEnd: timestamp('billing_period_end'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const aiUsageHistory = pgTable('ai_usage_history', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  toolType: text('tool_type').notNull(), // answer_generator | pdf_summarizer | mcq_generator | notes_maker | study_assistant
  summary: text('summary').notNull(),
  creditsUsed: integer('credits_used').notNull().default(1),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const studyChats = pgTable('study_chats', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  difficulty: text('difficulty').notNull().default('Intermediate'), // Beginner | Intermediate | Advanced
  messagesJson: jsonb('messages_json')
    .$type<Array<{ role: 'user' | 'assistant'; content: string; timestamp: string }>>()
    .notNull()
    .default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  profile: one(userProfiles, {
    fields: [users.id],
    references: [userProfiles.userId],
  }),
  subscription: one(userSubscriptions, {
    fields: [users.id],
    references: [userSubscriptions.userId],
  }),
  assignments: many(assignments),
  generatedAnswers: many(generatedAnswers),
  pdfSummaries: many(pdfSummaries),
  mcqQuizzes: many(mcqQuizzes),
  generatedNotes: many(generatedNotes),
  aiUsageHistory: many(aiUsageHistory),
  studyChats: many(studyChats),
}));
