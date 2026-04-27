# ChatSphere Pro — FastAPI Backend

REST API backend for [ChatSphere Pro](https://github.com/faisalkhann17/chatsphere-pro), built with **FastAPI** and **Supabase**.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | FastAPI 0.115 |
| Database | Supabase (PostgreSQL) |
| Auth | Supabase Auth (JWT) + Email Verification |
| Validation | Pydantic v2 |
| Rate Limiting | SlowAPI |
| Server | Uvicorn |

---

## Project Structure

```
backend/
├── main.py                  # FastAPI app, CORS, router registration
├── config.py                # Pydantic-settings config (reads .env)
├── database.py              # Supabase client factory (anon + service-role)
├── requirements.txt
├── supabase_schema.sql      # Complete DB schema — run this first!
├── .env.example
│
├── routers/
│   ├── auth.py              # /api/v1/auth/*  — signup, signin, verify-email …
│   ├── users.py             # /api/v1/users/* — profile, search, presence
│   ├── channels.py          # /api/v1/channels/* — rooms, DMs, membership
│   └── messages.py          # /api/v1/messages/* — CRUD + thread replies
│
├── models/
│   ├── auth.py              # Pydantic schemas for auth endpoints
│   ├── user.py              # UserProfile, UpdateProfileRequest …
│   ├── channel.py           # Channel, CreateChannelRequest …
│   └── message.py           # Message, SendMessageRequest …
│
└── middleware/
    └── auth.py              # JWT verification + email-verified guard
```

---

## Quick Start

### 1. Clone and install

```bash
# From your project root
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### 2. Set up environment variables

```bash
cp .env.example .env
```

Open `.env` and fill in:

```env
SUPABASE_URL=https://erhllwdshlceqgbpejyl.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key   # Dashboard → Settings → API
```

> **Where to find keys:** Supabase Dashboard → Project Settings → API

### 3. Run the Supabase schema

1. Open **Supabase Dashboard → SQL Editor → New query**
2. Paste the entire contents of `supabase_schema.sql`
3. Click **Run**

This creates all tables, RLS policies, triggers and realtime subscriptions.

### 4. Configure Supabase email verification

In **Supabase Dashboard → Authentication → Email Templates**:

- Make sure **Confirm signup** template is enabled
- Set **Site URL** to your frontend URL (e.g. `http://localhost:5173`)
- Set **Redirect URLs** to include: `http://localhost:5173/auth/callback`

> Supabase automatically sends the confirmation email on signup — no SMTP setup needed for development (uses Supabase's built-in mailer). For production, add your own SMTP under **Authentication → SMTP Settings**.

### 5. Start the server

```bash
uvicorn main:app --reload --port 8000
```

API is now live at **http://localhost:8000**
Interactive docs at **http://localhost:8000/docs**

---

## Email Verification Flow

```
User fills signup form
        │
        ▼
POST /api/v1/auth/signup
        │  Supabase creates user + sends confirmation email
        ▼
User receives email → clicks confirmation link
        │  Link format: https://your-project.supabase.co/auth/v1/verify?token_hash=…&type=email
        ▼
Frontend /auth/callback page extracts token_hash from URL
        │
        ▼
POST /api/v1/auth/verify-email  { token_hash, type: "email" }
        │  Returns access_token + refresh_token
        ▼
User is now verified and signed in ✓
```

### Frontend callback page (React example)

```tsx
// src/pages/AuthCallback.tsx
import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

export default function AuthCallback() {
  const [params] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => {
    const tokenHash = params.get("token_hash");
    const type = params.get("type") ?? "email";

    if (!tokenHash) {
      navigate("/auth?error=missing_token");
      return;
    }

    fetch("http://localhost:8000/api/v1/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token_hash: tokenHash, type }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.access_token) {
          localStorage.setItem("access_token", data.access_token);
          localStorage.setItem("refresh_token", data.refresh_token);
          navigate("/chat");
        } else {
          navigate("/auth?error=verification_failed");
        }
      });
  }, []);

  return <p>Verifying your email…</p>;
}
```

---

## API Reference

### Authentication

| Method | Endpoint | Auth required | Description |
|--------|----------|:---:|---|
| POST | `/api/v1/auth/signup` | ✗ | Register — sends verification email |
| POST | `/api/v1/auth/signin` | ✗ | Sign in — requires verified email |
| POST | `/api/v1/auth/signout` | ✓ | Invalidate session |
| POST | `/api/v1/auth/refresh` | ✗ | Get new access token via refresh token |
| POST | `/api/v1/auth/verify-email` | ✗ | Complete email verification |
| POST | `/api/v1/auth/resend-verification` | ✗ | Resend confirmation email |
| POST | `/api/v1/auth/forgot-password` | ✗ | Send password reset email |
| POST | `/api/v1/auth/reset-password` | ✓ | Update password |
| GET  | `/api/v1/auth/me` | ✓ | Get current user |

### Users

| Method | Endpoint | Description |
|--------|----------|---|
| GET    | `/api/v1/users/profile` | Get my profile |
| PATCH  | `/api/v1/users/profile` | Update my profile |
| GET    | `/api/v1/users/search?q=…` | Search users by name/username |
| GET    | `/api/v1/users/{user_id}` | Get another user's profile |
| PATCH  | `/api/v1/users/presence/online` | Set status to online |
| PATCH  | `/api/v1/users/presence/offline` | Set status to offline |

### Channels

| Method | Endpoint | Description |
|--------|----------|---|
| POST   | `/api/v1/channels` | Create a channel |
| GET    | `/api/v1/channels` | List all public channels |
| GET    | `/api/v1/channels/my` | My channels |
| GET    | `/api/v1/channels/{id}` | Get channel details |
| PATCH  | `/api/v1/channels/{id}` | Update channel (owner) |
| DELETE | `/api/v1/channels/{id}` | Delete channel (owner) |
| POST   | `/api/v1/channels/{id}/join` | Join a public channel |
| POST   | `/api/v1/channels/{id}/leave` | Leave a channel |
| POST   | `/api/v1/channels/{id}/members` | Add a member (owner/admin) |
| GET    | `/api/v1/channels/{id}/members` | List members |
| POST   | `/api/v1/channels/dm` | Create or get a DM channel |

### Messages

| Method | Endpoint | Description |
|--------|----------|---|
| POST   | `/api/v1/messages` | Send a message |
| GET    | `/api/v1/messages/channel/{channel_id}?page=1&page_size=50` | Get paginated messages |
| GET    | `/api/v1/messages/{id}/replies` | Get thread replies |
| PATCH  | `/api/v1/messages/{id}` | Edit a message (author) |
| DELETE | `/api/v1/messages/{id}` | Delete a message (author) |

---

## Using the API from your React frontend

```ts
// src/lib/api.ts
const BASE = "http://localhost:8000/api/v1";

const headers = () => ({
  "Content-Type": "application/json",
  Authorization: `Bearer ${localStorage.getItem("access_token")}`,
});

export const api = {
  // Auth
  signup: (body: object) =>
    fetch(`${BASE}/auth/signup`, { method: "POST", headers: headers(), body: JSON.stringify(body) }),
  signin: (body: object) =>
    fetch(`${BASE}/auth/signin`, { method: "POST", headers: headers(), body: JSON.stringify(body) }),

  // Messages
  getMessages: (channelId: string, page = 1) =>
    fetch(`${BASE}/messages/channel/${channelId}?page=${page}`, { headers: headers() }),
  sendMessage: (body: object) =>
    fetch(`${BASE}/messages`, { method: "POST", headers: headers(), body: JSON.stringify(body) }),

  // Channels
  getMyChannels: () =>
    fetch(`${BASE}/channels/my`, { headers: headers() }),
  createDM: (recipientId: string) =>
    fetch(`${BASE}/channels/dm`, { method: "POST", headers: headers(), body: JSON.stringify({ recipient_id: recipientId }) }),
};
```

---

## Real-time Messages (Supabase Realtime)

The FastAPI backend handles REST operations. For **live message delivery**, use Supabase Realtime directly in your React frontend — it's already set up by the schema:

```ts
// src/hooks/useMessages.ts
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export function useRealtimeMessages(channelId: string, onMessage: (msg: any) => void) {
  useEffect(() => {
    const channel = supabase
      .channel(`messages:${channelId}`)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: `channel_id=eq.${channelId}`,
      }, (payload) => onMessage(payload.new))
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [channelId]);
}
```

---

## Deployment

### Deploy to Railway / Render / Fly.io

1. Add a `Procfile`:
   ```
   web: uvicorn main:app --host 0.0.0.0 --port $PORT
   ```
2. Set environment variables in your hosting platform dashboard
3. Push to deploy

### Docker

```dockerfile
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE 8000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
```

```bash
docker build -t chatsphere-backend .
docker run -p 8000:8000 --env-file .env chatsphere-backend
```

---

## Security Notes

- The **service-role key** bypasses all RLS — never expose it to the frontend
- All resource endpoints require a **verified email** (`require_verified_email` dependency)
- Rate limiting is applied globally via SlowAPI
- CORS is restricted to the origins listed in `ALLOWED_ORIGINS`
- Passwords are hashed by Supabase Auth (bcrypt) — never stored in plain text
