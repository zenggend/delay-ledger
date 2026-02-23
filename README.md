# Delay Ledger# Delay Ledger

Turning procrastination into measurable cognitive debt.

Delay Ledger is a behavioral feedback web application that transforms procrastination from a hidden habit into a visible, cumulative system.

Instead of motivating users with positivity, it exposes the cost of avoidance in real time — and then forces a micro-action to break the loop.

---

## Overview

Procrastination feels harmless because its cost is invisible.

Delay Ledger makes that cost measurable.

Each time the user chooses to procrastinate, the system:

- Tracks real elapsed time
- Increases a behavioral streak
- Accumulates “debt”
- Generates a contextual excuse (Light or Savage tone)
- Ranks the moment using a dynamic Shame Score

The worst moments of the day are displayed in the Hell of Shame leaderboard.

The user is then pushed into Action Mode, a 5–10 minute micro-sprint designed to interrupt the avoidance cycle.

---

## Core Features

- Real-time procrastination tracking (no artificial increments)
- Streak system (consecutive avoidance detection)
- Behavioral debt accumulation
- AI-generated excuses (Light / Savage tone)
- AI-generated micro-action steps
- Daily Hell of Shame leaderboard (top 5 ranked by Shame Score)
- Action Mode sprint timer (5–10 minutes)
- Persistent state via localStorage
- Fully local AI inference (no API keys, no cloud calls)

---

## How Shame Score Works

Each excuse is assigned a snapshot-based Shame Score calculated from:

- Current streak
- Accumulated debt
- Real time wasted
- Tone mode (Light vs Savage)
- Text intensity factor

The score is fixed at the moment of generation to preserve the psychological state snapshot.

This prevents leaderboard instability and reinforces behavioral accountability.

---

## Tech Stack

Frontend:
- HTML
- CSS
- Vanilla JavaScript

Backend:
- Node.js (Express)

AI:
- Local LLM via Ollama (e.g., llama3.2:3b)

State:
- Browser localStorage

---

## Why Local AI?

This project runs entirely offline.

- No API keys
- No rate limits
- No cloud dependency
- Full privacy
- Unlimited generation

Using a local LLM ensures consistent access and removes external service friction.

---

## Installation

### Requirements

- Node.js (18+ recommended)
- Ollama installed

### 1. Install Ollama and pull a model

ollama pull llama3.2:3b

### 2. Start the backend

cd server
npm install
npm run dev

Backend runs on:
http://localhost:8787

Health check:
http://localhost:8787/health

### 3. Start the frontend

Open index.html in your browser  
(or use VS Code Live Server).

---

## Project Structure

/
├── index.html
├── style.css
├── script.js
├── package-lock.json
├── .gitignore
├── README.md
├── screenshots/
│   ├── engine.png
│   ├── shame.png
│   └── action.png
└── server/
    ├── server.js
    ├── package.json
    ├── package-lock.json
    ├── .env.example
    └── node_modules/ (ignored in Git)

---

## Behavioral Design Philosophy

Delay Ledger is not a productivity app.

It is a behavioral feedback system.

Rather than encouraging users through motivation, it:

1. Makes avoidance visible.
2. Quantifies its accumulation.
3. Ranks destructive patterns.
4. Forces an immediate micro-intervention.

The goal is awareness through friction.

---

## Challenges

- Implementing real-time tracking instead of static increments
- Maintaining consistent state across refreshes
- Designing a stable snapshot-based scoring system
- Ensuring reliable AI response formatting
- Avoiding cloud API dependencies

---

## Accomplishments

- Built a complete behavioral loop instead of a basic task tracker
- Integrated local AI inference without external APIs
- Designed a dynamic scoring and ranking system
- Created a psychologically grounded feedback mechanism

---

## Future Improvements

- Long-term behavioral analytics
- Personalized escalation logic
- Data export / sharing
- Pattern visualization dashboard
- Adaptive AI based on historical usage

---

## License

This project was created for competition and educational purposes.
## Screenshots

### Engine
![Engine](screenshots/engine.png)

### Hell of Shame
![Hell of Shame](screenshots/shame.png)

### Action Mode
![Action Mode](screenshots/action.png)