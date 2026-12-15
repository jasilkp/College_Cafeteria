# ☕ Campus Cafeteria Pre-Order System

A cloud-based backend system that allows campus students to **pre-order meals** from the cafeteria, skip the queue, and pick up their food using a **digital token**. Admins manage the menu, inventory, and order lifecycle.

---

## 🛠 Tech Stack

| Layer          | Technology                              |
|----------------|------------------------------------------|
| Language       | Java 17                                 |
| Framework      | Spring Boot 3.x                         |
| Security       | Spring Security + JWT (jjwt)            |
| Persistence    | Spring Data JPA + Hibernate             |
| Database       | PostgreSQL                              |
| Validation     | Jakarta Bean Validation                 |
| Documentation  | SpringDoc OpenAPI (Swagger UI)          |
| Build Tool     | Maven                                   |
| Containerization | Docker & Docker Compose               |
| Utilities      | Lombok                                  |

---

## 📋 Prerequisites

- **Java 17** (JDK)
- **Apache Maven 3.8+**
- **Docker & Docker Compose** (for PostgreSQL)
- **Git**

---

## 🚀 How to Run Locally

### 1. Clone the repository

```bash
git clone <repository-url>
cd cafeteria-preorder
```

### 2. Start PostgreSQL with Docker Compose

```bash
docker-compose up -d
```

Before starting Compose, set unique `POSTGRES_PASSWORD` and `JWT_SECRET` environment variables in your shell. Do not commit either value.

### 3. Build and run the application

```bash
# Build the project
mvn clean install

# Run the application
mvn spring-boot:run
```

The application starts on **http://localhost:8080**.

### 5. Run the frontend

```bash
cd frontend
npm install
npm run dev
```

The web client starts on **http://localhost:5173** and uses the API at
`http://localhost:8080` by default. Copy `frontend/.env.example` to
`frontend/.env` to point it at another backend.

### 6. Access Swagger UI

Open your browser and navigate to:

```
http://localhost:8080/swagger-ui.html
```

---

## Admin setup

The application has no built-in admin password. On a fresh local H2 database, set `CAMPUSBITE_ADMIN_EMAIL` and `CAMPUSBITE_ADMIN_PASSWORD` before startup to create the first admin account. Also set a private `JWT_SECRET` (at least 32 random bytes, Base64 encoded). Students can register from the student sign-up page.

---

## 📡 API Endpoints

### Authentication

| Method | Endpoint             | Description          | Access  |
|--------|----------------------|----------------------|---------|
| POST   | `/api/auth/register` | Register a new user  | Public  |
| POST   | `/api/auth/login`    | Login & get JWT      | Public  |

### Menu

| Method | Endpoint         | Description              | Access  |
|--------|------------------|--------------------------|---------|
| GET    | `/api/menu`      | Get menu (by date)       | Public  |
| POST   | `/api/menu`      | Add a menu item          | Admin   |
| PUT    | `/api/menu/{id}` | Update a menu item       | Admin   |
| DELETE | `/api/menu/{id}` | Delete a menu item       | Admin   |

### Orders

| Method | Endpoint                    | Description              | Access       |
|--------|-----------------------------|--------------------------|--------------|
| POST   | `/api/orders`               | Place a new order        | Authenticated |
| GET    | `/api/orders`               | Get current user's orders| Authenticated |
| GET    | `/api/orders/admin`         | Get all orders           | Admin         |
| GET    | `/api/orders/{id}`          | Get order by ID          | Authenticated |
| GET    | `/api/orders/token/{token}` | Get order by token       | Authenticated |
| PATCH  | `/api/orders/{id}/status`   | Update order status      | Admin        |
| DELETE | `/api/orders/{id}`          | Cancel an order          | Owner/Admin  |

### Inventory

| Method | Endpoint          | Description              | Access  |
|--------|-------------------|--------------------------|---------|
| GET    | `/api/inventory`  | Get inventory (by date)  | Authenticated |
| PUT    | `/api/inventory`  | Update inventory         | Admin   |

---

## 📁 Project Structure

```
cafeteria-preorder/
├── src/main/java/com/campus/cafeteria/
│   ├── CafeteriaPreorderApplication.java   # Main Spring Boot entry point
│   ├── config/                             # Security, CORS, JWT configuration
│   │   ├── CorsConfig.java
│   │   ├── SecurityConfig.java
│   │   └── JwtAuthenticationFilter.java
│   ├── controller/                         # REST API controllers
│   │   ├── AuthController.java
│   │   ├── MenuController.java
│   │   ├── OrderController.java
│   │   └── InventoryController.java
│   ├── dto/                                # Request/Response DTOs
│   │   ├── RegisterRequest.java
│   │   ├── LoginRequest.java
│   │   ├── AuthResponse.java
│   │   ├── MenuItemRequest.java
│   │   ├── MenuItemResponse.java
│   │   ├── OrderRequest.java
│   │   ├── OrderResponse.java
│   │   ├── InventoryRequest.java
│   │   └── InventoryResponse.java
│   ├── model/                              # JPA entity classes
│   │   ├── User.java
│   │   ├── MenuItem.java
│   │   ├── Order.java
│   │   ├── OrderItem.java
│   │   ├── Inventory.java
│   │   ├── Role.java
│   │   ├── OrderStatus.java
│   │   └── Category.java
│   ├── repository/                         # Spring Data JPA repositories
│   │   ├── UserRepository.java
│   │   ├── MenuItemRepository.java
│   │   ├── OrderRepository.java
│   │   ├── OrderItemRepository.java
│   │   └── InventoryRepository.java
│   ├── service/                            # Business logic services
│   │   ├── AuthService.java
│   │   ├── MenuService.java
│   │   ├── OrderService.java
│   │   └── InventoryService.java
│   └── exception/                          # Global exception handling
│       └── GlobalExceptionHandler.java
├── src/main/resources/
│   ├── application.properties              # App configuration
│   └── data.sql                            # Seed data
├── docker-compose.yml                      # PostgreSQL container
├── pom.xml                                 # Maven build config
├── .gitignore
└── README.md
```

---

## 📦 Order Workflow

```
PLACED → CONFIRMED → PREPARING → READY → PICKED_UP
                                       ↘ CANCELLED
```

1. **Student** browses the menu and places an order
2. System generates a **digital token** for pickup
3. **Admin** confirms and updates order status through the workflow
4. **Student** picks up the order using the digital token
5. Orders can be cancelled by the student (if not yet confirmed) or by an admin

---

## 📄 License

Administrators can use the Admin dashboard after signing in with an `ADMIN`
account to add menu items, update stock, and advance order statuses.

This project is developed as a case study for academic purposes.
