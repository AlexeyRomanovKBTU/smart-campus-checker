\# Smart Campus Room Availability Checker



Checks whether a fictional campus room is free for a chosen time.

React + TypeScript + Vite. Fictional data only: no login, database or real personal data.



\## Setup

```

npm install

```



\## Run

```

npm run dev

```



\## Checks

```

npm test           # Vitest unit tests

npm run typecheck  # TypeScript

npm run lint       # ESLint

npm run build      # production build

```



On Windows PowerShell, use `npm.cmd` instead of `npm` if scripts are blocked.



\## Acceptance criteria

\- AC1: start time is in the future.

\- AC2: duration is > 0 and <= 120 minutes.

\- AC3: overlapping bookings are unavailable (touching endpoints allowed).

\- AC4: blocked room is unavailable.

\- AC5: result is clear; bookings remain unchanged.

\- AC6: invalid inputs show understandable feedback.



\## Workflow

Work on a branch, open a pull request into `main`, and merge only after review and passing checks.

