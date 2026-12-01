# Cendol Satay app (Expo)

The phone app for Cendol Satay: news feed, Peta Melaka map, report an incident, account and push notifications.
It talks to the same Laravel API as the website and uses the shared types in `../packages/api-client`.

This folder is **not** part of the root npm workspaces (React Native needs its own React version), so it has its own `node_modules`.

## Run it

```bash
cd mobile
npm install
cp .env.example .env        # then set EXPO_PUBLIC_API_URL (see the notes in the file)
npx expo start              # scan the QR code with Expo Go on your phone
npm run web                 # or open it in a browser on http://localhost:3104
```

- A phone on Wi-Fi needs the PC's LAN IP in `EXPO_PUBLIC_API_URL`, and the API started with `php artisan serve --host=0.0.0.0 --port=8000`.
- In a browser, the API must allow the origin `http://localhost:3104` (`CORS_ALLOWED_ORIGINS` in `backend/.env`).
- Push notifications need an EAS project id (`expo.extra.eas.projectId` in `app.json`), which comes with publishing the app. Until then the app skips push registration and says so in Account › Notifications.

## Check

```bash
npx tsc --noEmit
npx expo lint
```
