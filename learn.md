# 🧠 The GreenBite Technical Deep-Dive

Welcome to the internal workings of GreenBite! This document is designed to teach you exactly how this project was built from start to finish. It breaks down the architecture, the technology stack, and how data flows through the system.

If you are asked about this project in an interview, this document contains everything you need to sound like a senior engineer.

---

## 1. 🏗️ High-Level Architecture

GreenBite is not a traditional monolith; it is a **distributed system** composed of three main layers that talk to each other over APIs:

1. **The Client (Frontend):** A React Single Page Application (SPA) running in the user's browser.
2. **The ML Microservice (Backend 1):** A Python Flask server that handles heavy machine learning tasks (YOLOv5 and OCR).
3. **The Notification Microservice (Backend 2):** A Node.js Express server that runs in the background to send automated emails.
4. **The Database & Auth:** Firebase, acting as the central source of truth for all state and user identities.

```mermaid
graph TD
    Client[React Frontend] <-->|Auth & DB Read/Write| Firebase[(Firebase Cloud)]
    Client -->|Uploads Image for ML| Flask[Python Flask Server]
    Flask -->|Returns Detected Food & Expiry Date| Client
    Express[Node.js Express Server] <-->|Checks DB for Expiring Items| Firebase
    Express -->|Sends Email Alerts| UserInbox[User's Email Inbox]
```

---

## 2. 🎨 The Frontend (React + Vite)

The frontend is built using **Vite** (a modern, lightning-fast build tool that replaces Create React App) and **React 18**.

### Key Technologies Used:
- **Routing (`react-router-dom`):** Manages navigation without reloading the page. It uses the `createBrowserRouter` API. We use a `<ProtectedRoute>` wrapper component to ensure users must be logged in via Firebase before accessing pages like the Dashboard.
- **Styling (`Tailwind CSS`):** A utility-first CSS framework. Instead of writing custom CSS files, we compose styles directly in the HTML/JSX (e.g., `className="flex items-center justify-center p-4"`).
- **Component Library (`shadcn/ui` + `Radix UI`):** Instead of building buttons, dialogs, and sidebars from scratch, the project uses Radix UI for accessible functionality and tailwind for styling. These components live in `src/components/ui/`.
- **State Management (Context API):** `UserContext.jsx` creates a global state for the authenticated user. This allows any component (like the Sidebar or the ItemPage) to access `user.email` or `user.uid` without having to pass props down through multiple layers (prop drilling).

### Important Frontend Patterns:
- **Hooks:** Heavy use of `useState` (for local component state, like form inputs) and `useEffect` (for side effects, like subscribing to Firebase database changes or starting the webcam).
- **Icons:** We use `lucide-react` for consistent, lightweight SVG icons.

---

## 3. 🧠 The Machine Learning Backend (Python + Flask)

Because machine learning models (like PyTorch/YOLO) are built in Python and are too heavy to run directly in the browser, GreenBite uses a separate Flask server (`src/app.py`).

### How the ML Works:
1. **YOLOv5 (Object Detection):** When a user points their camera at food, the React app sends the image frame to the Flask server's `/predict` endpoint.
   - The server converts the image to a format the model understands (tensors).
   - The YOLOv5 model (`best.pt` - a custom trained weights file) scans the image and identifies bounding boxes and labels (e.g., "Apple", "Confidence: 0.95").
2. **Tesseract OCR (Optical Character Recognition):** When a user uploads a photo of an expiry date, it hits the `/upload` endpoint.
   - The image is pre-processed using `OpenCV` (converted to grayscale, contrast boosted, and blurred to reduce noise). This makes the text much easier for the computer to read.
   - `pytesseract` extracts the raw text.
   - A Regular Expression (`re.search`) looks specifically for dates formatted after words like "EXP" or "Expiry".

---

## 4. ✉️ The Notification Backend (Node.js + Express)

To send emails automatically, we need a server that can safely hold our SMTP (email) passwords without exposing them to the user's browser. This is what `src/server/server.js` does.

### How it Works:
- **Express.js:** Sets up a simple API endpoint (`/api/send-expiry-notification`).
- **Nodemailer:** A Node module that connects to Gmail's SMTP servers.
- **The Flow:** 
  1. The React app (`ItemPage.jsx`) calculates if an item is expiring within 7 days.
  2. If it is, React sends a POST request with the user's email and item details to the Express server.
  3. The Express server uses Nodemailer to format a nice HTML email and sends it via the `SMTP_USER` and `SMTP_PASS` environment variables.

> **Note on Architecture:** Currently, the React app *tells* the Express server to send the email. In a fully scaled production app, you would instead set up a CRON job (a scheduled task) on the backend that checks Firebase every 24 hours and sends emails entirely independent of the frontend.

---

## 5. 🗄️ Database & Auth (Firebase)

Firebase acts as the backend-as-a-service (BaaS) for the application.

### Authentication:
- Managed via `firebase/auth`. It handles secure password hashing, session tokens, and login states. 
- The `authService.js` file abstracts these calls (e.g., `signInWithEmailAndPassword`).

### Realtime Database Structure:
GreenBite uses Firebase Realtime Database (a NoSQL JSON tree). The data is structured hierarchically.

Here is a simplified view of how your database looks:
```json
{
  "users": {
    "user_uid_123": {
      "profile": { "email": "user@example.com", "role": "user" },
      "foodItems": {
        "item_id_abc": {
          "name": "Milk",
          "quantity": 2,
          "expiryDate": "2024-05-20",
          "alertEnabled": true
        }
      },
      "preferences": {
        "notifications": true,
        "notificationTime": "09:00"
      }
    }
  },
  "ngos": {
    "ngo_uid_456": {
      "name": "Food Rescue Co",
      "approved": true
    }
  }
}
```
**Why this structure?** By nesting `foodItems` directly under the `user_uid`, we guarantee that a user can only fetch their own items. When `ItemPage.jsx` loads, it simply listens to `users/${userId}/foodItems`.

---

## 6. 🔄 A Complete Workflow: "Adding an Item via Camera"

To truly understand the app, let's trace a single action from start to finish:

1. **User Action:** The user clicks "Start Camera" on the `ItemPage.jsx`. React calls `navigator.mediaDevices.getUserMedia` to access the webcam.
2. **Capture:** The user clicks "Capture". React draws the video frame to an invisible HTML `<canvas>`, converts it to a Blob (binary data), and puts it in a `FormData` object.
3. **API Call:** React uses `axios` to POST the FormData to the Flask ML Server (`VITE_API_URL/predict`).
4. **ML Processing:** Flask receives the image, runs it through YOLOv5, and returns JSON: `{"predictions": [{"item": "Banana", "confidence": 0.88}]}`.
5. **State Update:** React receives the JSON, updates the component state (`setItemName("Banana")`), and the UI updates instantly to show the detected name.
6. **Save to DB:** The user clicks "Save". React takes the name, quantity, and expiry date, generates a unique ID, and calls Firebase's `set()` function to write it to `users/${userId}/foodItems/${newItemId}`.
7. **Realtime Sync:** Because `ItemPage.jsx` has a `onValue()` listener attached to that same database path, Firebase instantly pushes the new data back to React, and the food table updates automatically!

---

## 7. 🚀 Next Steps for Your Growth

You now know how the app works. If you want to take your skills to the next level with this codebase, try implementing these features:

1. **Move ML to the Cloud:** Instead of running Python locally, deploy the Flask app to Heroku or Render, and update the `VITE_API_URL` to point to the live server.
2. **Move Emails to Cloud Functions:** Instead of the Express server, write a Firebase Cloud Function that runs on a schedule to check expiry dates and send emails.
3. **Implement TypeScript:** Convert `.jsx` files to `.tsx` to add strict type checking, preventing bugs before you even run the code.
