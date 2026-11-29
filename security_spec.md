# Security Specification - GR Studios AI Music Platform

## Data Invariants
1. **Identity Integrity**: Users can only modify their own data (profiles, spotlight).
2. **Administrative Lockdown**: Global settings (`settings/artist`), catalog (`artist_catalog`), albums (`albums`), images (`artist_images`), and announcements (`artist_announcements`) are only writable by authorized administrators.
3. **Temporal Integrity**: All `updatedAt` or `timestamp` fields must use `request.time`.
4. **Volumetric Boundaries**: String fields must be size-constrained as defined in the blueprint.
5. **Relational Sync**: Sub-resources must have valid relational IDs where applicable.

## The "Dirty Dozen" Payloads
1. **Identity Spoofing (Profile)**: Attempt to update another user's profile.
2. **Identity Spoofing (Spotlight)**: Attempt to update another user's spotlight items.
3. **Privilege Escalation**: Non-admin user attempting to update global artist settings.
4. **Catalog Hijacking**: Non-admin user attempting to delete a track from the catalog.
5. **Album Tampering**: Non-admin user attempting to change an album's release date.
6. **Shadow Update (Ghost Field)**: Attempt to add an `isAdmin` field to a user profile.
7. **Temporal Fraud**: Attempt to set a manual client-side timestamp for `updatedAt`.
8. **Resource Poisoning (Long String)**: Attempt to inject a 1MB string into a track title.
9. **Resource Poisoning (Invalid ID)**: Attempt to use a junk string with special characters as a document ID.
10. **State Shortcutting**: Attempt to publish a track without being the authorized admin.
11. **PII Blanket Test**: Authenticated user attempting to list all user profiles without owner check.
12. **Analytics Spam**: Attempt to write to `track_plays` without a valid `trackId`.

## Test Runner
```typescript
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { doc, setDoc, updateDoc, deleteDoc, getDoc } from "firebase/firestore";

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: "ai-studio-applet-webapp-79ead",
    firestore: {
      rules: require("fs").readFileSync("firestore.rules", "utf8"),
    },
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe("GR Studios AI Security Rules", () => {
  const adminUid = "batmanbeyond349";
  const userUid = "user-123";
  const otherUid = "other-456";

  test("Dirty Dozen #1: Identity Spoofing (Profile)", async () => {
    const userDb = testEnv.authenticatedContext(userUid).firestore();
    await assertFails(setDoc(doc(userDb, "users", otherUid), { displayName: "Hacker" }));
  });

  test("Dirty Dozen #3: Privilege Escalation", async () => {
    const userDb = testEnv.authenticatedContext(userUid).firestore();
    await assertFails(setDoc(doc(userDb, "settings", "artist"), { artistName: "Hacker" }));
  });

  test("Dirty Dozen #4: Catalog Hijacking", async () => {
    const userDb = testEnv.authenticatedContext(userUid).firestore();
    await assertFails(deleteDoc(doc(userDb, "artist_catalog", "track-1")));
  });

  test("Dirty Dozen #7: Temporal Fraud", async () => {
    const adminDb = testEnv.authenticatedContext(adminUid).firestore();
    // Admin is bootstrapped in rules, but still must follow timestamp rules
    await assertFails(updateDoc(doc(adminDb, "settings", "artist"), { updatedAt: "2000-01-01T00:00:00Z" }));
  });
});
```
