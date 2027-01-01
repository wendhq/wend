# Development

How Wend is put together, and what to know when you run and test it.

## Projects

| Project | Responsibility |
|---|---|
| `Wend.Core` | Board domain, `WendUser`, the repository seams, EF Core data access |
| `Wend.Api` | Minimal API endpoints (boards and `/api/auth/*`), Identity and cookie configuration. Serves the frontend |
| `Wend.Tests` | NUnit tests for Core and the API, and the JavaScript tests in `js/` |

The API lives under `/api/auth`, `/api/boards`, `/api/lists`, `/api/cards`, `/api/labels` and
`/api/checklist-items`. A board you do not own answers 404, not 403. The auth endpoints are written by
hand, without the scaffolded Identity UI, so the frontend keeps its own accessible forms and needs no
build step.

The frontend is in `Wend.Api/wwwroot/js`, with one folder per screen: a model, a view and a controller.
`js/main.js` decides which screen shows. `design-system/` is a copy, refreshed with
`sync-design-system.ps1`, and is never edited here.

## Database

Wend stores data in **PostgreSQL**, as a normal Windows service without Docker. EF Core migrations
create and update the schema on startup.

## Configuration

Wend reads the connection string from user secrets, and only in the Development environment. It
**refuses to start outside it** until a real email provider is configured, because an auth system that
can't send mail should not start. `Wend.Api/Properties/launchSettings.json` sets that environment for
`dotnet run --project Wend.Api`.

The profile sets no `applicationUrl` on purpose. The address comes from `Wend:Port` in `Program.cs` and
is `127.0.0.1:5174`. If you start the app any other way (the built binary, your own profile), set the
environment yourself:

```
$env:ASPNETCORE_ENVIRONMENT = "Development"   # PowerShell
```

Without it you get `ConnectionStrings:WendDb is not configured`. That looks like a missing secret and is
a missing environment variable.

In Development, static files are served with `Cache-Control: no-cache`. An ordinary reload picks up
edited JavaScript and CSS.

## Making an account locally

There is no email provider in development. Wend writes every link it would have sent to a file:

```
%LOCALAPPDATA%\Wend\auth-emails.log
```

Register at `/register`, open that file, and follow the newest `/verify?...` link to confirm the
address. Then sign in. `/forgot-password` works the same way. Confirmation links last 24 hours, reset
links one hour. A completed reset signs out every session of that account.

## Tests

```
dotnet test
```

The API integration tests need the local PostgreSQL server running. Each creates a throwaway database
on it. The repository unit tests run on in-memory SQLite. Stop the app first, and never run two
`dotnet test` at the same time: each one starts by dropping the test databases of the other.

The JavaScript tests need Node 26 and no packages. In Git Bash:

```
node --test Wend.Tests/js/*.test.js
```

CI runs both on every pull request.
