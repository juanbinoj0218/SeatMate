// House of Mules (13385 Folsom Blvd #900, Folsom, CA), a sports bar with
// 20+ Moscow mules on draft, burgers and tacos, about 25 TVs and a back
// patio by the bike trail. Everything SeatMate needs to list it: the
// business details, the floor plan (tables, stools, markers) and its games
// and deals. Used by setup.mjs.
//
// The layout is our best reading of public photos and reviews, not a
// measured plan. The owner can move anything in the floor-plan editor.

export const LOGIN_EMAIL = "houseofmules@seatmate360.net";
export const SLUG = "house-of-mules";

export const business = {
  name: "House of Mules",
  type: "Bar",
  address: "13385 Folsom Blvd #900, Folsom, CA 95630",
  zipcode: "95630",
  slug: SLUG,
  phone: "(916) 293-9606",
  timezone: "America/Los_Angeles",
  hours: {
    monday: { closed: false, open: "11:00", close: "21:00" },
    tuesday: { closed: false, open: "11:00", close: "21:00" },
    wednesday: { closed: false, open: "11:00", close: "21:00" },
    thursday: { closed: false, open: "11:00", close: "21:00" },
    friday: { closed: false, open: "11:00", close: "23:00" },
    saturday: { closed: false, open: "11:00", close: "23:00" },
    sunday: { closed: false, open: "10:00", close: "20:00" },
  },
};

const weekdays = ["monday", "tuesday", "wednesday", "thursday", "friday"];

export const venueEvents = {
  // 49ers games in December 2026 (Pacific time). Week 16's kickoff may move.
  games: [
    { id: "sf-nyg", date: "2026-12-06", time: "10:00", title: "49ers at Giants", league: "NFL", note: "Sound on, every screen" },
    { id: "sf-lar", date: "2026-12-13", time: "13:25", title: "Rams at 49ers", league: "NFL", note: "Sound on, every screen" },
    { id: "sf-lac", date: "2026-12-17", time: "17:15", title: "49ers at Chargers", league: "NFL", note: "Thursday Night Football" },
    { id: "sf-kc", date: "2026-12-27", time: "13:25", title: "49ers at Chiefs", league: "NFL", note: "Kickoff time may change" },
  ],
  happyHours: [
    {
      id: "hh",
      title: "Happy hour",
      days: weekdays,
      start: "15:00",
      end: "18:00",
      details: "$5 drafts and the happy hour food menu at the bar and patio",
    },
  ],
  specials: [
    {
      id: "football-sunday",
      title: "Football Sunday",
      days: ["sunday"],
      start: "10:00",
      end: "20:00",
      details: "Every game on about 25 TVs, sound on for the 49ers. Pitcher and mule specials all day.",
    },
    {
      id: "taco-tuesday",
      title: "Taco Tuesday",
      days: ["tuesday"],
      start: "11:00",
      end: "21:00",
      details: "Taco specials all day",
    },
    {
      id: "trivia",
      title: "Trivia night",
      days: ["wednesday"],
      start: "19:00",
      end: "21:00",
      details: "Teams welcome, prizes for the top three",
    },
    {
      id: "live-music",
      title: "Live music",
      days: ["friday", "saturday"],
      start: "20:00",
      end: "23:00",
      details: "Local bands on the weekend",
    },
  ],
};

const seats = (count) => Array.from({ length: count }, (_, index) => ({ id: index + 1, status: "available" }));

// Positions are the centre of each item, as a percent of the 1000 x 700
// floor. Inside is on the left; the back patio is past the wall on the right.
export const tables = [
  // Bar: 10 stools along the mule bar.
  ...Array.from({ length: 10 }, (_, index) => ({
    name: `Bar ${index + 1}`,
    shape: "stool",
    seats: seats(1),
    xPct: 19 + index * 3.55,
    yPct: 25,
  })),
  // Booths along the left wall.
  ...[40, 60, 80].map((yPct, index) => ({
    name: `Booth ${index + 1}`,
    shape: "rectangle",
    rotation: 90,
    seats: seats(4),
    xPct: 11,
    yPct,
  })),
  // High tops facing the bar TVs.
  ...[26, 44, 62].map((xPct, index) => ({
    name: `High top ${index + 1}`,
    shape: "round",
    seats: seats(4),
    xPct,
    yPct: 44,
  })),
  // Dining tables.
  ...[26, 44, 62].map((xPct, index) => ({
    name: `Table ${index + 1}`,
    shape: "rectangle",
    seats: seats(6),
    xPct,
    yPct: 66,
  })),
  { name: "Group table", shape: "rectangle", seats: seats(8), xPct: 60, yPct: 87 },
  // Back patio.
  ...[24, 50, 76].map((yPct, index) => ({
    name: `Patio ${index + 1}`,
    shape: "round",
    seats: seats(4),
    xPct: 87,
    yPct,
  })),
].map((table) => ({ rotation: 0, scale: 1, ...table }));

export const markers = [
  { type: "barCounter", label: "Mule bar", xPct: 35, yPct: 13, scale: 1.5 },
  // TVs over the bar and around the room.
  { type: "tv", label: "TV", xPct: 20, yPct: 4, scale: 1 },
  { type: "tv", label: "TV", xPct: 35, yPct: 4, scale: 1 },
  { type: "tv", label: "TV", xPct: 50, yPct: 4, scale: 1 },
  { type: "tv", label: "TV", xPct: 2.1, yPct: 50, scale: 1, rotation: 90 },
  { type: "tv", label: "TV", xPct: 2.1, yPct: 70, scale: 1, rotation: 90 },
  { type: "tv", label: "TV", xPct: 97, yPct: 50, scale: 1, rotation: 90 },
  { type: "restroom", label: "Restrooms", xPct: 62, yPct: 12, scale: 1 },
  { type: "entrance", label: "Entrance", xPct: 24, yPct: 95, scale: 1 },
  { type: "register", label: "Host stand", xPct: 40, yPct: 89, scale: 0.9 },
  // Wall between inside and the patio, with the patio door in the middle.
  { type: "wall", label: "", xPct: 73, yPct: 18, scale: 1.7, rotation: 90 },
  { type: "wall", label: "", xPct: 73, yPct: 82, scale: 1.7, rotation: 90 },
  { type: "door", label: "Patio", xPct: 73, yPct: 50, scale: 1, rotation: 90 },
  { type: "window", label: "Trail side", xPct: 87, yPct: 96, scale: 1.3 },
].map((marker) => ({ rotation: 0, ...marker }));

export const seatTotal = tables.reduce((total, table) => total + table.seats.length, 0);
