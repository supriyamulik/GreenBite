import logging
import os
import re
import sys
from datetime import datetime

import cv2
import numpy as np
import pytesseract
import torch
from flask import Flask, jsonify, request
from flask_cors import CORS

try:
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:
    pass

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
logger = logging.getLogger("greenbite-ml")

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
YOLO_DIR = os.path.join(BASE_DIR, "yolov5")
if os.path.isdir(YOLO_DIR) and YOLO_DIR not in sys.path:
    sys.path.append(YOLO_DIR)

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})

# Configure Tesseract executable path
pytesseract.pytesseract.tesseract_cmd = os.getenv("TESSERACT_PATH", "tesseract")

# Load YOLOv5 model if weights and yolov5 code are available
model = None
names = {}
imgsz = 640
device = None
model_load_error = None

weights_path = os.path.join(BASE_DIR, "best.pt")
try:
    from models.common import DetectMultiBackend
    from utils.general import check_img_size, non_max_suppression, scale_boxes
    from utils.torch_utils import select_device

    if not os.path.isfile(weights_path):
        model_load_error = f"Model weights not found at {weights_path}"
        logger.warning(model_load_error)
    else:
        device_name = os.getenv("YOLO_DEVICE", "cpu")
        device = select_device(device_name)
        model = DetectMultiBackend(weights_path, device=device)
        names = model.names
        imgsz = check_img_size(640, s=model.stride)
        logger.info("YOLOv5 model loaded from %s on %s", weights_path, device_name)
except Exception as exc:  # pragma: no cover - depends on local ML setup
    model_load_error = str(exc)
    logger.warning("Could not initialize YOLOv5 model: %s", exc)


def detect_objects(image):
    """Perform object detection using the loaded YOLOv5 model."""
    if model is None:
        raise RuntimeError(model_load_error or "YOLOv5 model is not loaded")

    img = cv2.resize(image, (imgsz, imgsz))
    img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    img = torch.from_numpy(img).to(device).float() / 255.0
    img = img.permute(2, 0, 1).unsqueeze(0)

    with torch.no_grad():
        pred = model(img)
        pred = non_max_suppression(pred, 0.5, 0.45)

    detected_items = []
    for det in pred:
        if len(det):
            det[:, :4] = scale_boxes(img.shape[2:], det[:, :4], image.shape).round()
            for *_, conf, cls in det:
                class_name = names[int(cls)]
                detected_items.append(
                    {"item": class_name, "confidence": float(conf)}
                )

    return detected_items


def preprocess_image(image):
    """Enhance image contrast and threshold for better OCR accuracy."""
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    contrast = cv2.convertScaleAbs(gray, alpha=2, beta=0)
    binary = cv2.adaptiveThreshold(
        contrast,
        255,
        cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
        cv2.THRESH_BINARY,
        11,
        2,
    )
    return cv2.GaussianBlur(binary, (3, 3), 0)


def clean_text(text):
    """Normalize common OCR misinterpretations."""
    text = text.replace("*P", "EXP").replace("E:", "EXP").replace("ExP", "EXP")
    return re.sub(r"[^a-zA-Z0-9/:\-.\s,]", "", text)


MONTH_NAMES = (
    r"(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|"
    r"Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)"
)


def normalize_date_string(raw_date):
    """Parse numeric and month-name date strings and normalize to YYYY-MM-DD."""
    cleaned_numeric = raw_date.strip().replace(".", "/").replace("-", "/")
    for fmt in ("%d/%m/%Y", "%d/%m/%y", "%Y/%m/%d", "%m/%d/%Y", "%m/%Y", "%m/%y"):
        try:
            parsed = datetime.strptime(cleaned_numeric, fmt)
            return parsed.strftime("%Y-%m-%d")
        except ValueError:
            continue

    # Normalize month-name date strings (e.g. "DEC 20, 2026", "20-Dec-2026", "December 20 2026")
    cleaned_alpha = re.sub(r"(\d)(?:st|nd|rd|th)\b", r"\1", raw_date.strip(), flags=re.IGNORECASE)
    cleaned_alpha = re.sub(r"[/.,\-]+", " ", cleaned_alpha)
    cleaned_alpha = re.sub(r"\s+", " ", cleaned_alpha).strip()

    for fmt in (
        "%b %d %Y",
        "%B %d %Y",
        "%d %b %Y",
        "%d %B %Y",
        "%b %d %y",
        "%B %d %y",
        "%d %b %y",
        "%d %B %y",
        "%b %Y",
        "%B %Y",
    ):
        try:
            parsed = datetime.strptime(cleaned_alpha, fmt)
            return parsed.strftime("%Y-%m-%d")
        except ValueError:
            continue

    return raw_date.strip()


def _match_date_in_text(text):
    patterns = [
        rf"(?:EXP|Expiry|Best Before|Use By|BB)[\s:.]*(\d{{4}}[/-]\d{{1,2}}[/-]\d{{1,2}})",
        rf"(?:EXP|Expiry|Best Before|Use By|BB)[\s:.]*(\d{{1,2}}[/.-]\d{{1,2}}[/.-]\d{{2,4}})",
        rf"(?:EXP|Expiry|Best Before|Use By|BB)[\s:.]*({MONTH_NAMES}[\s.,/-]+\d{{1,2}}(?:st|nd|rd|th)?[\s.,/-]+\d{{2,4}})",
        rf"(?:EXP|Expiry|Best Before|Use By|BB)[\s:.]*(\d{{1,2}}(?:st|nd|rd|th)?[\s.,/-]+{MONTH_NAMES}[\s.,/-]+\d{{2,4}})",
        rf"(?:EXP|Expiry|Best Before|Use By|BB)[\s:.]*({MONTH_NAMES}[\s.,/-]+\d{{2,4}})",
        rf"(?:EXP|Expiry|Best Before|Use By|BB)[\s:.]*(\d{{1,2}}[/-]\d{{2,4}})",
        rf"\b({MONTH_NAMES}[\s.,/-]+\d{{1,2}}(?:st|nd|rd|th)?[\s.,/-]+\d{{2,4}})\b",
        rf"\b(\d{{1,2}}(?:st|nd|rd|th)?[\s.,/-]+{MONTH_NAMES}[\s.,/-]+\d{{2,4}})\b",
        r"(\d{4}[/-]\d{1,2}[/-]\d{1,2})",
        r"(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4})",
    ]

    for pattern in patterns:
        match = re.search(pattern, text, re.IGNORECASE)
        if match:
            return normalize_date_string(match.group(1))
    return None


def extract_expiry_date(image):
    """Extract and normalize an expiry date from an image using Tesseract OCR."""
    processed_image = preprocess_image(image)
    raw_text = pytesseract.image_to_string(processed_image, config=r"--oem 3 --psm 6")
    matched = _match_date_in_text(clean_text(raw_text))
    if matched:
        return matched

    # Fallback on grayscale image in case adaptive thresholding eroded thin/light fonts
    gray_image = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    fallback_text = pytesseract.image_to_string(gray_image, config=r"--oem 3 --psm 6")
    return _match_date_in_text(clean_text(fallback_text))


@app.route("/health", methods=["GET"])
def health():
    return jsonify(
        {
            "status": "ok",
            "modelLoaded": model is not None,
            "modelError": model_load_error,
        }
    ), 200


@app.route("/predict", methods=["POST"])
def predict():
    """Receive an image and return detected food items."""
    if model is None:
        return jsonify({"error": model_load_error or "ML model unavailable"}), 503

    if "image" not in request.files:
        return jsonify({"error": "No image uploaded"}), 400

    file = request.files["image"]
    file_bytes = np.frombuffer(file.read(), np.uint8)
    image = cv2.imdecode(file_bytes, cv2.IMREAD_COLOR)

    if image is None:
        return jsonify({"error": "Invalid image"}), 400

    try:
        detected_items = detect_objects(image)
        return jsonify({"predictions": detected_items})
    except Exception as exc:
        logger.exception("Prediction failed: %s", exc)
        return jsonify({"error": "Failed to run object detection"}), 500


@app.route("/upload", methods=["POST"])
def upload_image():
    """Receive an image and extract an expiry date via OCR."""
    if "file" not in request.files:
        return jsonify({"error": "No file uploaded"}), 400

    file = request.files["file"]
    if not file.filename:
        return jsonify({"error": "No selected file"}), 400

    try:
        file_bytes = np.frombuffer(file.read(), np.uint8)
        image = cv2.imdecode(file_bytes, cv2.IMREAD_COLOR)

        if image is None:
            return jsonify({"error": "Failed to decode image"}), 400

        expiry_date = extract_expiry_date(image)
        if expiry_date:
            return jsonify({"expiry_date": expiry_date})

        return jsonify({"error": "No expiry date found"}), 400
    except Exception as exc:
        logger.exception("OCR extraction failed: %s", exc)
        return jsonify({"error": "Internal server error"}), 500


if __name__ == "__main__":
    port = int(os.getenv("PORT", "5000"))
    debug = os.getenv("FLASK_DEBUG", "false").lower() == "true"
    app.run(host="0.0.0.0", port=port, debug=debug)
