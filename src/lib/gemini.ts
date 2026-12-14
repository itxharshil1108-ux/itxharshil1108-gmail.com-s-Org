import { GoogleGenAI, Type } from '@google/genai';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured. Please set it in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const MODEL_NAME = 'gemini-4-hydrogen';

export async function generateAcademicAnswer(params: {
  question: string;
  subject: string;
  answerLength: 'Short' | 'Medium' | 'Detailed';
  language: 'English' | 'Hindi' | 'Gujarati';
}): Promise<string> {
  const ai = getAiClient();
  const lengthInstruction =
    params.answerLength === 'Short'
      ? 'Keep the answer concise (around 150-220 words) with clear key points.'
      : params.answerLength === 'Medium'
        ? 'Provide a well-structured medium-length answer (around 350-450 words) suitable for a 5-mark exam question.'
        : 'Provide a comprehensive, in-depth answer (around 650-850 words) suitable for a 10-mark university assignment or essay.';

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: `Subject: ${params.subject}\nTarget Language: ${params.language}\nQuestion: ${params.question}`,
    config: {
      systemInstruction: `You are an expert academic tutor for school, college, and university students.
Write the entire response in ${params.language} using simple, clear, student-friendly language.
${lengthInstruction}
Format the output cleanly with Markdown headings (##), bullet points, numbered steps where helpful, and at least one concrete example or analogy so a student can grasp the concept quickly.`,
    },
  });

  const text = response.text?.trim();
  if (!text) {
    throw new Error('The AI service returned an empty answer. Please try again.');
  }
  return text;
}

export interface PdfAnalysisResult {
  summaryMarkdown: string;
  chapterNotes: Array<{ chapter: string; notes: string }>;
  importantPoints: string[];
  importantQuestions: Array<{ question: string; hint: string }>;
}

export async function summarizePdfContent(params: {
  fileName: string;
  extractedText: string;
}): Promise<PdfAnalysisResult> {
  const ai = getAiClient();
  const truncatedText = params.extractedText.slice(0, 48000);

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: `Document Name: ${params.fileName}\n\nExtracted Document Text:\n${truncatedText}`,
    config: {
      systemInstruction:
        'You are an academic study assistant. Analyze the provided PDF text and produce a clear student-friendly summary, structured chapter/section-wise notes, key takeaways, and likely exam questions with brief answer hints.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summaryMarkdown: {
            type: Type.STRING,
            description: 'Clear executive summary of the document in Markdown with headings and bullet points.',
          },
          chapterNotes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                chapter: { type: Type.STRING },
                notes: { type: Type.STRING },
              },
              required: ['chapter', 'notes'],
            },
          },
          importantPoints: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          importantQuestions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                hint: { type: Type.STRING },
              },
              required: ['question', 'hint'],
            },
          },
        },
        required: ['summaryMarkdown', 'chapterNotes', 'importantPoints', 'importantQuestions'],
      },
    },
  });

  const raw = (response.text ?? '').trim();
  if (!raw) {
    throw new Error('Failed to generate PDF summary. Please try again.');
  }
  return JSON.parse(raw) as PdfAnalysisResult;
}

export interface McqQuestionItem {
  id: number;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export async function generateMcqSet(params: {
  subject: string;
  topic: string;
  count: number;
  difficulty: 'Easy' | 'Medium' | 'Hard';
}): Promise<McqQuestionItem[]> {
  const ai = getAiClient();
  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: `Generate ${params.count} multiple-choice questions on Subject: "${params.subject}", Topic: "${params.topic}", Difficulty: "${params.difficulty}".`,
    config: {
      systemInstruction:
        'You are an exam preparation tutor. Create accurate, unambiguous multiple-choice questions with exactly 4 distinct options per question, a zero-based correctIndex (0-3), and a concise, student-friendly explanation of why the correct option is right.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.INTEGER },
            question: { type: Type.STRING },
            options: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            correctIndex: { type: Type.INTEGER },
            explanation: { type: Type.STRING },
          },
          required: ['id', 'question', 'options', 'correctIndex', 'explanation'],
        },
      },
    },
  });

  const raw = (response.text ?? '[]').trim();
  const parsed = JSON.parse(raw) as McqQuestionItem[];
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error('Failed to generate MCQ questions. Please try again.');
  }
  return parsed.map((q, idx) => ({
    id: idx + 1,
    question: q.question,
    options: Array.isArray(q.options) ? q.options.slice(0, 4) : [],
    correctIndex: typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex <= 3 ? q.correctIndex : 0,
    explanation: q.explanation || 'Review the core concept for this topic.',
  }));
}

export interface GeneratedNotesResult {
  shortNotes: string;
  detailedNotes: string;
  definitions: Array<{ term: string; definition: string }>;
  formulas: Array<{ name: string; formula: string; note: string }>;
  importantPoints: string[];
  examNotes: string;
}

export async function generateStudyNotes(params: {
  subject: string;
  topic: string;
  sourceMaterial?: string;
}): Promise<GeneratedNotesResult> {
  const ai = getAiClient();
  const sourcePart = params.sourceMaterial?.trim()
    ? `\n\nReference Study Material:\n${params.sourceMaterial.slice(0, 24000)}`
    : '';

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: `Subject: ${params.subject}\nTopic: ${params.topic}${sourcePart}`,
    config: {
      systemInstruction:
        'You are a study notes architect for students. Create well-organized revision notes covering short summary notes, detailed notes, important definitions, key formulas or core rules (if no math formulas apply, list key frameworks/principles), important exam points, and last-minute exam preparation tips.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          shortNotes: { type: Type.STRING },
          detailedNotes: { type: Type.STRING },
          definitions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                term: { type: Type.STRING },
                definition: { type: Type.STRING },
              },
              required: ['term', 'definition'],
            },
          },
          formulas: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                formula: { type: Type.STRING },
                note: { type: Type.STRING },
              },
              required: ['name', 'formula', 'note'],
            },
          },
          importantPoints: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          examNotes: { type: Type.STRING },
        },
        required: [
          'shortNotes',
          'detailedNotes',
          'definitions',
          'formulas',
          'importantPoints',
          'examNotes',
        ],
      },
    },
  });

  const raw = (response.text ?? '').trim();
  if (!raw) {
    throw new Error('Failed to generate study notes. Please try again.');
  }
  return JSON.parse(raw) as GeneratedNotesResult;
}

export async function chatWithStudyAssistant(params: {
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  message: string;
}): Promise<string> {
  const ai = getAiClient();
  const difficultyGuide =
    params.difficulty === 'Beginner'
      ? 'Explain like teaching a school or first-year beginner: use everyday analogies, avoid unexplained jargon, and break every step down gently.'
      : params.difficulty === 'Intermediate'
        ? 'Explain clearly for a college student: balance intuition, clear definitions, step-by-step derivations, and practical examples.'
        : 'Explain at an advanced university or competitive-exam level: include rigorous precision, edge cases, formal notation, and deep conceptual connections.';

  const conversationTranscript = params.history
    .slice(-12)
    .map((m) => `${m.role === 'user' ? 'Student' : 'Tutor'}: ${m.content}`)
    .join('\n\n');

  const fullPrompt = conversationTranscript
    ? `Previous conversation:\n${conversationTranscript}\n\nStudent's new question:\n${params.message}`
    : params.message;

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: fullPrompt,
    config: {
      systemInstruction: `You are StudyMate AI Assistant, a patient, encouraging academic mentor.
${difficultyGuide}
Use clean Markdown headings, numbered steps for step-by-step explanations, and concrete examples. Always invite follow-up questions if helpful.`,
    },
  });

  const text = response.text?.trim();
  if (!text) {
    throw new Error('AI Study Assistant did not return a response.');
  }
  return text;
}
