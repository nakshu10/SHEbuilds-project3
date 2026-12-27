# Taskflow — Task Management System

A full-stack task manager built for Milestone Project 3. It includes a responsive browser-based frontend and a REST API backed by MongoDB.

## Features

- Create, view, update, and delete tasks.
- Store task title, description, status, priority, and optional deadline in MongoDB.
- Filter by status and priority; search by title; sort by creation date or due date.
- Paginate task results with `page` and `limit`.
- View total, pending, in-progress, and completed task counts.
- Validate task input, IDs, filters, sorting, and pagination; return useful JSON errors.
- Responsive dashboard with summary cards, task completion controls, search, filters, and task editor.

## Technology

- Node.js and Express
- MongoDB and Mongoose
- HTML, CSS, and vanilla JavaScript
- dotenv and Nodemon

## Requirements

- Node.js 20.19 or later
- MongoDB running locally, or a MongoDB Atlas connection string

The local database used by default is `mongodb://127.0.0.1:27017/task_management`. The screenshot for this project shows MongoDB running on `localhost:27017`.

## Setup

1. Install dependencies:

   ```sh
   npm install
   ```

2. Create a `.env` file by copying `.env.example`, then set the MongoDB URI:

   ```env
   PORT=5000
   MONGODB_URI=mongodb://127.0.0.1:27017/task_management
   ```

   For MongoDB Atlas, replace the URI with your own connection string. Do not commit `.env`.

3. Start the development server:

   ```sh
   npm run dev
   ```

4. Open [http://localhost:5000](http://localhost:5000). The API health check is at [http://localhost:5000/api/health](http://localhost:5000/api/health).

Production start: `npm start`.

## API

All responses use JSON. Task fields are `title` (required), `description` (optional), `status` (`Pending`, `In Progress`, or `Completed`), `priority` (`Low`, `Medium`, or `High`), and `dueDate` (optional). Defaults are `Pending` and `Medium`; Mongoose manages `createdAt` and `updatedAt`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Check server and database availability |
| POST | `/api/tasks` | Create a task; returns `201` |
| GET | `/api/tasks` | List tasks |
| GET | `/api/tasks/:id` | Get a task by ID |
| PATCH | `/api/tasks/:id` | Update one or more task fields |
| DELETE | `/api/tasks/:id` | Delete a task |
| GET | `/api/tasks/stats` | Get task counts |

List query parameters can be combined:

| Parameter | Values / example |
| --- | --- |
| `status` | `Pending`, `In Progress`, `Completed` |
| `priority` | `Low`, `Medium`, `High` |
| `search` | Case-insensitive title search, e.g. `?search=assignment` |
| `sort` | `latest` (default), `oldest`, `dueDate` |
| `page` | Positive integer, default `1` |
| `limit` | `1`–`100`, default `10` |

Example:

```json
{
  "title": "Complete Node.js Assignment",
  "description": "Build a REST API using Express",
  "priority": "High",
  "status": "Pending",
  "dueDate": "2026-12-30"
}
```

Successful requests return a `message` and, where applicable, `data`. List responses also include `pagination`. Invalid input/IDs return `400`; missing tasks/routes return `404`; unexpected errors return `500`.

## Postman

Import [`postman/Task Management API.postman_collection.json`](postman/Task%20Management%20API.postman_collection.json) into Postman. The collection's `baseUrl` defaults to `http://localhost:5000`. Run **Create task** first to save its ID in the collection variable; use the other task-by-ID requests with that saved ID.

## Tests

Run `npm test` for the project test suite.

## Deployment and submission

The included [`render.yaml`](render.yaml) is a Render Blueprint for deploying the API and frontend together.

1. Push this project to a GitHub repository.
2. In Render, choose **New → Blueprint**, select that repository, and apply `render.yaml`.
3. In the new service's environment settings, set `MONGODB_URI` to your MongoDB Atlas connection string. Keep this secret out of Git and screenshots.
4. In Atlas, create a database user with a strong password and grant network access to the Render service. Prefer the host's supported outbound IP ranges; if using `0.0.0.0/0` for a beginner deployment, use a dedicated least-privilege database user and strong credentials.
5. Wait for the deployment to become healthy. The Render URL serves the frontend; append `/api/health` to check the API and database connection.

The actual live URL and public repository link depend on your GitHub/Render accounts and must be filled in after deployment. The milestone asks for 12 meaningful commits and Postman screenshots; build genuine commits as you work, and capture screenshots from your own successful API requests.

## Screenshots

<img width="1350" height="609" alt="image" src="https://github.com/user-attachments/assets/d14e0e3e-9370-4a8b-8586-202af20a0860" />
<img width="1366" height="605" alt="image" src="https://github.com/user-attachments/assets/c83a7c51-d806-442b-89aa-95f1e321f38e" />
<img width="880" height="205" alt="image" src="https://github.com/user-attachments/assets/8e760053-1820-4575-aaeb-0a4ace262cef" />
<img width="1272" height="651" alt="image" src="https://github.com/user-attachments/assets/640d716b-f204-4fcf-ae1c-012d8b69a969" />


## AI usage note

AI assistance was used to scaffold the project, implement the API and frontend, and prepare the documentation and Postman collection. Review the code and run the project so you can explain each part during your viva.
