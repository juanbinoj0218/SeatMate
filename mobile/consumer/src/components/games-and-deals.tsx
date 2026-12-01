import { Clock3, Star, Tv } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";

import {
  formatDays,
  formatRange,
  formatTime,
  happeningNow,
  hasVenueEvents,
  isWeeklyOn,
  upcomingGameDays,
  type VenueEvents,
  type WeeklyTime,
} from "@seatmate/shared/venue-events";

import { colors, space } from "@/components/ui";

type Props = { events: VenueEvents; timezone?: string; now: number };

// Small pills under the open/closed strip: the game on now and happy hour.
export function OnNowPills({ events, timezone, now }: Props) {
  const { liveGame, happyHour } = happeningNow(events, timezone, now);
  if (!liveGame && !happyHour) return null;

  return (
    <View style={styles.pills}>
      {happyHour && (
        <View style={[styles.pill, { backgroundColor: "#fbbf24" }]}>
          <Clock3 size={15} color={colors.ink} strokeWidth={2.2} />
          <Text style={styles.pillText}>{happyHour.title || "Happy hour"} now</Text>
        </View>
      )}
      {liveGame && (
        <View style={[styles.pill, { backgroundColor: colors.ink }]}>
          <Tv size={15} color="#fff" strokeWidth={2.2} />
          <Text style={[styles.pillText, { color: "#fff" }]} numberOfLines={1}>
            On now: {liveGame.title}
          </Text>
        </View>
      )}
    </View>
  );
}

// Games on the screens, happy hour and special times, as the place set
// them in SeatMate Business. Nothing shows when the place hasn't added any.
export default function GamesAndDeals({ events, timezone, now }: Props) {
  if (!hasVenueEvents(events)) return null;
  const gameDays = upcomingGameDays(events.games, timezone, now);

  return (
    <>
      {events.games.length > 0 && (
        <>
          <Head Icon={Tv} title="Games on the screens" />
          {gameDays.length === 0 ? (
            <Text style={styles.empty}>No games scheduled in the next two weeks.</Text>
          ) : (
            gameDays.map((day) => (
              <View key={day.date}>
                <Text style={styles.dayLabel}>{day.label}</Text>
                <View style={styles.card}>
                  {day.games.map((game, index) => (
                    <View key={game.id} style={[styles.row, index < day.games.length - 1 && styles.border]}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.name}>{game.title}</Text>
                        <Text style={styles.sub}>{[game.league, game.note].filter(Boolean).join(" · ")}</Text>
                      </View>
                      {game.live ? (
                        <Text style={styles.onNow}>On now</Text>
                      ) : (
                        <Text style={styles.time}>{formatTime(game.time)}</Text>
                      )}
                    </View>
                  ))}
                </View>
              </View>
            ))
          )}
        </>
      )}

      {events.happyHours.length > 0 && (
        <Weekly Icon={Clock3} title="Happy hour" items={events.happyHours} timezone={timezone} now={now} />
      )}
      {events.specials.length > 0 && (
        <Weekly Icon={Star} title="Special times" items={events.specials} timezone={timezone} now={now} />
      )}
    </>
  );
}

function Head({ Icon, title }: { Icon: typeof Tv; title: string }) {
  return (
    <View style={styles.head}>
      <Icon size={22} color={colors.ink} strokeWidth={2} />
      <Text style={styles.title}>{title}</Text>
    </View>
  );
}

function Weekly({ Icon, title, items, timezone, now }: { Icon: typeof Tv; title: string; items: WeeklyTime[]; timezone?: string; now: number }) {
  return (
    <>
      <Head Icon={Icon} title={title} />
      <View style={[styles.card, { marginTop: 16 }]}>
        {items.map((item, index) => (
          <View key={item.id} style={[styles.weekly, index < items.length - 1 && styles.border]}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
              <Text style={[styles.name, { flex: 1 }]}>{item.title || title}</Text>
              {isWeeklyOn(item, timezone, now) && <Text style={styles.onNow}>On now</Text>}
            </View>
            <Text style={styles.sub}>
              {formatDays(item.days)}, {formatRange(item.start, item.end)}
            </Text>
            {item.details ? <Text style={styles.details}>{item.details}</Text> : null}
          </View>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  pill: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, maxWidth: "100%" },
  pillText: { fontSize: 14, fontWeight: "800", color: colors.ink, flexShrink: 1 },
  head: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: space.section + 4 },
  title: { fontSize: 23, fontWeight: "900", color: colors.ink, letterSpacing: -0.5 },
  empty: { fontSize: 16, color: colors.muted, marginTop: 8 },
  dayLabel: { fontSize: 15, fontWeight: "800", color: colors.muted, marginTop: 16 },
  card: { backgroundColor: "#fff", borderRadius: 24, borderWidth: 1, borderColor: colors.border, marginTop: 8, paddingHorizontal: 20 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 15 },
  weekly: { paddingVertical: 15 },
  border: { borderBottomWidth: 1, borderBottomColor: colors.line },
  name: { fontSize: 17, fontWeight: "700", color: colors.ink },
  sub: { fontSize: 15, color: colors.muted, marginTop: 2 },
  details: { fontSize: 15, lineHeight: 21, color: colors.ink, marginTop: 6 },
  time: { fontSize: 16, fontWeight: "800", color: colors.ink, fontVariant: ["tabular-nums"] },
  onNow: {
    overflow: "hidden",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    fontSize: 13,
    fontWeight: "900",
    color: colors.greenText,
    backgroundColor: colors.greenSoft,
  },
});
