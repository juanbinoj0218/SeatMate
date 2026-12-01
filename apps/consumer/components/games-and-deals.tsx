import { Clock3, Star, Tv } from "lucide-react";

import {
  formatDays,
  formatRange,
  formatTime,
  hasVenueEvents,
  isWeeklyOn,
  upcomingGameDays,
  type VenueEvents,
  type WeeklyTime,
} from "@seatmate/shared/venue-events";

// Games on the TVs, happy hour and special times, as the place set them on
// SeatMate Business. Hidden when the place hasn't added any.
export default function GamesAndDeals({
  events,
  timezone,
  now,
}: {
  events: VenueEvents;
  timezone?: string;
  now: number;
}) {
  if (!hasVenueEvents(events)) return null;

  const gameDays = upcomingGameDays(events.games, timezone, now);

  return (
    <section className="bg-white border border-[#e3e7e2] rounded-[26px] p-6 mt-8">
      <p className="text-xs font-bold tracking-wider text-gray-400">GAMES AND DEALS</p>
      <h2 className="text-2xl font-bold text-[#101811] mt-2">What&apos;s on</h2>

      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        {events.games.length > 0 && (
          <div>
            <h3 className="flex items-center gap-2 font-bold text-[#101811]">
              <Tv aria-hidden className="h-[18px] w-[18px]" strokeWidth={1.8} />
              Games on the screens
            </h3>

            {gameDays.length === 0 ? (
              <p className="mt-3 text-sm text-gray-500">No games scheduled in the next two weeks.</p>
            ) : (
              <div className="mt-3 space-y-4">
                {gameDays.map((day) => (
                  <div key={day.date}>
                    <p className="text-sm font-semibold text-gray-500">{day.label}</p>
                    <ul className="mt-1.5 divide-y divide-gray-100 rounded-2xl border border-gray-200">
                      {day.games.map((game) => (
                        <li key={game.id} className="flex items-start justify-between gap-4 px-4 py-3">
                          <div className="min-w-0">
                            <p className="font-semibold text-[#101811]">{game.title}</p>
                            <p className="text-sm text-gray-500">
                              {[game.league, game.note].filter(Boolean).join(" · ")}
                            </p>
                          </div>
                          {game.live ? (
                            <span className="shrink-0 rounded-full bg-green-50 px-2.5 py-1 text-xs font-bold text-green-700">
                              On now
                            </span>
                          ) : (
                            <span className="shrink-0 text-sm font-semibold text-[#101811]">{formatTime(game.time)}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="space-y-8">
          {events.happyHours.length > 0 && (
            <WeeklyList Icon={Clock3} title="Happy hour" items={events.happyHours} timezone={timezone} now={now} />
          )}
          {events.specials.length > 0 && (
            <WeeklyList Icon={Star} title="Special times" items={events.specials} timezone={timezone} now={now} />
          )}
        </div>
      </div>
    </section>
  );
}

function WeeklyList({
  Icon,
  title,
  items,
  timezone,
  now,
}: {
  Icon: typeof Tv;
  title: string;
  items: WeeklyTime[];
  timezone?: string;
  now: number;
}) {
  return (
    <div>
      <h3 className="flex items-center gap-2 font-bold text-[#101811]">
        <Icon aria-hidden className="h-[18px] w-[18px]" strokeWidth={1.8} />
        {title}
      </h3>
      <ul className="mt-3 divide-y divide-gray-100 rounded-2xl border border-gray-200">
        {items.map((item) => {
          const on = isWeeklyOn(item, timezone, now);
          return (
            <li key={item.id} className="px-4 py-3">
              <div className="flex items-start justify-between gap-4">
                <p className="font-semibold text-[#101811]">{item.title || title}</p>
                {on && (
                  <span className="shrink-0 rounded-full bg-green-50 px-2.5 py-1 text-xs font-bold text-green-700">
                    On now
                  </span>
                )}
              </div>
              <p className="text-sm text-gray-500">
                {formatDays(item.days)}, {formatRange(item.start, item.end)}
              </p>
              {item.details && <p className="mt-1 text-sm text-[#101811]">{item.details}</p>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
