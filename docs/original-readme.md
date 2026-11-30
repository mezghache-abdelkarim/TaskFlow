# 📋 Task Management Board

A full-featured Kanban-style project management board built with **React** and **Express**. Create boards, organize tasks with drag-and-drop columns and cards, assign team members, set priorities, track progress with checklists, and collaborate with comments - all in a polished, responsive interface.

## 🛠️ Technologies

![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-24-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?style=for-the-badge&logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![TypeORM](https://img.shields.io/badge/TypeORM-0.3-FE0803?style=for-the-badge&logo=typeorm&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![JWT](https://img.shields.io/badge/JWT-Auth-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white)
![Zustand](https://img.shields.io/badge/Zustand-5-433E38?style=for-the-badge&logoColor=white)
![dnd-kit](https://img.shields.io/badge/dnd--kit-6-FF6B6B?style=for-the-badge&logoColor=white)

---
![](screenshots/01.png)
![](screenshots/02.png)
![](screenshots/03.png)
---

## ✨ Features

### 📊 Kanban Board
- Drag-and-drop columns and cards (powered by @dnd-kit)
- Reorder columns horizontally
- Move cards within and across columns
- Visual drag overlay for smooth feedback
- Optimistic UI updates

### 🗂️ Board Management
- Create multiple boards with descriptions
- Board-level member management (Owner, Admin, Member, Viewer roles)
- Default columns and labels created automatically
- Board settings page

### 📝 Cards
- Title and rich description
- Priority levels (Low, Medium, High, Urgent) with color coding
- Due dates with overdue indicators
- Assignees from board members
- Color-coded labels
- Checklists with progress tracking
- Comments for collaboration
- Activity log per card

### 👥 Collaboration
- Invite members by email
- Role-based permissions (Owner → Admin → Member → Viewer)
- Activity feed showing all board actions
- Comments on cards
- Assignee management

### 🔐 Authentication
- JWT-based stateless authentication (HS256, 7-day expiry)
- User registration and login
- Protected routes
- Password requirements: minimum 8 characters, must include uppercase, lowercase, and a number
- Rate limiting: 10 login/register attempts per 15 minutes

### 🛡️ Security
- **Helmet** security headers (X-Content-Type-Options, X-Frame-Options, Strict-Transport-Security, etc.)
- **Rate limiting**: 100 requests per 15 minutes globally, 10 per 15 minutes for authentication endpoints
- **CORS**: restricted to localhost origins
- **Body size limit**: 10KB max request payload
- **JWT_SECRET**: required environment variable (app will not start without it)

### 🔒 Role Permissions

| Action                | Owner | Admin | Member | Viewer |
| --------------------- | ----- | ----- | ------ | ------ |
| View board            | ✅    | ✅    | ✅     | ✅     |
| Create/update cards   | ✅    | ✅    | ✅     | ❌     |
| Create/update columns | ✅    | ✅    | ❌     | ❌     |
| Delete columns        | ✅    | ✅    | ❌     | ❌     |
| Create/update labels  | ✅    | ✅    | ✅     | ❌     |
| Delete labels         | ✅    | ✅    | ❌     | ❌     |
| Manage members        | ✅    | ✅    | ❌     | ❌     |
| Delete board          | ✅    | ❌    | ❌     | ❌     |
| Edit/delete comments  | Own only | Own only | Own only | ❌  |

## 📋 Prerequisites

- **Docker** and **Docker Compose** installed on your machine
- Ports **3003**, **8012**, and **5440** available

## 🚀 Getting Started

### 1. Navigate to the project folder

```bash
cd task-management-board
```

### 2. Install dependencies

```bash
# Backend
cd backend && npm install && cd ..

# Frontend
cd frontend && npm install && cd ..
```

### 3. Build and start with Docker

```bash
docker compose build
docker compose up -d
```

This will:
- Start PostgreSQL 16 database
- Build and start the Express API (TypeScript compiled)
- Build the React frontend (Vite) and serve via Nginx
- Run database migrations and seed demo data automatically

### 4. Access the application

| Service    | URL                          |
| ---------- | ---------------------------- |
| Frontend   | http://localhost:3003        |
| API        | http://localhost:8012/api    |
| PostgreSQL | localhost:5440               |

### 5. Demo Accounts

| Email              | Password    | Role                    |
| ------------------ | ----------- | ----------------------- |
| john@example.com   | password123 | Board Owner             |
| jane@example.com   | password123 | Board Member            |

> **Note**: New user registrations require passwords with at least 8 characters, including uppercase, lowercase, and a number.

## 🏗️ Architecture

```
task-management-board/
├── docker-compose.yml
├── docker/
│   ├── api/
│   │   └── Dockerfile          # Node 24 Alpine, TypeScript build
│   └── frontend/
│       ├── Dockerfile          # Multi-stage: Vite build → Nginx
│       └── nginx.conf          # SPA routing + /api proxy
├── backend/
│   ├── src/
│   │   ├── index.ts            # Express app bootstrap + seed
│   │   ├── config/             # Database & environment config
│   │   ├── entities/           # 10 TypeORM entities
│   │   ├── middleware/         # Auth, validation, error handler
│   │   ├── routes/             # 6 route modules
│   │   ├── services/           # 8 service classes
│   │   └── seed/               # Demo data seeder
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── App.tsx             # Router setup
│   │   ├── api/                # REST API client
│   │   ├── store/              # Zustand stores (auth, board)
│   │   ├── components/
│   │   │   ├── board/          # Kanban components (Column, Card, CardModal, etc.)
│   │   │   └── ui/             # Reusable UI components
│   │   └── pages/              # Login, Register, Dashboard, BoardView, Settings
│   ├── package.json
│   └── vite.config.ts
├── README.md
└── LICENSE
```

### Design Patterns
- **Service Layer**: Business logic separated from route handlers
- **Repository Pattern**: TypeORM repositories for data access
- **Optimistic Updates**: Frontend updates UI immediately, syncs with API
- **Observer Pattern**: Zustand stores for reactive state management
- **Middleware Chain**: Auth, validation, and error handling middleware

### API Endpoints

| Method | Endpoint                                  | Description              |
| ------ | ----------------------------------------- | ------------------------ |
| POST   | `/api/auth/register`                      | Register user            |
| POST   | `/api/auth/login`                         | Login (returns JWT)      |
| GET    | `/api/auth/me`                            | Current user profile     |
| GET    | `/api/boards`                             | User's boards            |
| POST   | `/api/boards`                             | Create board             |
| GET    | `/api/boards/:id`                         | Full board with data     |
| PUT    | `/api/boards/:id`                         | Update board             |
| DELETE | `/api/boards/:id`                         | Delete board             |
| GET    | `/api/boards/:id/members`                 | List members             |
| POST   | `/api/boards/:id/members`                 | Add member               |
| PUT    | `/api/boards/:id/members/:userId`         | Update member role       |
| DELETE | `/api/boards/:id/members/:userId`         | Remove member            |
| GET    | `/api/boards/:id/activity`                | Board activity log       |
| GET    | `/api/boards/:id/labels`                  | Board labels             |
| POST   | `/api/boards/:id/labels`                  | Create label             |
| PUT    | `/api/boards/:id/labels/:labelId`         | Update label             |
| DELETE | `/api/boards/:id/labels/:labelId`         | Delete label             |
| POST   | `/api/boards/:id/columns`                 | Create column            |
| PUT    | `/api/columns/:id`                        | Update column            |
| DELETE | `/api/columns/:id`                        | Delete column            |
| PUT    | `/api/boards/:id/columns/reorder`         | Reorder columns          |
| POST   | `/api/columns/:id/cards`                  | Create card              |
| GET    | `/api/cards/:id`                          | Card detail              |
| PUT    | `/api/cards/:id`                          | Update card              |
| DELETE | `/api/cards/:id`                          | Delete card              |
| PUT    | `/api/cards/:id/move`                     | Move card                |
| PUT    | `/api/columns/:id/cards/reorder`          | Reorder cards            |
| POST   | `/api/cards/:id/assignees`                | Add assignee             |
| DELETE | `/api/cards/:id/assignees/:userId`        | Remove assignee          |
| POST   | `/api/cards/:id/labels`                   | Add label to card        |
| DELETE | `/api/cards/:id/labels/:labelId`          | Remove label from card   |
| GET    | `/api/cards/:id/activity`                 | Card activity log        |
| GET    | `/api/cards/:id/comments`                 | Card comments            |
| POST   | `/api/cards/:id/comments`                 | Add comment              |
| PUT    | `/api/comments/:id`                       | Update comment           |
| DELETE | `/api/comments/:id`                       | Delete comment           |
| POST   | `/api/cards/:id/checklists`               | Create checklist         |
| PUT    | `/api/checklists/:id`                     | Update checklist         |
| DELETE | `/api/checklists/:id`                     | Delete checklist         |
| POST   | `/api/checklists/:id/items`               | Add checklist item       |
| PUT    | `/api/checklist-items/:id`                | Update checklist item    |
| DELETE | `/api/checklist-items/:id`                | Delete checklist item    |

## 🐳 Docker Services

| Service  | Image              | Port | Description                    |
| -------- | ------------------ | ---- | ------------------------------ |
| db       | PostgreSQL 16      | 5440 | Database                       |
| api      | Node.js 24 Alpine  | 8012 | Express API                    |
| frontend | Nginx Alpine       | 3003 | React SPA + API reverse proxy  |

## 🛑 Stopping the Application

```bash
docker compose down
```

To remove all data:
```bash
docker compose down -v
```

## 📝 License

MIT License with Attribution Clause

Copyright (c) 2026

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

1. The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

2. **Attribution Clause for Commercial Use**: If this software, or any derivative work based on it, is used for commercial purposes, the following conditions must be met:
   - A visible link to [https://aaweb.tech](https://aaweb.tech) must be included in the product, website, or application (e.g., in the footer, about page, or credits section).
   - The link must be accompanied by the text: **"Built upon an original idea and codebase from [aaweb.tech](https://aaweb.tech)"** or similar attribution that clearly credits the original source.
   - This attribution is greatly appreciated and helps support the continued development of open-source projects.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
