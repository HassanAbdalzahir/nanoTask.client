Testing changes for improved error handling

What I changed
- Added `src/utils/apiError.ts` to parse backend/axios errors into `message` and optional `fieldErrors`
- Updated `src/app/login/page.tsx` and `src/app/register/page.tsx` to display field-level errors and detailed messages
- Updated several pages (`tasks`, `tasks/[id]`, `tasks/create`, `login-logs`, `users/[userId]`) to use the parsing helper for clearer notifications

Manual test steps
1. Start the backend and frontend (using your usual workflow). Example with Docker-compose:

```bash
cd task-manager-backend
docker-compose up --build
# in another terminal
cd task-manager-frontend
npm run dev
```

2. Test Sign In error handling
- Open `http://localhost:3000/login`
- Submit with wrong credentials (e.g., wrong password)
- Expected: A clear message from the server appears in the red error box. If the server sends field-level errors, they appear under the corresponding input.

3. Test Sign Up password validation
- Open `http://localhost:3000/register`
- Try a weak password that backend rejects
- Expected: The specific backend message is shown either under the password field (if backend provided a field error) or in the page error box.

4. Test other requests
- Visit `/tasks`, `/tasks/create`, `/login-logs`, or a user page and trigger a failing request (e.g., temporarily stop backend or send invalid params)
- Expected: Toast notification and/or page error show the detailed server message.

Notes
- The parsing helper extracts `response.data.errors` arrays or objects when provided by the backend and maps them to form fields.
- If you want I can extend this to cover more pages and add automated tests.
