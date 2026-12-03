# Meridian Bank

Next.js 14, React and SQLite banking app.

```bash
npm ci
npm run dev
```

Open http://localhost:3000. An existing `bank.db` keeps its current accounts and history. A new database includes demo customers Jane and Omar, starter cards and sample activity. On the sign-in page, select Jane, Omar or Admin to fill the demo credentials.

On the welcome page, scroll to move the camera through the Meridian vault or drag the scene to rotate it. **Sign in** takes you directly to the form. On the overview, selecting an account focuses the balance, cash flow and recent activity on it. **Pause motion** stops the animation. The app follows the system’s reduced-motion preference by default and displays a rendered still if WebGL is unavailable.

To test the redesigned dashboard with fresh demo data while keeping your current database, launch it with a different database path. In PowerShell:

```powershell
$env:DB_FILE = 'meridian-demo.db'
npm run dev
```

The dashboard reports cash flow from the most recent 200 transactions at most. Its USD equivalents use fixed sample exchange rates. Transfers require matching currencies, and the receipt shows the server-generated reference.

- `app/` contains the banking UI, styling and API handlers.
- `lib/` contains the SQLite schema, seed setup, session handling and transactional banking operations.
