import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import {
  createAssignment,
  createEmailUser,
  deleteAssignment,
  deleteGeneratedAnswer,
  deleteGeneratedNote,
  deleteMcqQuiz,
  deletePdfSummary,
  deleteStudyChat,
  getDashboardData,
  getQuotaStatus,
  getStudyChatById,
  getUserByEmail,
  getUserHistory,
  getUserProfileBundle,
  listAssignments,
  listGeneratedAnswers,
  listGeneratedNotes,
  listMcqQuizzes,
  listPdfSummaries,
  listStudyChats,
  recordAiUsage,
  recordMcqScore,
  saveGeneratedAnswer,
  saveGeneratedNote,
  saveMcqQuiz,
  savePdfSummary,
  updateAssignment,
  updateGeneratedNote,
  updatePasswordForUser,
  updateSubscriptionPlan,
  updateUserProfile,
  upsertStudyChat,
} from './src/db/queries.ts';
import { hashPassword, signSessionToken, verifyPassword } from './src/lib/auth-tokens.ts';
import {
  chatWithStudyAssistant,
  generateAcademicAnswer,
  generateMcqSet,
  generateStudyNotes,
  summarizePdfContent,
} from './src/lib/gemini.ts';
import { extractTextFromPdfBuffer } from './src/lib/pdf-extract.ts';
import { getPlan, PLANS, type PlanId } from './src/lib/plans.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '2mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024, // 25 MB max
  },
  fileFilter: (_req, file, cb) => {
    if (
      file.mimetype === 'application/pdf' ||
      file.originalname.toLowerCase().endsWith('.pdf')
    ) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files (.pdf) are allowed.'));
    }
  },
});

// Public health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Public Plans catalog
app.get('/api/plans', (_req, res) => {
  res.json({
    plans: Object.values(PLANS),
    razorpayConfigured: Boolean(
      process.env['RAZORPAY_KEY_ID'] && process.env['RAZORPAY_KEY_SECRET'],
    ),
  });
});

// Email / Password Authentication Routes
app.post('/api/auth/register', async (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!fullName || fullName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }

    const existing = await getUserByEmail(email);
    if (existing) {
      res.status(409).json({
        error:
          existing.authProvider === 'google'
            ? 'This email is already linked with Google Sign-In. Please continue with Google.'
            : 'An account with this email already exists. Please log in instead.',
      });
      return;
    }

    const passwordHash = await hashPassword(password);
    const uid = `email_${crypto.randomUUID()}`;
    const user = await createEmailUser({ uid, email, fullName, passwordHash });
    const token = signSessionToken(user.uid, user.email);

    res.status(201).json({
      token,
      user: {
        id: user.id,
        uid: user.uid,
        email: user.email,
        fullName: user.fullName,
        authProvider: user.authProvider,
      },
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = await getUserByEmail(email);
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (!user.passwordHash) {
      res.status(400).json({
        error: 'This account uses Google Sign-In. Please click "Continue with Google".',
      });
      return;
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signSessionToken(user.uid, user.email);
    res.json({
      token,
      user: {
        id: user.id,
        uid: user.uid,
        email: user.email,
        fullName: user.fullName,
        authProvider: user.authProvider,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed. Please try again.' });
  }
});

app.post('/api/auth/forgot-password', async (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    const user = await getUserByEmail(email);
    if (user && user.authProvider === 'google' && !user.passwordHash) {
      res.json({
        message:
          'This account uses Google Sign-In. Use "Continue with Google" or manage your password via your Google account.',
      });
      return;
    }
    res.json({
      message:
        'If an account exists for that email, password reset instructions have been processed. If you are signed in, you can also update your password anytime under Settings.',
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ error: 'Unable to process password reset request.' });
  }
});

app.post('/api/auth/change-password', requireAuth, async (req: AuthRequest, res) => {
  try {
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (newPassword.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }

    const user = await getUserByEmail(req.authUser!.email);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    if (user.passwordHash) {
      const ok = await verifyPassword(currentPassword, user.passwordHash);
      if (!ok) {
        res.status(400).json({ error: 'Current password is incorrect.' });
        return;
      }
    }

    const nextHash = await hashPassword(newPassword);
    await updatePasswordForUser(user.id, nextHash);
    res.json({ message: 'Password updated successfully.' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ error: 'Failed to update password.' });
  }
});

// Profile & Dashboard Routes
app.get('/api/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const bundle = await getUserProfileBundle(req.authUser!.id);
    res.json(bundle);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load profile' });
  }
});

app.put('/api/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const updated = await updateUserProfile(req.authUser!.id, {
      fullName: typeof req.body?.fullName === 'string' ? req.body.fullName : undefined,
      educationLevel:
        typeof req.body?.educationLevel === 'string' ? req.body.educationLevel : undefined,
      institution: typeof req.body?.institution === 'string' ? req.body.institution : undefined,
      targetExam: typeof req.body?.targetExam === 'string' ? req.body.targetExam : undefined,
      preferredLanguage:
        typeof req.body?.preferredLanguage === 'string' ? req.body.preferredLanguage : undefined,
      subjects: typeof req.body?.subjects === 'string' ? req.body.subjects : undefined,
      studyGoal: typeof req.body?.studyGoal === 'string' ? req.body.studyGoal : undefined,
    });
    const bundle = await getUserProfileBundle(req.authUser!.id);
    res.json({ ...bundle, profile: updated });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update profile' });
  }
});

app.get('/api/dashboard', requireAuth, async (req: AuthRequest, res) => {
  try {
    const data = await getDashboardData(req.authUser!.id);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load dashboard' });
  }
});

app.get('/api/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    const history = await getUserHistory(req.authUser!.id);
    res.json(history);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load history' });
  }
});

// Helper to verify quota before AI generation
async function assertQuotaAvailable(userId: number) {
  const quota = await getQuotaStatus(userId);
  if (quota.remaining <= 0) {
    return { ok: false as const, quota };
  }
  return { ok: true as const, quota };
}

// 1. AI Answer Generator
app.get('/api/ai/answers', requireAuth, async (req: AuthRequest, res) => {
  try {
    const items = await listGeneratedAnswers(req.authUser!.id);
    res.json({ answers: items });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to fetch answers' });
  }
});

app.post('/api/ai/answer', requireAuth, async (req: AuthRequest, res) => {
  try {
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : 'General';
    const answerLength =
      req.body?.answerLength === 'Short' ||
      req.body?.answerLength === 'Medium' ||
      req.body?.answerLength === 'Detailed'
        ? req.body.answerLength
        : 'Medium';
    const language =
      req.body?.language === 'Hindi' || req.body?.language === 'Gujarati'
        ? req.body.language
        : 'English';

    if (!question || question.length < 3) {
      res.status(400).json({ error: 'Please enter a clear assignment question.' });
      return;
    }

    const quotaCheck = await assertQuotaAvailable(req.authUser!.id);
    if (!quotaCheck.ok) {
      res.status(429).json({
        error: `You have reached your ${quotaCheck.quota.quotaPeriod} limit of ${quotaCheck.quota.quotaLimit} AI requests on the ${quotaCheck.quota.planName}. Upgrade your plan to continue.`,
        code: 'QUOTA_EXCEEDED',
      });
      return;
    }

    const answerMarkdown = await generateAcademicAnswer({
      question,
      subject,
      answerLength,
      language,
    });

    const saved = await saveGeneratedAnswer(req.authUser!.id, {
      question,
      subject,
      answerLength,
      language,
      answerMarkdown,
    });

    await recordAiUsage(
      req.authUser!.id,
      'answer_generator',
      `${subject} (${language}): ${question}`,
    );

    const quota = await getQuotaStatus(req.authUser!.id);
    res.status(201).json({ answer: saved, quota });
  } catch (error) {
    console.error('Answer generation error:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Failed to generate answer.',
    });
  }
});

app.delete('/api/ai/answers/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid answer ID.' });
      return;
    }
    const deleted = await deleteGeneratedAnswer(req.authUser!.id, id);
    if (!deleted) {
      res.status(404).json({ error: 'Answer not found.' });
      return;
    }
    res.json({ deletedId: id });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete answer.' });
  }
});

// 2. PDF Summarizer
app.get('/api/ai/pdf-summaries', requireAuth, async (req: AuthRequest, res) => {
  try {
    const items = await listPdfSummaries(req.authUser!.id);
    res.json({ summaries: items });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load PDF summaries.' });
  }
});

app.post(
  '/api/ai/pdf-summary',
  requireAuth,
  (req, res, next) => {
    upload.single('file')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err.message || 'Invalid PDF upload.' });
        return;
      }
      next();
    });
  },
  async (req: AuthRequest, res) => {
    try {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Please select a PDF file to upload.' });
        return;
      }

      const quotaCheck = await assertQuotaAvailable(req.authUser!.id);
      if (!quotaCheck.ok) {
        res.status(429).json({
          error: `You have reached your ${quotaCheck.quota.quotaPeriod} AI request limit. Upgrade your plan for more PDF summaries.`,
          code: 'QUOTA_EXCEEDED',
        });
        return;
      }

      const maxBytes = quotaCheck.quota.maxPdfMb * 1024 * 1024;
      if (file.size > maxBytes) {
        res.status(400).json({
          error: `Your ${quotaCheck.quota.planName} supports PDFs up to ${quotaCheck.quota.maxPdfMb} MB. Please upload a smaller file or upgrade your plan.`,
        });
        return;
      }

      const extraction = await extractTextFromPdfBuffer(file.buffer);
      if (!extraction.text || extraction.text.replace(/\s+/g, '').length < 30) {
        res.status(400).json({
          error:
            'Could not extract selectable text from this PDF (it may be a scanned image-only PDF or encrypted). Please upload a text-based PDF.',
        });
        return;
      }

      const analysis = await summarizePdfContent({
        fileName: file.originalname,
        extractedText: extraction.text,
      });

      const saved = await savePdfSummary(req.authUser!.id, {
        fileName: file.originalname,
        fileSizeBytes: file.size,
        pageCount: extraction.pageCount,
        extractedTextPreview: extraction.text.slice(0, 1200),
        summaryMarkdown: analysis.summaryMarkdown,
        chapterNotes: analysis.chapterNotes,
        importantPoints: analysis.importantPoints,
        importantQuestions: analysis.importantQuestions,
      });

      await recordAiUsage(
        req.authUser!.id,
        'pdf_summarizer',
        `Summarized ${file.originalname} (${extraction.pageCount} pages)`,
      );

      const quota = await getQuotaStatus(req.authUser!.id);
      res.status(201).json({ summary: saved, quota });
    } catch (error) {
      console.error('PDF summary error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to summarize PDF.',
      });
    }
  },
);

app.delete('/api/ai/pdf-summaries/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid summary ID.' });
      return;
    }
    const deleted = await deletePdfSummary(req.authUser!.id, id);
    if (!deleted) {
      res.status(404).json({ error: 'Summary not found.' });
      return;
    }
    res.json({ deletedId: id });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete summary.' });
  }
});

// 3. MCQ Generator
app.get('/api/ai/mcqs', requireAuth, async (req: AuthRequest, res) => {
  try {
    const quizzes = await listMcqQuizzes(req.authUser!.id);
    res.json({ quizzes });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load MCQ quizzes.' });
  }
});

app.post('/api/ai/mcq', requireAuth, async (req: AuthRequest, res) => {
  try {
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';
    const requestedCount = Number(req.body?.count ?? 5);
    const difficulty =
      req.body?.difficulty === 'Easy' ||
      req.body?.difficulty === 'Medium' ||
      req.body?.difficulty === 'Hard'
        ? req.body.difficulty
        : 'Medium';

    if (!subject || !topic) {
      res.status(400).json({ error: 'Please specify both subject and topic.' });
      return;
    }

    const quotaCheck = await assertQuotaAvailable(req.authUser!.id);
    if (!quotaCheck.ok) {
      res.status(429).json({
        error: `You have reached your ${quotaCheck.quota.quotaPeriod} AI request limit. Upgrade your plan to generate more MCQs.`,
        code: 'QUOTA_EXCEEDED',
      });
      return;
    }

    if (requestedCount > quotaCheck.quota.maxMcqQuestions) {
      res.status(400).json({
        error: `Your ${quotaCheck.quota.planName} allows up to ${quotaCheck.quota.maxMcqQuestions} questions per quiz. Reduce the count or upgrade your plan.`,
      });
      return;
    }

    const count = Math.max(1, Math.min(25, Math.round(requestedCount)));
    const questions = await generateMcqSet({ subject, topic, count, difficulty });

    const saved = await saveMcqQuiz(req.authUser!.id, {
      subject,
      topic,
      difficulty,
      questionCount: questions.length,
      questionsJson: questions,
    });

    await recordAiUsage(
      req.authUser!.id,
      'mcq_generator',
      `${questions.length} ${difficulty} MCQs on ${subject}: ${topic}`,
    );

    const quota = await getQuotaStatus(req.authUser!.id);
    res.status(201).json({ quiz: saved, quota });
  } catch (error) {
    console.error('MCQ generation error:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Failed to generate MCQs.',
    });
  }
});

app.post('/api/ai/mcq/:id/attempt', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    const answers = Array.isArray(req.body?.answers) ? (req.body.answers as number[]) : [];
    const quizzes = await listMcqQuizzes(req.authUser!.id);
    const quiz = quizzes.find((q) => q.id === id);
    if (!quiz) {
      res.status(404).json({ error: 'Quiz not found.' });
      return;
    }

    let correctCount = 0;
    const breakdown = quiz.questionsJson.map((q, idx) => {
      const selected = typeof answers[idx] === 'number' ? answers[idx] : -1;
      const isCorrect = selected === q.correctIndex;
      if (isCorrect) correctCount++;
      return {
        id: q.id,
        selected,
        correctIndex: q.correctIndex,
        isCorrect,
        explanation: q.explanation,
      };
    });

    const updated = await recordMcqScore(req.authUser!.id, id, correctCount);
    res.json({
      score: correctCount,
      total: quiz.questionsJson.length,
      percentage: Math.round((correctCount / Math.max(1, quiz.questionsJson.length)) * 100),
      breakdown,
      quiz: updated,
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to submit quiz answers.' });
  }
});

app.delete('/api/ai/mcqs/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    const deleted = await deleteMcqQuiz(req.authUser!.id, id);
    if (!deleted) {
      res.status(404).json({ error: 'Quiz not found.' });
      return;
    }
    res.json({ deletedId: id });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete quiz.' });
  }
});

// 4. Smart Notes Maker
app.get('/api/ai/notes', requireAuth, async (req: AuthRequest, res) => {
  try {
    const notes = await listGeneratedNotes(req.authUser!.id);
    res.json({ notes });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch notes.' });
  }
});

app.post('/api/ai/notes', requireAuth, async (req: AuthRequest, res) => {
  try {
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';
    const sourceMaterial =
      typeof req.body?.sourceMaterial === 'string' ? req.body.sourceMaterial.trim() : '';

    if (!subject || !topic) {
      res.status(400).json({ error: 'Please provide both subject and topic.' });
      return;
    }

    const quotaCheck = await assertQuotaAvailable(req.authUser!.id);
    if (!quotaCheck.ok) {
      res.status(429).json({
        error: `You have reached your ${quotaCheck.quota.quotaPeriod} AI request limit. Upgrade your plan to create more notes.`,
        code: 'QUOTA_EXCEEDED',
      });
      return;
    }

    const generated = await generateStudyNotes({ subject, topic, sourceMaterial });
    const saved = await saveGeneratedNote(req.authUser!.id, {
      subject,
      topic,
      sourceMaterial: sourceMaterial.slice(0, 4000),
      shortNotes: generated.shortNotes,
      detailedNotes: generated.detailedNotes,
      definitionsJson: generated.definitions,
      formulasJson: generated.formulas,
      importantPointsJson: generated.importantPoints,
      examNotes: generated.examNotes,
    });

    await recordAiUsage(req.authUser!.id, 'notes_maker', `Study notes on ${subject}: ${topic}`);
    const quota = await getQuotaStatus(req.authUser!.id);
    res.status(201).json({ note: saved, quota });
  } catch (error) {
    console.error('Notes generation error:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Failed to generate study notes.',
    });
  }
});

app.patch('/api/ai/notes/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid note ID.' });
      return;
    }
    const updated = await updateGeneratedNote(req.authUser!.id, id, {
      ...(typeof req.body?.subject === 'string' ? { subject: req.body.subject } : {}),
      ...(typeof req.body?.topic === 'string' ? { topic: req.body.topic } : {}),
      ...(typeof req.body?.shortNotes === 'string' ? { shortNotes: req.body.shortNotes } : {}),
      ...(typeof req.body?.detailedNotes === 'string' ? { detailedNotes: req.body.detailedNotes } : {}),
      ...(typeof req.body?.examNotes === 'string' ? { examNotes: req.body.examNotes } : {}),
    });
    if (!updated) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }
    res.json({ note: updated });
  } catch (error) {
    res.status(500).json({ error: 'Failed to save note edits.' });
  }
});

app.delete('/api/ai/notes/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    const deleted = await deleteGeneratedNote(req.authUser!.id, id);
    if (!deleted) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }
    res.json({ deletedId: id });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete note.' });
  }
});

// 5. Assignment Manager
app.get('/api/assignments', requireAuth, async (req: AuthRequest, res) => {
  try {
    const items = await listAssignments(req.authUser!.id);
    res.json({ assignments: items });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load assignments.' });
  }
});

app.post('/api/assignments', requireAuth, async (req: AuthRequest, res) => {
  try {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const deadline = typeof req.body?.deadline === 'string' ? req.body.deadline.trim() : '';
    const priority =
      req.body?.priority === 'Low' || req.body?.priority === 'High'
        ? req.body.priority
        : 'Medium';
    const status =
      req.body?.status === 'In Progress' || req.body?.status === 'Completed'
        ? req.body.status
        : 'Pending';
    const reminderEnabled =
      typeof req.body?.reminderEnabled === 'boolean' ? req.body.reminderEnabled : true;

    if (!title || !subject || !deadline) {
      res.status(400).json({ error: 'Title, subject, and deadline are required.' });
      return;
    }

    const created = await createAssignment(req.authUser!.id, {
      title,
      subject,
      description,
      deadline,
      priority,
      status,
      reminderEnabled,
    });
    res.status(201).json({ assignment: created });
  } catch (error) {
    res.status(500).json({ error: 'Failed to create assignment.' });
  }
});

app.patch('/api/assignments/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid assignment ID.' });
      return;
    }
    const updated = await updateAssignment(req.authUser!.id, id, {
      ...(typeof req.body?.title === 'string' ? { title: req.body.title.trim() } : {}),
      ...(typeof req.body?.subject === 'string' ? { subject: req.body.subject.trim() } : {}),
      ...(typeof req.body?.description === 'string' ? { description: req.body.description.trim() } : {}),
      ...(typeof req.body?.deadline === 'string' ? { deadline: req.body.deadline.trim() } : {}),
      ...(req.body?.priority === 'Low' || req.body?.priority === 'Medium' || req.body?.priority === 'High'
        ? { priority: req.body.priority }
        : {}),
      ...(req.body?.status === 'Pending' ||
      req.body?.status === 'In Progress' ||
      req.body?.status === 'Completed'
        ? { status: req.body.status }
        : {}),
      ...(typeof req.body?.reminderEnabled === 'boolean'
        ? { reminderEnabled: req.body.reminderEnabled }
        : {}),
    });
    if (!updated) {
      res.status(404).json({ error: 'Assignment not found.' });
      return;
    }
    res.json({ assignment: updated });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update assignment.' });
  }
});

app.delete('/api/assignments/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    const deleted = await deleteAssignment(req.authUser!.id, id);
    if (!deleted) {
      res.status(404).json({ error: 'Assignment not found.' });
      return;
    }
    res.json({ deletedId: id });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete assignment.' });
  }
});

// 6. AI Study Assistant (Chat)
app.get('/api/ai/chats', requireAuth, async (req: AuthRequest, res) => {
  try {
    const chats = await listStudyChats(req.authUser!.id);
    res.json({ chats });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch study assistant conversations.' });
  }
});

app.post('/api/ai/chat', requireAuth, async (req: AuthRequest, res) => {
  try {
    const chatId = typeof req.body?.chatId === 'number' ? req.body.chatId : undefined;
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const difficulty =
      req.body?.difficulty === 'Beginner' || req.body?.difficulty === 'Advanced'
        ? req.body.difficulty
        : 'Intermediate';

    if (!message) {
      res.status(400).json({ error: 'Please enter a question or concept to explore.' });
      return;
    }

    const quotaCheck = await assertQuotaAvailable(req.authUser!.id);
    if (!quotaCheck.ok) {
      res.status(429).json({
        error: `You have reached your ${quotaCheck.quota.quotaPeriod} AI request limit. Upgrade your plan to continue chatting.`,
        code: 'QUOTA_EXCEEDED',
      });
      return;
    }

    const existingChat = chatId ? await getStudyChatById(req.authUser!.id, chatId) : null;
    const history = existingChat?.messagesJson ?? [];

    const reply = await chatWithStudyAssistant({
      difficulty,
      history,
      message,
    });

    const nowIso = new Date().toISOString();
    const updatedMessages = [
      ...history,
      { role: 'user' as const, content: message, timestamp: nowIso },
      { role: 'assistant' as const, content: reply, timestamp: new Date().toISOString() },
    ];

    const savedChat = await upsertStudyChat(req.authUser!.id, {
      chatId: existingChat?.id,
      title: existingChat?.title || message.slice(0, 60),
      difficulty,
      messages: updatedMessages,
    });

    await recordAiUsage(req.authUser!.id, 'study_assistant', `Assistant (${difficulty}): ${message}`);
    const quota = await getQuotaStatus(req.authUser!.id);

    res.json({ chat: savedChat, quota });
  } catch (error) {
    console.error('Study assistant error:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Failed to get AI Study Assistant response.',
    });
  }
});

app.delete('/api/ai/chats/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    const deleted = await deleteStudyChat(req.authUser!.id, id);
    if (!deleted) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    res.json({ deletedId: id });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete conversation.' });
  }
});

// 7. Subscription & Razorpay Payment Verification
app.get('/api/subscription', requireAuth, async (req: AuthRequest, res) => {
  try {
    const bundle = await getUserProfileBundle(req.authUser!.id);
    res.json({
      plans: Object.values(PLANS),
      subscription: bundle.subscription,
      quota: bundle.quota,
      razorpayConfigured: Boolean(
        process.env['RAZORPAY_KEY_ID'] && process.env['RAZORPAY_KEY_SECRET'],
      ),
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load subscription details.' });
  }
});

const SANDBOX_ORDER_SECRET =
  process.env['SESSION_SECRET'] || crypto.randomBytes(32).toString('hex');

function signSandboxOrder(orderId: string, userId: number, planId: PlanId): string {
  return crypto
    .createHmac('sha256', SANDBOX_ORDER_SECRET)
    .update(`${orderId}|${userId}|${planId}`)
    .digest('hex');
}

app.post('/api/payments/create-order', requireAuth, async (req: AuthRequest, res) => {
  try {
    const planId = req.body?.planId as PlanId;
    if (planId !== 'basic' && planId !== 'pro') {
      res.status(400).json({ error: 'Select Basic (₹99) or Pro (₹199) plan to upgrade.' });
      return;
    }

    const plan = getPlan(planId);
    const keyId = process.env['RAZORPAY_KEY_ID'];
    const keySecret = process.env['RAZORPAY_KEY_SECRET'];

    if (!keyId || !keySecret) {
      const orderId = `order_test_${crypto.randomBytes(6).toString('hex')}`;
      const sandboxToken = signSandboxOrder(orderId, req.authUser!.id, plan.id);
      res.json({
        mode: 'sandbox_checkout',
        orderId,
        sandboxToken,
        amount: plan.amountPaise,
        currency: 'INR',
        plan,
        message:
          'Running in Built-in Test Checkout mode (no Razorpay API keys required).',
      });
      return;
    }

    const authString = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authString}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: plan.amountPaise,
        currency: 'INR',
        receipt: `studymate_${req.authUser!.id}_${Date.now()}`,
        notes: {
          userId: String(req.authUser!.id),
          planId: plan.id,
        },
      }),
    });

    if (!rzpRes.ok) {
      const errText = await rzpRes.text();
      console.error('Razorpay order error:', errText);
      res.status(502).json({ error: 'Unable to initialize Razorpay order. Please check your Razorpay keys.' });
      return;
    }

    const order = (await rzpRes.json()) as { id: string; amount: number; currency: string };
    res.json({
      mode: 'razorpay',
      keyId,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      plan,
    });
  } catch (error) {
    console.error('Create order error:', error);
    res.status(500).json({ error: 'Failed to create payment order.' });
  }
});

app.post('/api/payments/verify', requireAuth, async (req: AuthRequest, res) => {
  try {
    const planId = req.body?.planId as PlanId;
    if (planId !== 'free' && planId !== 'basic' && planId !== 'pro') {
      res.status(400).json({ error: 'Invalid subscription plan.' });
      return;
    }

    const keySecret = process.env['RAZORPAY_KEY_SECRET'];
    const razorpayOrderId =
      typeof req.body?.razorpay_order_id === 'string' ? req.body.razorpay_order_id : '';
    const razorpayPaymentId =
      typeof req.body?.razorpay_payment_id === 'string' ? req.body.razorpay_payment_id : '';
    const razorpaySignature =
      typeof req.body?.razorpay_signature === 'string' ? req.body.razorpay_signature : '';
    const sandboxToken =
      typeof req.body?.sandboxToken === 'string' ? req.body.sandboxToken : '';
    const paymentMethod =
      typeof req.body?.paymentMethod === 'string' ? req.body.paymentMethod : 'UPI';

    let finalOrderId: string | null = razorpayOrderId || null;
    let finalPaymentId: string | null = razorpayPaymentId || null;

    if (planId !== 'free') {
      if (keySecret) {
        if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
          res.status(400).json({ error: 'Missing Razorpay payment signature details.' });
          return;
        }
        const expected = crypto
          .createHmac('sha256', keySecret)
          .update(`${razorpayOrderId}|${razorpayPaymentId}`)
          .digest('hex');

        const sigBuf = Buffer.from(razorpaySignature, 'utf8');
        const expBuf = Buffer.from(expected, 'utf8');
        if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
          res.status(400).json({ error: 'Payment signature verification failed.' });
          return;
        }
      } else {
        if (req.body?.mode !== 'sandbox' || !razorpayOrderId || !sandboxToken) {
          res.status(400).json({ error: 'Missing test checkout order verification token.' });
          return;
        }
        const expectedSandbox = signSandboxOrder(razorpayOrderId, req.authUser!.id, planId);
        const tokBuf = Buffer.from(sandboxToken, 'utf8');
        const expBuf = Buffer.from(expectedSandbox, 'utf8');
        if (tokBuf.length !== expBuf.length || !crypto.timingSafeEqual(tokBuf, expBuf)) {
          res.status(400).json({ error: 'Test checkout signature verification failed.' });
          return;
        }
        finalOrderId = razorpayOrderId;
        finalPaymentId = `pay_test_${paymentMethod.toLowerCase()}_${crypto.randomBytes(4).toString('hex')}`;
      }
    }

    const updated = await updateSubscriptionPlan(req.authUser!.id, {
      planId,
      razorpayOrderId: finalOrderId,
      razorpayPaymentId: finalPaymentId,
    });
    const quota = await getQuotaStatus(req.authUser!.id);

    res.json({ subscription: updated, quota, verified: true });
  } catch (error) {
    console.error('Payment verification error:', error);
    res.status(500).json({ error: 'Failed to verify subscription update.' });
  }
});

// Global API 404 fallback
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer() {
  const isProd = process.env['NODE_ENV'] === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env['PORT'] || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`StudyMate AI server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
