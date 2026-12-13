# 🍃 GreenBite — Digital Food Waste Manager

**GreenBite** is a full-stack web application that helps individuals and communities reduce food waste through smart inventory tracking, expiry alerts, AI-powered food detection, OCR expiry-date extraction, recipe suggestions, and NGO donation matching.

---

## ✨ Features

| Feature | Description |
|---------|-------------|
| 📦 **Food Inventory** | Add, edit, and track food items with quantities and expiry dates |
| ⏰ **Expiry Alerts** | Scheduled email notifications for items nearing expiration |
| 📸 **AI Food Detection** | Camera-based food recognition using YOLOv5 object detection |
| 🔍 **OCR Expiry Scanning** | Extract expiry dates from product photos using Tesseract OCR |
| 🍳 **Recipe Generator** | Get recipe suggestions from Spoonacular based on your inventory |
| 🤝 **NGO Donations** | Donate surplus food to approved NGOs with admin approval workflow |
| 💰 **Crowdfunding** | Community campaigns persisted in Firebase Realtime Database |
| 🏆 **Achievements** | Progress tracking and badges for waste reduction |
| 👥 **Role-Based Access** | Role-guarded routes for Users, NGOs, and Admins |
| 📊 **Analytics Dashboard** | Visual charts showing inventory status and expiry alerts |

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 18, Vite, Tailwind CSS, Radix UI / shadcn/ui, Recharts |
| **Backend (Email API)** | Node.js, Express, Nodemailer (`port 5001`) |
| **Backend (ML & OCR)** | Python, Flask, YOLOv5, OpenCV, Tesseract OCR (`port 5000`) |
| **Database & Auth** | Firebase Realtime Database & Firebase Authentication |
| **External APIs** | Spoonacular Recipes API |

---

## 📁 Project Structure

```text
greenBite_update14march/
├── frontend/                   # React + Vite SPA
│   ├── public/
│   │   └── icon.png
│   ├── src/
│   │   ├── components/         # UI components, sidebar, and ItemPage modules
│   │   ├── constants/          # Role constants
│   │   ├── hooks/              # Custom React hooks
│   │   ├── lib/                # Shared utilities (dateUtils, cn)
│   │   ├── pages/              # Route pages
│   │   ├── config.js           # Frontend environment configuration
│   │   ├── firebaseConfig.js   # Firebase initialization
│   │   ├── authService.js      # Auth helpers
│   │   ├── UserContext.jsx     # Auth + role context provider
│   │   ├── ProtectedRoute.jsx  # Role-aware route guard
│   │   └── App.jsx             # Router setup
│   ├── tests/                  # Unit tests (node --test)
│   ├── .env.example
│   └── package.json
├── backend/
│   ├── api/                    # Node.js Express Email API (port 5001)
│   │   ├── server.js
│   │   ├── package.json
│   │   └── .env.example
│   └── ml/                     # Python Flask ML + OCR Server (port 5000)
│       ├── app.py
│       ├── requirements.txt
│       └── .env.example
├── .env.example
└── .gitignore
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** v18+
- **Python** 3.10+ (for ML backend)
- **Tesseract OCR** installed ([instructions](https://github.com/tesseract-ocr/tesseract))
- A **Firebase** project with Realtime Database and Authentication enabled

### 1. Configure Environment Variables

Copy the `.env.example` templates in each service directory:

```bash
cp frontend/.env.example frontend/.env
cp backend/api/.env.example backend/api/.env
cp backend/ml/.env.example backend/ml/.env
```

- `frontend/.env`: Firebase `VITE_FIREBASE_*` keys, `VITE_SPOONACULAR_API_KEY`, `VITE_API_URL=http://localhost:5001`, and `VITE_ML_API_URL=http://localhost:5000`.
- `backend/api/.env`: `PORT=5001`, `CORS_ORIGIN`, `SMTP_USER`, and `SMTP_PASS`.
- `backend/ml/.env`: `PORT=5000`, `TESSERACT_PATH`, and `FLASK_DEBUG`.

### 2. Run the Frontend

```bash
cd frontend
npm install
npm run dev
```

Available at `http://localhost:5173`.

### 3. Run the Email API Server

```bash
cd backend/api
npm install
npm start
```

Runs on `http://localhost:5001`.

### 4. Run the ML & OCR Server (Optional)

```bash
cd backend/ml
pip install -r requirements.txt
python app.py
```

Runs on `http://localhost:5000`. Place your trained YOLOv5 weights at `backend/ml/best.pt` (ignored by git).

---

## 👥 User Roles & Admin Setup

| Role | Access |
|------|--------|
| **User** | Inventory management, dashboard, recipe generator, donations, crowdfunding, achievements |
| **NGO** | NGO dashboard for reviewing and accepting food donation requests |
| **Admin** | Approve or remove NGOs (`AdminDashboard`) |

To grant a Firebase user Admin access, create an entry in Firebase Realtime Database at either `admins/<uid>: true` or `users/<uid>/role: "admin"`.

---

## 🧪 Lint, Test & Build

```bash
cd frontend
npm run lint
npm test
npm run build
```

---

## 📄 License

This project is available under the [MIT License](LICENSE).
