# StudyGenie

**Ask a question inside an explanation without losing your place.** Highlight a passage to open a side conversation, then return to the lesson and turn both discussions into revision notes.

[Open StudyGenie](https://studygenie-7fc7.onrender.com/) · [Run locally](#local-setup) · [Run tests](#verification)

![A binary search lesson stays visible beside a side chat showing how an unsorted array can hide the answer](docs/screenshots/ask-about-this.png)

*In this sample lesson, the student asks why sorting matters. The side chat shows how binary search can discard the answer on its first step.*

## Try a side conversation

1. Ask **“Explain binary search and why the array must be sorted.”**
2. Highlight the sorting requirement in the reply and choose **Ask about this**.
3. In the side panel, ask **“What breaks if the array is unsorted?”** Compare the two examples without scrolling back through the lesson.

![Selecting “the array must be sorted” reveals the Ask about this button](docs/screenshots/side-chat.png)

*Screenshots captured from the local React app with sample messages.*

### How the selection reaches the tutor

~~~mermaid
flowchart TD
  A[Main lesson] --> B[Highlight a passage]
  B --> C[Find its position in the original Markdown]
  C --> D[Send the excerpt and follow-up to the tutor]
  D --> E[Linked side conversation]
  A --> F[Revision notes]
  E --> F
~~~

The browser shows formatted text, while the server stores Markdown. The selection matcher maps rendered text back to source offsets so it can send a short excerpt around the question. If a phrase appears twice, the first match can be ambiguous.

### Finish the lesson

Generate revision notes after the follow-up. Check that they explain both the sorted-input requirement and the counterexample from the side chat. This is a way to check whether the two conversations remain connected when the lesson is summarized.

## Verification

After installing dependencies, run these commands from the repository root with Node.js 22 or newer. The tests use local fixtures without provider keys or a database.

~~~sh
npm test
npm run build --prefix frontend
~~~

The tests cover Markdown selections, blank selections, long excerpts, missing matches, split UTF-8 and line endings, interrupted replies, provider errors and JSON fallback. The walkthrough above separately exercises the running application with a configured database and model.

## ✨ Key Features

### 🧵 Selection-Anchored Multi-Tab Side Chats
* **Highlight-to-Branch ("Ask about this"):** Select any text, equation, or code snippet inside an assistant response to launch a focused side conversation in a split panel.
* **Multiple Tabs per Explanation:** Open separate horizontal tabs for different concepts within the same message, switch between them effortlessly, and reopen past threads anytime via inline message thread badges.
* **Context-Aware Clarifications:** Fuzzy Markdown-aware excerpt matching gives the side tutor the exact surrounding passage, the original question that triggered it, and nearby main-chat context so clarifications stay laser-focused without repeating yourself.

### ⚡ Real-Time Streaming AI Tutor
* **Token-by-Token Streaming:** Server-Sent Events (SSE) deliver low-latency streaming responses across both main chat and side threads, complete with generation cancellation support.
* **Pedagogical Tutoring Persona:** Guided step-by-step explanations that build intuition before formal definitions, adapt to your level, and include natural checks for understanding.
* **Rich Technical Formatting:** Full GitHub-Flavored Markdown (tables, task lists, blockquotes) and syntax-highlighted code blocks.

### 🧠 Mid-Conversation Multi-Model Switching
* Switch seamlessly between **Gemini 2.5 Flash** (fast concept mapping and responsive follow-ups) and **GPT-4.1 via Azure OpenAI** (rigorous code analysis and formal derivations) mid-session without losing conversation state.
* Automatic route-aware model optimization uses `gemini-2.5-flash-lite` and tuned thinking budgets for fast side-chat clarifications, background memory compaction, and quiz generation.

### 🗂️ Adaptive Session Memory & Cross-Session Learner Profile
* **Rolling Context Compaction:** Older messages and linked side conversations are summarized in `ConversationMemory`. Summaries can omit details.
* **Persistent Learner Profile:** Incrementally learns your academic level, studied subjects, preferred explanation style, mastered topics, and weak areas needing reinforcement across sessions.

### 📝 Unified Study Summaries
* Synthesizes main-thread lessons alongside every side-chat doubt into structured revision notes with a **Session Overview**, numbered topic breakdowns, **🔍 Side Chat Queries & Clarifications** subsections, and **Key Takeaways**.
* Viewable in an in-app modal or a dedicated summary page (`/summary/:sessionId`), backed by SHA-256 content-hash caching with one-click regeneration when new messages are added.

### 📄 Custom Vector-Typeset PDF Export
* Generates crisp, multi-page PDF study sheets directly in the browser using a custom Markdown-to-PDF layout engine (lazy-loaded on demand—no blurry HTML screenshots).
* Supports styled headings, GFM tables, fenced code blocks, inline code pills, clickable links, Unicode math symbol normalization, and color-coded callout boxes for **Side Chat Queries & Clarifications** and **Key Takeaways**.

### 🎯 Doubt-Targeted Revision Quizzes
* Generates interactive 5-question multiple-choice quizzes directly from your session memory and side-chat history.
* Prioritizes concepts you struggled with—badging questions built **From your doubts**—and provides instant option validation, score tracking, conceptual explanations, and one-click fresh quiz regeneration.

### 🖥️ Distraction-Free Split Workspace & Admin Controls
* **Resizable Three-Pane Layout:** Drag the divider between your main reading column and side thread (`react-resizable-panels`), collapse the chat history sidebar for deep focus, or study on the go with a responsive mobile drawer.
* **Persistent Session Archive:** Resume any past study session via shareable session URLs (`/chat/:sessionId`), or cleanly delete individual sessions and history (with full cascading cleanup of memories and summaries).
* **Authentication & Admin Dashboard:** Secure JWT authentication (`bcrypt` password hashing, protected routes) plus an admin dashboard (`/admin`) for platform usage metrics and user management.

---

## 🛠️ Tech Stack

### Frontend
| Technology | Purpose |
| :--- | :--- |
| **React 18 + Vite 6** | Component architecture, lazy-loaded route code splitting, and fast HMR build pipeline |
| **Tailwind CSS v4 + Typography** | Editorial workspace styling, responsive layout, and readable long-form prose |
| **React Router v7** | Client-side routing (`/`, `/chat/:sessionId`, `/summary/:sessionId`, `/admin`) |
| **react-resizable-panels** | Smooth collapsible & draggable split-pane workspace for main and side chats |
| **react-markdown + remark-gfm + rehype-highlight** | GitHub-Flavored Markdown rendering and `highlight.js` syntax highlighting |
| **jsPDF** | Custom client-side Markdown parser and vector-typeset PDF study sheet generator |
| **Framer Motion + Lucide / React Icons / MUI** | Micro-interactions, iconography, and accessible UI primitives |
| **Fetch SSE + Axios + Socket.io Client** | Real-time token streaming (`text/event-stream`), REST API calls, and realtime transport |

### Backend & AI Engine
| Technology | Purpose |
| :--- | :--- |
| **Node.js + Express.js** | REST API server, Server-Sent Events (SSE) streaming endpoints, and static production hosting |
| **Google GenAI SDK (`@google/genai`)** | **Gemini 2.5 Flash** & **Gemini 2.5 Flash-Lite** integration with thinking-budget controls |
| **OpenAI SDK (`openai`)** | **Azure OpenAI (GPT-4.1)** chat completions and streaming integration |
| **MongoDB + Mongoose 8** | Persistent storage for `User`, `Message`, `ConversationMemory`, `StudentProfile`, and `Summary` |
| **JSON Web Tokens (`jsonwebtoken`) + `bcryptjs`** | Stateless authentication, password hashing, and role-protected routes |
| **Socket.io** | Real-time WebSocket server connection layer |

---

## ⚙️ Under the Hood: Context & Token Engineering

StudyGenie is engineered to keep AI tutoring accurate over long study sessions while keeping latency and token usage low:

1. **Prefix-Cache-Friendly Prompt Assembly:** System prompts are ordered from most stable to most dynamic (*Static Tutor Persona → Cross-Session Learner Profile → Rolling Session Summary → Confusion Points & Side-Thread Digest*), maximizing LLM prompt-cache hits.
2. **Sliding-Window Compaction:** Once unsummarized messages cross a threshold, a background non-blocking job folds older main messages *plus* their paired side-chat Q&As into `ConversationMemory` and updates `StudentProfile` in a single `gemini-2.5-flash-lite` JSON call.
3. **Fuzzy Markdown Selection Matching:** Highlighted DOM text is mapped back to raw Markdown source spans (stripping formatting tokens while preserving character index maps) to extract a balanced window around the exact passage you selected.
4. **Content-Hash Summary Caching:** Session summaries hash every non-error main and side message (`SHA-256`) so revisiting summaries is instantaneous until new study activity occurs.

---

## 📂 Project Structure

```text
StudyGenie/
├── backend/
│   ├── controllers/
│   │   ├── azureOpenAIService.js   # Azure OpenAI (GPT-4.1) sync & streaming client
│   │   ├── chatController.js       # Main chat, side threads, SSE streaming, summaries & quizzes
│   │   ├── chatUtils.js            # Hashing & summary cache invalidation helpers
│   │   ├── contextBuilder.js       # Sliding-window memory compaction & prompt assembly
│   │   └── geminiService.js        # Google Gemini 2.5 Flash / Lite sync & streaming client
│   ├── middleware/
│   │   └── auth.js                 # JWT verification middleware
│   ├── models/
│   │   ├── conversationMemory.js   # Rolling session summary & tracked confusion points
│   │   ├── message.js              # Main & selection-linked side-thread message schema
│   │   ├── studentProfile.js       # Cross-session adaptive learner profile
│   │   ├── summary.js              # Content-hash cached study session summaries
│   │   └── user.js                 # User credentials & account metadata
│   ├── routes/
│   │   ├── admin.js                # Admin analytics & user management endpoints
│   │   ├── auth.js                 # Register, login & current-user endpoints
│   │   └── chat.js                 # Chat, side-thread, summary & quiz endpoints
│   ├── utils/
│   │   └── db.js                   # MongoDB connection setup
│   └── index.js                    # Express + HTTP/Socket.io server entry point
├── frontend/
│   ├── public/                     # Static assets & workspace preview screenshot
│   ├── src/
│   │   ├── components/             # MainChat, SideChat, QuizModal, ChatSummary, ModelSelector, etc.
│   │   ├── context/                # Auth, Chat & Theme React Context providers
│   │   ├── hooks/                  # Custom hooks (useAuth, useChat)
│   │   ├── pages/                  # LandingPage, Chat, SummaryPage, Login, Register, Admin
│   │   ├── utils/                  # SSE stream client, Axios API wrapper & custom jsPDF generator
│   │   └── App.jsx                 # Route definitions with lazy loading & protected routes
│   ├── package.json
│   └── vite.config.js
├── package.json                    # Root backend dependencies & production build scripts
└── README.md
```

---

## Local setup

### Prerequisites
* **Node.js** v22+ and **npm**
* **MongoDB** database URI (local instance or MongoDB Atlas)
* **Google Gemini API Key** (and optionally **Azure OpenAI** credentials if using GPT-4.1)

### 1. Clone the Repository
```bash
git clone https://github.com/ashokkumar272/StudyGenie.git
cd StudyGenie
```

### 2. Configure Environment Variables
Create a `.env` file in the **project root** directory:

```env
# Server & Database
PORT=5000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
MONGODB_URI=<your_mongodb_connection_string>
JWT_SECRET=<your_jwt_secret>

# Google Gemini (Default AI Tutor)
GEMINI_API_KEY=<your_gemini_api_key>
GEMINI_MAIN_MODEL=gemini-2.5-flash
GEMINI_LITE_MODEL=gemini-2.5-flash-lite

# Azure OpenAI (Optional — enables GPT-4.1 in the model switcher)
AZURE_OPENAI_ENDPOINT=<your_azure_openai_endpoint>
AZURE_OPENAI_API_KEY=<your_azure_openai_api_key>
AZURE_OPENAI_DEPLOYMENT=<your_deployment_name>
AZURE_OPENAI_MODEL=gpt-4.1
AZURE_OPENAI_API_VERSION=2024-12-01-preview
```

### 3. Install Dependencies & Start the Backend
From the **root** folder:
```bash
npm install
npm start
```
The API server will start on `http://localhost:5000`.

### 4. Install Dependencies & Start the Frontend
Open a second terminal and run:
```bash
cd frontend
npm install
npm run dev
```
Open **`http://localhost:5173`** in your browser to start studying! (Vite automatically proxies `/api` requests to `http://localhost:5000`.)

---

## 🔌 API Overview

### Authentication (`/api/auth`)
* `POST /api/auth/register` — Create a new student account and receive a JWT
* `POST /api/auth/login` — Authenticate and receive a JWT
* `GET /api/auth/user` — Fetch the currently authenticated user's profile

### Main Chat & Sessions (`/api/chat`)
* `POST /api/chat` — Send a main-chat message (supports JSON or `Accept: text/event-stream` SSE streaming)
* `GET /api/chat/sessions` — List all study sessions with previews and message counts
* `GET /api/chat/session/:sessionId` — Load messages for a specific study session
* `DELETE /api/chat/session/:sessionId` — Delete a session along with its side threads, memory, and summary
* `DELETE /api/chat/history` — Clear all conversations, summaries, memories, and learner profile data

### Contextual Side Threads (`/api/chat`)
* `POST /api/chat/side-thread` — Ask a question in a selection-anchored side thread (supports JSON & SSE streaming)
* `GET /api/chat/side-threads/:mainThreadId` — List main message IDs that have anchored side threads
* `GET /api/chat/side-thread-selections/:mainThreadId/:linkedToMessageId` — List all highlighted text tabs on a message
* `GET /api/chat/side-thread/:mainThreadId/:linkedToMessageId/:selectedTextHash?` — Fetch messages for a specific side thread
* `POST /api/chat/followup` — Submit an inline contextual follow-up linked to a specific message excerpt

### Study Summaries & Revision Quizzes (`/api/chat`)
* `GET /api/chat/summary/:sessionId` — Generate or retrieve a cached Markdown study summary (main + side threads)
* `DELETE /api/chat/summary/:sessionId` — Invalidate a cached summary to force fresh regeneration
* `POST /api/chat/quiz/:sessionId` — Generate a doubt-targeted multiple-choice revision quiz for a session

### Admin (`/api/admin`)
* `GET /api/admin/stats` — View platform-wide user and message statistics
* `GET /api/admin/users` — List registered users
* `DELETE /api/admin/users/:userId` — Remove a user and cascade-delete associated records
* `DELETE /api/admin/messages/:userId` — Clear all messages and study data for a specific user

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/your-feature`)
3. Commit your changes (`git commit -m "Add your feature"`)
4. Push to your branch (`git push origin feature/your-feature`)
5. Open a Pull Request

---

## 📄 License

Licensed under the **ISC License** — see [`package.json`](./package.json) for details.
