import type { Metadata } from "next";
import TaskKitDashboard from "../TaskKitDashboard";

export const metadata: Metadata = {
  title: "TaskKit — your everyday productivity studio",
  description:
    "Plan your day, manage tasks and habits, focus with a Pomodoro timer, and organize meeting notes with TaskKit.",
};

export default function TaskKitPage() {
  return <TaskKitDashboard />;
}
