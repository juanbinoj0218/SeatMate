// Games on the TVs, happy hours and special times a place runs, stored as
// `venueEvents` on businesses/{id} and copied to publicBusinesses/{slug}.
// Owners edit them on the business site and app; customers see them on the
// place page. Plain TypeScript with no React or Firebase imports, so the
// Expo apps can use it too.

import { toMinutes, type DayName } from "./business-hours";

export type Game = {
  id: string;
  // YYYY-MM-DD in the place's time zone.
  date: string;
  // Kickoff, HH:MM (24 hour).
  time: string;
  // "Chiefs at Bills".
  title: string;
  // "NFL", "College", "Premier League"…
  league: string;
  // "Sound on", "Every screen", "Patio TV"…
  note: string;
};

// A weekly time window: happy hour, or a special/exclusive time.
export type WeeklyTime = {
  id: string;
  title: string;
  days: DayName[];
  start: string;
  end: string;
  details: string;
};

export type VenueEvents = {
  games: Game[];
  happyHours: WeeklyTime[];
  specials: WeeklyTime[];
};

export const EMPTY_VENUE_EVENTS: VenueEvents = {
  games: [],
  happyHours: [],
  specials: [],
};

export const WEEK: { key: DayName; short: string; label: string }[] = [
  { key: "monday", short: "Mon", label: "Monday" },
  { key: "tuesday", short: "Tue", label: "Tuesday" },
  { key: "wednesday", short: "Wed", label: "Wednesday" },
  { key: "thursday", short: "Thu", label: "Thursday" },
  { key: "friday", short: "Fri", label: "Friday" },
  { key: "saturday", short: "Sat", label: "Saturday" },
  { key: "sunday", short: "Sun", label: "Sunday" },
];

export const LEAGUES = ["NFL", "College", "Premier League", "Champions League", "MLS", "Other"];

// Most items a place can save in each list, so a page stays readable and
// the documents stay small.
export const MAX_GAMES = 40;
export const MAX_WEEKLY = 12;

const dayKeys = WEEK.map((day) => day.key);
const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";
const isTime = (value: unknown): value is string =>
  typeof value === "string" && /^\d{2}:\d{2}$/.test(value) && toMinutes(value) !== null;
const isDate = (value: unknown): value is string =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);

export const newId = () => Math.random().toString(36).slice(2, 10);

function readWeekly(value: unknown): WeeklyTime[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((raw): WeeklyTime | null => {
      if (!raw || typeof raw !== "object") return null;
      const item = raw as Record<string, unknown>;
      const days = Array.isArray(item.days)
        ? dayKeys.filter((day) => (item.days as unknown[]).includes(day))
        : [];
      if (!isTime(item.start) || !isTime(item.end) || days.length === 0) return null;

      return {
        id: text(item.id, 20) || newId(),
        title: text(item.title, 60),
        days,
        start: item.start,
        end: item.end,
        details: text(item.details, 280),
      };
    })
    .filter((item): item is WeeklyTime => item !== null)
    .slice(0, MAX_WEEKLY);
}

// Reads `venueEvents` from a business or public document, dropping anything
// malformed.
export function readVenueEvents(value: unknown): VenueEvents {
  if (!value || typeof value !== "object") return EMPTY_VENUE_EVENTS;
  const data = value as Record<string, unknown>;

  const games = Array.isArray(data.games)
    ? data.games
        .map((raw): Game | null => {
          if (!raw || typeof raw !== "object") return null;
          const item = raw as Record<string, unknown>;
          if (!isDate(item.date) || !isTime(item.time)) return null;
          const title = text(item.title, 80);
          if (!title) return null;

          return {
            id: text(item.id, 20) || newId(),
            date: item.date,
            time: item.time,
            title,
            league: text(item.league, 30),
            note: text(item.note, 120),
          };
        })
        .filter((item): item is Game => item !== null)
        .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
        .slice(0, MAX_GAMES)
    : [];

  return {
    games,
    happyHours: readWeekly(data.happyHours),
    specials: readWeekly(data.specials),
  };
}

export const hasVenueEvents = (events: VenueEvents) =>
  events.games.length + events.happyHours.length + events.specials.length > 0;

// "5 PM", "5:30 PM".
export function formatTime(time: string) {
  const minutes = toMinutes(time);
  if (minutes === null) return time;
  const hour = Math.floor(minutes / 60) % 24;
  const minute = minutes % 60;
  const suffix = hour >= 12 ? "PM" : "AM";
  const display = hour % 12 || 12;
  return minute ? `${display}:${String(minute).padStart(2, "0")} ${suffix}` : `${display} ${suffix}`;
}

// "4 to 7 PM", "9 PM to 1 AM".
export function formatRange(start: string, end: string) {
  const from = formatTime(start);
  const to = formatTime(end);
  const fromSuffix = from.slice(-2);
  if (fromSuffix === to.slice(-2)) return `${from.slice(0, -3)} to ${to}`;
  return `${from} to ${to}`;
}

// "Every day", "Weekdays", "Mon to Thu", "Fri, Sat".
export function formatDays(days: DayName[]) {
  const indexes = dayKeys
    .map((day, index) => (days.includes(day) ? index : -1))
    .filter((index) => index >= 0);

  if (indexes.length === 7) return "Every day";
  if (indexes.join() === "0,1,2,3,4") return "Weekdays";
  if (indexes.join() === "5,6") return "Weekends";

  const isRun =
    indexes.length >= 3 && indexes.every((value, i) => i === 0 || value === indexes[i - 1] + 1);
  if (isRun) return `${WEEK[indexes[0]].short} to ${WEEK[indexes[indexes.length - 1]].short}`;

  return indexes.map((index) => WEEK[index].short).join(", ");
}

// The place's local date, weekday and minute of the day.
export function localNow(timezone: string | undefined, nowMs: number) {
  const zone = timezone || "America/Los_Angeles";

  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "long",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(nowMs));
    const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";

    return {
      date: `${get("year")}-${get("month")}-${get("day")}`,
      day: get("weekday").toLowerCase() as DayName,
      minutes: Number(get("hour")) * 60 + Number(get("minute")),
    };
  } catch {
    const date = new Date(nowMs);
    return {
      date: date.toISOString().slice(0, 10),
      day: dayKeys[(date.getDay() + 6) % 7],
      minutes: date.getHours() * 60 + date.getMinutes(),
    };
  }
}

const previousDay = (day: DayName) => dayKeys[(dayKeys.indexOf(day) + 6) % 7];

// Whether a weekly time is on right now. Windows that run past midnight
// count on the next morning too.
export function isWeeklyOn(item: WeeklyTime, timezone: string | undefined, nowMs: number) {
  const now = localNow(timezone, nowMs);
  const start = toMinutes(item.start) ?? 0;
  const end = toMinutes(item.end) ?? 0;

  if (end > start) {
    return item.days.includes(now.day) && now.minutes >= start && now.minutes < end;
  }

  return (
    (item.days.includes(now.day) && now.minutes >= start) ||
    (item.days.includes(previousDay(now.day)) && now.minutes < end)
  );
}

// A game counts as on for three and a half hours after kickoff.
const GAME_MINUTES = 210;

const addDays = (date: string, days: number) => {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};

export type GameDay = {
  date: string;
  label: string;
  games: (Game & { live: boolean })[];
};

// Games still to come (or on now), grouped by day: "Today", "Tomorrow",
// "Sunday, Dec 7".
export function upcomingGameDays(
  games: Game[],
  timezone: string | undefined,
  nowMs: number,
  limitDays = 14
): GameDay[] {
  const now = localNow(timezone, nowMs);
  const yesterday = addDays(now.date, -1);
  const lastDay = addDays(now.date, limitDays);
  const nowKey = (date: string) =>
    date === now.date ? now.minutes : date === yesterday ? now.minutes + 24 * 60 : null;

  const days = new Map<string, GameDay>();

  games.forEach((game) => {
    const kickoff = toMinutes(game.time) ?? 0;
    const current = nowKey(game.date);
    if (game.date < yesterday || game.date > lastDay) return;
    if (game.date < now.date && current === null) return;
    // Finished already.
    if (current !== null && current >= kickoff + GAME_MINUTES) return;

    const live = current !== null && current >= kickoff;
    const label =
      game.date === now.date
        ? "Today"
        : game.date === yesterday
          ? "Tonight"
          : game.date === addDays(now.date, 1)
            ? "Tomorrow"
            : new Date(`${game.date}T12:00:00Z`).toLocaleDateString("en-US", {
                timeZone: "UTC",
                weekday: "long",
                month: "short",
                day: "numeric",
              });

    const key = game.date === yesterday ? now.date : game.date;
    const day = days.get(key) ?? { date: key, label: game.date === yesterday ? "Today" : label, games: [] };
    day.games.push({ ...game, live });
    days.set(key, day);
  });

  return [...days.values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((day) => ({
      ...day,
      games: day.games.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)),
    }));
}

// The one line a place card or header can show: what's on right now.
export function happeningNow(events: VenueEvents, timezone: string | undefined, nowMs: number) {
  const liveGame = upcomingGameDays(events.games, timezone, nowMs, 0)
    .flatMap((day) => day.games)
    .find((game) => game.live);
  const happyHour = events.happyHours.find((item) => isWeeklyOn(item, timezone, nowMs));
  const special = events.specials.find((item) => isWeeklyOn(item, timezone, nowMs));

  return { liveGame, happyHour, special };
}
