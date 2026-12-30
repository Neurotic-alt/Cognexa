import { expireSessions } from "@/lib/chat-sessions";
import { expireChats} from "@/lib/study-privacy";
import {AccountPrivacy} from "@/components/app/AccountPrivacy";
import { initialPlan, PlanFields, validFocus } from "@/components/app/Preparation";
import { useSyncStatus, retryFailedSaves, signOutStudent } from "@/lib/data/cloud-sync";
import { allChatStore, allChatSessionsStore, tasksStore, examsStore, quizAttemptsStore, customQuizAttemptsStore } from "@/lib/data/stores";
import { useState, type FormEvent, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Compass, Globe, Lock, Save, ShieldCheck, SlidersHorizontal, Trash2, User } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { LoadingBlock, PageHeader } from "@/components/app/common";
import { settingsStore } from "@/lib/data/stores";
import { restartIntro } from "@/lib/intro";
import type { StudentSettings } from "@/lib/data/types";
import { hasStorageWarning, resetAllStores, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/settings")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Settings — Cognexa" },
      {
        name: "description",
        content:
          "Manage your Cognexa profile, language, learning preferences, account and privacy.",
      },
      { property: "og:title", content: "Settings — Cognexa" },
      {
        property: "og:description",
        content: "Profile, language, learning preferences, account and privacy settings.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

const COUNTRIES = [
  "United Kingdom",
  "India",
  "United States",
  "United Arab Emirates",
  "Singapore",
  "Australia",
  "Canada",
  "Nigeria",
  "Other",
];
const LANGUAGES = [
  "English",
  "हिन्दी (Hindi)",
  "Español",
  "Français",
  "العربية (Arabic)",
  "中文 (Chinese)",
];
const STYLES: { value: StudentSettings["explanationStyle"]; label: string; hint: string }[] = [
  { value: "step-by-step", label: "Step by step", hint: "Full worked reasoning" },
  { value: "concise", label: "Concise", hint: "Short, to the point" },
  { value: "visual", label: "Visual", hint: "Diagrams and examples" },
];

function SettingsPage() {
  const settings = useStore(settingsStore);
  return (
    <>
      <PageHeader title="Settings" description="Make Cognexa work the way you learn." />
      {settings ? <SettingsForm initial={settings} /> : <LoadingBlock rows={6} />}
    </>
  );
}

function SettingsForm({ initial }: { initial: StudentSettings }) {
  const sync = useSyncStatus();
  const [form, setForm] = useState(initial);
  const set = <K extends keyof StudentSettings>(key: K, value: StudentSettings[K]) =>
    setForm((f) => ({ ...f, [key]: value }));
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);

  const save = (e: FormEvent) => {
    e.preventDefault();
    if(!validFocus(form.preparation)){toast.error("Enter a subject or programme and its courses.");return;}
    const name = form.name.trim().slice(0, 40);
    if (initial.saveChatHistory && !form.saveChatHistory && (allChatStore.get().length || allChatSessionsStore.get().length) &&
      !window.confirm("Turn off history and clear saved Companion messages across all profiles?")) return;
    if(form.saveChatHistory && form.retentionMonths && form.retentionMonths!==initial.retentionMonths &&
      !window.confirm("Apply this chat expiry across all profiles? Older dated messages may be permanently removed."))return;
    settingsStore.set(() => ({ ...form, name }));
    if(form.saveChatHistory && form.retentionMonths){allChatStore.set(rows=>expireChats(rows,form.retentionMonths,new Date()));allChatSessionsStore.set(rows=>expireSessions(rows,form.retentionMonths,new Date()));}
    if (!form.saveChatHistory) {allChatStore.set(() => []);allChatSessionsStore.set(() => []);}
    setForm({ ...form, name });
    if (hasStorageWarning()) toast.warning("Browser storage unavailable. Check your sync status.");
    else toast.success("Settings updated");
  };

  return (
    <form onSubmit={save} className="max-w-3xl space-y-4 pb-24">
      <Section icon={<User />} title="Preparation plan">
        {form.preparation ? <PlanFields profiles={!!initial.preparation} value={form} change={setForm}/> :
          <Button type="button" variant="outline" onClick={()=>setForm(initialPlan(form))}>Set up study plan</Button>}
      </Section>
      <Section icon={<User />} title="Student profile">
        <div className="grid gap-4 sm:grid-cols-2">
          <FieldRow label="Display name (optional)" htmlFor="name">
            <Input
              id="name"
              value={form.name}
              placeholder="Your first name"
              maxLength={40}
              onChange={(e) => set("name", e.target.value)}
            />
          </FieldRow>

          <FieldRow label="Country" htmlFor="country">
            <SimpleSelect
              id="country"
              value={form.country}
              options={COUNTRIES}
              onChange={(v) => set("country", v)}
            />
          </FieldRow>

        </div>
      </Section>

      <Section icon={<Globe />} title="Preferred language">
        <FieldRow
          label="App and explanation language"
          htmlFor="language"
          hint="Translations are coming soon; the app is currently in English."
        >
          <SimpleSelect
            id="language"
            value={form.language}
            options={LANGUAGES}
            onChange={(v) => set("language", v)}
          />
        </FieldRow>
      </Section>

      <Section icon={<SlidersHorizontal />} title="Learning preferences">
        <div className="space-y-6">
          <div>
            <p className="mb-2 text-sm font-medium">Explanation style</p>
            <div
              role="radiogroup"
              aria-label="Explanation style"
              className="grid gap-2 sm:grid-cols-3"
            >
              {STYLES.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  role="radio"
                  aria-checked={form.explanationStyle === s.value}
                  onClick={() => set("explanationStyle", s.value)}
                  className={cn(
                    "rounded-xl border px-3.5 py-3 text-left transition-colors",
                    form.explanationStyle === s.value
                      ? "border-primary/60 bg-primary/15"
                      : "hover:bg-card-elevated",
                  )}
                >
                  <span className="block text-sm font-medium">{s.label}</span>
                  <span className="text-xs text-muted-foreground">{s.hint}</span>
                </button>
              ))}
            </div>
          </div>
          <SliderRow
            label="Study session length"
            value={form.sessionLengthMin}
            min={15}
            max={90}
            step={5}
            onChange={(v) => set("sessionLengthMin", v)}
          />
          {!form.preparation && <SliderRow
            label="Daily study goal"
            value={form.dailyGoalMin}
            min={15}
            max={240}
            step={15}
            onChange={(v) => set("dailyGoalMin", v)}
          />}
          <SwitchRow
            id="reminders"
            label="Study reminders"
            hint="Show a reminder on the dashboard when today's tasks aren't done."
            checked={form.reminders}
            onChange={(v) => set("reminders", v)}
          />
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium">Intro guide</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Show the five-step tour of Cognexa again.
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => restartIntro()}>
              <Compass /> Restart Guide
            </Button>
          </div>
        </div>
      </Section>

      <Section icon={<Lock />} title="Account">
        <div className="space-y-4">
          <p className="text-sm" role="status">
            {sync.state === "guest" ? "Guest · Progress stays in this browser." :
              (sync.email || "Signed in") + " · " + (sync.state === "error" ? "Could not sync" : sync.state)}
          </p>
          <div className="flex flex-wrap gap-2">
            {sync.state === "guest" ?
              <Button type="button" asChild><a href="/auth">Sign in</a></Button> :
              <Button type="button" variant="outline" disabled={sync.state === "loading" || sync.state === "saving"}
                onClick={async () => {
                  if ((dirty || sync.state === "error") && !window.confirm("Unsaved changes may be lost. Sign out anyway?")) return;
                  try { await signOutStudent(sync.state === 'error'); } catch { toast.error("Sign-out failed. Try again."); }
                }}>Sign out</Button>}
            {sync.state === "error" && <Button type="button" onClick={() => {
              if (!retryFailedSaves()) toast.info("Account load failed. Reconnect and reload before making changes.");
            }}>Retry saves</Button>}
            <Button type="button" variant="outline" onClick={() => {
              const data = {
                profiles:[initial.preparation,...(initial.examProfiles??[]).map(p=>p.plan)].filter(Boolean),
                exportedAt: new Date().toISOString(),
                tasks: tasksStore.get().filter(t => !t.id.startsWith("demo_")),
                exams: examsStore.get().filter(e => !e.id.startsWith("demo_")),
                quizzes: quizAttemptsStore.get().filter(a => !a.isDemo),
                customQuizzes: customQuizAttemptsStore.get()
              };
              const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type: "application/json"}));
              const link = document.createElement("a");
              link.href = url;
              link.download = "cognexa-progress.json";
              link.click();
              setTimeout(() => URL.revokeObjectURL(url), 10000);
            }}>Download progress</Button>
          </div>
          <p className="text-xs text-muted-foreground">The JSON export includes all study plans and recall cards, plus this profile’s tasks, exams and quiz results. Chats and files stay private.</p>
        </div>
      </Section>

      <Section icon={<ShieldCheck />} title="Privacy">
        <div className="space-y-5">
          <AccountPrivacy dirty={dirty}/>
          <div className="space-y-3 rounded-xl border p-4 text-sm">
            <h3 className="font-semibold">Your data choices</h3>
            <label className="block">Saved chat history across all profiles
              <select className="mt-1 block w-full rounded-lg border bg-background p-2" value={form.retentionMonths??0} onChange={e=>set("retentionMonths",Number(e.target.value))}>
                <option value={0}>Keep until I clear it</option>{[3,6,12].map(n=><option key={n} value={n}>{n} months</option>)}
              </select>
            </label>
            <p>Expiry runs when you open Cognexa or save these settings. Undated messages start their clock when expiry is enabled.</p>
            <label className="block">Review my account after inactivity
              <select className="mt-1 block w-full rounded-lg border bg-background p-2" value={form.reviewAfter??0} onChange={e=>setForm({...form,reviewAfter:Number(e.target.value),lastVisit:new Date().toISOString(),reviewPending:false})}>
                <option value={0}>No reminder</option>{[3,6,12].map(n=><option key={n} value={n}>{n} months</option>)}
              </select>
            </label>
            <p>On your next visit after that interval, the dashboard will remind you to review your account. Deletion always needs your confirmation.</p>
            <p><strong>AI training is off.</strong> Cognexa does not train models on your chats, study files or recall cards. Live AI calls for signed-in students go to Google Gemini. Optional Qwen runs locally in Companion.</p>
          </div>
          <SwitchRow
            id="analytics"
            label="Share anonymous usage data"
            hint="Help improve Cognexa. Never includes your name or answers."
            checked={form.shareAnonymousAnalytics}
            onChange={(v) => set("shareAnonymousAnalytics", v)}
          />
          <SwitchRow
            id="chat-history"
            label="Keep AI Companion chat history"
            hint="When off, new conversations stay in this tab until you leave Companion."
            checked={form.saveChatHistory}
            onChange={(v) => set("saveChatHistory", v)}
          />
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
            <p className="text-sm">Keep personal work and remove sample tasks, exams and scores.</p>
            <Button type="button" variant="outline" size="sm" onClick={() => {
              if (!window.confirm("Remove sample tasks, exams and quiz results from this profile?")) return;
              tasksStore.set(items => items.filter(t => !t.id.startsWith("demo_")));
              examsStore.set(items => items.filter(e => !e.id.startsWith("demo_")));
              quizAttemptsStore.set(items => items.filter(a => !a.isDemo));
              toast.success("Sample records removed");
            }}>Remove samples</Button>
          </div>
          {sync.state === "guest" && <div className="flex flex-col gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium">Reset guest data</p>
              <p className="text-xs text-muted-foreground">
                Removes your tasks, exams, quiz results and settings from this browser and restores
                the demo data.
              </p>
            </div>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button type="button" variant="destructive" size="sm">
                  <Trash2 /> Reset
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent className="bg-card">
                <AlertDialogHeader>
                  <AlertDialogTitle>Reset guest data on this device?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This can't be undone. Everything you've added in this browser will be removed.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => {
                      resetAllStores();
                      if (hasStorageWarning()) { toast.error("Could not reset all browser data."); return; }
                      toast.success("Data reset");
                      window.location.reload();
                    }}
                  >
                    Reset data
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>}
        </div>
      </Section>

      <div className="sticky bottom-4 flex items-center justify-end gap-3 rounded-2xl border bg-card/95 p-3 shadow-card backdrop-blur">
        <span className="mr-auto pl-2 text-sm text-muted-foreground">
          {dirty ? "Unsaved changes" : "All changes saved"}
        </span>
        <Button type="button" variant="ghost" disabled={!dirty} onClick={() => setForm(initial)}>
          Discard
        </Button>
        <Button type="submit" variant="hero" disabled={!dirty}>
          <Save /> Save settings
        </Button>
      </div>
    </form>
  );
}

function Section({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 [&_svg]:size-4 [&_svg]:text-primary-glow">
          {icon}
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function FieldRow({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function SimpleSelect({
  id,
  value,
  options,
  onChange,
}: {
  id: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o} value={o}>
            {o}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="mb-3 flex items-center justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground">{value} min</span>
      </div>
      <Slider
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={(vals) => onChange(vals[0] ?? value)}
        aria-label={label}
      />
    </div>
  );
}

function SwitchRow({
  id,
  label,
  hint,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <Label htmlFor={id} className="text-sm font-medium">
          {label}
        </Label>
        <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
