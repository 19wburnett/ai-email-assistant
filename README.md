# AI Email Assistant

An AI-powered email assistant for small business owners built with Next.js 14, designed to streamline email responses using OpenAI and Gmail API integration.

## Features

- **Google OAuth Authentication** - Secure login with Gmail permissions
- **AI Email Classification** - Automatically categorize emails (Lead, Client, Invoice, Spam, Other)
- **AI Draft Generation** - Generate contextual email replies using OpenAI GPT-4
- **Gmail Integration** - Fetch unread emails and send replies directly
- **Interactive Dashboard** - Modern UI with shadcn/ui components
- **Database Storage** - Store emails, drafts, and user data with Supabase
- **Real-time Updates** - Live status updates and notifications

## Tech Stack

- **Frontend**: Next.js 14, React, TypeScript, Tailwind CSS, shadcn/ui
- **Authentication**: NextAuth.js with Google Provider
- **Database**: Supabase (PostgreSQL)
- **AI**: OpenAI GPT-4
- **Email**: Gmail API
- **Deployment**: Vercel-ready

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Environment Setup

Create a `.env.local` file in the root directory:

```bash
# NextAuth.js Configuration
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your-nextauth-secret-key-here

# Google OAuth Configuration
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret

# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=your-supabase-project-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

# OpenAI Configuration
OPENAI_API_KEY=your-openai-api-key
```

### 3. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to see the application.

## UI Components

This project uses **shadcn/ui** for beautiful, accessible, and customizable components:

- Modern design system with Tailwind CSS
- Accessible components built on Radix UI
- Dark/light mode support
- Consistent styling across the application

### Available Components Used:
- `Button` - For all interactive actions
- `Card` - For email cards and stats display
- `Badge` - For email categories and status
- `Textarea` - For draft editing
- `Dialog` - For modals and confirmations
- `Separator` - For visual separation

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

1. Push your code to GitHub
2. Connect your repository to Vercel
3. Add all environment variables in Vercel dashboard
4. Deploy!

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
