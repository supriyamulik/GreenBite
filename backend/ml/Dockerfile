FROM python:3.10-slim
WORKDIR /app

# System dependencies for OpenCV and Tesseract OCR
RUN apt-get update && apt-get install -y --no-install-recommends \
    tesseract-ocr \
    libgl1 \
    libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY app.py ./

ENV ML_PORT=5000
ENV TESSERACT_PATH=tesseract
ENV FLASK_DEBUG=false

EXPOSE 5000
CMD ["python", "app.py"]
