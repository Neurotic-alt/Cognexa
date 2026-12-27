import {Campus} from "@/components/app/Campus";
import { DashboardUpdates, StudyPulse } from "@/components/app/StudyPulse";
import { GraphSummary } from "@/components/app/ErrorGraph";
import { Revision } from "@/components/app/Revision";
import { StudyPlan } from "@/components/app/Preparation";
import { getExam as profileExam } from "@/lib/study-context";
import { relevant, subjectsFor, target } from "@/lib/preparation";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import {
  ArrowRight,
  Bell,
  Bot,
  CalendarClock,
  Flame,
  GraduationCap,
  Target,
  Trophy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import {
  EmptyState,
  LoadingBlock,
  PageHeader,
  StatCard,
  SubjectTag,
} from "@/components/app/common";
import {
  DailyMissionCard,
  QuickActionsCard,
  RevisionDueCard,
  SurpriseMeCard,
  WeakAreasCard,
  WeeklySummaryCard,
} from "@/components/app/learning";
import { ownQuizRows, quizOverview, subjectAccuracy } from "@/lib/analytics";
import { quizStreak } from "@/lib/study-session";
import { setTaskDone } from "@/lib/data/actions";
import { customQuizAttemptsStore, examsStore, quizAttemptsStore, settingsStore, tasksStore } from "@/lib/data/stores";
import { useSyncStatus } from "@/lib/data/cloud-sync";
import { greetingName } from "@/lib/greeting";
import { subjectStyle } from "@/lib/data/subjects";
import { completionPercent, daysUntil, tasksOn, toISODate, upcomingExams } from "@/lib/planner";
import { useStore, useToday } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Dashboard — Cognexa" },
      {
        name: "description",
        content:
          "Your Cognexa dashboard: today's study tasks, upcoming revision, quiz results and progress.",
      },
      { property: "og:title", content: "Dashboard — Cognexa" },
      {
        property: "og:description",
        content:
          "See today's study tasks, upcoming revision sessions and learning progress at a glance.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const settings = useStore(settingsStore);
  const sync = useSyncStatus();
  const greeting = greetingName({
    signedIn: sync.state !== "guest",
    settingsName: settings?.name,
    accountName: sync.name,
    email: sync.email,
  });
  const tasks = useStore(tasksStore);
  const exams = useStore(examsStore);
  const attempts = useStore(quizAttemptsStore);
  const today = useToday();

  const todayKey = today ? toISODate(today) : "";
  const todaysTasks = tasks ? tasksOn(tasks, todayKey) : [];
  const nextExam = today && exams ? upcomingExams(exams.filter(e => !e.id.startsWith("demo_")), today)[0] : undefined;
  const custom = useStore(customQuizAttemptsStore);
  const activeExam = settings?.preparation ? profileExam(target(settings.preparation)).label : undefined;
  const rows = attempts && custom ? ownQuizRows(relevant(attempts,settings?.preparation),
    custom.filter(a=>!activeExam || !a.exam || a.exam===activeExam)) : [];
  const accuracy = quizOverview(rows).accuracy;
  const subjects = subjectAccuracy(rows);
  const streak = today ? quizStreak(rows.filter(r => r.correct + r.wrong > 0).map(r => r.takenAt), today) : 0;
  const personal = todaysTasks.filter(t => !t.id.startsWith("demo_"));
  const remaining = personal.filter(t => !t.done);
  const minutes = personal.reduce((total, task) => total + (task.done ? task.durationMin : 0), 0);
  const goal = Math.max(1, settings?.dailyGoalMin ?? 60);

  if(today && settings && (settings.preparation?.goal==="university"||settings.preparation?.goal==="subject")){
    return <><DashboardUpdates/><Campus key={settings.preparation.goal} settings={settings} today={today}/></>;
  }
  return (
    <>
      <PageHeader
        title={`Welcome back, ${greeting}`}
        description={
          today
            ? `${format(today, "EEEE d MMMM")} · Small, steady sessions beat last-minute cramming.`
            : "Small, steady sessions beat last-minute cramming."
        }
        actions={
          <Button variant="hero" asChild>
            <Link to="/companion">
              <Bot /> Ask the AI Companion
            </Link>
          </Button>
        }
      />

      {settings?.preparation && attempts && today && <StudyPlan settings={settings} attempts={attempts} today={today}/>}
      <DashboardUpdates/>
      <GraphSummary/>
      {settings && today && attempts && tasks && exams && <StudyPulse settings={settings} today={today} rows={attempts} tasks={tasks} exams={exams}/>} 
      {settings?.preparation && attempts && today && tasks && <Revision key={settings.preparation.goal} settings={settings} attempts={attempts} today={today} tasks={tasks}/>}
      {settings?.reminders && remaining.length > 0 && (
        <div className="mb-4 flex items-center gap-3 rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm">
          <Bell className="size-4 shrink-0 text-primary-glow" />
          <span>
            {remaining.reduce((sum,t) => sum + t.durationMin, 0)} min left across {remaining.length} study{" "}
            {remaining.length === 1 ? "task" : "tasks"} today.
          </span>
          <Link className="ml-auto font-medium underline" to="/planner">Plan</Link>
        </div>
      )}

      {tasks && settings && today && (
        <section className="surface-card mb-5 flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-semibold">Daily goal</h2>
              <span className="text-sm tabular-nums">{minutes} / {goal} min</span>
            </div>
            <Progress className="my-2" value={Math.min(100, minutes / goal * 100)} aria-label="Completed task minutes" />
            <p className="text-xs text-muted-foreground">
              {minutes >= goal ? "Goal reached." : (goal - minutes) + " min to go."} Based on completed personal tasks.
              {remaining[0] && " Up next: " + remaining[0].title}
            </p>
          </div>
          <Button asChild variant="soft"><Link to="/planner">{remaining.length ? "View plan" : "Plan a session"}</Link></Button>
        </section>
      )}

      <div className="mb-6 grid items-start gap-4 lg:grid-cols-3">
        <DailyMissionCard className="lg:col-span-2" />
        <QuickActionsCard />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Quiz streak"
          value={streak + (streak === 1 ? " day" : " days")}
          hint="Days with answers"
          icon={
            <span className="inline-flex items-center justify-center rounded-full bg-gold p-1.5 text-gold-foreground">
              <Flame />
            </span>
          }
        />
        <StatCard
          label="Today's tasks"
          value={tasks ? `${personal.filter((t) => t.done).length}/${personal.length}` : "–"}
          hint="personal tasks completed"
          icon={<Target />}
        />
        <StatCard
          label="Quiz accuracy"
          value={accuracy === null ? "–" : accuracy + "%"}
          hint="Answered questions"
          icon={<Trophy />}
        />
        <StatCard
          label="Next exam"
          value={nextExam && today ? `${daysUntil(nextExam.date, today)} days` : "–"}
          hint={nextExam?.title ?? "No exams added"}
          icon={<CalendarClock />}
        />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>Today's study tasks</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/planner">
                Planner <ArrowRight />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {!tasks ? (
              <LoadingBlock />
            ) : todaysTasks.length === 0 ? (
              <EmptyState
                title="Nothing scheduled today"
                description="Add a task in the Revision Planner."
              />
            ) : (
              <>
                <Progress
                  value={completionPercent(todaysTasks)}
                  className="mb-4"
                  aria-label="Today's completion"
                />
                <ul className="space-y-2">
                  {todaysTasks.map((task) => (
                    <li key={task.id}>
                      <label className="flex cursor-pointer items-center gap-3 rounded-xl bg-surface px-3.5 py-3 transition-colors hover:bg-card-elevated">
                        <Checkbox
                          checked={task.done}
                          onCheckedChange={(v) => setTaskDone(task.id, v === true)}
                        />
                        <span
                          className={cn(
                            "flex-1 text-sm",
                            task.done && "text-muted-foreground line-through",
                          )}
                        >
                          {task.id.startsWith("demo_") && "Sample · "}{task.title}
                        </span>
                        <span className="hidden text-xs text-muted-foreground sm:inline">
                          {task.durationMin} min
                        </span>
                        <SubjectTag id={task.subjectId} />
                      </label>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </CardContent>
        </Card>

        <RevisionDueCard />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <WeakAreasCard className="lg:col-span-2" limit={3} />
        <SurpriseMeCard />
      </div>

      <section className="mt-8">
        <div className="mb-3 flex items-center gap-2">
          <h2 className="text-lg font-semibold">Subjects</h2>
          <span className="text-xs text-muted-foreground">Your accuracy · Select to practise</span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {subjectsFor(settings?.preparation ? target(settings.preparation) : undefined).map((s) => {
            const style = subjectStyle(s.id);
            const value = subjects.find(row => row.subjectId === s.id)?.accuracy;
            return (
              <Link
                key={s.id}
                search={{ subject: s.id }}
                to="/quiz"
                className="surface-card group block p-4 transition-colors hover:border-primary/40"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={cn("flex size-9 items-center justify-center rounded-lg", style.soft)}
                  >
                    <GraduationCap className="size-4" />
                  </span>
                  <div className="flex-1">
                    <p className="font-medium">{s.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {s.topics.map((t) => t.name).join(" · ")}
                    </p>
                  </div>
                  <span className="font-display text-sm font-semibold">{value == null ? "Start →" : value + "%"}</span>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn("h-full rounded-full", style.bar)}
                    style={{ width: `${value ?? 0}%` }}
                  />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <div className="mt-8 grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Upcoming revision</CardTitle>
          </CardHeader>
          <CardContent>
            {!tasks || !today ? (
              <LoadingBlock />
            ) : (
              <ul className="space-y-3">
                {tasks
                  .filter((t) => t.date > todayKey && !t.done)
                  .sort((a, b) => a.date.localeCompare(b.date))
                  .slice(0, 4)
                  .map((t) => (
                    <li
                      key={t.id}
                      className={cn("border-l-2 pl-3", subjectStyle(t.subjectId).border)}
                    >
                      <p className="text-sm font-medium">{t.id.startsWith("demo_") && "Sample · "}{t.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {format(parseISO(t.date), "EEE d MMM")} · {t.durationMin} min
                      </p>
                    </li>
                  ))}
                {tasks.filter((t) => t.date > todayKey && !t.done).length === 0 && (
                  <EmptyState title="No upcoming sessions" />
                )}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>Recent quizzes</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/quiz">
                New quiz <ArrowRight />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {!attempts || !custom ? (
              <LoadingBlock />
            ) : !rows.length ? (
              <EmptyState title="No quizzes yet" description="Complete a quiz to see your results here." />
            ) : (
              <ul className="space-y-3">
                {rows.slice(0, 4).map((a, index) => (
                  <li key={a.takenAt + index}>
                    <Link to="/progress" className="flex items-center justify-between gap-3 rounded-lg text-sm hover:text-primary">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{a.topicName}</span>
                        <span className="text-xs text-muted-foreground">{a.subjectName} · {format(parseISO(a.takenAt), "d MMM")}</span>
                      </span>
                      <span className="shrink-0 tabular-nums">{a.correct}/{a.total} correct</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <WeeklySummaryCard compact />
      </div>
    </>
  );
}
