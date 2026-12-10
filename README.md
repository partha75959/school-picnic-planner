# School Friends Picnic Planner

A mobile-friendly picnic registration website for December 2026 and January 2027.

## Included
- Friend registration (name, optional contact, notes)
- Menu preference poll: fried rice & chilli chicken, chicken biryani, alu biryani, chicken chaap, regular menu
- Full calendar for 1 Dec 2026 through 31 Jan 2027
- Mark dates as available or cannot attend
- Organiser login and dashboard
- Menu popularity and most-available-date summary
- CSV export
- Branding: "made with curiosity by partha"

## Connect Supabase
1. Open `config.js`.
2. Replace `PASTE_YOUR_SUPABASE_PROJECT_URL_HERE` with your new Supabase Project URL.
3. Replace `PASTE_YOUR_SUPABASE_PUBLISHABLE_KEY_HERE` with the Publishable key (or legacy anon key).
4. Do not put a secret key or service_role key in browser files.
5. The `picnic_responses` table should already exist from the SQL setup in the conversation.

## Secure the organiser dashboard
1. In Supabase Authentication, create the organiser user with email and password.
2. Open `admin-security.sql` and replace `organiser@example.com` with the exact organiser email.
3. Run the SQL in Supabase SQL Editor. This removes the broad authenticated-user read/update/delete policies and limits those actions to the named organiser.
4. Keep public sign-ups disabled. Do not invite other users as authenticated users.
5. Friends submit through the public registration form and do not need accounts.

## Test locally
For a simple local server, use Python:
`python -m http.server 8000`
Then open `http://localhost:8000`.

Opening the HTML file directly may work for the layout, but Supabase requests and browser security may require serving it over HTTP.

## Deploy
Upload the folder contents to a static hosting service such as Cloudflare Pages. Set the project root to this folder if deploying from a Git repository.

## Notes
- This is a starter website. Supabase credentials are not included.
- The dashboard is protected by Supabase Auth and row-level security; do not weaken the policies.
- The organiser email in `admin-security.sql` must match the account used to sign in.
