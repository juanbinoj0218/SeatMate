import { useEffect, useState, type ComponentType } from "react";
import { Clock3, Minus, Plus, Star, Trash2, Tv } from "lucide-react-native";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { doc, getDoc, serverTimestamp, writeBatch } from "firebase/firestore";

import { toMinutes, type DayName } from "@seatmate/shared/business-hours";
import {
  formatTime,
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

import WrongAccount from "@/components/gate";
import { Banner, Button, Card, colors, Loading, Muted, PressableScale, Screen, Title } from "@/components/ui";
import { db } from "@/lib/firebase";
import { success, tap, warning } from "@/lib/haptics";
import { useOwner } from "@/lib/session";

type WeeklyKey = "happyHours" | "specials";
type IconType = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

const toTime = (minutes: number) => {
  const wrapped = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(wrapped / 60)).padStart(2, "0")}:${String(wrapped % 60).padStart(2, "0")}`;
};

const shiftDate = (date: string, days: number) => {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};

const dateLabel = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
  });

// Games on the screens, happy hour and special times. Same data as the
// "Games and deals" page on the business website.
export default function GamesScreen() {
  const owner = useOwner();
  const businessId = owner?.business.id;
  const [events, setEvents] = useState<VenueEvents | null>(null);
  const [timezone, setTimezone] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (!businessId) return;
    getDoc(doc(db, "businesses", businessId))
      .then((snapshot) => {
        setEvents(readVenueEvents(snapshot.data()?.venueEvents));
        setTimezone(snapshot.data()?.timezone);
      })
      .catch((error) => {
        console.error(error);
        setEvents(readVenueEvents(null));
        setMessage({ tone: "error", text: "Could not load games and deals." });
      });
  }, [businessId]);

  if (!owner) return <WrongAccount />;
  if (!events) return <Loading label="Loading games and deals…" />;

  const change = (next: VenueEvents) => {
    setEvents(next);
    setMessage(null);
  };

  const updateGame = (id: string, patch: Partial<Game>) =>
    change({ ...events, games: events.games.map((game) => (game.id === id ? { ...game, ...patch } : game)) });

  const updateWeekly = (key: WeeklyKey, id: string, patch: Partial<WeeklyTime>) =>
    change({ ...events, [key]: events[key].map((item) => (item.id === id ? { ...item, ...patch } : item)) });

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

  const save = async () => {
    const cleaned = readVenueEvents({
      games: events.games.filter((game) => game.title.trim()),
      happyHours: events.happyHours,
      specials: events.specials.filter((item) => item.title.trim()),
    });

    try {
      setSaving(true);
      setMessage(null);
      const businessRef = doc(db, "businesses", owner.business.id);
      const data = (await getDoc(businessRef)).data() ?? {};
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
      success();
      setEvents(cleaned);
      setMessage({
        tone: "success",
        text: live ? "Saved. Customers see this on your page now." : "Saved. It shows on your page once SeatMate approves your place.",
      });
    } catch (error) {
      console.error(error);
      warning();
      setMessage({ tone: "error", text: "Couldn't save. Check your connection and try again." });
    } finally {
      setSaving(false);
    }
  };

  const today = localNow(timezone, Date.now()).date;

  return (
    <Screen>
      <Title>Games and deals</Title>
      <Muted style={{ marginTop: 4 }}>
        Which games are on your screens, when happy hour runs, and special nights. Customers see it on your page.
      </Muted>

      <SectionHead
        Icon={Tv}
        title="Games on the screens"
        onAdd={
          events.games.length < MAX_GAMES
            ? () =>
                change({
                  ...events,
                  games: [...events.games, { id: newId(), date: today, time: "13:00", title: "", league: "NFL", note: "" }],
                })
            : undefined
        }
      />
      {events.games.length === 0 && <Muted>No games added yet.</Muted>}
      <View style={{ gap: 10 }}>
        {events.games.map((game) => (
          <Card key={game.id}>
            <RemoveRow onRemove={() => change({ ...events, games: events.games.filter((item) => item.id !== game.id) })}>
              <TextInput
                value={game.title}
                maxLength={80}
                placeholder="Chiefs at Bills"
                placeholderTextColor={colors.faint}
                onChangeText={(title) => updateGame(game.id, { title })}
                style={[styles.input, { flex: 1 }]}
              />
            </RemoveRow>
            <View style={styles.chips}>
              {LEAGUES.map((league) => (
                <Chip key={league} label={league} on={game.league === league} onPress={() => updateGame(game.id, { league })} />
              ))}
            </View>
            <Stepper
              title="Day"
              value={dateLabel(game.date)}
              onLess={() => updateGame(game.id, { date: shiftDate(game.date, -1) })}
              onMore={() => updateGame(game.id, { date: shiftDate(game.date, 1) })}
            />
            <Stepper
              title="Kickoff"
              value={formatTime(game.time)}
              onLess={() => updateGame(game.id, { time: toTime((toMinutes(game.time) ?? 0) - 15) })}
              onMore={() => updateGame(game.id, { time: toTime((toMinutes(game.time) ?? 0) + 15) })}
            />
            <TextInput
              value={game.note}
              maxLength={120}
              placeholder="Note, like Sound on"
              placeholderTextColor={colors.faint}
              onChangeText={(note) => updateGame(game.id, { note })}
              style={[styles.input, { marginTop: 10 }]}
            />
          </Card>
        ))}
      </View>

      {(["happyHours", "specials"] as const).map((key) => (
        <View key={key}>
          <SectionHead
            Icon={key === "happyHours" ? Clock3 : Star}
            title={key === "happyHours" ? "Happy hour" : "Special and exclusive times"}
            onAdd={events[key].length < MAX_WEEKLY ? () => addWeekly(key) : undefined}
          />
          {events[key].length === 0 && <Muted>Nothing added yet.</Muted>}
          <View style={{ gap: 10 }}>
            {events[key].map((item) => (
              <Card key={item.id}>
                <RemoveRow onRemove={() => change({ ...events, [key]: events[key].filter((other) => other.id !== item.id) })}>
                  <TextInput
                    value={item.title}
                    maxLength={60}
                    placeholder={key === "happyHours" ? "Happy hour" : "Game day wings"}
                    placeholderTextColor={colors.faint}
                    onChangeText={(title) => updateWeekly(key, item.id, { title })}
                    style={[styles.input, { flex: 1 }]}
                  />
                </RemoveRow>
                <View style={styles.chips}>
                  {WEEK.map((day) => (
                    <Chip
                      key={day.key}
                      label={day.short}
                      on={item.days.includes(day.key)}
                      onPress={() => {
                        const days: DayName[] = item.days.includes(day.key)
                          ? item.days.filter((value) => value !== day.key)
                          : [...item.days, day.key];
                        if (days.length) updateWeekly(key, item.id, { days });
                      }}
                    />
                  ))}
                </View>
                <Stepper
                  title="Starts"
                  value={formatTime(item.start)}
                  onLess={() => updateWeekly(key, item.id, { start: toTime((toMinutes(item.start) ?? 0) - 30) })}
                  onMore={() => updateWeekly(key, item.id, { start: toTime((toMinutes(item.start) ?? 0) + 30) })}
                />
                <Stepper
                  title="Ends"
                  value={formatTime(item.end)}
                  onLess={() => updateWeekly(key, item.id, { end: toTime((toMinutes(item.end) ?? 0) - 30) })}
                  onMore={() => updateWeekly(key, item.id, { end: toTime((toMinutes(item.end) ?? 0) + 30) })}
                />
                <TextInput
                  value={item.details}
                  maxLength={280}
                  multiline
                  placeholder="Deals and details"
                  placeholderTextColor={colors.faint}
                  onChangeText={(details) => updateWeekly(key, item.id, { details })}
                  style={[styles.input, { marginTop: 10, minHeight: 70, paddingTop: 10, textAlignVertical: "top" }]}
                />
              </Card>
            ))}
          </View>
        </View>
      ))}

      {message ? <Banner tone={message.tone}>{message.text}</Banner> : null}
      <Button title="Save" onPress={save} busy={saving} style={{ marginTop: 18 }} />
    </Screen>
  );
}

function SectionHead({ Icon, title, onAdd }: { Icon: IconType; title: string; onAdd?: () => void }) {
  return (
    <View style={styles.sectionHead}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
        <Icon size={19} color={colors.ink} strokeWidth={1.9} />
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {onAdd && (
        <PressableScale haptic accessibilityLabel={`Add to ${title}`} onPress={onAdd} style={styles.addButton}>
          <Plus size={16} color={colors.ink} strokeWidth={2.2} />
          <Text style={{ fontWeight: "700", color: colors.ink }}>Add</Text>
        </PressableScale>
      )}
    </View>
  );
}

function RemoveRow({ children, onRemove }: { children: React.ReactNode; onRemove: () => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      {children}
      <PressableScale accessibilityLabel="Remove" scaleTo={0.92} onPress={onRemove} style={styles.iconButton}>
        <Trash2 size={18} color={colors.redText} strokeWidth={2} />
      </PressableScale>
    </View>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <PressableScale
      accessibilityState={{ selected: on }}
      scaleTo={0.94}
      onPress={() => {
        tap();
        onPress();
      }}
      style={[styles.chip, on && { backgroundColor: colors.ink, borderColor: colors.ink }]}
    >
      <Text style={{ fontWeight: "700", fontSize: 13, color: on ? "#fff" : colors.muted }}>{label}</Text>
    </PressableScale>
  );
}

function Stepper({ title, value, onLess, onMore }: { title: string; value: string; onLess: () => void; onMore: () => void }) {
  return (
    <View style={styles.stepRow}>
      <Text style={{ color: colors.muted, fontWeight: "600", width: 62 }}>{title}</Text>
      <PressableScale accessibilityLabel={`${title} earlier`} scaleTo={0.92} haptic onPress={onLess} style={styles.iconButton}>
        <Minus size={18} color={colors.ink} strokeWidth={2.2} />
      </PressableScale>
      <Text style={styles.stepValue}>{value}</Text>
      <PressableScale accessibilityLabel={`${title} later`} scaleTo={0.92} haptic onPress={onMore} style={styles.iconButton}>
        <Plus size={18} color={colors.ink} strokeWidth={2.2} />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionHead: { flexDirection: "row", alignItems: "center", marginTop: 26, marginBottom: 10 },
  sectionTitle: { fontSize: 18, fontWeight: "800", color: colors.ink },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    backgroundColor: "#fff",
  },
  input: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    paddingHorizontal: 12,
    fontSize: 15,
    color: colors.ink,
    backgroundColor: "#fff",
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  chip: {
    paddingHorizontal: 11,
    height: 32,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
  },
  stepRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 10 },
  stepValue: { flex: 1, textAlign: "center", fontSize: 16, fontWeight: "700", color: colors.ink },
  iconButton: {
    width: 40,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    alignItems: "center",
    justifyContent: "center",
  },
});
