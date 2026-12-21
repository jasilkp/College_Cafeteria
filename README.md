# CampusBite — Campus Cafeteria Pre-Order System

A cloud-ready full-stack web application that lets campus students **pre-order meals**, track live order status, and pick up food using a **one-time digital token**. Admins manage daily stock, menu items (with photos), order preparation, pickup verification, and cancellations.

---

## Tech Stack

| Layer            | Technology                                |
|------------------|-------------------------------------------|
| Backend          | Java 17, Spring Boot 3.2.5                |
| Security         | Spring Security + JWT (jjwt 0.12.5)       |
| Persistence      | Spring Data JPA + Hibernate               |
| Database         | PostgreSQL (Neon / Docker) or H2 (local)  |
| Validation       | Jakarta Bean Validation                   |
| API Docs         | SpringDoc OpenAPI (Swagger UI)            |
| Frontend         | React 18 + Vite 6                         |
| Containerization | Docker & Docker Compose                   |

---

## Local Setup

### 1. Start the Backend

**Option A — Neon PostgreSQL (recommended for cloud DB):**
```powershell
cd cafeteria-preorder
powershell -ExecutionPolicy Bypass -File .\run-with-neon.ps1
```

**Option B — Local H2 (no Docker required):**
```powershell
cd cafeteria-preorder
$bytes = New-Object byte[] 32
[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$env:JWT_SECRET = [Convert]::ToBase64String($bytes)

java -jar .\target\cafeteria-preorder-1.0.0.jar
```

**Option C — Docker Compose (PostgreSQL + Backend + Frontend):**
Set `POSTGRES_PASSWORD` and `JWT_SECRET` in your shell, then:
```bash
docker compose up --build -d
```

The backend runs at **http://localhost:8080** (Swagger UI: **http://localhost:8080/swagger-ui.html**).

### 2. Start the Frontend

```powershell
cd cafeteria-preorder\frontend
npm.cmd install
npm.cmd run dev
```

Open **http://localhost:5173** (copy `frontend/.env.example` to `frontend/.env` to override `VITE_API_URL`).

### 3. Rebuild the Backend (after Java edits)

```powershell
cd cafeteria-preorder
..\.tools\apache-maven-3.10.3\bin\mvn.cmd clean package -DskipTests
```

---

## Default Seed Data

- **Admin login (local / non-`prod` profiles):** Username `admin`, Password `1234` (backed by `admin@campus.edu`).
  In the `prod` profile, `AdminBootstrapConfig` requires explicit `CAMPUSBITE_ADMIN_EMAIL` and `CAMPUSBITE_ADMIN_PASSWORD` environment variables.
- **5 Default Daily Dishes:** `Appam`, `Chicken Curry`, `Veg Curry`, `Porotta`, and `Idli` (seeded with starting stock `0` when today's menu is empty so the admin sets daily stock each morning). Deleted dishes stay deleted on restart.

---

## Deployment Guide (Render + Neon)

This repo includes a ready-to-use [render.yaml](render.yaml) Blueprint that deploys **both** the Spring Boot backend (Docker Web Service) and the React/Vite frontend (Static Site) on **Render**, connected to your existing **Neon** PostgreSQL database.

1. **Push your code to GitHub** (ensure `.env.local` and `data/` remain gitignored — they already are in `.gitignore`).
2. **Create the Blueprint on Render:**
   - Go to Render Dashboard → **New** → **Blueprint** → select your GitHub repository.
   - Render detects `render.yaml` and creates two services: **`campusbite-api`** and **`campusbite-web`**.
3. **Fill in the environment variables when prompted:**
   - For **`campusbite-api`**:
     - `DB_URL` → `jdbc:postgresql://<neon-host>:5432/<db>?sslmode=require`
     - `DB_USERNAME` → your Neon DB username
     - `DB_PASSWORD` → your Neon DB password
     - `JWT_SECRET` → a Base64-encoded random 32-byte secret
     - `CORS_ALLOWED_ORIGINS` → your `campusbite-web` URL (e.g. `https://campusbite-web.onrender.com`)
     - `CAMPUSBITE_ADMIN_EMAIL` → e.g. `admin@campus.edu`
     - `CAMPUSBITE_ADMIN_PASSWORD` → choose a strong admin password
   - For **`campusbite-web`**:
     - `VITE_API_URL` → your `campusbite-api` URL (e.g. `https://campusbite-api.onrender.com`)
4. **Trigger a redeploy** on `campusbite-web` after `campusbite-api` is live so the Vite bundle picks up the exact backend URL, and verify `CORS_ALLOWED_ORIGINS` on `campusbite-api` matches the exact `campusbite-web` origin.

> **Note:** On Render's free tier, `campusbite-api` sleeps after 15 minutes of inactivity and wakes up in ~30–50 seconds on the first request. Your Neon database remains active independently.

---

## API Endpoints

### Authentication
| Method | Endpoint             | Access | Description             |
|--------|----------------------|--------|-------------------------|
| POST   | `/api/auth/register` | Public | Register a student      |
| POST   | `/api/auth/login`    | Public | Login & receive JWT     |

### Menu
| Method | Endpoint         | Access | Description                    |
|--------|------------------|--------|--------------------------------|
| GET    | `/api/menu`      | Public | Get menu + remaining stock     |
| POST   | `/api/menu`      | Admin  | Add a menu item (with photo)   |
| PUT    | `/api/menu/{id}` | Admin  | Update item / toggle available |
| DELETE | `/api/menu/{id}` | Admin  | Delete or archive a menu item  |

### Orders
| Method | Endpoint                           | Access       | Description                       |
|--------|------------------------------------|--------------|-----------------------------------|
| POST   | `/api/orders`                      | Authenticated| Place order (locked stock check)  |
| GET    | `/api/orders`                      | Authenticated| Get current user's orders         |
| GET    | `/api/orders/admin`                | Admin        | Get all orders                    |
| GET    | `/api/orders/{id}`                 | Owner/Admin  | Get order by ID                   |
| GET    | `/api/orders/token/{token}`        | Admin        | Look up order by pickup token     |
| POST   | `/api/orders/token/{token}/pickup` | Admin        | Redeem one-time token (`READY`)   |
| PATCH  | `/api/orders/{id}/status`          | Admin        | Advance order status              |
| DELETE | `/api/orders/{id}`                 | Owner/Admin  | Cancel order & restore stock      |

### Inventory
| Method | Endpoint         | Access        | Description             |
|--------|------------------|---------------|-------------------------|
| GET    | `/api/inventory` | Authenticated | Get inventory by date   |
| PUT    | `/api/inventory` | Admin         | Update daily stock      |

---

## Order Lifecycle

```
PLACED → CONFIRMED → PREPARING → READY → PICKED_UP (token redeemed)
                                       ↘ CANCELLED (stock restored)
```

---

## Project Structure

```
cafeteria-preorder/
├── src/main/java/com/campus/cafeteria/
│   ├── CafeteriaApplication.java
│   ├── config/          # AdminBootstrapConfig, DefaultMenuBootstrapConfig, DemoDataConfig, SecurityConfig, CorsConfig
│   ├── controller/      # AuthController, MenuController, OrderController, InventoryController
│   ├── dto/             # Request/Response DTOs
│   ├── exception/       # GlobalExceptionHandler + custom exceptions
│   ├── model/           # User, MenuItem, Order, OrderItem, Inventory + enums/
│   ├── repository/      # Spring Data JPA repositories
│   ├── security/        # JwtService, JwtAuthenticationFilter
│   └── service/         # AuthService, MenuService, OrderService, InventoryService
├── src/main/resources/
│   ├── application.yml
│   └── application-local-h2.yml
├── frontend/
│   ├── public/images/   # Dish photos + credits.txt
│   ├── src/             # main.jsx + modular CSS files
│   ├── vercel.json
│   └── package.json
├── Dockerfile
├── docker-compose.yml
├── render.yaml
├── .env.example
├── run-with-neon.ps1
└── pom.xml
```

---

## License

Developed as an academic case study project.
