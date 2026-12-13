# FlatPool

Group buying for housing societies. Residents of a flat complex pool their requests for services like AC cleaning or monthly groceries. The more flats join a request, the lower the per-flat price the society admin can negotiate with a vendor.

## The problem

In high-rises and gated societies, every flat orders the same services one by one, so everyone pays the single-customer price. A vendor will usually charge far less per unit for 10 flats than for 1. FlatPool gives each society a private space to collect that demand and turn it into one bulk deal.

## Features

- **Multi-tenant societies:** an admin creates a society and gets an invite code. Residents join with the code and a flat number.
- **Role-based access:** `admin` and `resident`, enforced on the server.
- **Approval flow:** new residents stay locked out until the admin approves them.
- **Lodge and join requests:** a resident lodges a service request, neighbours join or leave while it is open. One join per flat, however the flat number is typed.
- **Slab pricing:** the admin confirms a request with a vendor and price slabs (for example 1+ flats: ₹500, 5+: ₹400, 10+: ₹300). The final per-flat price is calculated from how many flats are in.
- **Status flow:** `open → confirmed → completed`, or `cancelled`. Invalid moves are rejected.
- Validation on every write, one central error handler, JWT auth, rate-limited auth routes.

## Tech stack

| Layer | Tools |
| --- | --- |
| Database | MongoDB, Mongoose |
| Backend | Node.js, Express, JWT, bcryptjs, zod, helmet, cors, morgan, express-rate-limit |
| Frontend | React (Vite), React Router, Axios |
| Testing | Jest, Supertest, mongodb-memory-server |

## Architecture

```
React (Vite)  ──/api──▶  Express  ──▶  Mongoose  ──▶  MongoDB
  AuthContext             routes → middleware → controllers → models
  pages/components        (protect → authorize → validate)
```

```
FlatPool/
├── client/                 React app
│   └── src/
│       ├── pages/          Login, Register, Requests, NewRequest, RequestDetail, Residents
│       ├── components/     Navbar, ProtectedRoute
│       ├── AuthContext.jsx token + current user
│       └── api.js          axios instance and helpers
└── server/
    ├── config/db.js        MongoDB connection
    ├── models/             Society, User, ServiceRequest, Participation
    ├── middleware/         auth (protect, authorize, requireApproved), validate, error
    ├── validators/         zod schemas
    ├── controllers/        auth, resident, request logic
    ├── routes/             URL to controller mapping
    ├── utils/              slabPricing, statusFlow, lock, flatKey, token, ApiError, asyncHandler
    └── tests/              unit and API tests
```

**Multi-tenancy:** one database, with a `society` field on users and requests. The society is read from the logged-in user's record on the server, never from the client, and every query filters by it. A request from another society returns `404`, so its existence is not revealed. A database per society would isolate data harder but is much heavier to run for small societies.

**Roles:**

| Action | Resident | Admin |
| --- | --- | --- |
| Lodge a request, join or leave | yes | no |
| View requests in own society | yes | yes |
| Approve or remove residents | no | yes |
| Confirm (vendor and slabs), complete, cancel | no | yes |

## API

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | public | Create a society (admin) or join with an invite code (resident) |
| POST | `/api/auth/login` | public | Log in |
| GET | `/api/auth/me` | any user | Current user and society |
| GET | `/api/residents?status=pending` | admin | List residents |
| PATCH | `/api/residents/:id/approve` | admin | Approve a resident |
| DELETE | `/api/residents/:id` | admin | Reject or remove a resident |
| GET | `/api/requests?status=open` | approved user | List requests with participant counts |
| GET | `/api/requests/:id` | approved user | Request details and participants |
| POST | `/api/requests` | resident | Lodge a request |
| POST / DELETE | `/api/requests/:id/join` | resident | Join or leave (open requests only) |
| PATCH | `/api/requests/:id/confirm` | admin | Set vendor and slabs, calculate the price |
| PATCH | `/api/requests/:id/status` | admin | Complete or cancel |

Errors always return `{ "message": "...", "details": [...] }` with a suitable status code (400, 401, 403, 404, 409).

## Setup

Requirements: Node.js 20+, and MongoDB (local, or a free MongoDB Atlas cluster).

```bash
git clone https://github.com/soumik1310/FlatPool.git
cd FlatPool

# Backend
cd server
npm install
cp .env.example .env      # then edit MONGO_URI and JWT_SECRET

# Frontend
cd ../client
npm install
```

Generate a JWT secret with:
`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

## Run

Open two terminals.

```bash
# Terminal 1: API on http://localhost:5000
cd server && npm run dev

# Terminal 2: app on http://localhost:5173
cd client && npm run dev
```

Try it: sign up with **Set up a society** (you become the admin and see the invite code), then open a private window, sign up as a resident with that code, and approve them from the admin account.

## Tests

```bash
cd server
npm test
```

- **Unit tests:** slab pricing and the status flow.
- **API tests** (Supertest + in-memory MongoDB): registration and login, role checks, the approval flow, cross-society access (404), joining and leaving, price calculation and status transitions. The first run downloads a MongoDB binary, so allow a few minutes.
- To run the API tests against an existing disposable database instead, set `TEST_MONGO_URI`.
- The `test` script runs Jest with `--experimental-vm-modules`. Without it, MongoDB driver 7.6+ fails inside Jest with a misleading `Missing required sub-document 'driver'` error (MongoDB ticket NODE-7832).

Result at the time of writing: 4 suites, 42 tests passing.

## Screenshots

| Requests | Confirmed deal | Mobile |
| --- | --- | --- |
| ![Requests list](docs/screenshots/requests-list.png) | ![Confirmed deal](docs/screenshots/confirmed-deal.png) | ![Mobile view](docs/screenshots/mobile-view.png) |

## AI development experience (Code0)

I used Code0 (CodeZero) in VS Code with GitHub Copilot CLI as the coding agent.

| # | Task | Prompt (summary) | What Code0 did | What I verified or changed | Outcome |
| --- | --- | --- | --- | --- | --- |
| 1 | Understanding the join and confirm flow | Explain both flows and why `lock.js` is needed, with exact lines | Traced routes, handlers and validation, and explained the race the lock prevents | Checked the lines in `requestController.js` and `lock.js`; noted that lodging a request is not locked | I can explain the lock and its single-server limit |
| 2 | Refactoring the Residents page | Move the `Row` component outside `Residents` without changing behaviour | Moved `Row` and passed `act` as a prop, then tried to run a build | Reviewed the diff, rejected commands with invalid paths and ran the build myself | Refactor in place and the client builds |
| 3 | Understanding login and roles | Explain login, JWT and admin/resident roles with exact lines, without changing anything | Traced login, token creation and checking, and the server and client role guards | Checked `token.js` and `auth.js`: the token holds only the user ID, and the role is read from the database | I can explain how access is controlled |
| 4 | Fixing error handling | Review `error.js`, then make `NotBeforeError` return 401 | Found that `NotBeforeError` returned 500 and updated the JWT branch | Reviewed the one-line diff and checked the syntax | Such tokens now return 401 |
| 5 | Preventing duplicate submissions | Disable the request action buttons while an API call is running | Added a `busy` state in `act` and disabled the four action buttons | Reviewed the diff and built the client | Buttons stay disabled until the call finishes |

Outside Code0, I also used Claude to test the application and fix several bugs, including the join/confirm race, duplicate flat numbers and expired sessions.

## Known limitations

- Joins and confirmations are serialised with an in-memory lock, which works for one server process only. Running several instances would need MongoDB transactions.
- No payment handling. The final per-flat amount is shown and collected offline.
- Vendors are not accounts. The admin enters the vendor name and slabs.
- No email or push notifications. Residents see status changes when they open the app.
- JWT is kept in `localStorage` for simplicity. An httpOnly cookie would be safer against XSS.
- There is no password reset flow and no way to transfer the admin role.

## License

MIT