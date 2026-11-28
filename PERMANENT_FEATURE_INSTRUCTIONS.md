# GR STUDIOS AI — PERMANENT CORE FEATURE INSTRUCTIONS

## CRITICAL DIRECTIVE: DO NOT REMOVE OR MODIFY THE USER PROFILE CAMERA MENU

The User Profile Camera Menu and its two image-upload options are **PERMANENT CORE FUNCTIONALITY** of the GR Studios AI application.

Future website updates, refactoring, redesigns, component replacements, responsive-layout adjustments, or feature additions **MUST NEVER**:
- Remove, hide, disconnect, or rename the User Profile camera button (`data-testid="user-profile-camera-button"`).
- Remove or combine the two distinct camera menu options:
  1. **Option 1: Change Profile Picture** (`data-testid="camera-menu-option-avatar"`)
  2. **Option 2: Change Cover Banner** (`data-testid="camera-menu-option-banner"`)
- Break the independent persistence of profile avatars (`photoURL`) and cover banners (`coverUrl`).
- Break mobile compatibility (320px, 375px, 390px, 430px, tablet, desktop).

---

## 1. Camera Menu Architecture

Located in `src/pages/UserProfile.tsx`:
- The camera icon is positioned at the bottom-right of the user avatar container.
- When clicked, it opens a floating menu containing two options:
  - **Change Profile Picture**: Launches `avatarInputRef.current?.click()`, displays the circular avatar preview modal, uploads to `/api/upload-media` (`folder: 'avatars'`), and updates Firestore `users/{uid}.photoURL`.
  - **Change Cover Banner**: Launches `bannerInputRef.current?.click()`, displays the 16:6 interactive banner customizer/cropper, uploads to `/api/upload-media` (`folder: 'banners'`), and updates Firestore `users/{uid}.coverUrl`.
- **Isolation Guarantee**: Modifying the avatar NEVER modifies or erases the cover banner. Modifying the cover banner NEVER modifies or erases the avatar.
- **Fail-Safe Rollback**: If an upload fails, the previous working image is preserved in local state and Firestore.
- **Escape & Backdrop**: The menu closes on Escape key or when clicking outside.

---

## 2. Storage & Database Schema

- **Auth Token**: Requests to `/api/upload-media` include the Firebase Bearer ID token.
- **Media Storage**: Files are saved to existing storage (`/uploads/{folder}/` or configured Supabase storage) and return a persistent public URL.
- **Firestore Document**: `users/{userId}` contains:
  - `photoURL`: string (URL of the user's avatar)
  - `coverUrl`: string (URL of the user's banner, fallback to `/assets/zphris_studio_banner.jpg`)
  - `updatedAt`: ISO timestamp

---

## 3. Automated Regression Testing

An automated regression test suite is located at:
`test/userProfileCameraMenu.test.ts`

Run the test suite anytime before committing or deploying:
```bash
npm test
```

This verifies:
1. Presence of the camera button.
2. Presence and wiring of Option 1 (Change Profile Picture).
3. Presence and wiring of Option 2 (Change Cover Banner).
4. Supported MIME types and size validations.
5. Storage isolation and non-destructive updates.
6. Local banner asset availability.
