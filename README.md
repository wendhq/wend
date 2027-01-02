<div align="center">
  <img src="docs/brand/wend-readme-header.png" alt="Wend: open-source, accessible, dark-mode-first kanban" width="640">
</div>

# Wend

[![CI](https://github.com/wendhq/wend/actions/workflows/ci.yml/badge.svg)](https://github.com/wendhq/wend/actions/workflows/ci.yml)

A free, open-source, accessible, dark-mode-first kanban board. A calm alternative to Trello. Built by
Malin Fossum and Henry Elendheim.

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/board-light.webp">
  <img alt="A Wend board called Website relaunch with four lists: Ideas, To do, In progress and Review. The cards show labels, due dates and checklist progress." src="Wend.Api/wwwroot/img/board.webp">
</picture>

> **Wend is localhost only and is not deployed.** `/api/auth/*` is not yet rate limited. That is a
> deliberate, tracked gate. Security hardening lands before Wend is ever exposed. See
> [`docs/backlog.md`](docs/backlog.md).

---

## Quick start

> **Requires:** the .NET 10 SDK and PostgreSQL 17. On Windows:
> `winget install --exact --id PostgreSQL.PostgreSQL.17`

Set the `postgres` password to `postgres` and keep port `5432`. Then, from the repo folder:

```
dotnet user-secrets set "ConnectionStrings:WendDb" "Host=localhost;Port=5432;Database=wend;Username=postgres;Password=postgres" --project Wend.Api
dotnet run --project Wend.Api
```

Open http://127.0.0.1:5174, choose "Sign in" and then create an account. No email is sent in
development. The link that confirms your address is the newest one in
`%LOCALAPPDATA%\Wend\auth-emails.log`.

---

## What it does

- **Boards, lists and cards** with labels, due dates, notes and checklists. On a phone you see one list
  at a time.
- **Three ways to move a card:** drag it, use its menu, or pick "Move with arrow keys".
- **Keyboard and screen reader first.** Every change is announced, and focus stays where you are
  working.
- **Undo** for deleted cards and checklist items.
- **Accounts:** confirm your address, reset or change your password, change your email address. Every
  board belongs to one person, and nobody else can tell that it exists.
- **Dark and light mode.** No tracking.

![The board on the landing page. The outlined card moves one step for each arrow key, and the line below shows what a screen reader hears, such as "Doing, 2 of 2".](docs/assets/move-a-card.gif)

*The landing page has a board to try. The line below it is what a screen reader hears.*

![The card "Rebuild the contact form": notes and a checklist on the left, and its list, due date and labels in a rail on the right.](docs/assets/card.webp)

---

## Stack

ASP.NET Core on .NET 10 (minimal API, Identity with cookie sessions) · EF Core and PostgreSQL ·
vanilla JavaScript with a model, view and controller per screen, no build step · NUnit and Node's
built-in test runner

---

## What we would build next

1. **A live demo** with one shared account that is reset every night. The launch gates in
   [`docs/backlog.md`](docs/backlog.md) come first.
2. **Your current password before an email change**, so a borrowed session can't take over an account.
3. **Sharing a board** with other people.

---

## Development

Projects, configuration, accounts and tests: [docs/development.md](docs/development.md). Design docs and
build plans live in [`docs/`](docs).

## License

[MIT](LICENSE) © 2026–2027 Malin Fossum and Henry Elendheim
