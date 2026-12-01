// Creates (or refreshes) House of Mules on SeatMate: the owner sign-in,
// the approved business, its public page, floor plan, and games and deals.
//
//   FIREBASE_SERVICE_ACCOUNT_KEY='{"project_id":...}' node scripts/house-of-mules/setup.mjs
//
// Safe to run again: it reuses the sign-in if it exists (the password is
// left alone), and replaces the floor plan and listing with venue.mjs.
// A new sign-in gets a random password, printed once at the end. Add
// --new-password to give an existing sign-in a fresh random password too.

import { randomBytes } from "node:crypto";

import { cert, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

import { business, LOGIN_EMAIL, markers, seatTotal, SLUG, tables, venueEvents } from "./venue.mjs";

const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
if (!raw) {
  console.error("Set FIREBASE_SERVICE_ACCOUNT_KEY to the service account JSON first.");
  process.exit(1);
}

const account = JSON.parse(raw.trim().startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8"));
initializeApp({
  credential: cert({
    projectId: account.project_id,
    clientEmail: account.client_email,
    privateKey: account.private_key.replace(/\\n/g, "\n"),
  }),
  projectId: account.project_id,
});

const auth = getAuth();
const db = getFirestore();
const now = FieldValue.serverTimestamp();

// 1. Owner sign-in.
let password = null;
let user;
try {
  user = await auth.getUserByEmail(LOGIN_EMAIL);
  console.log(`Using the existing sign-in ${LOGIN_EMAIL}.`);
  if (process.argv.includes("--new-password")) {
    password = randomBytes(12).toString("base64url");
    await auth.updateUser(user.uid, { password });
    console.log("Set a new password.");
  }
} catch (error) {
  if (error.code !== "auth/user-not-found") throw error;
  password = randomBytes(12).toString("base64url");
  user = await auth.createUser({
    email: LOGIN_EMAIL,
    password,
    displayName: business.name,
    emailVerified: true,
  });
  console.log(`Created the sign-in ${LOGIN_EMAIL}.`);
}
const uid = user.uid;

// 2. Never take over another business's page address.
const publicRef = db.doc(`publicBusinesses/${SLUG}`);
const existingPublic = await publicRef.get();
if (existingPublic.exists && existingPublic.data().businessId !== uid) {
  console.error(`Another business already uses /place/${SLUG}. Nothing else was changed.`);
  process.exit(1);
}

// 3. The business, approved.
const businessRef = db.doc(`businesses/${uid}`);
const isNew = !(await businessRef.get()).exists;
await businessRef.set(
  {
    ...business,
    ownerId: uid,
    status: "approved",
    venueEvents,
    venueEventsUpdatedAt: now,
    hoursUpdatedAt: now,
    reviewedAt: now,
    reviewedBy: "setup-script",
    submittedAt: now,
    ...(isNew ? { createdAt: now } : {}),
    updatedAt: now,
  },
  { merge: true }
);

// 4. Floor plan: clear what's there, then write venue.mjs.
for (const name of ["tables", "floorMarkers"]) {
  const old = await businessRef.collection(name).get();
  const batch = db.batch();
  old.docs.forEach((item) => batch.delete(item.ref));
  await batch.commit();
}

const floor = db.batch();
for (const table of tables) {
  floor.set(businessRef.collection("tables").doc(), { ...table, createdAt: now, updatedAt: now });
}
for (const marker of markers) {
  floor.set(businessRef.collection("floorMarkers").doc(), { ...marker, createdAt: now, updatedAt: now });
}
await floor.commit();

// 5. The public page customers see.
await publicRef.set(
  {
    businessId: uid,
    name: business.name,
    address: business.address,
    zipcode: business.zipcode,
    type: business.type,
    slug: SLUG,
    verified: true,
    hours: business.hours,
    timezone: business.timezone,
    venueEvents,
    venueEventsUpdatedAt: now,
    approvedAt: now,
    updatedAt: now,
  },
  { merge: true }
);

console.log(`\nHouse of Mules is live: ${tables.length} tables and stools, ${seatTotal} seats, ${markers.length} markers.`);
console.log(`Customer page: https://seatmate360.com/place/${SLUG}`);
console.log(`Business sign-in: ${LOGIN_EMAIL}`);
if (password) console.log(`Password (shown once, change it after signing in): ${password}`);
