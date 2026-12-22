# 🏏 Krikbuzz Live

A real-time cricket application built with **Next.js, Node.js, Express, MongoDB, Socket.IO, and Gemini AI**. It provides live score updates, AI commentary, fan chat, over predictions, leaderboard, and real-time WebSocket communication.

---

## ✨ Features

- 🏏 Live Scoreboard & Ball-by-Ball Updates
- ⚡ Real-time WebSocket Communication
- 🔐 JWT Authentication & Role-Based Access Control
- 🤖 AI Match Commentary using Gemini AI
- 💬 Live Fan Chat with Content Moderation
- 📊 Over Prediction System
- 🏆 Leaderboard
- ❓ AI-Powered Ask the Match
- 📱 Fully Responsive User Interface

---

## 🛠️ Tech Stack

### Frontend
- Next.js 15
- React 19
- TypeScript
- Tailwind CSS
- Socket.IO Client

### Backend
- Node.js
- Express.js
- Socket.IO
- MongoDB
- Mongoose
- JWT Authentication
- bcrypt

### AI
- Google Gemini AI

---

## 🚀 Local Setup

### 1. Install Dependencies

```bash
npm run install:all
```

### 2. Configure Environment Variables

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

### 3. Seed Demo Match

```bash
npm --prefix backend run seed:demo
```

### 4. (Optional) Seed Admin User

```bash
npm --prefix backend run seed:admin
```

### 5. Start the Application

```bash
npm run dev
```

Frontend: http://localhost:3000

Backend: http://localhost:5000

---

## 🔑 Environment Variables

### Backend (`backend/.env`)

```env
PORT=
MONGODB_URI=
JWT_SECRET=
CORS_ORIGIN=
GEMINI_API_KEY=
```

### Frontend (`frontend/.env.local`)

```env
NEXT_PUBLIC_API_URL=http://localhost:5000
```

---

## 📂 Project Structure

```text
krikbuzz-live-ai/
│
├── frontend/
│   ├── app/
│   ├── components/
│   ├── context/
│   ├── lib/
│   └── types/
│
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middlewares/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── scripts/
│   └── utils/
│
├── scripts/
├── package.json
└── README.md
```

---

## 🚀 Future Improvements

- Multi-match support
- Push notifications
- Match statistics & analytics
- Redis-based scaling
- Enhanced AI insights

---

## 👩‍💻 Author

**Trupti Mandloi**

B.Tech CSE (Data Science)

IPS Academy, Indore
