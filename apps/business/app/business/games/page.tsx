"use client";

import { CalendarDays, Clock3, Plus, Star, Trash2, Tv } from "lucide-react";
import { useEffect, useState } from "react";
import { doc, getDoc, serverTimestamp, writeBatch } from "firebase/firestore";

import type { DayName } from "@seatmate/shared/business-hours";
import { db } from "@seatmate/shared/firebase";
import {
  type Game,
  LEAGUES,
  localNow,
  MAX_GAMES,
  MAX_WEEKLY,
  newId,
  readVenueEvents,
  type VenueEvents,
  WEEK,
  type WeeklyTime,
} from "@seatmate/shared/venue-events";

import PortalHeader from "@/components/portal-header";
import { useOwnedBusiness } from "@/lib/use-business";

const input =
  "w-full h-11 rounded-xl border border-gray-200 bg-white px-3 text-[15px] text-[#101811] outline-none focus:border-[#101811] focus:ring-2 focus:ring-[#101811]/10";
const label = "block text-xs font-semibold text-gray-500 mb-1.5";

type WeeklyKey = "happyHours" | "specials";

// Games and deals: which games are on the TVs and when, happy hour, and
// special or exclusive times. Saved on the business and, once the place is
// live, copied to the customer page.
export default function GamesPage() {
  const { business, loading, error } = useOwnedBusiness();
  const businessId = business?.id;
  const [events, setEvents] = useState<VenueEvents | null>(null);
  const [timezone, setTimezone] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!businessId) return;
    getDoc(doc(db, "businesses", businessId))
      .then((snapshot) => {
        setEvents(readVenueEvents(snapshot.data()?.venueEvents));
        setTimezone(snapshot.data()?.timezone);
      })
      .catch((caught) => {
        console.error("Could not load games and deals:", caught);
        setEvents(readVenueEvents(null));
      });
  }, [businessId]);

  if (loading || (business && events === null)) {
    return (
      <main className="min-h-screen bg-[#f7f8f5]">
        <PortalHeader section="Games and deals" />
        <p className="py-24 text-center text-gray-500">Loading…</p>
      </main>
    );
  }

  if (!business || !businessId || !events) {
    return (
      <main className="min-h-screen bg-[#f7f8f5] flex items-center justify-center p-6">
        <p className="text-gray-500 text-center">{error || "Couldn't load your business."}</p>
      </main>
    );
  }

  const change = (next: VenueEvents) => {
    setEvents(next);
    setMessage(null);
  };

  const today = localNow(timezone, Date.now()).date;

  const addGame = () =>
    change({
      ...events,
      games: [
        ...events.games,
        { id: newId(), date: today, time: "13:00", title: "", league: "NFL", note: "" },
      ],
    });

  const updateGame = (id: string, patch: Partial<Game>) =>
    change({ ...events, games: events.games.map((game) => (game.id === id ? { ...game, ...patch } : game)) });

  const addWeekly = (key: WeeklyKey) =>
    change({
      ...events,
      [key]: [
        ...events[key],
        key === "happyHours"
          ? { id: newId(), title: "Happy hour", days: ["monday", "tuesday", "wednesday", "thursday", "friday"], start: "15:00", end: "18:00", details: "" }
          : { id: newId(), title: "", days: ["friday"], start: "21:00", end: "23:00", details: "" },
      ],
    });

  const updateWeekly = (key: WeeklyKey, id: string, patch: Partial<WeeklyTime>) =>
    change({ ...events, [key]: events[key].map((item) => (item.id === id ? { ...item, ...patch } : item)) });

  const save = async () => {
    // Drop empty rows the owner added but never filled in.
    const cleaned = readVenueEvents({
      games: events.games.filter((game) => game.title.trim()),
      happyHours: events.happyHours,
      specials: events.specials.filter((item) => item.title.trim()),
    });

    setSaving(true);
    setMessage(null);

    try {
      const businessRef = doc(db, "businesses", businessId);
      const snapshot = await getDoc(businessRef);
      const data = snapshot.data() ?? {};
      const batch = writeBatch(db);

      batch.update(businessRef, {
        venueEvents: cleaned,
        venueEventsUpdatedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      let live = false;
      if (data.status === "approved" && data.slug) {
        const publicRef = doc(db, "publicBusinesses", data.slug);
        if ((await getDoc(publicRef)).exists()) {
          live = true;
          batch.update(publicRef, {
            venueEvents: cleaned,
            venueEventsUpdatedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }

      await batch.commit();
      setEvents(cleaned);
      setMessage({
        ok: true,
        text: live
          ? "Saved. Customers see this on your page now."
          : "Saved. It will show on your customer page once SeatMate approves your place.",
      });
    } catch (caught) {
      console.error("Could not save games and deals:", caught);
      setMessage({ ok: false, text: "Couldn't save. Check your connection and try again." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#f7f8f5] pb-28">
      <PortalHeader section="Games and deals" />

      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-10 sm:py-12">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Games and deals</h1>
        <p className="mt-2 max-w-xl text-gray-500">
          Tell customers which games are on your screens, when happy hour runs, and any special nights. It shows
          on your page in the SeatMate app and website.
        </p>

        {/* GAMES */}
        <Section
          Icon={Tv}
          title="Games on the screens"
          hint="Add each game with its day and kickoff time. Past games drop off on their own."
          action={events.games.length < MAX_GAMES ? { label: "Add game", onClick: addGame } : undefined}
        >
          {events.games.length === 0 && <Empty text="No games added yet." />}
          {events.games.map((game) => (
            <Row key={game.id} onRemove={() => change({ ...events, games: events.games.filter((item) => item.id !== game.id) })}>
              <div className="grid gap-3 sm:grid-cols-[1fr_150px]">
                <Field text="Game">
                  <input
                    className={input}
                    value={game.title}
                    maxLength={80}
                    placeholder="Chiefs at Bills"
                    onChange={(event) => updateGame(game.id, { title: event.target.value })}
                  />
                </Field>
                <Field text="League">
                  <select className={input} value={game.league} onChange={(event) => updateGame(game.id, { league: event.target.value })}>
                    {[...new Set([...LEAGUES, game.league])].filter(Boolean).map((league) => (
                      <option key={league}>{league}</option>
                    ))}
                  </select>
                </Field>
              </div>
              <div className="mt-3 grid gap-3 grid-cols-2 sm:grid-cols-[160px_130px_1fr]">
                <Field text="Day">
                  <input type="date" className={input} value={game.date} onChange={(event) => updateGame(game.id, { date: event.target.value })} />
                </Field>
                <Field text="Kickoff">
                  <input type="time" className={input} value={game.time} onChange={(event) => updateGame(game.id, { time: event.target.value })} />
                </Field>
                <div className="col-span-2 sm:col-span-1">
                  <Field text="Note (optional)">
                    <input
                      className={input}
                      value={game.note}
                      maxLength={120}
                      placeholder="Sound on, every screen"
                      onChange={(event) => updateGame(game.id, { note: event.target.value })}
                    />
                  </Field>
                </div>
              </div>
            </Row>
          ))}
        </Section>

        {/* HAPPY HOUR */}
        <WeeklySection
          Icon={Clock3}
          title="Happy hour"
          hint="Pick the days and times, and list the deals."
          items={events.happyHours}
          titlePlaceholder="Happy hour"
          detailsPlaceholder="$5 drafts, half off appetizers"
          onAdd={() => addWeekly("happyHours")}
          onChange={(id, patch) => updateWeekly("happyHours", id, patch)}
          onRemove={(id) => change({ ...events, happyHours: events.happyHours.filter((item) => item.id !== id) })}
        />

        {/* SPECIAL TIMES */}
        <WeeklySection
          Icon={Star}
          title="Special and exclusive times"
          hint="Game day menus, members nights, live music, late night kitchen."
          items={events.specials}
          titlePlaceholder="Game day wings"
          detailsPlaceholder="Wing platters and pitcher deals during every NFL game"
          onAdd={() => addWeekly("specials")}
          onChange={(id, patch) => updateWeekly("specials", id, patch)}
          onRemove={(id) => change({ ...events, specials: events.specials.filter((item) => item.id !== id) })}
        />
      </div>

      <div className="fixed inset-x-0 bottom-0 border-t border-gray-200 bg-white">
        <div className="max-w-4xl mx-auto px-5 sm:px-8 py-3 flex items-center justify-between gap-4">
          <p role="status" className={`text-sm ${message ? (message.ok ? "text-emerald-700" : "text-red-600") : "text-gray-500"}`}>
            {message?.text ?? "Changes show to customers after you save."}
          </p>
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="h-11 shrink-0 rounded-xl bg-[#101811] px-6 text-sm font-semibold text-white hover:bg-black disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </main>
  );
}

function Section({
  Icon,
  title,
  hint,
  action,
  children,
}: {
  Icon: typeof Tv;
  title: string;
  hint: string;
  action?: { label: string; onClick: () => void };
  children: React.ReactNode;
}) {
  return (
    <section className="mt-10">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <Icon aria-hidden className="h-5 w-5" strokeWidth={1.8} />
            {title}
          </h2>
          <p className="mt-1 text-sm text-gray-500">{hint}</p>
        </div>
        {action && (
          <button
            type="button"
            onClick={action.onClick}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 text-sm font-semibold hover:bg-gray-50"
          >
            <Plus aria-hidden className="h-4 w-4" />
            {action.label}
          </button>
        )}
      </div>
      <div className="mt-4 space-y-3">{children}</div>
    </section>
  );
}

function Row({ children, onRemove }: { children: React.ReactNode; onRemove: () => void }) {
  return (
    <div className="relative rounded-2xl border border-gray-200 bg-white p-4 pr-14 sm:p-5 sm:pr-16">
      {children}
      <button
        type="button"
        onClick={onRemove}
        aria-label="Remove"
        className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-600"
      >
        <Trash2 aria-hidden className="h-4 w-4" />
      </button>
    </div>
  );
}

function Field({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className={label}>{text}</span>
      {children}
    </label>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <p className="flex items-center gap-2 rounded-2xl border border-dashed border-gray-300 px-4 py-5 text-sm text-gray-500">
      <CalendarDays aria-hidden className="h-4 w-4" />
      {text}
    </p>
  );
}

function WeeklySection({
  Icon,
  title,
  hint,
  items,
  titlePlaceholder,
  detailsPlaceholder,
  onAdd,
  onChange,
  onRemove,
}: {
  Icon: typeof Tv;
  title: string;
  hint: string;
  items: WeeklyTime[];
  titlePlaceholder: string;
  detailsPlaceholder: string;
  onAdd: () => void;
  onChange: (id: string, patch: Partial<WeeklyTime>) => void;
  onRemove: (id: string) => void;
}) {
  const toggleDay = (item: WeeklyTime, day: DayName) => {
    const days = item.days.includes(day) ? item.days.filter((value) => value !== day) : [...item.days, day];
    if (days.length) onChange(item.id, { days });
  };

  return (
    <Section Icon={Icon} title={title} hint={hint} action={items.length < MAX_WEEKLY ? { label: "Add", onClick: onAdd } : undefined}>
      {items.length === 0 && <Empty text="Nothing added yet." />}
      {items.map((item) => (
        <Row key={item.id} onRemove={() => onRemove(item.id)}>
          <Field text="Name">
            <input
              className={input}
              value={item.title}
              maxLength={60}
              placeholder={titlePlaceholder}
              onChange={(event) => onChange(item.id, { title: event.target.value })}
            />
          </Field>

          <p className={`${label} mt-3`}>Days</p>
          <div className="flex flex-wrap gap-1.5">
            {WEEK.map((day) => {
              const on = item.days.includes(day.key);
              return (
                <button
                  key={day.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleDay(item, day.key)}
                  className={`h-9 w-12 rounded-lg border text-sm font-semibold ${
                    on ? "border-[#101811] bg-[#101811] text-white" : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  {day.short}
                </button>
              );
            })}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3 sm:max-w-xs">
            <Field text="Starts">
              <input type="time" className={input} value={item.start} onChange={(event) => onChange(item.id, { start: event.target.value })} />
            </Field>
            <Field text="Ends">
              <input type="time" className={input} value={item.end} onChange={(event) => onChange(item.id, { end: event.target.value })} />
            </Field>
          </div>

          <div className="mt-3">
            <Field text="Deals and details">
              <textarea
                className={`${input} h-auto min-h-[76px] py-2.5`}
                value={item.details}
                maxLength={280}
                placeholder={detailsPlaceholder}
                onChange={(event) => onChange(item.id, { details: event.target.value })}
              />
            </Field>
          </div>
        </Row>
      ))}
    </Section>
  );
}
