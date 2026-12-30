import {courseQuiz} from "@/lib/local-study";
import {settingsStore} from "@/lib/data/stores";
import {useStore} from "@/lib/store";
import {externalAIAllowed,localNotice} from "@/lib/study-privacy";
import {ReportAI} from "@/components/app/ReportAI";
import { adaptive as buildMock } from "@/lib/study-upgrades";
import { subjectsFor } from "@/lib/preparation";
import { ReviewDeck } from "@/components/app/ReviewDeck";
import { numericalPractice, reorderOptions, shuffle } from "@/lib/practice";
import { QUESTION_BANK } from "@/lib/data/question-bank";
import { accountGeneration } from "@/lib/data/cloud-sync";
import { tasksStore } from "@/lib/data/stores";
import { newId, toISODate } from "@/lib/planner";
import { addDays } from "date-fns";
import { questionState } from "@/lib/study-session";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { batchPlan, batchDifficulty, uniqueQuestions, adaptiveDifficulty, type QuizDifficulty } from "@/lib/quiz-upgrade";
import { generateMaterialQuizFn } from "@/lib/materials.functions";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  CheckCircle2,
  Dices,
  Loader2,
  Lightbulb,
  MessageSquareText,
  RotateCcw,
  SkipForward,
  Sparkles,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { PageHeader, SubjectTag } from "@/components/app/common";
import { StudyContextFields, useStudyChoice } from "@/components/app/StudyContextFields";
import { recordCustomQuiz, recordQuiz } from "@/lib/data/actions";
import { questionHistoryStore, quizAttemptsStore } from "@/lib/data/stores";
import { SUBJECTS, getSubject, getTopicName } from "@/lib/data/subjects";
import {
  getExam,
  hasNegativeMarking,
  markingFor,
  quizMarkingFor,
  resolveStudy,
  type Marking,
} from "@/lib/study-context";
import type { Difficulty, QuizQuestion, SubjectId } from "@/lib/data/types";
import { SURPRISE_QUESTION_COUNT, revisionDue, weakAreas } from "@/lib/learning";
import { generateQuizFn } from "@/lib/quiz.functions";
import {
  DIFFICULTIES,
  QUESTION_COUNTS,
  markQuiz,
  questionMarks,
  scoreBand,
} from "@/lib/quiz";
import { cn } from "@/lib/utils";
import { MathText } from "@/components/app/RichText";

interface QuizSearch {
  subject?: SubjectId;
  topic?: string;
  surprise?: boolean;
  materials?: string[];
  customSubject?: string;
  customTopic?: string;
  count?: number;
}

export const Route = createFileRoute("/quiz")({
  staticData: { sitemap: true },
  validateSearch: (search: Record<string, unknown>): QuizSearch => {
    const subject = SUBJECTS.find((s) => s.id === search["subject"]);
    const topic = subject?.topics.find((t) => t.id === search["topic"]);
    return {
      ...(Array.isArray(search["materials"]) ? { materials: search["materials"].filter((p): p is string => typeof p === "string" && p.length < 300).slice(0,3) } : {}),
      ...(subject ? { subject: subject.id } : {}),
      ...(topic ? { topic: topic.id } : {}),
      ...(typeof search["customSubject"] === "string" && search["customSubject"].trim() ? { customSubject: search["customSubject"].slice(0, 80) } : {}),
      ...(typeof search["customTopic"] === "string" && search["customTopic"].trim() ? { customTopic: search["customTopic"].slice(0, 80) } : {}),
      ...(QUESTION_COUNTS.includes(Number(search["count"]) as never) ? { count: Number(search["count"]) } : {}),
      ...(search["surprise"] === true || search["surprise"] === "true" ? { surprise: true } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "Quiz Studio — Cognexa" },
      {
        name: "description",
        content:
          "Build an AI quiz for your exam, with step-by-step solutions and JEE/NEET-style negative marking.",
      },
      { property: "og:title", content: "Quiz Studio — Cognexa" },
      {
        property: "og:description",
        content: "Practise with quick quizzes and learn from every explanation.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: QuizStudio,
});

type Phase = "setup" | "taking" | "results";

const BAND_COPY = {
  strong: {
    label: "Strong",
    variant: "success" as const,
    text: "Great work — you've got a solid grip on this topic.",
  },
  developing: {
    label: "Developing",
    variant: "warning" as const,
    text: "Good progress. Review the explanations below and try again.",
  },
  "needs-revision": {
    label: "Needs revision",
    variant: "danger" as const,
    text: "This topic needs more revision. Add it to your planner.",
  },
};

function QuizStudio() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/quiz" });
  const generateBatch = useServerFn(generateQuizFn);
  const generateMaterialBatch = useServerFn(generateMaterialQuizFn);
  const generationRef = useRef(false);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  const [sourcePaths] = useState(search.materials ?? []);
  const [generationProgress, setGenerationProgress] = useState(0);
  const [adaptive, setAdaptive] = useState(false);
  const [choice, setChoice] = useStudyChoice({ subject: search.subject, topic: search.topic, customSubject: search.customSubject, customTopic: search.customTopic });
  const [localLabel, setLocalLabel] = useState("");
  const [actualDifficulty, setActualDifficulty] = useState<QuizDifficulty>("mixed");
  const focusPlan=useStore(settingsStore)?.preparation;
  const ownCards=focusPlan?.cards??[];
  const available = subjectsFor(choice.exam);
  const pool = QUESTION_BANK.filter(q=>available.some(s=>s.id===q.subjectId));
  const [isSurprise, setIsSurprise] = useState(false);
  const [difficulty, setDifficulty] = useState<QuizDifficulty>("medium");
  const [count, setCount] = useState<number>(search.count ?? 10);
  const [timed,setTimed] = useState(false);
  const [pace,setPace] = useState(0);
  const suggestedPace = (choice.exam==="jee-advanced" ? 240 : choice.exam==="jee" ? 145 : choice.exam==="neet" || choice.exam==="act" ? 60 : choice.exam==="sat" ? 85 : 90);
  const secondsPerQuestion = pace || suggestedPace;
  const [graphFocus,setGraphFocus] = useState("");
  const [phase, setPhase] = useState<Phase>("setup");
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number | undefined>>({});

  /** Questions whose answer the student has checked: locked, with the solution shown. */
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [focus, setFocus] = useState<"all" | "review" | "flags">("all");
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  // JEE and NEET use +4 / −1 (negative marking on by default, can be switched off);
  // every other exam uses +1 / 0.
  const examMarking = markingFor(choice.exam);
  const examHasNegative = hasNegativeMarking(choice.exam);
  const [negativeMarking, setNegativeMarking] = useState(examHasNegative);
  useEffect(() => setNegativeMarking(hasNegativeMarking(choice.exam)), [choice.exam]);
  /** Scheme used by the quiz on screen, fixed when it was generated. */
  const [quizMarking, setQuizMarking] = useState<Marking>(examMarking);

  const answeredCount = questions.filter((q) => answers[q.id] !== undefined).length;
  const marked = markQuiz(questions, answers, quizMarking);
  const band = scoreBand(marked.percent);

  const [loading, setLoading] = useState<"ai" | "surprise" | null>(null);

  const startPractice = (pool: QuizQuestion[], label: string, retry = false) => {
    if (generationRef.current || !pool.length) return;
    if (!retry) {
      setQuizMarking(label==="Recall cards"?{correct:1,wrong:0}:quizMarkingFor(choice.exam, negativeMarking));
      setActualDifficulty("mixed");
      setIsSurprise(false);
      setLocalLabel(label);
    }
    setQuestions(shuffle(pool).map(q => retry && !localLabel ? q : reorderOptions(q)));
    setAnswers({});
    setChecked({});
    setFlagged({});
    setFocus("all");
    setPhase("taking");
    window.scrollTo({ top: 0 });
  };

  const runAi = async (kind: "ai" | "surprise", topics: QuizTopicInput[], n: number) => {
    if(!externalAIAllowed()){startPractice(shuffle(pool).slice(0,5),"Sample mix");return;}
    if (generationRef.current) return;
    const scope = accountGeneration();
    generationRef.current = true;
    setLoading(kind);
    setGenerationProgress(0);
    const accumulated: QuizQuestion[] = [];
    const previous = questionHistoryStore.get().slice(-60);
    try {
      const plan = batchPlan(n);
      for (const [batchIndex, batchCount] of plan.entries()) {
        const mixedTopics = topics.map(t => ({ ...t, difficulty: t.difficulty === "mixed" ? batchDifficulty("mixed", batchIndex) : t.difficulty }));
        let accepted: QuizQuestion[] = [];
        for (let attempt = 0; attempt < 3; attempt++) {
          const request = { topics: mixedTopics, count: batchCount, exam: choice.exam, level: choice.level, exclude: [...previous, ...accumulated.map(q => q.prompt)].slice(-90) };
          const res = sourcePaths.length
            ? await generateMaterialBatch({ data: { request, paths: sourcePaths } })
            : await generateBatch({ data: request });
          if (!active.current || scope !== accountGeneration()) return;
          // Failed calls may already be billed: stop rather than automatically replaying them.
          if (!res.ok) throw new Error("Couldn't finish this batch. Your quiz hasn't started; try again when ready.");
          accepted = uniqueQuestions(res.questions, request.exclude);
          if (accepted.length === batchCount) break;
        }
        if (accepted.length !== batchCount) throw new Error("Some questions repeated. Please generate a new quiz.");
        accumulated.push(...accepted);
        setGenerationProgress(accumulated.length);
      }
      if (accumulated.length !== n) throw new Error("The quiz is incomplete. Please try again.");
      questionHistoryStore.set(prev => [...prev, ...accumulated.map(q => q.prompt)].slice(-1000));
      setLocalLabel("");
      setActualDifficulty(kind === "surprise" ? "mixed" : topics[0]?.difficulty ?? difficulty);
      setIsSurprise(kind === "surprise");
      setQuizMarking(quizMarkingFor(choice.exam, negativeMarking));
      setQuestions(accumulated.map((q, i) => ({ ...q, id: q.id + "-" + i })));
      setFlagged({}); setFocus("all"); setAnswers({}); setChecked({}); setPhase("taking");
      window.scrollTo({ top: 0 });
    } catch (e) { if (active.current && scope === accountGeneration()) toast.error(e instanceof Error ? e.message : "Couldn't generate a quiz. Please try again."); }
    finally { generationRef.current = false; setLoading(null); }
  };

  const generate = () => {
    const r = resolveStudy(choice, { topicRequired: true });
    if (!r.ok) {
      toast.error(r.error);
      return;
    }
    const { subjectId, subjectName, topicId, topicName } = r.value;
    void runAi(
      "ai",
      [
        {
          ...(subjectId ? { subjectId } : {}),
          subjectName,
          topicId: topicId ?? topicName ?? subjectName,
          topicName: topicName ?? subjectName,
          difficulty: adaptive && subjectId && topicId ? adaptiveDifficulty(quizAttemptsStore.get(), subjectId, topicId).difficulty : difficulty,
        },
      ],
      count,
    );
  };

  const surprise = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const attempts = quizAttemptsStore.get().filter(a=>!a.isDemo && (!a.exam || a.exam===getExam(choice.exam).label) && available.some(s=>s.id===a.subjectId));
    const seen = new Set<string>();
    const topics: QuizTopicInput[] = [];
    const named = (subjectId: SubjectId, topicId: string) => ({
      subjectId,
      subjectName: getSubject(subjectId).name,
      topicId,
      topicName: getTopicName(subjectId, topicId),
    });
    for (const t of [...revisionDue(attempts, today), ...weakAreas(attempts)]) {
      const k = `${t.subjectId}:${t.topicId}`;
      if (seen.has(k) || topics.length >= SURPRISE_QUESTION_COUNT) continue;
      seen.add(k);
      topics.push({ ...named(t.subjectId, t.topicId), difficulty: "easy" });
    }
    // Fill with random stretch topics when little is due.
    const all = available.flatMap((s) => s.topics.map((t) => ({ subjectId: s.id, topicId: t.id })))
      .filter((t) => !seen.has(`${t.subjectId}:${t.topicId}`))
      .sort(() => Math.random() - 0.5);
    while (topics.length < SURPRISE_QUESTION_COUNT && all.length) {
      const t = all.pop();
      if (!t) break;
      topics.push({ ...named(t.subjectId, t.topicId), difficulty: "hard" });
    }
    void runAi("surprise", topics, SURPRISE_QUESTION_COUNT);
  };

  const states = questions.map(q => questionState(answers[q.id], !!checked[q.id], q.answerIndex, phase === "results"));
  const open = states.filter(state => state === "Open").length;
  const review = (i: number) => states[i] === "Skipped" || states[i] === "Incorrect";
  const visible = (i: number) => focus === "all" || (focus === "review" ? review(i) : !!flagged[questions[i]!.id]);

  useEffect(() => {
    if (phase !== "taking") return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [phase]);

  const submitted = useRef(false);
  useEffect(()=>{ if(phase==="taking") submitted.current=false; },[phase]);
  const submit = (expired=false) => {
    if (submitted.current) return;
    if (!expired && open && !window.confirm("Submit with " + open + " unanswered? These will score zero.")) return;
    submitted.current=true;
    setFocus("all");
    const exam = localLabel==="Recall cards"?getExam("general").label:getExam(choice.exam).label;
    // Typed subjects are saved separately so built-in subject stats and revision stay accurate.
    setGraphFocus("");
    const builtIn = questions.filter((q) => !q.subjectLabel);
    if (builtIn.length) {
      const saved = recordQuiz(builtIn, answers, {
        difficulty: actualDifficulty,
        source: isSurprise ? "surprise" : "studio",
        marking: quizMarking,
        exam,
      });
      setGraphFocus(saved.find(r=>r.correct<r.total)?.id ?? "");
    }
    const typedRows = recordCustomQuiz(questions, answers, {
      difficulty: actualDifficulty,
      exam,
      level: localLabel==="Recall cards"?(focusPlan?.term||"Independent study"):choice.level,
      marking: quizMarking,
    });
    const missed = typedRows.find(r=>r.correct<r.total);
    if (missed) setGraphFocus(missed.id);
    const marks = markQuiz(questions, answers, quizMarking);
    toast.success(`Quiz saved to My Progress — ${marks.marks}/${marks.maxMarks} marks`);
    setPhase("results");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <>
      <PageHeader
        title="Quiz Studio"
        description="Pick your exam, class, subject and topic — or type your own — and test yourself."
        actions={
          phase !== "setup" && (
            <Button variant="outline" size="sm" onClick={() => {
              if (phase === "taking" && !window.confirm("Leave this unfinished quiz and discard its answers?")) return;
              setPhase("setup");
            }}>
              <RotateCcw /> New quiz
            </Button>
          )
        }
      />

      {phase === "setup" && (
        <Card className="max-w-3xl">
          <CardHeader>
            <CardTitle>Set up your quiz</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {ownCards.length>0 && <section className="space-y-2 rounded-xl border p-4">
              <h2 className="font-semibold">Quiz from your cards</h2>
              <p className="text-sm text-muted-foreground">Use at least two different answers per course. Other cards supply the wrong options.</p>
              {[...new Set(ownCards.map(c=>c.course))].map(course=><button key={course} className="block max-w-full break-words rounded-lg border px-3 py-2 text-left disabled:opacity-50" disabled={!!loading||!courseQuiz(ownCards,course).length} onClick={()=>startPractice(courseQuiz(shuffle(ownCards),course),"Recall cards")}>Quiz · {course}</button>)}
            </section>}
            {search.surprise && <Button variant="hero" disabled={!!loading} onClick={()=>{
              void navigate({ search: {}, replace: true });
              surprise();
            }}>Generate 5 surprise questions</Button>}
            <section className="space-y-2 rounded-xl border p-4">
              <label className="flex items-center gap-2 font-medium"><input type="checkbox" disabled={!!loading} checked={timed} onChange={e=>setTimed(e.target.checked)}/>Timed mock test</label>
              {timed && <>
                <label className="block text-sm">Pace per question
                  <select className="mt-1 block w-full rounded-lg border bg-background p-2" disabled={!!loading} value={pace} onChange={e=>setPace(Number(e.target.value))}>
                    <option value={0}>{getExam(choice.exam).label} practice · {suggestedPace} seconds</option>
                    {[30,60,90,120,180,240].map(n=><option key={n} value={n}>{n} seconds</option>)}
                  </select>
                </label>
                <p className="text-xs text-muted-foreground">Choose a practice set below. Your timer starts when questions appear. Answers are marked on submission or when time runs out. Stay on this page. Practice timings are adjustable.</p>
              </>}
            </section>
            {!sourcePaths.length && <section className="space-y-3 rounded-xl border bg-gradient-soft p-4">
              <div>
                <h2 className="font-semibold">Quick practice</h2>
                <p className="mt-1 text-xs text-muted-foreground">No AI or sign-in required. Uses the marking scheme below.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" disabled={!!loading} onClick={() =>
                  startPractice(numericalPractice(Math.floor(Math.random() * 12)).filter(q=>available.some(s=>s.id===q.subjectId)), "Numerical drill")}>
                  {choice.exam === "sat" || choice.exam === "act" ? "2 math numericals" : choice.exam === "neet" ? "3 physics & chemistry numericals" : "5 PCM numericals"}
                </Button>
                <Button variant="outline" disabled={!!loading} onClick={() =>
                  startPractice(shuffle(pool).slice(0, 10), "Sample bank")}>
                  10 mixed samples
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {available.map(s => (
                  <button key={s.id} disabled={!!loading} className="rounded-full border bg-card px-3 py-2 text-xs hover:border-primary"
                    onClick={() => startPractice(QUESTION_BANK.filter(q => q.subjectId === s.id), s.name + " sample bank")}>
                    {s.name}
                  </button>
                ))}
              </div>
            </section>}
            <fieldset disabled={!!loading} className="min-w-0 space-y-5">
            {!sourcePaths.length && <div className="rounded-xl border p-4">
              <Button disabled={!!loading || !pool.length} onClick={()=>{
                const history=quizAttemptsStore.get().filter(r=>!r.exam || r.exam===getExam(choice.exam).label);
                setTimed(true);
                startPractice(buildMock(shuffle(pool),history),"Adaptive mock");
              }}>Start adaptive mock</Button>
              <p className="mt-2 text-sm text-muted-foreground">10 timed sample questions for your selected exam. Up to six slots prioritise missed topics. Starts mixed if there’s no matching history.</p>
            </div>}
            <StudyContextFields choice={choice} onChange={setChoice} />
            {sourcePaths.length > 0 && <p className="text-sm text-primary-glow">Quiz from your selected study materials</p>}
            <div className="flex items-center justify-between gap-3"><span className="text-sm">Adaptive difficulty</span><Switch checked={adaptive} onCheckedChange={setAdaptive} aria-label="Adaptive difficulty" /></div>
            {adaptive && choice.subject !== "__custom" && <p className="text-xs text-muted-foreground">{adaptiveDifficulty(quizAttemptsStore.get(), choice.subject as SubjectId, choice.topic).reason}</p>}
            <Field label="Difficulty">
              <Segmented
                options={[...DIFFICULTIES, "mixed"].map((d) => ({
                  value: d,
                  label: d.charAt(0).toUpperCase() + d.slice(1),
                }))}
                value={difficulty}
                onChange={(v) => setDifficulty(v as QuizDifficulty)}
                ariaLabel="Difficulty"
              />
            </Field>
            <Field label="Number of questions">
              <Segmented
                options={QUESTION_COUNTS.map((c) => ({
                  value: String(c),
                  label: `${c} questions`,
                }))}
                value={String(count)}
                onChange={(v) => setCount(Number(v))}
                ariaLabel="Number of questions"
              />
            </Field>
            {examHasNegative ? (
              <div className="flex items-start justify-between gap-4 rounded-xl border bg-surface px-4 py-3">
                <div>
                  <p className="text-sm font-medium">Negative marking</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {getExam(choice.exam).label} style: {signed(examMarking.correct)} for a correct
                    answer, {signed(examMarking.wrong)} for a wrong one, 0 if you skip. On by default
                    for this exam.
                  </p>
                </div>
                <Switch
                  checked={negativeMarking}
                  onCheckedChange={setNegativeMarking}
                  aria-label="Negative marking"
                />
              </div>
            ) : (
              <div className="rounded-xl border bg-surface px-4 py-3">
                <p className="text-sm font-medium">Marking</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {getExam(choice.exam).label} style: {signed(examMarking.correct)} for a correct
                  answer, no marks taken off for a wrong one.
                </p>
              </div>
            )}
            </fieldset>
            <div className="flex flex-wrap gap-2">
              <Button variant="hero" size="lg" onClick={generate} disabled={!externalAIAllowed() || loading !== null}>
                {loading === "ai" ? <Loader2 className="animate-spin" /> : <Sparkles />} Generate AI quiz
              </Button>
              <Button variant="soft" size="lg" onClick={surprise} disabled={loading !== null}>
                {loading === "surprise" ? <Loader2 className="animate-spin" /> : <Dices />} Surprise me
              </Button>
            </div>
            {loading && <p role="status" className="text-sm text-primary-glow">Generating questions · {generationProgress}/{loading === "surprise" ? SURPRISE_QUESTION_COUNT : count}</p>}
            <p className="text-xs text-muted-foreground">
              {localNotice}
            </p>
          </CardContent>
        </Card>
      )}

      {phase === "results" && (
        <Card className="mb-6 bg-gradient-soft">
          <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
            <div className="flex min-w-24 shrink-0 flex-col items-center justify-center rounded-2xl bg-background/50 px-3 py-3">
              <span className="font-display text-3xl font-semibold">
                {marked.marks}
                <span className="text-lg text-muted-foreground">/{marked.maxMarks}</span>
              </span>
              <span className="text-xs text-muted-foreground">marks</span>
              <span className="mt-1 text-center text-[11px] leading-tight text-muted-foreground">
                {marked.correct} right · {marked.wrong} wrong · {marked.unanswered} skipped
              </span>
            </div>
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={BAND_COPY[band].variant}>
                  {BAND_COPY[band].label}
                </Badge>
                {localLabel ? <Badge variant="soft">{localLabel}</Badge> : isSurprise ? (
                  <span className="text-sm text-muted-foreground">
                    Surprise mix · {new Set(questions.map((q) => q.topicId)).size} topics
                  </span>
                ) : (
                  questions[0] && (
                    <>
                      <QuestionSubject q={questions[0]} />
                      <span className="text-sm text-muted-foreground">
                        {getTopicName(questions[0].subjectId, questions[0].topicId)} · {actualDifficulty} ·{" "}
                        {getExam(choice.exam).label} {choice.level}
                      </span>
                    </>
                  )
                )}
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                {BAND_COPY[band].text}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Accuracy: {marked.correct + marked.wrong ? Math.round(marked.correct / (marked.correct + marked.wrong) * 100) : 0}% · Marking: {signed(quizMarking.correct)} correct, {signed(quizMarking.wrong)} wrong, 0
                skipped.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 sm:max-w-48">
              {questions.some((_, i) => review(i)) && (
                <Button variant="hero" onClick={() => startPractice(questions.filter((_, i) => review(i)), "", true)}>Retry missed</Button>
              )}
              <Button variant="outline" onClick={() => startPractice(questions, "", true)}>Retake all</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {phase === "results" && <Link className="block my-4 font-medium underline" to="/progress" search={{view:"errorgraph",focus:graphFocus}}>Open ErrorGraph</Link>}
      {phase === "results" && <ReviewDeck cards={questions} />}
      {phase === "results" && <section className="mb-6 max-w-3xl space-y-2" aria-label="Topic performance">
        <h2 className="text-lg font-semibold">Topic performance</h2>
        {[...new Set(questions.map(q => q.topicId))].map(topic => {
          const qs = questions.filter(q => q.topicId === topic);
          const first = qs[0]; if (!first) return null;
          const score = markQuiz(qs, answers, quizMarking);
          return <div key={topic} className="flex flex-wrap justify-between gap-2 border-b py-2 text-sm">
            <span>{first.subjectLabel ? topic : getTopicName(first.subjectId, topic)}</span>
            <span className="text-muted-foreground">{score.correct}/{qs.length} correct · {score.wrong > 0 || score.unanswered > 0 ? "Review the worked solutions" : "All correct"}</span>
            {!first.subjectLabel && (score.wrong > 0 || score.unanswered > 0) && (
              <button className="text-xs font-medium text-primary underline" onClick={() => {
                const date = toISODate(addDays(new Date(), 1));
                const title = "Review " + getTopicName(first.subjectId, topic);
                if (tasksStore.get().some(t => t.date === date && t.title === title && t.subjectId === first.subjectId)) {
                  toast.info("Already planned for tomorrow.");
                  return;
                }
                tasksStore.set(tasks => [...tasks, { id: newId("task"), date, title, subjectId: first.subjectId, durationMin: 15, done: false }]);
                toast.success("Added a 15-minute review to tomorrow’s plan.");
              }}>Plan review tomorrow</button>
            )}
          </div>;
        })}
      </section>}
      {phase !== "setup" && (
        <div className="max-w-3xl space-y-4">
          {phase === "taking" && timed && <MockClock seconds={questions.length*secondsPerQuestion} finish={()=>submit(true)}/>}
          {phase === "taking" && localLabel && <p className="text-sm text-muted-foreground">{localLabel} · Local practice · No AI used</p>}
          <section id="question-navigator" tabIndex={-1} className="surface-card p-4" aria-label="Question navigator">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <strong>{phase === "results" ? "Review solutions" : answeredCount + " of " + questions.length + " answered"}</strong>
              {phase === "results" ? (
                <div className="flex flex-wrap gap-1">
                  {(["all", "review", "flags"] as const).map(mode => (
                    <Button key={mode} size="sm" aria-pressed={focus === mode}
                      variant={focus === mode ? "soft" : "ghost"} onClick={() => setFocus(mode)}>
                      {mode === "all" ? "All" : mode === "review" ? "Wrong & skipped" : "Flagged"}
                    </Button>
                  ))}
                </div>
              ) : <span>{open} open · {questions.length - open - answeredCount} skipped</span>}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {questions.map((q, i) => visible(i) && (
                <button key={q.id} type="button"
                  aria-label={"Question " + (i + 1) + ", " + states[i] + (flagged[q.id] ? ", flagged" : "")}
                  onClick={() => document.getElementById("question-" + i)?.focus()}
                  className={cn("min-h-10 min-w-10 rounded-lg border px-2 text-xs font-medium",
                    states[i] === "Answered" && "bg-primary text-primary-foreground",
                    states[i] === "Correct" && "bg-success/15",
                    states[i] === "Incorrect" && "bg-destructive/15",
                    flagged[q.id] && "ring-2 ring-primary")}>
                  {i + 1}{states[i] === "Correct" ? " ✓" : states[i] === "Incorrect" ? " ×" : states[i] === "Skipped" ? " –" : ""}
                </button>
              ))}
            </div>
            {!questions.some((_,i) => visible(i)) && <p className="text-sm">{focus === "review" ? "All answers correct." : "No flagged questions."}</p>}
          </section>
          {questions.map((q, qi) => visible(qi) && (
            <Card key={q.id} id={"question-" + qi} tabIndex={-1} className="scroll-mt-20">
              <CardContent className="p-5 sm:p-6">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Question {qi + 1} of {questions.length} · {states[qi]}
                  </span>
                  <button className="ml-auto rounded-lg border px-3 py-2 text-xs aria-pressed:bg-primary/15"
                    aria-pressed={!!flagged[q.id]} onClick={() => setFlagged(prev => ({ ...prev, [q.id]: !prev[q.id] }))}>
                    {flagged[q.id] ? "Flagged" : "Flag"}
                  </button>
                  <Badge variant="soft" className="capitalize">
                    {q.difficulty}
                  </Badge>
                </div>
                {(isSurprise || localLabel) && (
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <QuestionSubject q={q} />
                    <span className="text-xs text-muted-foreground">
                      {getTopicName(q.subjectId, q.topicId)}
                    </span>
                  </div>
                )}
                <p className="font-medium"><MathText text={q.prompt} /></p>
                {!localLabel && <ReportAI source="Quiz" content={q.prompt+" "+q.explanation}/>} 
                <div
                  className="mt-4 grid gap-2"
                  role="radiogroup"
                  aria-label={`Question ${qi + 1}`}
                >
                  {q.options.map((opt, oi) => {
                    const picked = answers[q.id] === oi;
                    const showResult = phase === "results" || (checked[q.id] === true && answers[q.id] !== undefined);
                    const isAnswer = oi === q.answerIndex;
                    return (
                      <button
                        key={oi}
                        type="button"
                        role="radio"
                        aria-checked={picked}
                        disabled={showResult || checked[q.id] === true}
                        onClick={() => setAnswers((a) => ({ ...a, [q.id]: oi }))}
                        className={cn(
                          "flex items-center gap-3 rounded-xl border bg-background/45 px-4 py-3 text-left text-sm text-foreground transition-colors disabled:opacity-100",
                          !showResult &&
                            (picked
                              ? "border-primary bg-primary/15 font-medium"
                              : "hover:border-primary/50 hover:bg-card-elevated"),
                          showResult && isAnswer && "border-success/60 bg-success/10",
                          showResult &&
                            picked &&
                            !isAnswer &&
                            "border-destructive/60 bg-destructive/10",
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs",
                            picked &&
                              !showResult &&
                              "border-primary bg-primary text-primary-foreground",
                          )}
                        >
                          {String.fromCharCode(65 + oi)}
                        </span>
                        <span className="min-w-0 flex-1"><MathText text={opt} /></span>
                        {showResult && isAnswer && <CheckCircle2 className="size-4 text-success" />}
                        {showResult && picked && !isAnswer && (
                          <XCircle className="size-4 text-destructive" />
                        )}
                      </button>
                    );
                  })}
                </div>
                {phase === "taking" && !checked[q.id] && (
                  <div className="mt-3 flex flex-wrap justify-end gap-2">
                    {answers[q.id] !== undefined && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setAnswers((a) => {
                            const next = { ...a };
                            delete next[q.id];
                            return next;
                          })
                        }
                      >
                        Clear answer
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setAnswers((a) => {
                          const next = { ...a };
                          delete next[q.id];
                          return next;
                        });
                        setChecked((c) => ({ ...c, [q.id]: true }));
                      }}
                    >
                      <SkipForward /> Skip (0 marks)
                    </Button>
                    <Button
                      variant="soft"
                      size="sm"
                      disabled={timed || answers[q.id] === undefined}
                      onClick={() => setChecked((c) => ({ ...c, [q.id]: true }))}
                    >
                      <CheckCircle2 /> {timed ? "Review after test" : "Check answer"}
                    </Button>
                  </div>
                )}
                {phase === "taking" && checked[q.id] && answers[q.id] === undefined && (
                  <Button variant="outline" size="sm" className="mt-3" onClick={() => setChecked(c => ({...c, [q.id]: false}))}>Undo skip</Button>
                )}
                {(phase === "results" || (checked[q.id] && answers[q.id] !== undefined)) && (
                  <Solution q={q} answer={answers[q.id]} marking={quizMarking} />
                )}
              </CardContent>
            </Card>
          ))}
          <Button variant="outline" onClick={() => document.getElementById("question-navigator")?.focus()}>Back to questions</Button>

          {phase === "taking" && (
            <div className="sticky bottom-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card/95 p-3 pl-5 shadow-card backdrop-blur">
              <span className="text-sm text-muted-foreground">
                {answeredCount}/{questions.length} answered · {open} open
                <span className="block text-xs">
                  Marking: {signed(quizMarking.correct)} right, {signed(quizMarking.wrong)} wrong
                </span>
              </span>
              <Button variant="hero" onClick={()=>submit()}>
                Submit answers
              </Button>
            </div>
          )}
        </div>
      )}
    </>
  );
}

/** Step-by-step worked solution shown once a question is checked or the quiz is submitted. */
function Solution({
  q,
  answer,
  marking,
}: {
  q: QuizQuestion;
  answer: number | undefined;
  marking: Marking;
}) {
  const steps = q.steps?.length ? q.steps : q.explanation ? [q.explanation] : [];
  const verdict =
    answer === undefined ? "Skipped" : answer === q.answerIndex ? "Correct" : "Not quite";
  return (
    <div className="mt-4 rounded-xl bg-surface px-4 py-3 text-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="font-medium">
          <span
            className={cn(
              "mr-2",
              answer === undefined
                ? "text-warning"
                : answer === q.answerIndex
                  ? "text-success"
                  : "text-destructive",
            )}
          >
            {verdict} ·
          </span>
          Step-by-step solution
        </p>
        <MarksChip value={questionMarks(q, answer, marking)} />
      </div>
      {steps.length > 0 && (
        <ol className="mt-2.5 space-y-2">
          {steps.map((step, si) => (
            <li key={si} className="flex gap-2.5">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[11px] font-semibold text-primary-glow">
                {si + 1}
              </span>
              <span className="min-w-0 text-muted-foreground"><MathText text={step} /></span>
            </li>
          ))}
        </ol>
      )}
      <p className="mt-2.5">
        <span className="font-medium text-success">
          Answer: {String.fromCharCode(65 + q.answerIndex)}. <MathText text={q.options[q.answerIndex] ?? ""} />
        </span>
        {q.explanation && q.steps?.length ? (
          <span className="text-muted-foreground"> — <MathText text={q.explanation} /></span>
        ) : null}
      </p>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        <Link
          to="/companion"
          search={{ prompt: q.prompt, mode: "explain", ...subjectSearch(q) }}
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs text-primary-glow transition-colors hover:bg-primary/15"
        >
          <MessageSquareText className="size-3.5" /> Explain this
        </Link>
        <Link
          to="/companion"
          search={{ prompt: q.prompt, mode: "hint", ...subjectSearch(q) }}
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs text-primary-glow transition-colors hover:bg-primary/15"
        >
          <Lightbulb className="size-3.5" /> Give me a hint
        </Link>
      </div>
    </div>
  );
}

interface QuizTopicInput {
  subjectId?: SubjectId;
  subjectName: string;
  topicId: string;
  topicName: string;
  difficulty: QuizDifficulty;
}

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0");

function MarksChip({ value }: { value: number }) {
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-xs font-semibold",
        value > 0 && "bg-success/15 text-success",
        value < 0 && "bg-destructive/15 text-destructive",
        value === 0 && "bg-muted text-muted-foreground",
      )}
    >
      {signed(value)} marks
    </span>
  );
}

const subjectSearch = (q: QuizQuestion) =>
  q.subjectLabel ? { customSubject: q.subjectLabel } : { subject: q.subjectId };

function QuestionSubject({ q }: { q: QuizQuestion }) {
  if (!q.subjectLabel) return <SubjectTag id={q.subjectId} />;
  return (
    <span className="inline-flex items-center rounded-full bg-primary/15 px-2 py-0.5 text-xs font-medium text-primary-glow">
      {q.subjectLabel}
    </span>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      {children}
    </div>
  );
}

function Segmented({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
  ariaLabel: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="inline-flex flex-wrap gap-1 rounded-xl bg-surface p-1"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-lg px-4 py-2 text-sm font-medium transition-colors",
            o.value === value
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function MockClock({seconds,finish}:{seconds:number;finish:()=>void}) {
  const [left,setLeft]=useState(seconds);
  const latest=useRef(finish);
  useEffect(()=>{latest.current=finish},[finish]);
  useEffect(()=>{
    const end=Date.now()+seconds*1000;
    const tick=()=>{
      const remaining=Math.max(0,Math.ceil((end-Date.now())/1000));
      setLeft(remaining);
      if(!remaining) latest.current();
    };
    const interval=window.setInterval(tick,250);
    document.addEventListener("visibilitychange",tick);
    return ()=>{clearInterval(interval);document.removeEventListener("visibilitychange",tick)};
  },[seconds]);
  return <div role="timer" aria-label="Mock test countdown" className="sticky top-16 z-20 rounded-lg bg-primary px-4 py-2 text-center font-medium tabular-nums text-primary-foreground">Mock test · {Math.floor(left/60)}:{String(left%60).padStart(2,"0")} remaining</div>;
}
