import { and, desc, eq, gte, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  aiUsageHistory,
  assignments,
  generatedAnswers,
  generatedNotes,
  mcqQuizzes,
  pdfSummaries,
  studyChats,
  userProfiles,
  users,
  userSubscriptions,
} from './schema.ts';
import { getPlan, type PlanId } from '../lib/plans.ts';

function sanitizeDbError(context: string, error: unknown): Error {
  console.error(`${context}:`, error);
  return new Error('Database operation failed. Please try again later.', { cause: error });
}

export async function upsertGoogleUser(params: {
  uid: string;
  email: string;
  fullName?: string;
  avatarUrl?: string;
}) {
  try {
    const existingByEmail = await db
      .select()
      .from(users)
      .where(eq(users.email, params.email.toLowerCase()))
      .limit(1);

    let userRow;
    if (existingByEmail.length > 0) {
      const updated = await db
        .update(users)
        .set({
          uid: params.uid,
          fullName: params.fullName || existingByEmail[0].fullName,
          avatarUrl: params.avatarUrl || existingByEmail[0].avatarUrl,
          updatedAt: new Date(),
        })
        .where(eq(users.id, existingByEmail[0].id))
        .returning();
      userRow = updated[0];
    } else {
      const inserted = await db
        .insert(users)
        .values({
          uid: params.uid,
          email: params.email.toLowerCase(),
          fullName: params.fullName || params.email.split('@')[0] || 'Student',
          authProvider: 'google',
          avatarUrl: params.avatarUrl || null,
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: {
            email: params.email.toLowerCase(),
            fullName: params.fullName || 'Student',
            avatarUrl: params.avatarUrl || null,
            updatedAt: new Date(),
          },
        })
        .returning();
      userRow = inserted[0];
    }

    await ensureUserDefaults(userRow.id);
    return userRow;
  } catch (error) {
    throw sanitizeDbError('Google user upsert failed', error);
  }
}

export async function ensureUserDefaults(userId: number) {
  try {
    await db
      .insert(userProfiles)
      .values({ userId })
      .onConflictDoNothing({ target: userProfiles.userId });
    await db
      .insert(userSubscriptions)
      .values({ userId, planId: 'free', status: 'active' })
      .onConflictDoNothing({ target: userSubscriptions.userId });
  } catch (error) {
    throw sanitizeDbError('Ensure user defaults failed', error);
  }
}

export async function getUserByUid(uid: string) {
  try {
    const rows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    return rows[0] ?? null;
  } catch (error) {
    throw sanitizeDbError('Fetch user by uid failed', error);
  }
}

export async function getUserByEmail(email: string) {
  try {
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase()))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    throw sanitizeDbError('Fetch user by email failed', error);
  }
}

export async function createEmailUser(params: {
  uid: string;
  email: string;
  fullName: string;
  passwordHash: string;
}) {
  try {
    const [created] = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: params.email.toLowerCase(),
        fullName: params.fullName,
        passwordHash: params.passwordHash,
        authProvider: 'email',
      })
      .returning();
    await ensureUserDefaults(created.id);
    return created;
  } catch (error) {
    throw sanitizeDbError('Create email user failed', error);
  }
}

export async function setResetTokenForUser(userId: number, resetTokenHash: string, expiresAt: Date) {
  try {
    await db
      .update(users)
      .set({ resetTokenHash, resetExpiresAt: expiresAt, updatedAt: new Date() })
      .where(eq(users.id, userId));
  } catch (error) {
    throw sanitizeDbError('Set reset token failed', error);
  }
}

export async function updatePasswordForUser(userId: number, passwordHash: string) {
  try {
    await db
      .update(users)
      .set({
        passwordHash,
        resetTokenHash: null,
        resetExpiresAt: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));
  } catch (error) {
    throw sanitizeDbError('Update password failed', error);
  }
}

export async function getUserProfileBundle(userId: number) {
  try {
    await ensureUserDefaults(userId);
    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    const [profile] = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, userId))
      .limit(1);
    const [subscription] = await db
      .select()
      .from(userSubscriptions)
      .where(eq(userSubscriptions.userId, userId))
      .limit(1);

    const quota = await getQuotaStatus(userId);

    return {
      user: {
        id: user.id,
        uid: user.uid,
        email: user.email,
        fullName: user.fullName,
        authProvider: user.authProvider,
        avatarUrl: user.avatarUrl,
        createdAt: user.createdAt,
      },
      profile,
      subscription,
      quota,
    };
  } catch (error) {
    throw sanitizeDbError('Fetch user profile bundle failed', error);
  }
}

export async function updateUserProfile(
  userId: number,
  data: {
    fullName?: string;
    educationLevel?: string;
    institution?: string;
    targetExam?: string;
    preferredLanguage?: string;
    subjects?: string;
    studyGoal?: string;
  },
) {
  try {
    if (data.fullName && data.fullName.trim()) {
      await db
        .update(users)
        .set({ fullName: data.fullName.trim(), updatedAt: new Date() })
        .where(eq(users.id, userId));
    }

    const [updated] = await db
      .update(userProfiles)
      .set({
        ...(data.educationLevel !== undefined ? { educationLevel: data.educationLevel } : {}),
        ...(data.institution !== undefined ? { institution: data.institution } : {}),
        ...(data.targetExam !== undefined ? { targetExam: data.targetExam } : {}),
        ...(data.preferredLanguage !== undefined ? { preferredLanguage: data.preferredLanguage } : {}),
        ...(data.subjects !== undefined ? { subjects: data.subjects } : {}),
        ...(data.studyGoal !== undefined ? { studyGoal: data.studyGoal } : {}),
        updatedAt: new Date(),
      })
      .where(eq(userProfiles.userId, userId))
      .returning();

    return updated;
  } catch (error) {
    throw sanitizeDbError('Update user profile failed', error);
  }
}

export async function getQuotaStatus(userId: number) {
  try {
    await ensureUserDefaults(userId);
    const [sub] = await db
      .select()
      .from(userSubscriptions)
      .where(eq(userSubscriptions.userId, userId))
      .limit(1);

    const plan = getPlan(sub?.planId);
    const now = new Date();
    const windowStart =
      plan.quotaPeriod === 'daily'
        ? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
        : sub?.billingPeriodStart &&
            now.getTime() - sub.billingPeriodStart.getTime() < 31 * 24 * 60 * 60 * 1000
          ? sub.billingPeriodStart
          : new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [usageAgg] = await db
      .select({
        used: sql<number>`coalesce(sum(${aiUsageHistory.creditsUsed}), 0)::int`,
      })
      .from(aiUsageHistory)
      .where(
        and(eq(aiUsageHistory.userId, userId), gte(aiUsageHistory.createdAt, windowStart)),
      );

    const used = usageAgg?.used ?? 0;
    const remaining = Math.max(0, plan.quotaLimit - used);

    return {
      planId: plan.id,
      planName: plan.name,
      quotaLimit: plan.quotaLimit,
      quotaPeriod: plan.quotaPeriod,
      used,
      remaining,
      maxMcqQuestions: plan.maxMcqQuestions,
      maxPdfMb: plan.maxPdfMb,
    };
  } catch (error) {
    throw sanitizeDbError('Fetch quota status failed', error);
  }
}

export async function recordAiUsage(userId: number, toolType: string, summary: string, credits = 1) {
  try {
    await db.insert(aiUsageHistory).values({
      userId,
      toolType,
      summary: summary.slice(0, 180),
      creditsUsed: credits,
    });
  } catch (error) {
    throw sanitizeDbError('Record AI usage failed', error);
  }
}

export async function getDashboardData(userId: number) {
  try {
    const [assignmentRows, answerCount, pdfCount, mcqCount, notesCount, recentUsage, quota] =
      await Promise.all([
        db
          .select()
          .from(assignments)
          .where(eq(assignments.userId, userId))
          .orderBy(assignments.deadline),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(generatedAnswers)
          .where(eq(generatedAnswers.userId, userId)),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(pdfSummaries)
          .where(eq(pdfSummaries.userId, userId)),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(mcqQuizzes)
          .where(eq(mcqQuizzes.userId, userId)),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(generatedNotes)
          .where(eq(generatedNotes.userId, userId)),
        db
          .select()
          .from(aiUsageHistory)
          .where(eq(aiUsageHistory.userId, userId))
          .orderBy(desc(aiUsageHistory.createdAt))
          .limit(8),
        getQuotaStatus(userId),
      ]);

    const todayStr = new Date().toISOString().slice(0, 10);
    const inThreeDaysStr = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);

    const upcomingDeadlines = assignmentRows.filter(
      (a) => a.status !== 'Completed' && a.reminderEnabled && a.deadline <= inThreeDaysStr,
    );

    const overdueCount = assignmentRows.filter(
      (a) => a.status !== 'Completed' && a.deadline < todayStr,
    ).length;

    return {
      stats: {
        totalAssignments: assignmentRows.length,
        completedAssignments: assignmentRows.filter((a) => a.status === 'Completed').length,
        pendingAssignments: assignmentRows.filter((a) => a.status !== 'Completed').length,
        overdueAssignments: overdueCount,
        answersGenerated: answerCount[0]?.count ?? 0,
        pdfsSummarized: pdfCount[0]?.count ?? 0,
        mcqsGenerated: mcqCount[0]?.count ?? 0,
        notesSaved: notesCount[0]?.count ?? 0,
      },
      quota,
      upcomingDeadlines,
      recentActivity: recentUsage,
    };
  } catch (error) {
    throw sanitizeDbError('Fetch dashboard data failed', error);
  }
}

// Assignments
export async function listAssignments(userId: number) {
  try {
    return await db
      .select()
      .from(assignments)
      .where(eq(assignments.userId, userId))
      .orderBy(assignments.deadline, desc(assignments.createdAt));
  } catch (error) {
    throw sanitizeDbError('List assignments failed', error);
  }
}

export async function createAssignment(
  userId: number,
  input: {
    title: string;
    subject: string;
    description: string;
    deadline: string;
    priority: string;
    status: string;
    reminderEnabled: boolean;
  },
) {
  try {
    const [created] = await db
      .insert(assignments)
      .values({ userId, ...input })
      .returning();
    return created;
  } catch (error) {
    throw sanitizeDbError('Create assignment failed', error);
  }
}

export async function updateAssignment(
  userId: number,
  id: number,
  input: Partial<{
    title: string;
    subject: string;
    description: string;
    deadline: string;
    priority: string;
    status: string;
    reminderEnabled: boolean;
  }>,
) {
  try {
    const [updated] = await db
      .update(assignments)
      .set({ ...input, updatedAt: new Date() })
      .where(and(eq(assignments.id, id), eq(assignments.userId, userId)))
      .returning();
    return updated ?? null;
  } catch (error) {
    throw sanitizeDbError('Update assignment failed', error);
  }
}

export async function deleteAssignment(userId: number, id: number) {
  try {
    const [deleted] = await db
      .delete(assignments)
      .where(and(eq(assignments.id, id), eq(assignments.userId, userId)))
      .returning();
    return deleted ?? null;
  } catch (error) {
    throw sanitizeDbError('Delete assignment failed', error);
  }
}

// Generated Answers
export async function listGeneratedAnswers(userId: number) {
  try {
    return await db
      .select()
      .from(generatedAnswers)
      .where(eq(generatedAnswers.userId, userId))
      .orderBy(desc(generatedAnswers.createdAt))
      .limit(30);
  } catch (error) {
    throw sanitizeDbError('List generated answers failed', error);
  }
}

export async function saveGeneratedAnswer(
  userId: number,
  input: {
    question: string;
    subject: string;
    answerLength: string;
    language: string;
    answerMarkdown: string;
  },
) {
  try {
    const [created] = await db
      .insert(generatedAnswers)
      .values({ userId, ...input })
      .returning();
    return created;
  } catch (error) {
    throw sanitizeDbError('Save generated answer failed', error);
  }
}

export async function deleteGeneratedAnswer(userId: number, id: number) {
  try {
    const [deleted] = await db
      .delete(generatedAnswers)
      .where(and(eq(generatedAnswers.id, id), eq(generatedAnswers.userId, userId)))
      .returning();
    return deleted ?? null;
  } catch (error) {
    throw sanitizeDbError('Delete generated answer failed', error);
  }
}

// PDF Summaries
export async function listPdfSummaries(userId: number) {
  try {
    return await db
      .select()
      .from(pdfSummaries)
      .where(eq(pdfSummaries.userId, userId))
      .orderBy(desc(pdfSummaries.createdAt))
      .limit(20);
  } catch (error) {
    throw sanitizeDbError('List PDF summaries failed', error);
  }
}

export async function savePdfSummary(
  userId: number,
  input: {
    fileName: string;
    fileSizeBytes: number;
    pageCount: number;
    extractedTextPreview: string;
    summaryMarkdown: string;
    chapterNotes: Array<{ chapter: string; notes: string }>;
    importantPoints: string[];
    importantQuestions: Array<{ question: string; hint: string }>;
  },
) {
  try {
    const [created] = await db
      .insert(pdfSummaries)
      .values({ userId, ...input })
      .returning();
    return created;
  } catch (error) {
    throw sanitizeDbError('Save PDF summary failed', error);
  }
}

export async function deletePdfSummary(userId: number, id: number) {
  try {
    const [deleted] = await db
      .delete(pdfSummaries)
      .where(and(eq(pdfSummaries.id, id), eq(pdfSummaries.userId, userId)))
      .returning();
    return deleted ?? null;
  } catch (error) {
    throw sanitizeDbError('Delete PDF summary failed', error);
  }
}

// MCQ Quizzes
export async function listMcqQuizzes(userId: number) {
  try {
    return await db
      .select()
      .from(mcqQuizzes)
      .where(eq(mcqQuizzes.userId, userId))
      .orderBy(desc(mcqQuizzes.createdAt))
      .limit(25);
  } catch (error) {
    throw sanitizeDbError('List MCQ quizzes failed', error);
  }
}

export async function saveMcqQuiz(
  userId: number,
  input: {
    subject: string;
    topic: string;
    difficulty: string;
    questionCount: number;
    questionsJson: Array<{
      id: number;
      question: string;
      options: string[];
      correctIndex: number;
      explanation: string;
    }>;
  },
) {
  try {
    const [created] = await db
      .insert(mcqQuizzes)
      .values({ userId, ...input })
      .returning();
    return created;
  } catch (error) {
    throw sanitizeDbError('Save MCQ quiz failed', error);
  }
}

export async function recordMcqScore(userId: number, id: number, score: number) {
  try {
    const [updated] = await db
      .update(mcqQuizzes)
      .set({ lastScore: score, lastAttemptedAt: new Date() })
      .where(and(eq(mcqQuizzes.id, id), eq(mcqQuizzes.userId, userId)))
      .returning();
    return updated ?? null;
  } catch (error) {
    throw sanitizeDbError('Record MCQ score failed', error);
  }
}

export async function deleteMcqQuiz(userId: number, id: number) {
  try {
    const [deleted] = await db
      .delete(mcqQuizzes)
      .where(and(eq(mcqQuizzes.id, id), eq(mcqQuizzes.userId, userId)))
      .returning();
    return deleted ?? null;
  } catch (error) {
    throw sanitizeDbError('Delete MCQ quiz failed', error);
  }
}

// Generated Notes
export async function listGeneratedNotes(userId: number) {
  try {
    return await db
      .select()
      .from(generatedNotes)
      .where(eq(generatedNotes.userId, userId))
      .orderBy(desc(generatedNotes.updatedAt))
      .limit(25);
  } catch (error) {
    throw sanitizeDbError('List generated notes failed', error);
  }
}

export async function saveGeneratedNote(
  userId: number,
  input: {
    subject: string;
    topic: string;
    sourceMaterial: string;
    shortNotes: string;
    detailedNotes: string;
    definitionsJson: Array<{ term: string; definition: string }>;
    formulasJson: Array<{ name: string; formula: string; note: string }>;
    importantPointsJson: string[];
    examNotes: string;
  },
) {
  try {
    const [created] = await db
      .insert(generatedNotes)
      .values({ userId, ...input })
      .returning();
    return created;
  } catch (error) {
    throw sanitizeDbError('Save generated note failed', error);
  }
}

export async function updateGeneratedNote(
  userId: number,
  id: number,
  input: Partial<{
    subject: string;
    topic: string;
    shortNotes: string;
    detailedNotes: string;
    examNotes: string;
  }>,
) {
  try {
    const [updated] = await db
      .update(generatedNotes)
      .set({ ...input, updatedAt: new Date() })
      .where(and(eq(generatedNotes.id, id), eq(generatedNotes.userId, userId)))
      .returning();
    return updated ?? null;
  } catch (error) {
    throw sanitizeDbError('Update generated note failed', error);
  }
}

export async function deleteGeneratedNote(userId: number, id: number) {
  try {
    const [deleted] = await db
      .delete(generatedNotes)
      .where(and(eq(generatedNotes.id, id), eq(generatedNotes.userId, userId)))
      .returning();
    return deleted ?? null;
  } catch (error) {
    throw sanitizeDbError('Delete generated note failed', error);
  }
}

// Study Chats
export async function listStudyChats(userId: number) {
  try {
    return await db
      .select()
      .from(studyChats)
      .where(eq(studyChats.userId, userId))
      .orderBy(desc(studyChats.updatedAt))
      .limit(20);
  } catch (error) {
    throw sanitizeDbError('List study chats failed', error);
  }
}

export async function getStudyChatById(userId: number, chatId: number) {
  try {
    const [chat] = await db
      .select()
      .from(studyChats)
      .where(and(eq(studyChats.id, chatId), eq(studyChats.userId, userId)))
      .limit(1);
    return chat ?? null;
  } catch (error) {
    throw sanitizeDbError('Fetch study chat failed', error);
  }
}

export async function upsertStudyChat(
  userId: number,
  params: {
    chatId?: number;
    title: string;
    difficulty: string;
    messages: Array<{ role: 'user' | 'assistant'; content: string; timestamp: string }>;
  },
) {
  try {
    if (params.chatId) {
      const [updated] = await db
        .update(studyChats)
        .set({
          difficulty: params.difficulty,
          messagesJson: params.messages,
          updatedAt: new Date(),
        })
        .where(and(eq(studyChats.id, params.chatId), eq(studyChats.userId, userId)))
        .returning();
      if (updated) return updated;
    }

    const [created] = await db
      .insert(studyChats)
      .values({
        userId,
        title: params.title.slice(0, 80),
        difficulty: params.difficulty,
        messagesJson: params.messages,
      })
      .returning();
    return created;
  } catch (error) {
    throw sanitizeDbError('Save study chat failed', error);
  }
}

export async function deleteStudyChat(userId: number, id: number) {
  try {
    const [deleted] = await db
      .delete(studyChats)
      .where(and(eq(studyChats.id, id), eq(studyChats.userId, userId)))
      .returning();
    return deleted ?? null;
  } catch (error) {
    throw sanitizeDbError('Delete study chat failed', error);
  }
}

// Subscription & History
export async function updateSubscriptionPlan(
  userId: number,
  params: {
    planId: PlanId;
    razorpayOrderId?: string | null;
    razorpayPaymentId?: string | null;
  },
) {
  try {
    const now = new Date();
    const end =
      params.planId === 'free'
        ? null
        : new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const [updated] = await db
      .insert(userSubscriptions)
      .values({
        userId,
        planId: params.planId,
        status: 'active',
        razorpayOrderId: params.razorpayOrderId ?? null,
        razorpayPaymentId: params.razorpayPaymentId ?? null,
        billingPeriodStart: now,
        billingPeriodEnd: end,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: userSubscriptions.userId,
        set: {
          planId: params.planId,
          status: 'active',
          razorpayOrderId: params.razorpayOrderId ?? null,
          razorpayPaymentId: params.razorpayPaymentId ?? null,
          billingPeriodStart: now,
          billingPeriodEnd: end,
          updatedAt: now,
        },
      })
      .returning();

    return updated;
  } catch (error) {
    throw sanitizeDbError('Update subscription plan failed', error);
  }
}

export async function getUserHistory(userId: number) {
  try {
    const [usage, answers, pdfs, mcqs, notes] = await Promise.all([
      db
        .select()
        .from(aiUsageHistory)
        .where(eq(aiUsageHistory.userId, userId))
        .orderBy(desc(aiUsageHistory.createdAt))
        .limit(50),
      listGeneratedAnswers(userId),
      listPdfSummaries(userId),
      listMcqQuizzes(userId),
      listGeneratedNotes(userId),
    ]);
    return { usage, answers, pdfs, mcqs, notes };
  } catch (error) {
    throw sanitizeDbError('Fetch user history failed', error);
  }
}
