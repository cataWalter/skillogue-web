# Skillogue: Connect Through Passions

Skillogue is a unique social platform designed to connect people based on their shared passions and interests, not their
profile pictures. In a world of visual noise, we focus on genuine connection. Our mission is to bridge the gap between
online communities and real-world interactions, creating a space where shared hobbies can flourish into meaningful
relationships.

## Core Features

Skillogue is built with a rich set of features focused on fostering community, safety, and authentic connections.

### Profile & Discovery

* **Core Details**: Build your profile with your first and last name, languages spoken, city, age, and gender.
* **Passion List**: Select from a wide range of passions and interests that define you.
* **Randomized Profile Pictures**: To encourage users to connect on a deeper level, profile pictures are randomly
  generated and cannot be uploaded by the user. This ensures that first impressions are based on personality and shared
  interests.
* **"About Me" Bio**: A dedicated free-text space for your personality to shine. Share your tone, your story, and how
  you engage with your interests.

### Connection & Communication

* **Advanced Filtering**: This is the core of the project. Easily search for and find other users by filtering based on
  any profile factor: passions, location, age, language, and more.
* **Private Messaging**: Once you discover a like-minded individual, you can start a conversation through our secure,
  easy-to-use, one-to-one chat feature, with live updates handled through the compatibility API layer.

### Safety & Trust

* **Reporting & Moderation**: Users are equipped with clear tools to report inappropriate behavior. We maintain an
  active moderation team to handle reports swiftly and ensure the platform remains a positive space.
* **Profile Verification**: To build trust in a community without visual identifiers, users can verify their profiles
  via email. A special "Verified" badge will appear on their profile, dramatically increasing perceived
  safety and user reliability.

## Technology Stack

This project is built on a modern, full-stack JavaScript stack centered around React for the frontend, Clerk for authentication, and Drizzle over libsql/Turso for the application data layer.

| Category              | Technology                        | Role & Justification                                                                                 |
|-----------------------|-----------------------------------|------------------------------------------------------------------------------------------------------|
| **Core Framework**    | **React + Next.js**               | Powers the UI, routing, server components, and API routes.                                           |
| **Authentication**    | **Clerk**                         | Handles sign-in, sign-up, sessions, and protected server-side auth checks.                           |
| **Data Layer**        | **Drizzle ORM + libsql/Turso**    | Stores profiles, messages, notifications, settings, and other application data.                      |
| **Styling & UI**      | **Tailwind CSS**                  | Supports fast, consistent styling across the app.                                                    |
| **Forms & Validation**| **React Hook Form + Zod**         | Manages form state and validates payloads on the client and server.                                  |
| **Messaging Updates** | **API Routes + client refresh**   | Keeps conversation lists and active chats refreshed through the compatibility client and API layer.  |
| **Deployment**        | **Vercel + Turso + Clerk**        | Vercel serves the app, Turso hosts the libsql database, and Clerk powers authentication.             |

## Launch Environment

The current runtime depends on Clerk for authentication, Drizzle over libsql/Turso for application data, and VAPID keys for browser push delivery.

Required environment variables:

* `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
* `CLERK_SECRET_KEY`
* `TURSO_DATABASE_URL`
* `TURSO_AUTH_TOKEN` (if your Turso database requires it)
* `VAPID_PUBLIC_KEY`
* `VAPID_PRIVATE_KEY`

Recommended environment variables:

* `NEXT_PUBLIC_APP_URL`
* `APP_URL`
* `VAPID_SUBJECT`

Push notifications are only fully operational when both `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` are configured. The server-side push config endpoint now reports whether delivery is fully configured, so a public key alone is no longer enough to treat push as launch-ready.

Copy `.env.example` and fill in the values for your deployment target before running the app locally or on Vercel.
