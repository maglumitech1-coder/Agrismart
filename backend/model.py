from ultralytics import YOLO

# Use pretrained small YOLOv8 model (Ultralytics will download automatically)
model = YOLO("yolov8n.pt")

def predict_disease(image_path):
    results = model(image_path)

    if results and results[0].boxes:
        label_idx = int(results[0].boxes.cls[0])
        confidence = float(results[0].boxes.conf[0])
        disease_classes = ["Healthy", "Leaf Blight", "Bacterial Spot", "Rust", "Mosaic Virus", "Black Pod"]
        disease_name = disease_classes[label_idx] if label_idx < len(disease_classes) else "Unknown"
        severity = "Mild" if confidence > 0.8 else "Moderate/Severe"
        return {"disease": disease_name, "severity": severity, "confidence": round(confidence, 2)}

    return {"disease": "Healthy", "severity": "None", "confidence": 1.0}