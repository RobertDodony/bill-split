# Számla elosztó

An Expo (React Native) app for scanning receipts. Scan a receipt with Google's ML Kit document
scanner (the camera with edge detection, cropping and deskewing, or a photo imported from the
gallery) and the app reads its line items and prices on-device (ML Kit text recognition v2), then
lets you correct them and split them between R and K, one item at a time, with a slider. The app remembers each item's split for the next time
an item with the same name shows up, and keeps a history of scanned receipts in a local SQLite
database.

Each receipt records who paid it, R or K; a new scan starts with whoever paid the last one. Once
a receipt is paid for and fully split, "Scan next receipt" opens the scanner for the next one, so
a pile of receipts can be gone through in one sitting. The Scan tab keeps a running balance of
every receipt not settled yet: what R and K each spent and who owes whom. "Settle up" (enabled
once every open receipt is finished) closes them as one settlement, and the balance starts again
from zero. History lists the open receipts first, then each past settlement with who paid whom;
long-press a receipt there to start selecting, tap more to add them, and delete them all at once.

Receipt scanning needs the native modules in a [development build](https://docs.expo.dev/develop/development-builds/introduction/);
it does not work in Expo Go. The document scanner's UI comes from Google Play services, so the app
needs a device with Play services (and at least 1.7 GB of RAM) but no camera permission. The app
targets Android only.

## Getting started

```bash
yarn install
yarn expo run:android   # builds and installs the development build
yarn expo start         # start the dev server for an installed development build
```

## Scripts

| Command              | What it does                     |
| -------------------- | -------------------------------- |
| `yarn start`         | Start the Expo dev server        |
| `yarn test`          | Run the unit tests               |
| `yarn test:watch`    | Re-run tests on file changes     |
| `yarn test:coverage` | Run tests with a coverage report |
| `yarn lint`          | Lint with oxlint (type-aware)    |
| `yarn lint:fix`      | Lint and auto-fix with oxlint    |
| `yarn fmt`           | Format with oxfmt                |
| `yarn fmt:check`     | Check formatting with oxfmt      |
| `yarn typecheck`     | Type-check with TypeScript       |

## Project structure

```
src/
  app/                 Routes only (Expo Router). Every file here is a screen or a layout.
  components/
    navigation/        App-level navigation (tab bar)
    receipts/          Receipt-specific UI (item row, split slider, paid-by toggle, totals,
                       balance card, history row)
  constants/           The Paper theme and colors, shared screen styles and sizes
  db/                  SQLite schema migrations and queries (receipts, splits, settlements)
  hooks/               React hooks: the data and logic behind each screen
  services/            Device integrations: OCR, image storage, the scan pipeline
  types/               Shared TypeScript types
  utils/               Pure functions: price/date formatting, receipt text parsing, splitting,
                       balances (who owes whom) and grouping the history
  test-utils/          Test helpers (in-memory SQLite, fixtures, queries)
  __tests__/app/       Tests for routes (they can't live inside src/app)
modules/
  receipt-scanner/     Local Expo module (Kotlin): ML Kit document scanner and text recognition v2
fixtures/receipts/     Real receipt photos with their expected parse results (see its README)
jest/                  Jest mocks for native modules that can't run under Jest
```

Conventions (the full coding guidelines are in [AGENTS.md](AGENTS.md)):

- Always use curly braces for `if`/`else`/`for`/`while` bodies, even one-liners
  (`if (!uri) return;` is not allowed). oxlint enforces this with `curly: all`.
- Components are `PascalCase.tsx` with a named export; hooks are `useSomething.ts`; other
  modules are `camelCase.ts`.
- Code is layered: screens → hooks → services/db → utils. Screens stay thin. Data loading and
  side effects live in hooks (`useReceipt`, `useReceiptList`, `useOpenBalance`,
  `useReceiptScanner`), so they can be tested on their own. Each screen calls one hook; a hook
  that needs the scanner uses `useReceiptScanner` inside it and passes it on.
- UI components come from [React Native Paper](https://callstack.github.io/react-native-paper/)
  (Material 3), themed in `src/constants/theme.ts`. Layout uses plain React Native views styled
  with `StyleSheet.create`.
- The app is dark-only. Every color is defined once in `src/constants/theme.ts` and read from
  `COLORS` (Material color roles plus `personR` / `personK` for the two people).

## Testing

Tests use [Jest](https://jestjs.io/) with the `jest-expo` preset and
[React Native Testing Library](https://callstack.github.io/react-native-testing-library/).

- Tests sit next to the code they test as `Name.test.ts(x)`. Route tests are the exception:
  they go in `src/__tests__/app/`, mirroring `src/app/`, because Expo Router treats every file
  in `src/app/` as a route.
- Database code runs against a real in-memory SQLite database (`src/test-utils/testDatabase.ts`,
  built on Node's `node:sqlite`, so Node 22.5+ is required).
- Route tests use `renderRouter` from `expo-router/testing-library`.
- Paper components render under Jest as they are. The native slider
  (`@react-native-community/slider`) doesn't: `jest/mocks.js` stands in a plain element that
  carries its props. Find it with `queryAllSliders` from `src/test-utils/queries.ts` and fire
  `valueChange` / `slidingComplete` (with the value) on it.
- Paper's `SegmentedButtons` (the R/K "Paid by" toggle) are buttons, so `toBeChecked` and
  `getByRole({ checked })` ignore their checked state. Use `isChecked` from
  `src/test-utils/queries.ts`.
- Testing Library v14 is async: `await` every `render`, `renderHook`, `fireEvent` and `act`.
- Assert colors against the theme: `toHaveStyle({ color: COLORS.error })`.
- The receipt parser is also tested against the real receipts in `fixtures/receipts/`. To see
  what ML Kit reads from a scan, start the dev server with `EXPO_PUBLIC_LOG_OCR=1`.
