import {CorePanel} from "@/components/app/CorePanel";
import {localLookup} from "@/lib/local-study";
import {externalAIAllowed,localNotice} from "@/lib/study-privacy";
import {ReportAI} from "@/components/app/ReportAI";
import { weeklyPrompt } from "@/lib/revision-plan";
import { tasksStore, quizAttemptsStore } from "@/lib/data/stores";
import { accountGeneration, watchCompanion } from "@/lib/data/cloud-sync";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { practiceTopicFor } from "@/lib/practice-topic";
import { useServerFn } from "@tanstack/react-start";
import { fileToBase64, preparePhoto } from "@/lib/prepare-photo";
import {
  BookOpenText,
  Bot,
  Camera,
  Info,
  Lightbulb,
  ListChecks,
  MessageSquareText,
  RotateCcw,
  Send,
  Sparkles,
  Target,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { DemoBadge, PageHeader, SubjectTag } from "@/components/app/common";
import { PracticeCard } from "@/components/app/PracticeCard";
import { StudyContextFields, useStudyChoice } from "@/components/app/StudyContextFields";
import { RichText } from "@/components/app/RichText";
import {
  COMPANION_MODES,
  QUICK_ACTIONS,
  STARTER_PROMPTS,
  demoCompanionReply,
  isCompanionMode,
  type ChatMessage,
  type CompanionMode,
} from "@/lib/companion";
import { logCompanionQuestion } from "@/lib/data/actions";
import { chatStore, chatSessionsStore, revisionCardsStore, settingsStore } from "@/lib/data/stores";
import { archiveChat, type ChatSession } from "@/lib/chat-sessions";
import { PHOTO_QUESTION, cardKey, mergeRevisionCards, photoRevisionCard } from "@/lib/revision-cards";
import { SUBJECTS, getSubject } from "@/lib/data/subjects";
import { MAX_CUSTOM_CHARS, resolveStudy } from "@/lib/study-context";
import type { SubjectId } from "@/lib/data/types";
import { newId } from "@/lib/planner";
import { useStore } from "@/lib/store";
import { askTutorFn } from "@/lib/tutor.functions";
import { MAX_HISTORY_MESSAGES, MAX_IMAGE_DATA_CHARS, MAX_QUESTION_CHARS } from "@/lib/tutor-prompt";
import { MaterialPanel } from "@/components/app/MaterialPanel";
import { askMaterialFn } from "@/lib/materials.functions";
import { EXPLANATION_MODES, type ExplanationMode } from "@/lib/tutor-prompt";
import { cn } from "@/lib/utils";

interface CompanionSearch {
  weekly?: string;
  prompt?: string;
  mode?: CompanionMode;
  subject?: SubjectId;
  customSubject?: string;
}

/** Subject and optional topic a message is about. */
interface SendTarget {
  subjectId: SubjectId | null;
  subjectName: string;
  topicName: string | null;
}

const isSubjectId = (v: unknown): v is SubjectId => SUBJECTS.some((s) => s.id === v);

export const Route = createFileRoute("/companion")({
  staticData: { sitemap: true },
  validateSearch: (search: Record<string, unknown>): CompanionSearch => {
    const prompt = search["prompt"];
    const mode = search["mode"];
    const subject = search["subject"];
    const customSubject = search["customSubject"];
    return {
      ...(search["weekly"]==="yes"?{weekly:"yes"}:{}),
      ...(typeof prompt === "string" && prompt.trim() ? { prompt: prompt.slice(0, 300) } : {}),
      ...(isCompanionMode(mode) ? { mode } : {}),
      ...(isSubjectId(subject) ? { subject } : {}),
      ...(typeof customSubject === "string" && customSubject.trim()
        ? { customSubject: customSubject.slice(0, MAX_CUSTOM_CHARS) }
        : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "AI Study Companion — Cognexa" },
      {
        name: "description",
        content:
          "Ask an AI tutor for explanations, hints, summaries or practice questions in any subject.",
      },
      { property: "og:title", content: "AI Study Companion — Cognexa" },
      {
        property: "og:description",
        content: "An AI study companion for explanations, hints, summaries and practice.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CompanionPage,
});

const MODE_ICONS: Record<CompanionMode, typeof Bot> = {
  explain: MessageSquareText,
  hint: Lightbulb,
  practice: ListChecks,
  summarise: BookOpenText,
};

function CompanionPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/companion" });
  const askMaterial = useServerFn(askMaterialFn);
  const [explanationMode, setExplanationMode] = useState<ExplanationMode>("detailed");
  const [selectedMaterials, setSelectedMaterials] = useState<string[]>([]);
  const [uploadBusy, setUploadBusy] = useState(false);
  const askTutor = useServerFn(askTutorFn);
  const [choice, setChoice] = useStudyChoice({
    subject: search.subject,
    customSubject: search.customSubject,
    topicOptional: true,
  });
  const [mode, setMode] = useState<CompanionMode>(search.mode ?? "explain");
  const [input, setInput] = useState("");
  const [photo, setPhoto] = useState<{ preview: string; mime: string; data: string } | null>(null);
  const [photoFull, setPhotoFull] = useState(false);
  const [fullReply, setFullReply] = useState<ChatMessage | null>(null);
  const [scanning, setScanning] = useState(false);
  const cameraInput = useRef<HTMLInputElement>(null);
  const keepHistory = useStore(settingsStore)?.saveChatHistory === true;
  useEffect(() => keepHistory ? watchCompanion() : undefined, [keepHistory]);
  const saved = useStore(chatStore);
  const savedChats = useStore(chatSessionsStore) ?? [];
  const [privateMessages, setPrivateMessages] = useState<ChatMessage[]>([]);
  const messages = keepHistory ? saved ?? [] : privateMessages;
  const requestId = useRef(0);
  const setMessages = (update: (prev: ChatMessage[]) => ChatMessage[]) => {
    if (keepHistory) chatStore.set(update);
    else setPrivateMessages(update);
  };
  const archiveCurrent = () => {
    if (!keepHistory) return;
    const current = chatStore.get();
    if (!current.length) return;
    chatSessionsStore.set((sessions) => archiveChat(sessions, current));
  };
  const clearChat = () => {
    requestId.current++;
    pendingRef.current = false;
    setPending(false);
    archiveCurrent();
    setMessages(() => []);
    setSelectedMaterials([]);
    setPhotoFull(false);
    setFullReply(null);
    removePhoto();
  };
  const openSavedChat = (session: ChatSession) => {
    if (pendingRef.current || uploadBusy) return;
    requestId.current++;
    archiveCurrent();
    chatSessionsStore.set((sessions) => sessions.filter((s) => s.id !== session.id));
    setMessages(() => session.messages);
  };
  const deleteSavedChat = (session: ChatSession) => {
    chatSessionsStore.set((sessions) => sessions.filter((s) => s.id !== session.id));
    toast.success("Saved chat deleted");
  };
  function removePhoto() {
    setPhoto((current) => {
      if (current) URL.revokeObjectURL(current.preview);
      return null;
    });
  }
  async function choosePhoto(file: File) {
    setScanning(true);
    try {
      const out = await preparePhoto(file);
      const data = await fileToBase64(out);
      if (data.length > MAX_IMAGE_DATA_CHARS) throw new Error("Photo is too large. Try a smaller image.");
      removePhoto();
      setPhoto({ preview: URL.createObjectURL(out), mime: "image/jpeg", data });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not open the image. Try a smaller JPG.");
    } finally {
      setScanning(false);
    }
  }
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  const endRef = useRef<HTMLDivElement>(null);
  const handledSearch = useRef(false);

  const currentTarget = (): SendTarget | null => {
    const r = resolveStudy(choice, { topicRequired: false });
    if (!r.ok) {
      toast.error(r.error);
      return null;
    }
    return { subjectId: r.value.subjectId, subjectName: r.value.subjectName, topicName: r.value.topicName };
  };

  const send = async (text: string, sendMode: CompanionMode = mode, given?: SendTarget, followUp = false) => {
    if(!externalAIAllowed()){
      if(selectedMaterials.length){toast.info("File analysis is paused. Deselect files to search your study library.");return;}
      const query=text.trim();
      if(!query)return;
      const matches=localLookup(query,settingsStore.get().preparation?.cards??[]);
      const now=new Date().toISOString();
      const response=matches.map(m=>m.source+" · "+m.topic+"\n"+m.prompt+(sendMode==="practice"?"":"\n"+m.detail)).join("\n\n") || "No matching cards or examples. Try a topic such as algebra, or save your own recall cards in a University or Single subject profile.";
      const first=newId("m"),second=newId("m");
      setMessages(history=>[...history,{id:first,createdAt:now,role:"student",text:query},{id:second,createdAt:now,role:"companion",text:response,library:true}]);
      setInput("");return;
    }
    const trimmed = text.trim();
    const attached = photo;
    if (attached && selectedMaterials.length) {
      toast.info("Deselect study files to solve a photo question.");
      return;
    }
    if (uploadBusy || pendingRef.current || (!trimmed && sendMode !== "practice" && !selectedMaterials.length && !attached)) return;
    const target = given ?? currentTarget();
    if (!target) return;
    const sendSubject = target.subjectId;
    const labels = {
      ...(sendSubject ? { subjectId: sendSubject } : { subjectLabel: target.subjectName }),
      ...(target.topicName ? { topicLabel: target.topicName } : {}),
    };
    const studentText = (trimmed || (attached ? PHOTO_QUESTION : selectedMaterials.length ? "Explain this uploaded page." : "Give me a practice question")).slice(0, MAX_QUESTION_CHARS);
    const id = ++requestId.current;
    const scope = accountGeneration();
    const current = () => mounted.current && id === requestId.current && scope === accountGeneration();
    const previous = keepHistory ? chatStore.get() : messages;
    const turn = previous.filter((m) => m.role === "companion").length;
    setMessages((prev) => [
      ...prev,
      { id: newId("m"), createdAt:new Date().toISOString(), role: "student", text: studentText, mode: sendMode, materialPaths: selectedMaterials, ...(attached ? { photo: true } : {}), ...labels },
    ]);
    logCompanionQuestion();
    setInput("");
    pendingRef.current = true;
    setPending(true);
    if (attached && !followUp) {
      setFullReply(null);
      setPhotoFull(true);
    }

    const s = settingsStore.get();
    const sample = (): Omit<ChatMessage, "id"> => ({
      ...demoCompanionReply(studentText, sendSubject ?? "maths", sendMode, turn),
      ...labels,
      aiUnavailable: true,
    });
    let reply: Omit<ChatMessage, "id">;
    try {
      const request = {
          question: studentText,
          explanationMode,
          ...(sendSubject ? { subjectId: sendSubject } : {}),
          subjectName: target.subjectName,
          ...(target.topicName ? { topicName: target.topicName } : {}),
          exam: choice.exam,
          mode: sendMode,
          profile: {
            yearGroup: choice.level,
            curriculum: s.curriculum.slice(0, 60),
            country: s.country,
            language: s.language,
            explanationStyle: s.explanationStyle,
          },
          history: previous.filter(m => !m.isDemo && (!selectedMaterials.length || (m.materialPaths?.some(p => selectedMaterials.includes(p)) ?? false))).slice(-MAX_HISTORY_MESSAGES).map((m) => ({
            role: m.role,
            text: (m.practice ? `${m.text}\n${m.practice.prompt}` : m.text).slice(0, MAX_QUESTION_CHARS),
          })),
          ...(attached ? { image: { mime: attached.mime, data: attached.data } } : {}),
      };
      const result = selectedMaterials.length
        ? await askMaterial({ data: { request, paths: selectedMaterials } })
        : await askTutor({ data: request });
      if (!current()) return;
      if (!result.ok && selectedMaterials.length) throw new Error("Material analysis failed");
      if (!result.ok && attached) {
        toast.error("Sign in to use the AI photo solver. Your photo was not sent.");
        setInput(studentText); pendingRef.current = false; setPending(false); setPhotoFull(false); return;
      }
      if ("notices" in result && Array.isArray(result.notices)) result.notices.forEach(n => toast.info(String(n)));

      reply = result.ok
        ? {
            role: "companion",
            text: result.text,
            mode: sendMode,
            ...labels,
            question: studentText,
            ...(attached ? { photo: true as const } : {}),
            materialPaths: selectedMaterials,
            ...(result.practice ? { practice: result.practice } : {}),
          }
        : sample();
    } catch {
      if (!current()) return;
      if (attached) {
        toast.error("Couldn't reach the AI photo solver. Check your connection and try again.");
        pendingRef.current = false; setPending(false); setPhotoFull(false); return;
      }
      if (selectedMaterials.length) {
        toast.error("Couldn't analyse your materials. Your files are saved; please retry your question.");
        setInput(studentText); pendingRef.current = false; setPending(false); return;
      }
      reply = sample();
    }
    const replyMessage: ChatMessage = { id: newId("m"), createdAt: new Date().toISOString(), ...reply };
    setMessages((prev) => [...prev, replyMessage]);
    if (attached && !followUp) setFullReply(replyMessage);
    pendingRef.current = false;
    setPending(false);
  };

  const askAgain = (m: ChatMessage, actionMode: CompanionMode) => {
    if (!m.question) return;
    // A follow-up closes the full-screen photo answer and shows the new answer in the chat.
    setPhotoFull(false);
    setFullReply(null);
    const subjectName = m.subjectLabel ?? (m.subjectId ? getSubject(m.subjectId).name : "");
    void send(
      m.question,
      actionMode,
      subjectName
        ? { subjectId: m.subjectId ?? null, subjectName, topicName: m.topicLabel ?? null }
        : undefined,
      true,
    );
  };

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  // Arriving from a quick action elsewhere (e.g. "Explain this" on a quiz question) asks it once.
  useEffect(() => {
    if (handledSearch.current) return;
    handledSearch.current = true;
    if (search.weekly) {
      setInput(weeklyPrompt(settingsStore.get(),new Date(),tasksStore.get(),quizAttemptsStore.get()));
      void navigate({ search: {}, replace: true });
    } else if (search.prompt) {
      // A shared link may prefill a draft but must not spend AI credits on page load.
      setInput(search.prompt);
      void navigate({ search: {}, replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Only follow the conversation once it has started, so the page opens at the top.
  useEffect(() => {
    if (messages.length === 0) return;
    endRef.current?.scrollIntoView({ behavior: "instant", block: "end" });
  }, [messages.length, pending]);

  // Keep the page behind the full-screen photo answer still.
  useEffect(() => {
    if (!photoFull) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [photoFull]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void send(input);
  };

  const lastQuestion = [...messages].reverse().find((m) => m.role === "student")?.text ?? "";
  const quickTarget = input.trim() || lastQuestion;

  return (
    <>
      <PageHeader
        title="Study Companion"
        description="Study on this device or search your library below."
        actions={
          messages.length > 0 && (
            <Button variant="outline" size="sm" onClick={clearChat}>
              <RotateCcw /> New chat
            </Button>
          )
        }
      />

      <CorePanel key={accountGeneration()} cards={settingsStore.get().preparation?.cards??[]}/>
      <div
        role="note"
        className="mb-4 flex items-start gap-3 rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm"
      >
        <Info className="mt-0.5 size-4 shrink-0 text-primary-glow" />
        <p className="text-muted-foreground">
          <span className="font-medium text-foreground">Study library</span> · Search your saved cards and sample explanations. Saved searches follow your chat history settings. {localNotice}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <aside className="surface-card h-fit space-y-5 p-4">
          {keepHistory && (
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Saved chats{savedChats.length > 0 ? ` (${savedChats.length})` : ""}
              </p>
              {savedChats.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Press New chat at the top to move the current chat here. Open it again any time.
                </p>
              ) : (
                <ul className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                  {savedChats.map((s) => (
                    <li key={s.id} className="flex items-center gap-1 rounded-lg border bg-surface pr-1">
                      <button
                        type="button"
                        onClick={() => openSavedChat(s)}
                        disabled={pending || uploadBusy}
                        title={s.title}
                        className="min-w-0 flex-1 px-2.5 py-2 text-left text-xs hover:text-primary-glow disabled:opacity-50"
                      >
                        <span className="block truncate font-medium">{s.title}</span>
                        <span className="block truncate text-[11px] text-muted-foreground">
                          {s.updatedAt.slice(0, 10)} · {s.messages.length} messages
                        </span>
                      </button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Delete saved chat: ${s.title}`}
                        title="Delete saved chat"
                        className="size-7 shrink-0 text-muted-foreground hover:text-destructive"
                        onClick={() => deleteSavedChat(s)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <Button variant="outline" className="w-full" disabled={pending || uploadBusy || !!selectedMaterials.length || !!input.trim()} onClick={()=>{
            const prompt=weeklyPrompt(settingsStore.get(),new Date(),tasksStore.get(),quizAttemptsStore.get());
            if(!prompt){toast.info("Complete a task or a subject quiz this week to start your report.");return;}
            setInput(prompt);
          }}>Prepare weekly report</Button>
          <p className="text-xs text-muted-foreground">Review your last seven days of task and quiz totals. You can copy this draft for your own review.</p>
          <MaterialPanel selected={selectedMaterials} onSelect={setSelectedMaterials} onAction={prompt => void send(prompt, "explain")} disabled={pending || uploadBusy} onBusy={setUploadBusy} />
          <div className="space-y-2">
            <label htmlFor="explanation-depth" className="text-xs font-medium text-muted-foreground">Explanation depth</label>
            <select id="explanation-depth" value={explanationMode} onChange={e => setExplanationMode(e.target.value as ExplanationMode)} className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm">
              {EXPLANATION_MODES.map((m,i) => <option key={m} value={m}>{["Quick Answer", "Detailed Explanation", "Teach Me", "Exam Preparation"][i]}</option>)}
            </select>
          </div>
          <StudyContextFields choice={choice} onChange={setChoice} topicOptional layout="stack" />
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Mode
            </p>
            <div
              className="grid grid-cols-2 gap-2 lg:grid-cols-1"
              role="radiogroup"
              aria-label="Mode"
            >
              {COMPANION_MODES.map((m) => {
                const Icon = MODE_ICONS[m.id];
                const active = m.id === mode;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setMode(m.id)}
                    className={cn(
                      "flex flex-col items-start gap-1 rounded-xl border px-3 py-2.5 text-left transition-colors",
                      active ? "border-primary/60 bg-primary/15" : "hover:bg-card-elevated",
                    )}
                  >
                    <span className="flex items-center gap-2 text-sm font-medium">
                      <Icon
                        className={cn(
                          "size-4",
                          active ? "text-primary-glow" : "text-muted-foreground",
                        )}
                      />
                      {m.label}
                    </span>
                    <span className="hidden text-xs text-muted-foreground lg:block">
                      {m.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        <section className="surface-card flex min-h-[60vh] flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto p-3 sm:p-5" aria-live="polite">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center py-10 text-center">
                <span className="flex size-12 items-center justify-center rounded-2xl bg-gradient-primary shadow-glow">
                  <Bot className="size-6 text-primary-foreground" />
                </span>
                <h2 className="mt-4 text-lg font-semibold">What are you studying today?</h2>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                  Ask anything from your lessons, or try one of these.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {(choice.subject in STARTER_PROMPTS
                    ? STARTER_PROMPTS[choice.subject as SubjectId]
                    : [
                        `Explain the basics of ${choice.customSubject.trim() || "this subject"}`,
                        "What are the most important topics to revise?",
                      ]
                  ).map((p) => (
                    <button
                      key={p}
                      type="button"
                      disabled={pending || uploadBusy}
                      onClick={() => void send(p)}
                      className="rounded-full border px-3.5 py-1.5 text-sm text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <Message
                  key={m.id}
                  message={m}
                  disabled={pending || uploadBusy}
                  onAction={(actionMode) => askAgain(m, actionMode)}
                />
              ))
            )}
            {pending && (
              <div className="flex items-center gap-2 pl-11 text-xs text-muted-foreground" aria-label="Thinking">
                <span className="flex gap-1.5">
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className="size-1.5 animate-pulse rounded-full bg-muted-foreground"
                      style={{ animationDelay: `${i * 150}ms` }}
                    />
                  ))}
                </span>
                Thinking…
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form onSubmit={onSubmit} className="space-y-2.5 border-t p-3 sm:p-4">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick AI actions">
              {QUICK_ACTIONS.map((a) => {
                const Icon = MODE_ICONS[a.mode];
                return (
                  <button
                    key={a.mode}
                    type="button"
                    disabled={pending || uploadBusy || (!quickTarget && a.mode !== "practice")}
                    onClick={() => void send(quickTarget, a.mode)}
                    className="inline-flex items-center gap-1.5 rounded-full border bg-surface px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Icon className="size-3.5" />
                    {a.label}
                  </button>
                );
              })}
            </div>
            <div className="flex justify-between gap-2 text-xs text-muted-foreground">
              <span>{keepHistory ? "Shift + Enter for a new line" : "Chat history off · Session only"}</span>
              <span>{input.length}/{MAX_QUESTION_CHARS}</span>
            </div>
            {photo && (
              <div className="flex items-center gap-3 rounded-xl border bg-surface p-2">
                <img src={photo.preview} alt="Question photo preview" className="size-14 rounded-lg object-cover" />
                <div className="min-w-0 flex-1 text-xs">
                  <p className="font-medium">Question photo attached</p>
                  <p className="text-muted-foreground">Ask follow-up questions about this photo. It stays attached so the AI can see it again. Remove it to stop sending it.</p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={removePhoto} disabled={pending}>
                  Remove
                </Button>
              </div>
            )}
            <input
              ref={cameraInput}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              aria-label="Photo of a question"
              onChange={(e) => {
                const file = e.currentTarget.files?.[0];
                e.currentTarget.value = "";
                if (file) void choosePhoto(file);
              }}
            />
            <div className="flex items-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-11 shrink-0"
                aria-label="Scan photo"
                title="Scan a question from a photo"
                disabled={pending || uploadBusy || scanning || !externalAIAllowed() || !!selectedMaterials.length}
                onClick={() => cameraInput.current?.click()}
              >
                <Camera />
              </Button>
              <Textarea
                value={input}
                maxLength={MAX_QUESTION_CHARS}
                onChange={(e) => {
                  setInput(e.target.value);
                  e.target.style.height = "auto";
                  e.target.style.height = Math.min(160, e.target.scrollHeight) + "px";
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void send(input);
                  }
                }}
                rows={1}
                placeholder={
                  !externalAIAllowed() ? "Search your cards and sample questions…" : photo ? "Add a note about the photo, or press send to solve it…" : selectedMaterials.length ? "Ask about this page or your selected notes…" : mode === "practice"
                    ? "Name a topic to be tested on, or just press send…"
                    : "Type or paste what you're studying…"
                }
                aria-label="Your question"
                className="max-h-40 min-h-11 resize-none rounded-xl bg-surface"
              />
              <Button
                type="submit"
                variant="hero"
                size="icon"
                className="size-11 shrink-0"
                disabled={pending || uploadBusy || (!input.trim() && mode !== "practice" && !selectedMaterials.length && !photo)}
                aria-label="Send"
              >
                <Send />
              </Button>
            </div>
          </form>
        </section>
      </div>

      {photoFull && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-background"
          role="dialog"
          aria-modal="true"
          aria-label="Photo answer"
        >
          <div className="flex items-center justify-between gap-2 border-b px-3 py-3 sm:px-6">
            <div className="min-w-0">
              <p className="text-sm font-semibold">Photo answer</p>
              <p className="truncate text-xs text-muted-foreground">
                {fullReply ? "Answer" : scanning ? "Preparing your photo…" : "Reading your photo…"}
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => setPhotoFull(false)}>
              <X /> Close
            </Button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
            {fullReply ? (
              <div className="mx-auto w-full max-w-3xl">
                <Message
                  message={fullReply}
                  disabled={pending || uploadBusy}
                  onAction={(actionMode) => askAgain(fullReply, actionMode)}
                  full
                />
              </div>
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-4 px-4 text-center">
                {photo && (
                  <img
                    src={photo.preview}
                    alt="Question photo"
                    className="max-h-[50vh] w-auto max-w-full rounded-xl border object-contain"
                  />
                )}
                <p className="text-sm text-muted-foreground">
                  {scanning ? "Preparing your photo…" : "Reading your photo and writing the answer…"}
                </p>
                <span className="flex gap-1.5" aria-hidden="true">
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className="size-2 animate-pulse rounded-full bg-muted-foreground"
                      style={{ animationDelay: `${i * 150}ms` }}
                    />
                  ))}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function Message({
  message,
  onAction,
  disabled,
  full = false,
}: {
  message: ChatMessage;
  onAction: (mode: CompanionMode) => void;
  disabled: boolean;
  full?: boolean;
}) {
  const [cardAdded, setCardAdded] = useState(false);
  if (message.role === "student") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[95%] whitespace-pre-line rounded-2xl rounded-br-md bg-gradient-primary px-4 py-2.5 text-sm text-primary-foreground sm:max-w-[85%]">
          {message.photo && <span className="mb-1 block text-xs font-medium opacity-80">Photo question</span>}
          {message.text}
        </div>
      </div>
    );
  }
  const practice = practiceTopicFor(message);
  const modeLabel = COMPANION_MODES.find((m) => m.id === message.mode)?.label;
  return (
    <div className={cn("flex gap-3", full && "block")}>
      {!full && (
        <span className="hidden size-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 sm:flex">
          <Bot className="size-4 text-primary-glow" />
        </span>
      )}
      <div
        className={cn(
          "min-w-0 w-full max-w-full rounded-2xl rounded-tl-md bg-surface px-3 py-3 sm:w-auto sm:max-w-[90%] sm:px-4",
          full && "rounded-none bg-transparent px-0 py-0 sm:max-w-full",
        )}
      >
        <div className="mb-2 flex flex-wrap items-center gap-2">
          {message.library ? <span className="font-medium">Library results</span> : message.isDemo ? (
            <DemoBadge label="Sample response" />
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-xs font-medium text-primary-glow">
              <Sparkles className="size-3" /> Gemini
            </span>
          )}
          {message.subjectLabel ? (
            <span className="inline-flex items-center rounded-full bg-primary/15 px-2 py-0.5 text-xs font-medium text-primary-glow">
              {message.subjectLabel}
            </span>
          ) : (
            message.subjectId && <SubjectTag id={message.subjectId} />
          )}
          {message.topicLabel && (
            <span className="text-xs text-muted-foreground">{message.topicLabel}</span>
          )}
          {modeLabel && <span className="text-xs text-muted-foreground">{modeLabel} mode</span>}
        </div>
        {message.aiUnavailable && (
          <p className="mb-2 text-xs text-warning">
            The AI tutor couldn't be reached just now, so this is a pre-written sample. Please try
            again in a moment.
          </p>
        )}
        {message.library ? (
          <p className={cn("whitespace-pre-wrap break-words", full && "text-base")}>{message.text}</p>
        ) : (
          <RichText text={message.text} className={full ? "text-base leading-relaxed" : ""} />
        )}
        <div className={cn("mt-2 flex flex-wrap gap-2", full && "mt-4")}>
          <button type="button" className={cn("rounded-lg border px-3 py-2 text-xs hover:bg-card", full && "px-4 py-2.5 text-sm")}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(message.text);
                toast.success("Answer copied");
              } catch {
                toast.error("Select the answer and copy it manually.");
              }
            }}>Copy answer</button>
          {message.role === "companion" && message.photo && !message.isDemo && !message.library && (
            <button
              type="button"
              disabled={cardAdded}
              className={cn("rounded-lg border px-3 py-2 text-xs hover:bg-card disabled:opacity-60", full && "px-4 py-2.5 text-sm")}
              onClick={() => {
                const card = photoRevisionCard(message.question ?? "", message.text, {
                  ...(message.subjectId ? { subjectId: message.subjectId } : {}),
                  ...(message.subjectLabel ? { subjectLabel: message.subjectLabel } : {}),
                  ...(message.topicLabel ? { topicLabel: message.topicLabel } : {}),
                });
                if (!card) return;
                const existed = revisionCardsStore.get().some((c) => cardKey(c.question) === cardKey(card.question));
                revisionCardsStore.set((prev) => mergeRevisionCards(prev, [card]));
                setCardAdded(true);
                toast.success(existed ? "Revision card updated · comes back tomorrow" : "Revision card saved · comes back tomorrow");
              }}
            >
              {cardAdded ? "Saved to revision cards" : "I got this wrong · add revision card"}
            </button>
          )}
        </div>
        {!message.library && !message.isDemo && <ReportAI source="Companion" content={[message.text,message.practice?.prompt].filter(Boolean).join(" ")}/>} 
        {message.practice && <PracticeCard question={message.practice} />}
        {practice && (
          <Link
            to="/quiz"
            search={{
              ...(practice.subject ? { subject: practice.subject } : {}),
              ...(practice.customSubject ? { customSubject: practice.customSubject } : {}),
              ...(practice.topic ? { topic: practice.topic } : {}),
              ...(practice.customTopic ? { customTopic: practice.customTopic } : {}),
              count: 10,
            }}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-primary/10"
          >
            <Target className="size-3.5" /> Practice this topic
          </Link>
        )}
        {message.question && (
          <div className="mt-3 flex flex-wrap gap-1.5 border-t pt-3">
            {QUICK_ACTIONS.filter((a) => a.mode !== message.mode).map((a) => (
              <button
                key={a.mode}
                type="button"
                disabled={disabled}
                onClick={() => onAction(a.mode)}
                className="rounded-full px-2.5 py-1 text-xs text-primary-glow transition-colors hover:bg-primary/15 disabled:opacity-40"
              >
                {a.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
