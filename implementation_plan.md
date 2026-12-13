# Restructure GreenBite to Monorepo Architecture

The current project has a mix of frontend (React/Vite) and backend (Express and Flask) code tangled inside a single `src/` directory and sharing a single `package.json`. This plan will reorganize the project into a standard, clean monorepo structure.

## Goal
Separate the project into distinct `frontend` and `backend` directories to improve maintainability, dependency management, and deployment.

## Proposed Changes

We will reorganize the `greenBite-main` directory into the following structure:

```text
greenBite-main/
├── frontend/                 # React SPA (Vite)
│   ├── src/                  # React components, pages, context
│   ├── public/               # Static assets
│   ├── package.json          # Frontend-only dependencies
│   ├── vite.config.js        # Vite config
│   └── ...                   # Tailwind, ESLint, index.html, .env
│
├── backend/
│   ├── api/                  # Node.js Express Server (Email Notifications)
│   │   ├── server.js         # Moved from src/server/
│   │   ├── package.json      # Express dependencies (nodemailer, cors, etc.)
│   │   └── .env              # Backend secrets
│   │
│   └── ml/                   # Python Flask Server (YOLOv5 + OCR)
│       ├── app.py            # Moved from src/app.py
│       ├── best.pt           # ML Model weights
│       ├── yolov5/           # YOLOv5 dependencies
│       └── requirements.txt  # Python dependencies (flask, torch, opencv, etc.)
│
├── .gitignore                # Root gitignore
└── README.md                 # Project documentation
```

### 1. Create Directory Structure
- Create `frontend/`, `backend/api/`, and `backend/ml/` directories.

### 2. Move Files
#### [MODIFY] Move Frontend Files
- Move all React source files, `index.html`, `vite.config.js`, `tailwind.config.js`, `public/`, and related config files to `frontend/`.

#### [MODIFY] Move Node.js Backend
- Move `src/server/server.js` to `backend/api/server.js`.
- Move the backend dependencies (`express`, `cors`, `nodemailer`, `dotenv`) from the main `package.json` into a new `backend/api/package.json`.

#### [MODIFY] Move Python Backend
- Move `src/app.py`, `src/best.pt`, and the `yolov5/` folder to `backend/ml/`.
- Create a `backend/ml/requirements.txt` containing `flask`, `flask-cors`, `torch`, `torchvision`, `opencv-python`, `numpy`, and `pytesseract`.

### 3. Environment Variables
- Ensure each sub-project (`frontend`, `backend/api`, `backend/ml`) has access to the environment variables it needs, either by copying the `.env` file or configuring them to read from a root `.env`. (For simplicity, we will copy the `.env` file into each directory).

## Open Questions
- Do you want to use a tool like `npm workspaces` or `yarn workspaces` at the root level to manage dependencies, or just keep them completely separate where you run `npm install` in each folder individually? (The plan assumes keeping them separate for maximum simplicity).

## User Review Required
> [!IMPORTANT]
> This is a major structural change. It involves moving almost every file in the project. Please ensure all your current work is committed to Git before we proceed, so you can easily revert if needed.

## Verification Plan
1. Start the React frontend from the `frontend/` directory and ensure it renders.
2. Start the Express server from `backend/api/` and ensure it runs without errors.
3. Start the Flask server from `backend/ml/` and ensure it runs without errors.
