# OROLOGIO — Repository Instructions

## Project identity

OROLOGIO is a premium watch-store e-commerce platform operating exclusively in Algeria. The store uses DZD, supports Arabic (RTL) and French (LTR), sells through two channels (D-034): website orders with Cash on Delivery (COD) and in-person boutique sales recorded by staff. WhatsApp is a contact channel only. There is no online payment gateway.

## Instruction precedence

1. Follow the user's latest explicit request.
2. Follow this file for repository-wide engineering rules.
3. Follow the relevant files in `docs/` for product, architecture, design, decisions, tasks, and progress.
4. Follow tool-specific instructions in `CLAUDE.md`, `GEMINI.md`, `.claude/`, and `.agent/` when using those tools.
   If instructions conflict, explain the conflict and ask before making a consequential architectural change.

## Required reading

- Before product or feature work: read `docs/PROJECT.md`.
- Before frontend/UI work: read `docs/DESIGN.md`.
- Before backend/database/API work: read `docs/ARCHITECTURE.md`.
- Before changing an established decision: read `docs/DECISIONS.md`.
- Before selecting work: read `docs/TASKS.md` and `docs/PROGRESS.md`.
  Do not assume undocumented business requirements.

## Engineering principles

- Prefer simple, explicit, maintainable solutions.
- Keep modules cohesive and responsibilities separated.
- Reuse established project patterns; do not introduce abstractions without a clear benefit.
- Avoid duplicated business logic, dead code, unnecessary dependencies, and oversized components.
- Use descriptive names and consistent formatting.
- Keep frontend display logic separate from business rules and persistence logic.

## Frontend requirements

- Use semantic HTML and accessible controls.
- Support responsive layouts, Arabic RTL, and French LTR.
- Follow `docs/DESIGN.md`; do not invent a second visual identity.
- Include loading, empty, success, and error states where relevant.
- Respect reduced-motion preferences.
- Do not use placeholder product photography or fake testimonials in production content.
- Never calculate authoritative prices, delivery fees, discounts, or order totals only in the browser.

## Backend and data requirements

- PostgreSQL is the source of truth.
- Use Prisma for schema management, migrations, and database access.
- Validate all external input at the API boundary.
- Enforce authorization on the server, not only in the UI.
- Calculate totals and verify stock on the server.
- Use database transactions for operations that must succeed or fail together.
- Store order-item snapshots so historical orders remain accurate after product edits.
- Keep the order source identifiable as WEBSITE or BOUTIQUE (D-034).
- Do not store payment card data. Website orders are COD; boutique sales only record CASH or CARD as the method paid at the counter (D-034).

## Security and privacy

- Never commit secrets, credentials, access tokens, private keys, or real customer data.
- Use environment variables and provide safe `.env.example` placeholders only.
- Hash passwords using a modern password-hashing algorithm.
- Use secure cookie settings appropriate to the deployment environment.
- Apply rate limits to authentication and other abuse-prone endpoints.
- Avoid leaking stack traces, secrets, or internal implementation details to clients.
- Validate file uploads by type, size, and content where practical.
- Collect only customer data needed to fulfill orders.
- Do not log passwords, tokens, or unnecessary personal information.

## Quality checks

- Add or update tests for meaningful business logic and critical flows.
- Run relevant lint, type-check, test, and build commands after changes when available.
- Report checks that were not run and why.
- Do not claim a feature is complete unless it has been implemented and verified.
- Update `docs/TASKS.md` and `docs/PROGRESS.md` when implementation status changes.

## Working protocol

1. Inspect the repository and current git status before editing.
2. Read the relevant documentation.
3. State a concise plan for multi-file or high-impact work.
4. Implement one coherent task at a time.
5. Avoid unrelated changes.
6. Run relevant checks.
7. Summarize changed files, behavior, checks, and remaining risks.

## Git

- Never commit, push, or create branches. Leave every change uncommitted in the working tree on
  `main`; the owner reviews, commits, and pushes. This holds even when a task or command asks
  to "commit and push": point to this rule and ask first.

## Product constraints

- Market: Algeria only.
- Currency: DZD.
- Languages: Arabic and French.
- Website payment: Cash on Delivery only.
- Boutique sales: cash or card at the counter, recorded only, never processed by the site.
- WhatsApp is a contact channel, not an ordering channel.
- No card processing or online payment gateway unless the user explicitly changes this requirement.
