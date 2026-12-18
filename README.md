# OpsDesk

OpsDesk is an incident-management application for technical teams. It provides cookie-based authentication, role-aware incident visibility and workflows, and an Admin interface for managing Engineer accounts.

> **Assessment note:** Documentation below describes the implementation currently present in this repository. It does not imply live database integration or browser-level flows have been verified.

## Features

### Admin

- Sign in and view all incidents.
- Create, inspect, and update incidents.
- Assign incidents to existing Engineers.
- Create Engineer accounts and list their names, emails, and MongoDB IDs.
- Copy an Engineer ID to use when assigning an incident.

### Engineer

- Sign in and view incidents they created or are assigned to.
- Create incidents and update incidents they can access.
- Advance incidents through the supported status lifecycle.

Public registration creates Engineer accounts only. Admin accounts are created by the environment-configured seed script.

## Technology

- **Frontend:** React 19, Vite, React Router, Axios, lucide-react
- **Backend:** Node.js, Express 5 (CommonJS)
- **Database:** MongoDB with Mongoose
- **Validation:** Zod
- **Authentication:** JWT in an HTTP-only cookie
- **Testing:** Jest and Supertest

## Architecture

```text
OpsDesk/
├── client/
│   └── vite-project/
│       ├── src/
│       │   ├── components/     # Shared layout, route guard, incident UI
│       │   ├── context/        # Cookie-backed session state
│       │   ├── lib/            # Axios API client and display formatters
│       │   └── pages/          # Login, dashboard, incidents, Engineer management
│       ├── package.json
│       └── vite.config.js      # Development proxy to the API
├── server/
│   ├── scripts/                # Initial Admin seed
│   ├── src/
│   │   ├── config/             # Environment parsing and Mongo connection
│   │   ├── controllers/        # HTTP request handlers
│   │   ├── middleware/         # Authentication, role checks and errors
│   │   ├── models/             # User and Incident Mongoose models
│   │   ├── routes/             # Versioned API routes
│   │   ├── services/           # Authentication and incident rules
│   │   ├── utils/              # Cookie helpers
│   │   └── validators/         # Zod request schemas
│   ├── test/                   # Jest/Supertest tests
│   ├── .env.example
│   └── package.json
└── screenshots/                # Reserved for screenshots
```

The Express app is mounted at `/api/v1`. The Vite development server proxies `/api` requests to the local backend, so the browser uses the same origin during development.

## Authentication and security

- Login issues a JWT in the `opsdesk_token` HTTP-only cookie. The frontend does not store JWTs in `localStorage` or JavaScript-managed storage.
- The backend verifies the JWT and loads the current user from MongoDB for protected requests.
- In development, the cookie uses `SameSite=Lax` and does not require `Secure`. In production, it uses `SameSite=None; Secure`.
- Passwords are hashed with bcrypt by the User model's Mongoose pre-save hook. The password field is excluded from normal queries and removed from serialized user objects.
- Zod validates request data. Public registration strictly rejects extra fields such as `role`.
- Admin endpoints use the existing authentication and role-authorization middleware. Incident ownership and assignment decisions use the authenticated user, not client-supplied identity.
- Helmet, configured CORS with credentials, JSON parsing, and centralized error handling are enabled.
- Configure a strong `JWT_SECRET` locally; do not commit `.env` or paste secrets into source files, screenshots, or this README.

## Incident lifecycle and rules

Incidents have a title, description, severity, status, creator, optional assignee, and timestamps. Severity is `low`, `medium`, `high`, or `critical`; status is `open`, `investigating`, `resolved`, or `closed`.

The supported status transitions are:

```text
open → investigating → resolved → closed
```

Transitions cannot skip a step, and `closed` is terminal. An incident must be resolved before it can be closed. Engineers can view and update incidents they created or are assigned to; Admins can view and manage all incidents. Only Admins can assign incidents, and the target must be an existing Engineer.

Incident list responses contain creator and assignee IDs rather than populated user names. The Engineer Management page provides IDs for assignment.

## API

All paths below are relative to `/api/v1`. Request examples use placeholders, not actual credentials. Authenticated endpoints require the `opsdesk_token` cookie.

### Health and authentication

| Method | Endpoint | Access | Request body / result |
|---|---|---|---|
| `GET` | `/health` | Public | Returns `{"status":"ok","timestamp":"…"}`. |
| `POST` | `/auth/register` | Public | `{"name":"Example Engineer","email":"engineer@example.invalid","password":"<redacted>"}`. Creates an Engineer and sets the auth cookie. |
| `POST` | `/auth/login` | Public | `{"email":"user@example.invalid","password":"<redacted>"}`. Sets the auth cookie; invalid credentials return a generic `401`. |
| `GET` | `/auth/me` | Authenticated | Returns the safe current-user profile. |
| `POST` | `/auth/logout` | Public | Clears the auth cookie and returns a success message. |

### Incidents

All incident endpoints require authentication. Engineers see only incidents they created or are assigned to; Admins see all incidents.

| Method | Endpoint | Access | Request body / result |
|---|---|---|---|
| `POST` | `/incidents` | Admin, Engineer | `{"title":"Database outage","description":"The primary database is unavailable.","severity":"high"}`. Status defaults to `open`; creator comes from the authenticated user. Returns `201` and the incident. |
| `GET` | `/incidents` | Admin, Engineer | Optional query parameters: `page`, `limit` (maximum 100), `status`, `severity`, `search`. Returns `incidents` and pagination metadata. |
| `GET` | `/incidents/:id` | Admin, visible Engineer | Returns one incident. Inaccessible or missing incidents return `404`; malformed IDs return `400`. |
| `PATCH` | `/incidents/:id` | Admin, visible Engineer | Any subset of `title`, `description`, `severity`, `status`; for example `{"status":"investigating"}`. Ownership and assignment fields are not accepted here. |
| `PATCH` | `/incidents/:id/assign` | Admin only | `{"assignedTo":"<engineer MongoDB ID>"}`. The backend verifies that the target is an Engineer. |

### Engineer management

| Method | Endpoint | Access | Request body / result |
|---|---|---|---|
| `POST` | `/admin/engineers` | Admin only | `{"name":"Example Engineer","email":"engineer@example.invalid","password":"<redacted>"}`. Always creates an Engineer; client-supplied roles are rejected. Duplicate email returns `409`. |
| `GET` | `/admin/engineers` | Admin only | Returns an `engineers` array with safe profiles, including name, email, and MongoDB ID. Passwords are not returned. |

Engineers receive `403` from Admin-only endpoints. Validation errors use `400`; API errors follow the `{ "status": "error", "message": "…" }` shape.

## Windows PowerShell setup

Run commands from the repository root. Install backend and frontend dependencies separately:

```powershell
npm install --prefix server
npm install --prefix client/vite-project
Copy-Item server\.env.example server\.env
notepad server\.env
```

Edit `server\.env` locally. Set a reachable MongoDB connection string and replace the example JWT secret with a random value of at least 32 characters. Although `JWT_SECRET` is optional in the Zod environment schema, `validateRuntimeConfig()` requires it when the server starts. Keep `.env` private; it is ignored by Git.

### Backend environment variables

These variables are read by `server/src/config/env.js` and documented in `server/.env.example`:

| Variable | Required / default | Purpose |
|---|---|---|
| `PORT` | Defaults to `5000` | HTTP port for the Express server. |
| `MONGODB_URI` | Required | MongoDB connection string. Provide it only in the local environment file; do not commit it. |
| `CORS_ORIGIN` | Defaults to `http://localhost:5173` | Comma-separated allowed browser origins; credentialed requests are enabled. |
| `NODE_ENV` | Defaults to `development` | Must be `development`, `test`, or `production`; affects cookie security settings. |
| `JWT_SECRET` | Optional in Zod; required by `validateRuntimeConfig()` at server startup; at least 32 characters when set | Signs and verifies authentication JWTs. Replace the template placeholder locally. |
| `JWT_EXPIRES_IN` | Defaults to `1d` | `jsonwebtoken` token lifetime setting. |
| `ADMIN_NAME` | Add to local `server\.env` only when seeding the initial Admin | Name for the initial Admin account. |
| `ADMIN_EMAIL` | Add to local `server\.env` only when seeding the initial Admin; must be a valid email | Email for the initial Admin account; normalized to lowercase. |
| `ADMIN_PASSWORD` | Add to local `server\.env` only when seeding the initial Admin; must be at least 8 characters | Password for the initial Admin account; hashed by the User model. |

The current `server/.env.example` does not include the `ADMIN_*` variables. Add `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` to the local `server\.env` only when creating the initial Admin account with the seed script; they are not needed for normal server startup.

To create the initial Admin account, add valid values for these three variables to the local `server\.env`, then run:

```powershell
npm --prefix server run seed:admin
```

The seed script creates an account only when the configured email is not already in use; it does not update an existing account or reset its password.

## Run the application

Start the backend and frontend in separate PowerShell terminals from the repository root:

```powershell
npm --prefix server run dev
```

```powershell
npm --prefix client/vite-project run dev
```

Vite serves the frontend on its default development port and proxies `/api` to `http://127.0.0.1:5000`. The backend connects to MongoDB before it starts listening. For a production-mode backend process, use:

```powershell
npm --prefix server start
```

## Tests and build

Run the backend test suite:

```powershell
npm --prefix server test
```

**Current verified result:** 4 Jest suites passed, with 29 tests passing. The backend tests mock Mongoose model/database operations; they do not verify persistence against a live MongoDB instance.

Build and lint the frontend:

```powershell
npm --prefix client/vite-project run build
npm --prefix client/vite-project run lint
```

The frontend package does not currently define an automated test script. Build and lint checks do not replace manual end-to-end testing against a running API and database.

## Screenshots

### Admin Dashboard
![OpsDesk Dashboard](screenshots/dashboard.png)

### Incident List
![Incident List](screenshots/incidents.png)

### Incident Details
![Incident Details](screenshots/incident-details.png)

### Engineer Management
![Engineer Management](screenshots/engineer-management.png)

## Known limitations and future improvements

- Backend automated tests mock persistence; add integration tests against a disposable MongoDB database.
- The API returns creator and assignee IDs rather than populated names. The Admin assignment form accepts a copied Engineer ID; there is no user-directory search endpoint.
- There is no password-change/reset workflow or Admin update/delete Engineer operation. The initial Admin seed script is create-only.
- The dashboard calculates totals and counts by fetching visible incident pages; large datasets may make this slower than a server-side aggregation endpoint.
- There are no real-time updates, notifications, comments, or WebSockets.
- Add frontend automated tests and run manual Admin/Engineer end-to-end checks against a configured local database.


## Code0-assisted development experience

Code0 was used throughout the development of OpsDesk to assist with implementation,
application structure, debugging, and testing. Its suggestions were reviewed and
verified through code inspection, terminal commands, automated tests, and manual
application workflows.

The following are five specific development activities:

### 1. Backend foundation and project architecture

- **How Code0 helped:** Assisted in establishing the Express.js backend structure,
  environment configuration, database connection setup, API routing, and centralized
  error-handling middleware.
- **Independent verification:** Reviewed the project structure, started the backend,
  and checked the health endpoint and error responses.
- **Outcome:** Established a modular backend foundation with versioned API routes
  and centralized error handling.

### 2. Authentication and authorization

- **How Code0 helped:** Assisted with implementing user registration, login,
  JWT-based cookie authentication, bcrypt password hashing, and role-based
  authorization.
- **Independent verification:** Tested registration and login, verified the
  authenticated session in the browser, inspected cookie handling, and ran
  authentication tests.
- **Outcome:** Implemented secure session handling with Admin and Engineer roles.

### 3. Incident management and business logic

- **How Code0 helped:** Assisted with the Incident model, request validation,
  API controllers, service-layer logic, incident assignment, and status lifecycle.
- **Independent verification:** Tested incident creation, listing, filtering,
  assignment, and status updates. Reviewed authorization rules and ran backend tests.
- **Outcome:** Implemented the incident management workflow with role-aware
  visibility and lifecycle restrictions.

### 4. React frontend and API integration

- **How Code0 helped:** Assisted with developing React pages, protected routes,
  shared layouts, authentication context, and Axios API integration.
- **Independent verification:** Ran the frontend, tested login and dashboard
  navigation, exercised incident workflows in the browser, and ran production
  build and lint checks.
- **Outcome:** Built a functional React interface connected to the Express API.

### 5. Admin Engineer management and debugging

- **How Code0 helped:** Assisted with Admin-only Engineer creation and listing,
  safe API responses, frontend integration, and debugging a duplicate React
  dependency resolution issue.
- **Independent verification:** Created two Engineer accounts through the Admin
  interface, checked the Engineer listing, verified role restrictions, and ran
  the backend test suite.
- **Outcome:** Added Admin Engineer management and resolved the frontend
  dependency issue.

### Testing and verification summary

- Backend automated tests: 29 tests passed across 4 test suites.
- Frontend production build: successful.
- Frontend ESLint checks: passed.
- Manual browser testing: authentication, dashboard, incident management,
  and Engineer management workflows.

Code0 assisted with development, but its suggestions were not treated as
automatically correct. Implementation decisions and generated code were reviewed,
and functionality was checked independently.

Backend automated tests use mocked database operations and do not replace
integration tests against a live MongoDB database. The frontend does not currently
have an automated test suite.
