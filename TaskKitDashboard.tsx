"use client";

import {
  AlarmClock,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronDown,
  Circle,
  Clipboard,
  Clock3,
  Coffee,
  FileText,
  Flame,
  LayoutDashboard,
  ListChecks,
  Menu,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Sprout,
  Target,
  Trash2,
  WandSparkles,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import styles from "./taskkit.module.css";

type View =
  | "overview"
  | "tasks"
  | "planner"
  | "pomodoro"
  | "habits"
  | "notes"
  | "schedule";

type Task = {
  id: string;
  title: string;
  completed: boolean;
  priority: "High" | "Medium" | "Low";
  category: string;
  createdAt: string;
};

type Habit = {
  id: string;
  name: string;
  icon: string;
  completedDates: string[];
};

type PlannerBlock = {
  id: string;
  title: string;
  start: string;
  duration: number;
  category: string;
};

type SavedData = {
  tasks: Task[];
  habits: Habit[];
  blocks: PlannerBlock[];
  pomodoroMinutes: number;
  breakMinutes: number;
  focusSessions: number;
};

const STORAGE_KEY = "taskkit-data-v1";
const dateKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const today = () => dateKey();
const makeId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const starterTasks: Task[] = [
  {
    id: "starter-1",
    title: "Plan the most important thing for today",
    completed: false,
    priority: "High",
    category: "Personal",
    createdAt: today(),
  },
  {
    id: "starter-2",
    title: "Take a proper screen break",
    completed: false,
    priority: "Low",
    category: "Wellbeing",
    createdAt: today(),
  },
  {
    id: "starter-3",
    title: "Review this week's priorities",
    completed: true,
    priority: "Medium",
    category: "Work",
    createdAt: today(),
  },
];

const starterHabits: Habit[] = [
  { id: "habit-1", name: "Drink a glass of water", icon: "💧", completedDates: [] },
  { id: "habit-2", name: "Read for 20 minutes", icon: "📖", completedDates: [] },
  { id: "habit-3", name: "Get outside", icon: "🌿", completedDates: [] },
];

const starterBlocks: PlannerBlock[] = [
  { id: "block-1", title: "Ease into the day", start: "09:00", duration: 30, category: "Personal" },
  { id: "block-2", title: "Focused work", start: "09:30", duration: 90, category: "Focus" },
  { id: "block-3", title: "Lunch & recharge", start: "12:00", duration: 60, category: "Break" },
];

const navigation: { id: View; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "tasks", label: "My tasks", icon: ListChecks },
  { id: "planner", label: "Daily planner", icon: CalendarDays },
  { id: "pomodoro", label: "Focus timer", icon: AlarmClock },
  { id: "habits", label: "Habit tracker", icon: Sprout },
  { id: "notes", label: "Meeting notes", icon: FileText },
  { id: "schedule", label: "Schedule maker", icon: Clock3 },
];

function readSavedData(): SavedData {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return {
      tasks: starterTasks,
      habits: starterHabits,
      blocks: starterBlocks,
      pomodoroMinutes: 25,
      breakMinutes: 5,
      focusSessions: 0,
    };
  }

  try {
    const saved = JSON.parse(raw) as Partial<SavedData>;
    return {
      tasks: Array.isArray(saved.tasks) ? saved.tasks : starterTasks,
      habits: Array.isArray(saved.habits) ? saved.habits : starterHabits,
      blocks: Array.isArray(saved.blocks) ? saved.blocks : starterBlocks,
      pomodoroMinutes:
        typeof saved.pomodoroMinutes === "number" ? saved.pomodoroMinutes : 25,
      breakMinutes: typeof saved.breakMinutes === "number" ? saved.breakMinutes : 5,
      focusSessions: typeof saved.focusSessions === "number" ? saved.focusSessions : 0,
    };
  } catch {
    return {
      tasks: starterTasks,
      habits: starterHabits,
      blocks: starterBlocks,
      pomodoroMinutes: 25,
      breakMinutes: 5,
      focusSessions: 0,
    };
  }
}

function getDateLabel() {
  return new Intl.DateTimeFormat("en", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date());
}

function formatClock(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function addMinutes(time: string, minutes: number) {
  const [hours, mins] = time.split(":").map(Number);
  const next = (hours * 60 + mins + minutes) % (24 * 60);
  return `${String(Math.floor(next / 60)).padStart(2, "0")}:${String(next % 60).padStart(2, "0")}`;
}

function formatTime(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  const period = hours >= 12 ? "PM" : "AM";
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${period}`;
}

function getHabitStreak(completedDates: string[]) {
  const completed = new Set(completedDates);
  const cursor = new Date();
  if (!completed.has(today())) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (completed.has(dateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export default function TaskKitDashboard() {
  const [view, setView] = useState<View>("overview");
  const [tasks, setTasks] = useState<Task[]>(starterTasks);
  const [habits, setHabits] = useState<Habit[]>(starterHabits);
  const [blocks, setBlocks] = useState<PlannerBlock[]>(starterBlocks);
  const [pomodoroMinutes, setPomodoroMinutes] = useState(25);
  const [breakMinutes, setBreakMinutes] = useState(5);
  const [focusSessions, setFocusSessions] = useState(0);
  const [isHydrated, setIsHydrated] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [taskInput, setTaskInput] = useState("");
  const [generatorInput, setGeneratorInput] = useState("");
  const [taskFilter, setTaskFilter] = useState<"All" | "Active" | "Completed">("All");
  const [newHabit, setNewHabit] = useState("");
  const [notesInput, setNotesInput] = useState("");
  const [formattedNotes, setFormattedNotes] = useState("");
  const [notesCopied, setNotesCopied] = useState(false);
  const [plannerTask, setPlannerTask] = useState("");
  const [plannerStart, setPlannerStart] = useState("14:00");
  const [plannerDuration, setPlannerDuration] = useState(45);
  const [scheduleStart, setScheduleStart] = useState("09:00");
  const [scheduleDuration, setScheduleDuration] = useState(45);
  const [timerMode, setTimerMode] = useState<"focus" | "break">("focus");
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerComplete, setTimerComplete] = useState(false);

  useEffect(() => {
    const saved = readSavedData();
    setTasks(saved.tasks);
    setHabits(saved.habits);
    setBlocks(saved.blocks);
    setPomodoroMinutes(saved.pomodoroMinutes);
    setBreakMinutes(saved.breakMinutes);
    setFocusSessions(saved.focusSessions);
    setSecondsLeft(saved.pomodoroMinutes * 60);
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    const saved: SavedData = {
      tasks,
      habits,
      blocks,
      pomodoroMinutes,
      breakMinutes,
      focusSessions,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  }, [tasks, habits, blocks, pomodoroMinutes, breakMinutes, focusSessions, isHydrated]);

  useEffect(() => {
    if (!timerRunning) return;
    const timeoutId = window.setTimeout(
      () => setSecondsLeft((seconds) => Math.max(0, seconds - 1)),
      1000,
    );
    return () => window.clearTimeout(timeoutId);
  }, [timerRunning, secondsLeft]);

  useEffect(() => {
    if (!timerRunning || secondsLeft !== 0) return;
    setTimerRunning(false);
    setTimerComplete(true);
    if (timerMode === "focus") setFocusSessions((count) => count + 1);
  }, [secondsLeft, timerMode, timerRunning]);

  const completedTasks = tasks.filter((task) => task.completed).length;
  const activeTasks = tasks.filter((task) => !task.completed);
  const todayHabits = habits.filter((habit) => habit.completedDates.includes(today())).length;
  const progress = tasks.length ? Math.round((completedTasks / tasks.length) * 100) : 0;

  const filteredTasks = useMemo(() => {
    if (taskFilter === "Active") return tasks.filter((task) => !task.completed);
    if (taskFilter === "Completed") return tasks.filter((task) => task.completed);
    return tasks;
  }, [tasks, taskFilter]);

  function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = taskInput.trim();
    if (!title) return;
    setTasks((current) => [
      { id: makeId(), title, completed: false, priority: "Medium", category: "Personal", createdAt: today() },
      ...current,
    ]);
    setTaskInput("");
  }

  function generateTasks(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const raw = generatorInput.trim();
    if (!raw) return;
    const content = raw.includes(":") ? raw.slice(raw.indexOf(":") + 1) : raw;
    const generated = content
      .split(/\n|[,;]+/)
      .map((item) => item.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim())
      .filter(Boolean)
      .map((title) => title.replace(/[.!?]+$/, ""));
    if (!generated.length) return;
    setTasks((current) => [
      ...generated.map((title, index) => ({
        id: makeId(),
        title,
        completed: false,
        priority: index === 0 ? ("High" as const) : ("Medium" as const),
        category: "Generated",
        createdAt: today(),
      })),
      ...current,
    ]);
    setGeneratorInput("");
    setView("tasks");
  }

  function toggleTask(id: string) {
    setTasks((current) =>
      current.map((task) => (task.id === id ? { ...task, completed: !task.completed } : task)),
    );
  }

  function removeTask(id: string) {
    setTasks((current) => current.filter((task) => task.id !== id));
  }

  function addPlannerBlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = plannerTask.trim();
    if (!title) return;
    setBlocks((current) =>
      [...current, { id: makeId(), title, start: plannerStart, duration: plannerDuration, category: "Focus" }].sort(
        (a, b) => a.start.localeCompare(b.start),
      ),
    );
    setPlannerTask("");
  }

  function addTaskToPlanner(task: Task) {
    if (blocks.some((block) => block.title === task.title)) return;
    const latestBlock = [...blocks].sort((a, b) => a.start.localeCompare(b.start)).at(-1);
    const start = latestBlock ? addMinutes(latestBlock.start, latestBlock.duration) : "09:00";
    setBlocks((current) =>
      [...current, { id: makeId(), title: task.title, start, duration: 45, category: task.category }].sort(
        (a, b) => a.start.localeCompare(b.start),
      ),
    );
  }

  function generateSchedule() {
    if (!activeTasks.length) return;
    let start = scheduleStart;
    const generated: PlannerBlock[] = [];
    activeTasks.forEach((task, index) => {
      if (index > 0 && index % 2 === 0) {
        generated.push({
          id: makeId(),
          title: "Take a short reset",
          start,
          duration: 15,
          category: "Break",
        });
        start = addMinutes(start, 15);
      }
      generated.push({
        id: makeId(),
        title: task.title,
        start,
        duration: scheduleDuration,
        category: task.category,
      });
      start = addMinutes(start, scheduleDuration);
    });
    setBlocks(generated.sort((a, b) => a.start.localeCompare(b.start)));
    setView("planner");
  }

  function addHabit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = newHabit.trim();
    if (!name) return;
    setHabits((current) => [...current, { id: makeId(), name, icon: "✨", completedDates: [] }]);
    setNewHabit("");
  }

  function toggleHabit(id: string) {
    setHabits((current) =>
      current.map((habit) => {
        if (habit.id !== id) return habit;
        const alreadyDone = habit.completedDates.includes(today());
        return {
          ...habit,
          completedDates: alreadyDone
            ? habit.completedDates.filter((date) => date !== today())
            : [...habit.completedDates, today()],
        };
      }),
    );
  }

  function formatMeetingNotes(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const lines = notesInput.split(/\n/).map((line) => line.trim()).filter(Boolean);
    if (!lines.length) return;
    const decisions = lines.filter((line) => /^(decision|decided|agreed)\s*:/i.test(line));
    const actions = lines.filter((line) => /^(action|todo|to-do|next step)\s*:/i.test(line));
    const topics = lines.filter((line) => !decisions.includes(line) && !actions.includes(line));
    const clean = (line: string) => line.replace(/^(decision|decided|agreed|action|todo|to-do|next step)\s*:\s*/i, "");
    const title = topics[0]?.replace(/^#+\s*/, "") || "Meeting notes";
    const summary = topics.slice(1);
    const output = [
      `# ${title}`,
      `_${getDateLabel()}_`,
      "",
      "## Summary",
      ...(summary.length ? summary.map((line) => `- ${line}`) : ["- Add key discussion points here."]),
      "",
      "## Decisions",
      ...(decisions.length ? decisions.map((line) => `- ${clean(line)}`) : ["- No decisions recorded."]),
      "",
      "## Action items",
      ...(actions.length ? actions.map((line) => `- [ ] ${clean(line)}`) : ["- No action items recorded."]),
    ].join("\n");
    setFormattedNotes(output);
    setNotesCopied(false);
  }

  async function copyNotes() {
    if (!formattedNotes) return;
    await navigator.clipboard.writeText(formattedNotes);
    setNotesCopied(true);
    window.setTimeout(() => setNotesCopied(false), 2000);
  }

  function changeTimerMode(mode: "focus" | "break") {
    setTimerRunning(false);
    setTimerMode(mode);
    setTimerComplete(false);
    setSecondsLeft((mode === "focus" ? pomodoroMinutes : breakMinutes) * 60);
  }

  function resetTimer() {
    setTimerRunning(false);
    setTimerComplete(false);
    setSecondsLeft((timerMode === "focus" ? pomodoroMinutes : breakMinutes) * 60);
  }

  function updateTimerLength(mode: "focus" | "break", value: number) {
    const safeValue = Math.min(90, Math.max(1, value || 1));
    if (mode === "focus") setPomodoroMinutes(safeValue);
    else setBreakMinutes(safeValue);
    if (timerMode === mode && !timerRunning) setSecondsLeft(safeValue * 60);
  }

  function renderTask(task: Task, showPlannerAction = false) {
    return (
      <div className={`${styles.taskRow} ${task.completed ? styles.taskDone : ""}`} key={task.id}>
        <button
          className={styles.checkButton}
          type="button"
          onClick={() => toggleTask(task.id)}
          aria-label={task.completed ? `Mark ${task.title} as active` : `Complete ${task.title}`}
        >
          {task.completed ? <Check size={14} /> : <Circle size={18} />}
        </button>
        <div className={styles.taskCopy}>
          <span className={styles.taskTitle}>{task.title}</span>
          <span className={styles.taskMeta}>{task.category}</span>
        </div>
        <span className={`${styles.priority} ${styles[`priority${task.priority}`]}`}>{task.priority}</span>
        {showPlannerAction && !task.completed && (
          <button className={styles.iconButton} type="button" onClick={() => addTaskToPlanner(task)} aria-label={`Add ${task.title} to planner`}>
            <CalendarDays size={16} />
          </button>
        )}
        <button className={styles.iconButton} type="button" onClick={() => removeTask(task.id)} aria-label={`Delete ${task.title}`}>
          <Trash2 size={16} />
        </button>
      </div>
    );
  }

  function renderPlannerBlock(block: PlannerBlock) {
    const categoryClass = block.category === "Break" ? styles.breakTag : block.category === "Personal" ? styles.personalTag : styles.focusTag;
    return (
      <div className={styles.timelineRow} key={block.id}>
        <div className={styles.timelineTime}>{formatTime(block.start)}</div>
        <div className={styles.timelineRail}><span className={styles.timelineDot} /></div>
        <div className={styles.timelineCard}>
          <div>
            <strong>{block.title}</strong>
            <span className={styles.timelineMeta}>{formatTime(block.start)} · {block.duration} min</span>
          </div>
          <span className={`${styles.categoryTag} ${categoryClass}`}>{block.category}</span>
          <button className={styles.iconButton} type="button" onClick={() => setBlocks((current) => current.filter((item) => item.id !== block.id))} aria-label={`Delete ${block.title}`}>
            <X size={15} />
          </button>
        </div>
      </div>
    );
  }

  function renderOverview() {
    return (
      <>
        <section className={styles.welcomeRow}>
          <div>
            <p className={styles.eyebrow}>YOUR DAY, WITH A LITTLE MORE CLARITY</p>
            <h1>Make today <span>count.</span></h1>
            <p className={styles.welcomeDate}>{getDateLabel()} <span>·</span> One step at a time.</p>
          </div>
          <button className={styles.primaryButton} type="button" onClick={() => setView("tasks")}><Plus size={17} /> Add a task</button>
        </section>

        <section className={styles.statsGrid} aria-label="Today's progress">
          <article className={styles.statCard}>
            <div className={`${styles.statIcon} ${styles.violetIcon}`}><ListChecks size={18} /></div>
            <div><p>Tasks completed</p><strong>{completedTasks}<span> / {tasks.length}</span></strong></div>
            <div className={styles.statSparkline}><span /><span /><span /><span /><span /><span /><span /></div>
          </article>
          <article className={styles.statCard}>
            <div className={`${styles.statIcon} ${styles.greenIcon}`}><Target size={18} /></div>
            <div><p>Daily progress</p><strong>{progress}<span>%</span></strong></div>
            <div className={styles.miniProgress}><span style={{ width: `${progress}%` }} /></div>
          </article>
          <article className={styles.statCard}>
            <div className={`${styles.statIcon} ${styles.orangeIcon}`}><Flame size={18} /></div>
            <div><p>Habits checked in</p><strong>{todayHabits}<span> / {habits.length}</span></strong></div>
            <div className={styles.statFootnote}>Little things add up</div>
          </article>
        </section>

        <section className={styles.dashboardGrid}>
          <article className={`${styles.panel} ${styles.tasksPanel}`}>
            <div className={styles.panelHeading}>
              <div><p className={styles.eyebrow}>YOUR PRIORITIES</p><h2>Today&apos;s tasks</h2></div>
              <button className={styles.textButton} type="button" onClick={() => setView("tasks")}>See all <ArrowRight size={14} /></button>
            </div>
            <form className={styles.inlineAdd} onSubmit={addTask}>
              <Plus size={17} />
              <input aria-label="Add a task" value={taskInput} onChange={(event) => setTaskInput(event.target.value)} placeholder="Add something to your list..." />
              <button type="submit" disabled={!taskInput.trim()}>Add</button>
            </form>
            <div className={styles.taskList}>
              {tasks.slice(0, 4).map((task) => renderTask(task))}
              {tasks.length === 0 && <p className={styles.emptyState}>A fresh page. Add your first task above.</p>}
            </div>
            <div className={styles.taskFooter}><span>{activeTasks.length} left to do</span><button type="button" onClick={() => setTasks((current) => current.filter((task) => !task.completed))}>Clear completed</button></div>
          </article>

          <article className={`${styles.panel} ${styles.focusPanel}`}>
            <div className={styles.panelHeading}>
              <div><p className={styles.eyebrow}>A MOMENT FOR YOU</p><h2>Focus session</h2></div>
              <span className={styles.liveTag}><span /> READY</span>
            </div>
            <div className={styles.timerPreview}>
              <div className={styles.timerRing}><div className={styles.timerInner}><span>25</span><small>MIN</small></div></div>
            </div>
            <p className={styles.focusMessage}>A little focus goes a long way.</p>
            <button className={styles.focusStart} type="button" onClick={() => setView("pomodoro")}><Play size={15} fill="currentColor" /> Start focusing</button>
            <p className={styles.sessionCount}><Sparkles size={14} /> {focusSessions} focus {focusSessions === 1 ? "session" : "sessions"} completed</p>
          </article>
        </section>

        <section className={styles.bottomGrid}>
          <article className={`${styles.panel} ${styles.plannerPreview}`}>
            <div className={styles.panelHeading}>
              <div><p className={styles.eyebrow}>A GENTLE PLAN</p><h2>Your day at a glance</h2></div>
              <button className={styles.textButton} type="button" onClick={() => setView("planner")}>Open planner <ArrowRight size={14} /></button>
            </div>
            <div className={styles.miniTimeline}>
              {blocks.slice(0, 3).map((block) => <div className={styles.miniTimelineRow} key={block.id}><span>{formatTime(block.start)}</span><i /><strong>{block.title}</strong></div>)}
              {blocks.length === 0 && <p className={styles.emptyState}>Add a block to start planning your day.</p>}
            </div>
          </article>
          <article className={`${styles.panel} ${styles.habitsPreview}`}>
            <div className={styles.panelHeading}>
              <div><p className={styles.eyebrow}>SHOW UP FOR YOURSELF</p><h2>Daily habits</h2></div>
              <button className={styles.textButton} type="button" onClick={() => setView("habits")}>See all <ArrowRight size={14} /></button>
            </div>
            <div className={styles.habitPreviewList}>
              {habits.slice(0, 3).map((habit) => {
                const done = habit.completedDates.includes(today());
                return <button className={styles.habitPreviewRow} key={habit.id} type="button" onClick={() => toggleHabit(habit.id)}><span className={styles.habitEmoji}>{habit.icon}</span><span>{habit.name}</span><span className={`${styles.habitCheck} ${done ? styles.habitChecked : ""}`}>{done && <Check size={13} />}</span></button>;
              })}
              {habits.length === 0 && <p className={styles.emptyState}>Add a small habit you want to nurture.</p>}
            </div>
          </article>
        </section>
      </>
    );
  }

  function renderTasks() {
    return (
      <section className={styles.pageSection}>
        <div className={styles.pageHeading}><div><p className={styles.eyebrow}>GET IT OUT OF YOUR HEAD</p><h1>My tasks</h1><p>Turn the big list into the next small step.</p></div><span className={styles.countPill}>{activeTasks.length} open</span></div>
        <article className={`${styles.panel} ${styles.generatorPanel}`}>
          <div className={styles.panelHeading}><div><div className={styles.titleWithIcon}><span className={styles.generatorIcon}><WandSparkles size={17} /></span><h2>Quick task generator</h2></div><p className={styles.panelHint}>Drop in a brain dump and we&apos;ll turn each line into a task.</p></div><span className={styles.localBadge}>LOCAL · NO AI KEY NEEDED</span></div>
          <form onSubmit={generateTasks}>
            <textarea className={styles.generatorTextarea} value={generatorInput} onChange={(event) => setGeneratorInput(event.target.value)} placeholder={"For example: Get ready for the team meeting: review the brief, prepare questions, send the agenda"} rows={3} />
            <div className={styles.generatorFooter}><span>Separate tasks with a new line or comma.</span><button className={styles.primaryButton} type="submit" disabled={!generatorInput.trim()}><Sparkles size={16} /> Generate tasks</button></div>
          </form>
        </article>
        <article className={`${styles.panel} ${styles.allTasksPanel}`}>
          <div className={styles.panelHeading}><div><p className={styles.eyebrow}>YOUR LIST</p><h2>Everything, in one place</h2></div><div className={styles.filterTabs}>{(["All", "Active", "Completed"] as const).map((filter) => <button key={filter} type="button" className={taskFilter === filter ? styles.filterActive : ""} onClick={() => setTaskFilter(filter)}>{filter}</button>)}</div></div>
          <form className={styles.inlineAdd} onSubmit={addTask}><Plus size={17} /><input aria-label="Add a task" value={taskInput} onChange={(event) => setTaskInput(event.target.value)} placeholder="What needs doing?" /><button type="submit" disabled={!taskInput.trim()}>Add task</button></form>
          <div className={styles.taskList}>{filteredTasks.map((task) => renderTask(task, true))}{filteredTasks.length === 0 && <div className={styles.emptyCard}><CheckCheck size={22} /><p>Nothing here just yet.</p><span>Try another filter or add a new task.</span></div>}</div>
        </article>
      </section>
    );
  }

  function renderPlanner() {
    return (
      <section className={styles.pageSection}>
        <div className={styles.pageHeading}><div><p className={styles.eyebrow}>MAKE ROOM FOR WHAT MATTERS</p><h1>Daily planner</h1><p>A flexible plan for a day that&apos;s yours.</p></div><span className={styles.datePill}><CalendarDays size={15} /> {getDateLabel()}</span></div>
        <div className={styles.plannerLayout}>
          <article className={`${styles.panel} ${styles.timelinePanel}`}>
            <div className={styles.panelHeading}><div><p className={styles.eyebrow}>YOUR DAY</p><h2>Time blocks</h2></div><span className={styles.countPill}>{blocks.length} blocks</span></div>
            <div className={styles.timelineList}>{blocks.slice().sort((a, b) => a.start.localeCompare(b.start)).map(renderPlannerBlock)}{blocks.length === 0 && <div className={styles.emptyCard}><CalendarDays size={22} /><p>Start with one thing.</p><span>Add a time block or build a schedule from your tasks.</span></div>}</div>
          </article>
          <div className={styles.plannerSide}>
            <article className={`${styles.panel} ${styles.formPanel}`}>
              <div className={styles.panelHeading}><div><p className={styles.eyebrow}>PLAN YOUR OWN WAY</p><h2>Add a time block</h2></div></div>
              <form className={styles.stackedForm} onSubmit={addPlannerBlock}>
                <label>What are you doing?<input value={plannerTask} onChange={(event) => setPlannerTask(event.target.value)} placeholder="e.g. Deep work on the proposal" required /></label>
                <div className={styles.formSplit}><label>Start time<input type="time" value={plannerStart} onChange={(event) => setPlannerStart(event.target.value)} /></label><label>Duration<select value={plannerDuration} onChange={(event) => setPlannerDuration(Number(event.target.value))}><option value={15}>15 min</option><option value={30}>30 min</option><option value={45}>45 min</option><option value={60}>1 hour</option><option value={90}>1.5 hours</option><option value={120}>2 hours</option></select></label></div>
                <button className={styles.primaryButton} type="submit"><Plus size={16} /> Add to my day</button>
              </form>
            </article>
            <article className={`${styles.panel} ${styles.tasksToPlan}`}>
              <div className={styles.panelHeading}><div><p className={styles.eyebrow}>PICK UP WHERE YOU LEFT OFF</p><h2>Open tasks</h2></div></div>
              <div className={styles.planTaskList}>{activeTasks.slice(0, 5).map((task) => <button key={task.id} className={styles.planTaskRow} type="button" onClick={() => addTaskToPlanner(task)}><span>{task.title}</span><Plus size={15} /></button>)}{activeTasks.length === 0 && <p className={styles.emptyState}>You&apos;re all caught up.</p>}</div>
            </article>
          </div>
        </div>
      </section>
    );
  }

  function renderPomodoro() {
    const total = (timerMode === "focus" ? pomodoroMinutes : breakMinutes) * 60;
    const timerProgress = total ? (total - secondsLeft) / total : 0;
    return (
      <section className={styles.pageSection}>
        <div className={styles.pageHeading}><div><p className={styles.eyebrow}>ONE THING AT A TIME</p><h1>Focus timer</h1><p>Find your rhythm with a little focus and a little rest.</p></div><span className={styles.countPill}><Sparkles size={14} /> {focusSessions} sessions today</span></div>
        <div className={styles.focusLayout}>
          <article className={`${styles.panel} ${styles.timerPanel}`}>
            <div className={styles.timerModeTabs}><button className={timerMode === "focus" ? styles.timerModeActive : ""} type="button" onClick={() => changeTimerMode("focus")}><Target size={15} /> Focus</button><button className={timerMode === "break" ? styles.timerModeActive : ""} type="button" onClick={() => changeTimerMode("break")}><Coffee size={15} /> Short break</button></div>
            <div className={styles.bigTimerWrap}>
              <svg className={styles.timerSvg} viewBox="0 0 280 280" aria-label={`${formatClock(secondsLeft)} remaining`}>
                <circle className={styles.timerTrack} cx="140" cy="140" r="127" />
                <circle className={styles.timerArc} cx="140" cy="140" r="127" style={{ strokeDashoffset: `${2 * Math.PI * 127 * (1 - timerProgress)}` }} />
              </svg>
              <div className={styles.bigTimerText}><strong>{formatClock(secondsLeft)}</strong><span>{timerMode === "focus" ? "TIME TO FOCUS" : "TAKE A BREATHER"}</span></div>
            </div>
            <p className={styles.timerEncouragement}>{timerComplete ? (timerMode === "focus" ? "Beautiful work. You earned a little rest." : "Feeling refreshed? Let's get back to it.") : timerRunning ? "Stay here. You're doing great." : "Small steps, steady progress."}</p>
            {timerComplete && <button className={styles.completionLink} type="button" onClick={() => changeTimerMode(timerMode === "focus" ? "break" : "focus")}>Start a {timerMode === "focus" ? "break" : "focus session"} <ArrowRight size={15} /></button>}
            <div className={styles.timerControls}>
              <button className={styles.timerReset} type="button" onClick={resetTimer} aria-label="Reset timer"><RotateCcw size={18} /></button>
              <button className={styles.timerToggle} type="button" onClick={() => { setTimerComplete(false); setTimerRunning((running) => !running); }} disabled={secondsLeft === 0}>{timerRunning ? <><Pause size={17} fill="currentColor" /> Pause</> : <><Play size={16} fill="currentColor" /> {secondsLeft === total ? "Start focus" : "Continue"}</>}</button>
              <button className={styles.timerReset} type="button" onClick={() => changeTimerMode(timerMode === "focus" ? "break" : "focus")} aria-label="Switch timer mode"><ArrowRight size={18} /></button>
            </div>
            <div className={styles.sessionDots}>{[0, 1, 2, 3].map((item) => <span className={item < focusSessions % 5 ? styles.sessionDotDone : ""} key={item} />)}<span className={styles.sessionDotsLabel}>Sessions today</span></div>
          </article>
          <div className={styles.timerSide}>
            <article className={`${styles.panel} ${styles.timerSettings}`}>
              <div className={styles.panelHeading}><div><p className={styles.eyebrow}>MAKE IT YOURS</p><h2>Timer settings</h2></div></div>
              <label className={styles.settingRow}><span><Target size={16} /> Focus length</span><span className={styles.numberInput}><input type="number" min="1" max="90" value={pomodoroMinutes} onChange={(event) => updateTimerLength("focus", Number(event.target.value))} aria-label="Focus length in minutes" /><small>min</small></span></label>
              <label className={styles.settingRow}><span><Coffee size={16} /> Break length</span><span className={styles.numberInput}><input type="number" min="1" max="90" value={breakMinutes} onChange={(event) => updateTimerLength("break", Number(event.target.value))} aria-label="Break length in minutes" /><small>min</small></span></label>
            </article>
            <article className={`${styles.panel} ${styles.focusTip}`}>
              <span className={styles.tipIcon}><Moon size={18} /></span>
              <p className={styles.eyebrow}>A GENTLE REMINDER</p>
              <h2>You don&apos;t have to do it all at once.</h2>
              <p>Pick one thing. Give it your attention. Let the rest wait for a moment.</p>
            </article>
            <article className={styles.sessionsCard}><div className={styles.sessionsIcon}><Flame size={18} /></div><div><strong>{focusSessions}</strong><span>focus sessions completed</span></div><div className={styles.sessionBadge}><Check size={13} /> NICE WORK</div></article>
          </div>
        </div>
      </section>
    );
  }

  function renderHabits() {
    return (
      <section className={styles.pageSection}>
        <div className={styles.pageHeading}><div><p className={styles.eyebrow}>TINY PROMISES TO YOURSELF</p><h1>Habit tracker</h1><p>Consistency is built one kind choice at a time.</p></div><span className={styles.datePill}><Sprout size={15} /> {todayHabits} of {habits.length} checked in</span></div>
        <div className={styles.habitSummary}>
          <div><span className={`${styles.statIcon} ${styles.greenIcon}`}><Sprout size={18} /></span><div><strong>{todayHabits}<span> / {habits.length}</span></strong><p>habits completed today</p></div></div>
          <div className={styles.habitSummaryBar}><span style={{ width: `${habits.length ? (todayHabits / habits.length) * 100 : 0}%` }} /></div>
          <p>Small, steady steps are still progress.</p>
        </div>
        <article className={`${styles.panel} ${styles.habitsPanel}`}>
          <div className={styles.panelHeading}><div><p className={styles.eyebrow}>YOUR DAILY RITUALS</p><h2>Show up for yourself</h2></div><span className={styles.countPill}>{habits.length} habits</span></div>
          <div className={styles.habitCards}>{habits.map((habit) => {
            const done = habit.completedDates.includes(today());
            const streak = getHabitStreak(habit.completedDates);
            return <article className={`${styles.habitCard} ${done ? styles.habitCardDone : ""}`} key={habit.id}><div className={styles.habitCardTop}><span className={styles.habitEmojiLarge}>{habit.icon}</span><button className={styles.iconButton} type="button" onClick={() => setHabits((current) => current.filter((item) => item.id !== habit.id))} aria-label={`Delete ${habit.name}`}><Trash2 size={16} /></button></div><h3>{habit.name}</h3><div className={styles.habitCardMeta}><span><Flame size={14} /> {streak} day{streak === 1 ? "" : "s"} in a row</span><span>Today</span></div><button className={`${styles.habitMarkButton} ${done ? styles.habitMarkDone : ""}`} type="button" onClick={() => toggleHabit(habit.id)}>{done ? <><Check size={15} /> Done for today</> : <><Circle size={15} /> Mark complete</>}</button></article>;
          })}</div>
          {habits.length === 0 && <div className={styles.emptyCard}><Sprout size={22} /><p>Your habit garden is ready.</p><span>Start with one small thing you&apos;d like to do more often.</span></div>}
          <form className={styles.addHabitForm} onSubmit={addHabit}><span className={styles.addHabitPlus}><Plus size={17} /></span><input aria-label="New habit" value={newHabit} onChange={(event) => setNewHabit(event.target.value)} placeholder="Add a new small promise..." /><button className={styles.secondaryButton} type="submit" disabled={!newHabit.trim()}>Add habit</button></form>
        </article>
      </section>
    );
  }

  function renderNotes() {
    return (
      <section className={styles.pageSection}>
        <div className={styles.pageHeading}><div><p className={styles.eyebrow}>FROM CONVERSATION TO CLARITY</p><h1>Meeting notes</h1><p>Capture the rough notes. Leave with the clear next steps.</p></div><span className={styles.localBadge}><Sparkles size={13} /> PRIVATE & LOCAL</span></div>
        <div className={styles.notesLayout}>
          <article className={`${styles.panel} ${styles.notesInputPanel}`}>
            <div className={styles.panelHeading}><div><p className={styles.eyebrow}>YOUR SCRATCHPAD</p><h2>Raw notes</h2></div><span className={styles.countPill}>{notesInput.trim() ? notesInput.trim().split(/\s+/).length : 0} words</span></div>
            <form onSubmit={formatMeetingNotes}>
              <textarea className={styles.notesTextarea} value={notesInput} onChange={(event) => setNotesInput(event.target.value)} placeholder={"Project check-in\nLaunch is planned for May 12\nDecision: keep the current campaign direction\nAction: Jamie to share updated mockups by Friday\nDiscussed timeline with the design team"} rows={13} />
              <div className={styles.noteFormatHint}><span>Tip: prefix lines with <b>Decision:</b> or <b>Action:</b> for tidy sections.</span><button className={styles.primaryButton} type="submit" disabled={!notesInput.trim()}><WandSparkles size={16} /> Format notes</button></div>
            </form>
          </article>
          <article className={`${styles.panel} ${styles.notesOutputPanel}`}>
            <div className={styles.panelHeading}><div><p className={styles.eyebrow}>READY TO SHARE</p><h2>Formatted notes</h2></div>{formattedNotes && <button className={styles.iconButton} type="button" onClick={copyNotes} aria-label="Copy formatted notes"><Clipboard size={16} /></button>}</div>
            {formattedNotes ? <><pre className={styles.notesPreview}>{formattedNotes}</pre><button className={styles.secondaryButton} type="button" onClick={copyNotes}>{notesCopied ? <><Check size={15} /> Copied!</> : <><Clipboard size={15} /> Copy notes</>}</button></> : <div className={styles.notesEmpty}><span><FileText size={22} /></span><p>Your polished notes will land here.</p><small>Write or paste your notes, then format them when you&apos;re ready.</small></div>}
          </article>
        </div>
      </section>
    );
  }

  function renderSchedule() {
    return (
      <section className={styles.pageSection}>
        <div className={styles.pageHeading}><div><p className={styles.eyebrow}>LET YOUR TASKS FIND THEIR PLACE</p><h1>Schedule maker</h1><p>Build a simple, balanced day from your open tasks.</p></div><span className={styles.datePill}><Clock3 size={15} /> A plan, not a promise</span></div>
        <div className={styles.scheduleLayout}>
          <article className={`${styles.panel} ${styles.scheduleSetup}`}>
            <span className={styles.scheduleArt}><CalendarDays size={25} /></span>
            <p className={styles.eyebrow}>A LITTLE STRUCTURE</p><h2>Let&apos;s make a plan that breathes.</h2><p className={styles.scheduleCopy}>We&apos;ll place your open tasks into focused blocks and add a short reset after every couple of tasks.</p>
            <div className={styles.scheduleInputs}><label>Start your day<input type="time" value={scheduleStart} onChange={(event) => setScheduleStart(event.target.value)} /></label><label>Time per task<select value={scheduleDuration} onChange={(event) => setScheduleDuration(Number(event.target.value))}><option value={25}>25 minutes</option><option value={30}>30 minutes</option><option value={45}>45 minutes</option><option value={60}>1 hour</option><option value={90}>1.5 hours</option></select></label></div>
            <button className={styles.primaryButton} type="button" onClick={generateSchedule} disabled={!activeTasks.length}><WandSparkles size={16} /> Build my schedule <ArrowRight size={16} /></button>
            <p className={styles.tasksAvailable}><ListChecks size={14} /> {activeTasks.length} open task{activeTasks.length === 1 ? "" : "s"} ready to schedule</p>
          </article>
          <article className={`${styles.panel} ${styles.schedulePreview}`}>
            <div className={styles.panelHeading}><div><p className={styles.eyebrow}>WHAT YOU&apos;VE GOT PLANNED</p><h2>Today&apos;s schedule</h2></div><button className={styles.textButton} type="button" onClick={() => setView("planner")}>Open planner <ArrowRight size={14} /></button></div>
            <div className={styles.scheduleList}>{blocks.slice().sort((a, b) => a.start.localeCompare(b.start)).map((block) => <div className={styles.scheduleRow} key={block.id}><span className={styles.scheduleTime}>{formatTime(block.start)}</span><span className={`${styles.scheduleIndicator} ${block.category === "Break" ? styles.scheduleBreak : ""}`} /><div><strong>{block.title}</strong><span>{block.duration} min {block.category === "Break" ? "· reset" : ""}</span></div></div>)}{blocks.length === 0 && <div className={styles.notesEmpty}><span><Clock3 size={22} /></span><p>Your day is still wide open.</p><small>Build a schedule and see your plan take shape.</small></div>}</div>
          </article>
        </div>
      </section>
    );
  }

  const currentLabel = navigation.find((item) => item.id === view)?.label ?? "Overview";
  const content = {
    overview: renderOverview,
    tasks: renderTasks,
    planner: renderPlanner,
    pomodoro: renderPomodoro,
    habits: renderHabits,
    notes: renderNotes,
    schedule: renderSchedule,
  }[view]();

  return (
    <div className={styles.appShell}>
      <aside className={`${styles.sidebar} ${mobileNavOpen ? styles.sidebarOpen : ""}`}>
        <a href="/taskkit" className={styles.brand} onClick={(event) => { event.preventDefault(); setView("overview"); setMobileNavOpen(false); }}>
          <span className={styles.brandMark}><span /></span><span className={styles.brandName}>taskkit<span>.</span><small>YOUR EVERYDAY STUDIO</small></span>
        </a>
        <div className={styles.workspaceSwitch}><span className={styles.workspaceAvatar}>S</span><span><strong>My workspace</strong><small>Personal space</small></span><ChevronDown size={15} /></div>
        <p className={styles.navCaption}>WORKSPACE</p>
        <nav className={styles.navigation} aria-label="Main navigation">
          {navigation.map(({ id, label, icon: Icon }) => <button className={`${styles.navItem} ${view === id ? styles.navItemActive : ""}`} key={id} type="button" onClick={() => { setView(id); setMobileNavOpen(false); }}><Icon size={18} strokeWidth={1.8} /><span>{label}</span>{id === "tasks" && activeTasks.length > 0 && <small>{activeTasks.length}</small>}</button>)}
        </nav>
        <div className={styles.sidebarBottom}>
          <div className={styles.sidebarQuote}><Sparkles size={15} /><p>Progress, not perfection.<br /><span>You&apos;re doing better than you think.</span></p></div>
          <span className={styles.sidebarVersion}>MADE FOR YOUR EVERYDAY <span>✳</span></span>
        </div>
      </aside>
      {mobileNavOpen && <button type="button" className={styles.mobileOverlay} onClick={() => setMobileNavOpen(false)} aria-label="Close navigation" />}
      <main className={styles.mainArea}>
        <header className={styles.topbar}>
          <button className={styles.mobileMenuButton} type="button" onClick={() => setMobileNavOpen(true)} aria-label="Open navigation"><Menu size={21} /></button>
          <div className={styles.breadcrumb}><span>Workspace</span><ArrowRight size={13} /><strong>{currentLabel}</strong></div>
          <div className={styles.topbarRight}><span className={styles.topbarDate}>{getDateLabel()}</span><span className={styles.avatar}>S</span></div>
        </header>
        <div className={styles.contentArea}>{content}</div>
        <footer className={styles.appFooter}><span>© {new Date().getFullYear()} TaskKit</span><span>Make space for what matters <span>✳</span></span></footer>
      </main>
    </div>
  );
}
