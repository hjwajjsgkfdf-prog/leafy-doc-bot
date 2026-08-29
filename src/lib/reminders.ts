export type Reminder = {
  id: string;
  plant: string;
  task: string;
  everyDays: number;
  nextDue: string; // ISO date
};

const KEY = "plantdoctor.reminders";

export function loadReminders(): Reminder[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as Reminder[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveReminders(list: Reminder[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* storage full or blocked — reminders stay in memory */
  }
}

export function makeReminder(plant: string, task: string, everyDays: number): Reminder {
  const due = new Date();
  due.setDate(due.getDate() + everyDays);
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    plant,
    task,
    everyDays,
    nextDue: due.toISOString(),
  };
}

export function dueLabel(reminder: Reminder): string {
  const days = Math.ceil((new Date(reminder.nextDue).getTime() - Date.now()) / 86_400_000);
  if (days <= 0) return "due today";
  if (days === 1) return "due tomorrow";
  return `due in ${days} days`;
}

export function snooze(reminder: Reminder): Reminder {
  const due = new Date();
  due.setDate(due.getDate() + reminder.everyDays);
  return { ...reminder, nextDue: due.toISOString() };
}
