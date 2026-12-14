import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckSquare,
  FileText,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  Mail,
  MessageSquare,
  NotebookPen,
  Sparkles,
  X,
} from 'lucide-react';

interface LandingPageProps {
  onOpenAuth: (mode: 'login' | 'register', preselectedPlan?: 'free' | 'basic' | 'pro') => void;
  isAuthenticated: boolean;
  onGoToDashboard: () => void;
}

type LegalModalType = 'contact' | 'privacy' | 'terms' | null;

const FEATURES = [
  {
    num: '01',
    title: 'AI Answer Generator',
    description:
      'Turn complex assignment prompts into structured, exam-ready answers in English, Hindi, or Gujarati with examples and PDF export.',
    outcome: 'Short, 5-mark, or 10-mark structured responses',
    icon: BookOpen,
    iconStyle: 'bg-blue-600 text-white shadow-sm shadow-blue-600/25',
    hoverBorder: 'hover:border-blue-400 hover:shadow-blue-600/10',
  },
  {
    num: '02',
    title: 'PDF Summarizer',
    description:
      'Upload lecture slides, textbook chapters, or research papers to extract chapter-wise notes, key takeaways, and likely exam questions.',
    outcome: 'Instant chapter notes & downloadable study briefs',
    icon: FileText,
    iconStyle: 'bg-violet-600 text-white shadow-sm shadow-violet-600/25',
    hoverBorder: 'hover:border-violet-400 hover:shadow-violet-600/10',
  },
  {
    num: '03',
    title: 'MCQ Generator',
    description:
      'Build custom practice quizzes by subject, topic, and difficulty level. Test yourself in interactive quiz mode with instant explanations.',
    outcome: 'Scored quizzes with step-by-step answer keys',
    icon: HelpCircle,
    iconStyle: 'bg-teal-600 text-white shadow-sm shadow-teal-600/25',
    hoverBorder: 'hover:border-teal-400 hover:shadow-teal-600/10',
  },
  {
    num: '04',
    title: 'Smart Notes Maker',
    description:
      'Convert raw syllabus topics or pasted reading material into short summaries, detailed notes, definitions, and formula sheets.',
    outcome: 'Editable revision notebooks ready for finals',
    icon: NotebookPen,
    iconStyle: 'bg-amber-500 text-white shadow-sm shadow-amber-500/25',
    hoverBorder: 'hover:border-amber-400 hover:shadow-amber-500/10',
  },
  {
    num: '05',
    title: 'Assignment Manager',
    description:
      'Track pending, in-progress, and completed coursework with priority levels and automatic deadline reminders.',
    outcome: 'Never miss a submission or lab deadline',
    icon: CheckSquare,
    iconStyle: 'bg-rose-600 text-white shadow-sm shadow-rose-600/25',
    hoverBorder: 'hover:border-rose-400 hover:shadow-rose-600/10',
  },
  {
    num: '06',
    title: 'AI Study Assistant',
    description:
      'Ask follow-up questions in a conversational tutor workspace and switch between Beginner, Intermediate, and Advanced depth.',
    outcome: '24/7 step-by-step concept clarity',
    icon: MessageSquare,
    iconStyle: 'bg-sky-600 text-white shadow-sm shadow-sky-600/25',
    hoverBorder: 'hover:border-sky-400 hover:shadow-sky-600/10',
  },
];

const STEPS = [
  {
    step: '1',
    title: 'Create your free account',
    detail: 'Sign up in seconds with Google or email—no credit card required to start.',
  },
  {
    step: '2',
    title: 'Choose your study tool',
    detail: 'Pick Answer Generator, PDF Summarizer, MCQ Quiz, Notes Maker, or Tutor Chat.',
  },
  {
    step: '3',
    title: 'Enter a question or upload a PDF',
    detail: 'Set your subject, difficulty level, answer length, or preferred language.',
  },
  {
    step: '4',
    title: 'Get AI-generated results',
    detail: 'Review structured outputs, practice interactively, save to history, or export as PDF.',
  },
];

const PRICING = [
  {
    id: 'free' as const,
    name: 'Free Plan',
    price: '₹0',
    period: '/month',
    audience: 'For getting started with daily study tasks',
    cta: 'Start for Free',
    highlighted: false,
    items: [
      '5 AI requests per day',
      'Basic answer generator (EN / HI / GU)',
      'Up to 5 MCQs per practice quiz',
      'PDF summaries up to 5 MB',
      'Full assignment & deadline manager',
    ],
  },
  {
    id: 'basic' as const,
    name: 'Basic Plan',
    price: '₹99',
    period: '/month',
    audience: 'For regular coursework and semester prep',
    cta: 'Choose Basic',
    highlighted: true,
    items: [
      '100 AI requests per month',
      'Full detailed answer generator',
      'PDF summaries up to 12 MB with chapter notes',
      'Up to 15 MCQs per quiz with explanations',
      'Smart Notes Maker with PDF export',
    ],
  },
  {
    id: 'pro' as const,
    name: 'Pro Plan',
    price: '₹199',
    period: '/month',
    audience: 'For competitive exams & heavy workloads',
    cta: 'Upgrade to Pro',
    highlighted: false,
    items: [
      '500 AI requests per month',
      'Priority AI processing across all 6 tools',
      'Extended PDF processing up to 25 MB',
      'Up to 25 MCQs per quiz & full tutor threads',
      'Unlimited saved notes, answers & PDF exports',
    ],
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onOpenAuth,
  isAuthenticated,
  onGoToDashboard,
}) => {
  const [legalModal, setLegalModal] = useState<LegalModalType>(null);
  const [contactSent, setContactSent] = useState(false);
  const [contactEmail, setContactEmail] = useState('');
  const [contactMsg, setContactMsg] = useState('');
  const [previewTool, setPreviewTool] = useState<'answer' | 'mcq' | 'pdf'>('answer');

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactEmail.trim() || !contactMsg.trim()) return;
    setContactSent(true);
    setContactEmail('');
    setContactMsg('');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#home"
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-violet-600 text-white flex items-center justify-center shadow-sm">
              <GraduationCap className="w-4 h-4" />
            </span>
            <span>StudyMate AI</span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#home"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Home
            </a>
            <a
              href="#features"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#pricing"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Pricing
            </a>
            <a
              href="#about"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              About Us
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {isAuthenticated ? (
              <button
                onClick={onGoToDashboard}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-700 hover:to-violet-700 transition-all shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LayoutDashboard className="w-4 h-4" />
                Open Dashboard
              </button>
            ) : (
              <>
                <button
                  onClick={() => onOpenAuth('login')}
                  className="px-3.5 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Login
                </button>
                <button
                  onClick={() => onOpenAuth('register')}
                  className="px-4 py-2 text-sm font-semibold text-white rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-700 hover:to-violet-700 transition-all shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Get Started
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section
          id="home"
          className="pt-14 pb-20 lg:pt-20 lg:pb-24 bg-gradient-to-br from-sky-50 via-indigo-50/80 to-violet-100/70 border-b border-indigo-100"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-12 gap-12 items-center">
              <div className="lg:col-span-6 space-y-6">
                <p className="text-sm font-semibold text-indigo-700">
                  Built for School, College, Engineering &amp; Competitive Exam Students
                </p>
                <h1 className="text-[clamp(2.25rem,4vw,3.75rem)] font-extrabold tracking-tight text-slate-900 leading-[1.08] [text-wrap:balance]">
                  Study Smarter, Not Harder{' '}
                  <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 bg-clip-text text-transparent">
                    with AI.
                  </span>
                </h1>
                <p className="text-base sm:text-lg text-slate-700 leading-relaxed max-w-xl">
                  Your personal AI study assistant. Generate assignments, summarize PDFs, create
                  MCQs, and prepare for exams in minutes.
                </p>

                <div className="flex flex-wrap items-center gap-3.5 pt-1">
                  <button
                    onClick={() => (isAuthenticated ? onGoToDashboard() : onOpenAuth('register'))}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:from-blue-700 hover:via-indigo-700 hover:to-violet-700 shadow-md shadow-indigo-600/20 transition-all cursor-pointer whitespace-nowrap"
                  >
                    Start for Free
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <a
                    href="#features"
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-slate-800 bg-white border border-indigo-200 rounded-xl hover:bg-indigo-50/70 hover:text-indigo-900 transition-colors whitespace-nowrap shadow-xs"
                  >
                    Explore Features
                  </a>
                </div>

                <div className="pt-4 border-t border-indigo-200/70 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-600">
                  <span>English, Hindi &amp; Gujarati support</span>
                  <span aria-hidden="true">·</span>
                  <span>Direct PDF upload &amp; export</span>
                  <span aria-hidden="true">·</span>
                  <span>Free daily credits included</span>
                </div>
              </div>

              {/* Interactive Dashboard Preview + Generated Study Scene */}
              <div className="lg:col-span-6">
                <div className="rounded-2xl border border-indigo-200/80 bg-white/80 backdrop-blur-xs p-3 sm:p-4 shadow-xl shadow-indigo-900/10">
                  <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
                    {/* Preview Window Bar */}
                    <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-4 bg-gradient-to-r from-slate-900 to-indigo-950 text-white">
                      <span className="text-xs font-semibold text-slate-100 whitespace-nowrap">
                        StudyMate Workspace Preview
                      </span>
                      <div className="flex items-center gap-1 p-1 bg-white/10 rounded-lg">
                        <button
                          type="button"
                          onClick={() => setPreviewTool('answer')}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                            previewTool === 'answer'
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-200 hover:text-white'
                          }`}
                        >
                          Answers
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewTool('pdf')}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                            previewTool === 'pdf'
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-200 hover:text-white'
                          }`}
                        >
                          PDF Notes
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewTool('mcq')}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                            previewTool === 'mcq'
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-200 hover:text-white'
                          }`}
                        >
                          Quiz
                        </button>
                      </div>
                    </div>

                    {/* Preview Content */}
                    <div className="p-4 sm:p-5 space-y-4">
                      <div className="relative h-44 rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                        <img
                          src="/src/assets/images/hero_study_workspace_1797242078400.jpg"
                          alt="Student studying on a modern sunlit desk with StudyMate AI"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-900/20 to-transparent flex items-end p-4">
                          <div className="text-white">
                            <p className="text-xs text-slate-200">
                              Sample Workspace View · Semester Exam Prep
                            </p>
                            <p className="text-sm font-semibold mt-0.5">
                              {previewTool === 'answer' &&
                                'Thermodynamics: First Law Explained with Examples'}
                              {previewTool === 'pdf' &&
                                'Operating_Systems_Ch4_Deadlocks.pdf · 18 pages summarized'}
                              {previewTool === 'mcq' &&
                                'Organic Chemistry Practice · 10 Medium MCQs Ready'}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-3">
                        <div className="p-3 rounded-lg border border-blue-100 bg-blue-50/70">
                          <p className="text-xs text-blue-700 font-medium">Assignments</p>
                          <p className="text-lg font-bold font-mono tabular-nums text-blue-950 mt-0.5">
                            12
                          </p>
                        </div>
                        <div className="p-3 rounded-lg border border-violet-100 bg-violet-50/70">
                          <p className="text-xs text-violet-700 font-medium">PDFs Parsed</p>
                          <p className="text-lg font-bold font-mono tabular-nums text-violet-950 mt-0.5">
                            8
                          </p>
                        </div>
                        <div className="p-3 rounded-lg border border-emerald-100 bg-emerald-50/70">
                          <p className="text-xs text-emerald-700 font-medium">Quiz Score</p>
                          <p className="text-lg font-bold font-mono tabular-nums text-emerald-900 mt-0.5">
                            90%
                          </p>
                        </div>
                      </div>

                      {previewTool === 'answer' && (
                        <div className="p-3.5 rounded-lg border border-slate-200 bg-white space-y-1.5">
                          <p className="text-xs font-semibold text-blue-700">
                            Example Answer Output · Medium · English
                          </p>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            The First Law of Thermodynamics states that energy cannot be created or
                            destroyed, only transformed between heat (Q) and mechanical work (W):{' '}
                            <span className="font-mono text-slate-900">ΔU = Q - W</span>.
                          </p>
                        </div>
                      )}
                      {previewTool === 'pdf' && (
                        <div className="p-3.5 rounded-lg border border-slate-200 bg-white space-y-1.5">
                          <p className="text-xs font-semibold text-violet-700">
                            Extracted Chapter Takeaways · 4 Key Exam Questions
                          </p>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            Covers Coffman&apos;s four deadlock conditions (Mutual Exclusion, Hold and
                            Wait, No Preemption, Circular Wait) and Banker&apos;s Algorithm safety checks.
                          </p>
                        </div>
                      )}
                      {previewTool === 'mcq' && (
                        <div className="p-3.5 rounded-lg border border-slate-200 bg-white space-y-1.5">
                          <p className="text-xs font-semibold text-blue-700">
                            Interactive Quiz Mode · Instant Explanations
                          </p>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            Select an option, submit your test, and inspect line-by-line reasoning
                            for every correct and incorrect choice.
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Six Feature Cards */}
        <section id="features" className="py-20 bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-indigo-700">Core Study Toolkit</p>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 mt-2 [text-wrap:balance]">
                Six dedicated AI tools built around how students actually study.
              </h2>
              <p className="text-slate-600 mt-3 text-base leading-relaxed">
                Every workflow connects directly to your saved library so notes, quizzes, PDF
                summaries, and assignment deadlines stay organized in one place.
              </p>
            </div>

            <div className="mt-12 grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.num}
                    className={`group bg-[#FAFBFD] rounded-2xl border border-slate-200 p-6 hover:bg-white hover:shadow-lg transition-all duration-200 flex flex-col justify-between ${feat.hoverBorder}`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span
                          className={`w-11 h-11 rounded-xl flex items-center justify-center transition-transform duration-200 group-hover:scale-105 ${feat.iconStyle}`}
                        >
                          <Icon className="w-5 h-5" />
                        </span>
                        <span className="font-mono text-xs font-semibold text-slate-400 tabular-nums">
                          {feat.num}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 mt-5">{feat.title}</h3>
                      <p className="text-sm text-slate-600 leading-relaxed mt-2">
                        {feat.description}
                      </p>
                    </div>
                    <p className="text-xs font-semibold text-indigo-700 mt-5 pt-4 border-t border-slate-200/70">
                      {feat.outcome}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works — Rich Deep Midnight-Indigo Contrast Band */}
        <section className="py-20 bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white border-b border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-sky-400">How It Works</p>
              <h2 className="text-3xl font-bold tracking-tight text-white mt-2">
                From question or PDF to exam-ready notes in four steps.
              </h2>
            </div>

            <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {STEPS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur-xs p-6 flex flex-col hover:bg-white/[0.1] transition-colors"
                >
                  <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-violet-500 text-white font-mono text-sm font-bold flex items-center justify-center tabular-nums shadow-md shadow-blue-600/25">
                    0{item.step}
                  </span>
                  <h3 className="text-base font-bold text-white mt-5">{item.title}</h3>
                  <p className="text-sm text-slate-300 leading-relaxed mt-2">{item.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing Section */}
        <section
          id="pricing"
          className="py-20 bg-gradient-to-b from-[#F4F7FB] to-white border-b border-slate-200"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-indigo-700">Simple Student Pricing</p>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 mt-2">
                Start free, upgrade only when exams ramp up.
              </h2>
              <p className="text-slate-600 mt-3 text-base">
                Transparent INR pricing with instant Razorpay checkout support and server-verified
                credit limits.
              </p>
            </div>

            <div className="mt-12 grid lg:grid-cols-3 gap-6 items-stretch">
              {PRICING.map((plan) => (
                <div
                  key={plan.id}
                  className={`rounded-2xl p-7 flex flex-col justify-between border transition-all ${
                    plan.highlighted
                      ? 'bg-gradient-to-b from-indigo-50/90 via-white to-white border-indigo-500 shadow-lg shadow-indigo-600/10 ring-1 ring-indigo-500/20'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-lg font-bold text-slate-900">{plan.name}</h3>
                      {plan.highlighted && (
                        <span className="text-xs font-bold text-indigo-700">
                          Most Popular
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-500 mt-1">{plan.audience}</p>

                    <div className="mt-6 flex items-baseline gap-1">
                      <span
                        className={`text-4xl font-extrabold font-mono tabular-nums ${
                          plan.highlighted ? 'text-indigo-700' : 'text-slate-900'
                        }`}
                      >
                        {plan.price}
                      </span>
                      <span className="text-sm text-slate-500">{plan.period}</span>
                    </div>

                    <ul className="mt-6 space-y-3 border-t border-slate-100 pt-6">
                      {plan.items.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5 text-sm text-slate-700">
                          <Check className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    onClick={() =>
                      isAuthenticated
                        ? onGoToDashboard()
                        : onOpenAuth('register', plan.id)
                    }
                    className={`mt-8 w-full py-2.5 px-4 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                      plan.highlighted
                        ? 'text-white bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:from-blue-700 hover:to-violet-700 shadow-md shadow-indigo-600/20'
                        : 'text-slate-900 bg-slate-100 hover:bg-slate-200'
                    }`}
                  >
                    {plan.cta}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* About Us & Attributable Student Stories */}
        <section id="about" className="py-20 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-12 gap-12 items-start">
              <div className="lg:col-span-5 space-y-4">
                <p className="text-sm font-semibold text-violet-700">About StudyMate AI</p>
                <h2 className="text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                  Designed to clarify tough concepts, not confuse beginners.
                </h2>
                <p className="text-slate-600 leading-relaxed text-base">
                  Whether you are finishing a Class 12 science assignment, preparing semester lab
                  vivas in engineering college, or revising competitive exam syllabi, StudyMate AI
                  breaks dense chapters into structured notes, regional-language explanations, and
                  testable quizzes.
                </p>
                <div className="pt-2 grid grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200">
                    <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                      3 Languages
                    </p>
                    <p className="text-xs text-slate-600 mt-1">
                      English, Hindi &amp; Gujarati answer generation
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200">
                    <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                      6 Tools
                    </p>
                    <p className="text-xs text-slate-600 mt-1">
                      Unified workspace with saved history
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 grid sm:grid-cols-2 gap-6">
                <article className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 flex flex-col justify-between">
                  <p className="text-sm text-slate-700 leading-relaxed">
                    &ldquo;Before mid-sems I had four 40-page Operating Systems PDFs to revise.
                    Extracting chapter-wise bullet notes and running 15-question MCQ drills cut my
                    revision prep from two weekends down to three evenings.&rdquo;
                  </p>
                  <div className="mt-6 pt-4 border-t border-slate-200 flex items-center gap-3">
                    <img
                      src="/src/assets/images/student_avatar_1_1797242078222.jpg"
                      alt="Aarav Mehta"
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-full object-cover border border-slate-200 bg-slate-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">Aarav Mehta</p>
                      <p className="text-xs text-slate-500 truncate">
                        B.Tech Computer Science · 3rd Year
                      </p>
                    </div>
                  </div>
                </article>

                <article className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 flex flex-col justify-between">
                  <p className="text-sm text-slate-700 leading-relaxed">
                    &ldquo;Switching the AI Study Assistant to Beginner mode when learning organic
                    reaction mechanisms helped me build intuition first, then step up to Advanced
                    exam questions without feeling lost.&rdquo;
                  </p>
                  <div className="mt-6 pt-4 border-t border-slate-200 flex items-center gap-3">
                    <img
                      src="/src/assets/images/student_avatar_2_1797242078084.jpg"
                      alt="Ananya Iyer"
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-full object-cover border border-slate-200 bg-slate-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">Ananya Iyer</p>
                      <p className="text-xs text-slate-500 truncate">
                        B.Sc. Life Sciences · Exam Aspirant
                      </p>
                    </div>
                  </div>
                </article>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-slate-200 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <p className="text-sm font-bold text-slate-900">StudyMate AI</p>
            <p className="text-xs text-slate-500 mt-1">
              © {new Date().getFullYear()} StudyMate AI. Student productivity &amp; academic study
              workspace.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-600">
            <a href="#about" className="hover:text-slate-900 transition-colors">
              About
            </a>
            <a href="#features" className="hover:text-slate-900 transition-colors">
              Features
            </a>
            <a href="#pricing" className="hover:text-slate-900 transition-colors">
              Pricing
            </a>
            <button
              type="button"
              onClick={() => {
                setContactSent(false);
                setLegalModal('contact');
              }}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Contact
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('terms')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Terms and Conditions
            </button>
          </div>
        </div>
      </footer>

      {/* Footer Info / Contact Modal */}
      {legalModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {legalModal === 'contact' && 'Contact StudyMate AI Support'}
                {legalModal === 'privacy' && 'Privacy Policy'}
                {legalModal === 'terms' && 'Terms and Conditions'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {legalModal === 'contact' && (
              <div className="space-y-4">
                {contactSent ? (
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">
                    Message received! Our student support team responds within 24 hours.
                  </div>
                ) : (
                  <form onSubmit={handleContactSubmit} className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Your Email
                      </label>
                      <input
                        type="email"
                        required
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        placeholder="student@university.edu"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        How can we help?
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={contactMsg}
                        onChange={(e) => setContactMsg(e.target.value)}
                        placeholder="Questions about plans, student accounts, or study tools..."
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2.5 px-4 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Mail className="w-4 h-4" />
                      Send Message
                    </button>
                  </form>
                )}
              </div>
            )}

            {legalModal === 'privacy' && (
              <div className="text-sm text-slate-600 space-y-2.5 leading-relaxed">
                <p>
                  StudyMate AI stores your assignments, generated answers, PDF summaries, quizzes,
                  and notes privately under your authenticated student account.
                </p>
                <p>
                  Uploaded PDF documents are processed strictly to generate your requested study
                  materials and are never shared publicly or sold to third parties.
                </p>
                <p>
                  You can delete individual notes, summaries, quizzes, or chat threads at any time
                  from your dashboard.
                </p>
              </div>
            )}

            {legalModal === 'terms' && (
              <div className="text-sm text-slate-600 space-y-2.5 leading-relaxed">
                <p>
                  StudyMate AI is designed as a learning, revision, and academic productivity
                  companion. Always verify citations and follow your institution&apos;s academic
                  integrity guidelines.
                </p>
                <p>
                  Free accounts receive 5 AI requests per day; Basic (₹99/month) and Pro
                  (₹199/month) plans unlock 100 and 500 monthly requests respectively.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
