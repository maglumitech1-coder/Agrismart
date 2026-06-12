from flask import Flask, request, jsonify
from model import predict_disease
import os

app = Flask(__name__)
UPLOAD_FOLDER = "uploads"
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

@app.route("/predict", methods=["POST"])
def predict():
    if 'file' not in request.files:
        return jsonify({"error": "No file uploaded"}), 400

    file = request.files['file']
    crop_type = request.form.get("crop_type", "Unknown")

    file_path = os.path.join(UPLOAD_FOLDER, file.filename)
    file.save(file_path)

    # Run AI prediction
    result = predict_disease(file_path)
    result["crop"] = crop_type

    return jsonify(result)

if __name__ == "__main__":
    app.run(debug=True)