# Plant Disease Detection Model

This directory contains the PyTorch model for plant disease detection used in the AgriSmart application.

## Model Information

- **Model File**: `plant_disease_model_1_latest.pt`
- **Model Size**: 201 MB
- **Framework**: PyTorch
- **Input Size**: 224x224 RGB images
- **Classes**: 39 disease categories

## Supported Disease Classes

The model can detect the following plant diseases and conditions:

### Apple Diseases
- Apple Scab
- Apple Black Rot
- Apple Cedar Apple Rust
- Apple Healthy

### Tomato Diseases
- Tomato Bacterial Spot
- Tomato Early Blight
- Tomato Late Blight
- Tomato Leaf Mold
- Tomato Septoria Leaf Spot
- Tomato Spider Mites Two-Spotted Spider Mite
- Tomato Target Spot
- Tomato Tomato Yellow Leaf Curl Virus
- Tomato Tomato Mosaic Virus
- Tomato Healthy

### Potato Diseases
- Potato Early Blight
- Potato Late Blight
- Potato Healthy

### Grape Diseases
- Grape Black Rot
- Grape Black Measles (Esca)
- Grape Leaf Blight
- Grape Healthy

### Other Crops
- Blueberry Healthy
- Cherry Marssonina Leaf Blotch (Powdery Mildew)
- Cherry Healthy
- Corn Cercospora Leaf Spot Gray Leaf Spot
- Corn Common Rust
- Corn Northern Leaf Blight
- Corn Healthy
- Orange Haunglongbing (Citrus Greening)
- Peach Bacterial Spot
- Peach Healthy
- Pepper bell Bacterial Spot
- Pepper bell Healthy
- Raspberry Healthy
- Soybean Healthy
- Squash Powdery Mildew
- Strawberry Leaf Scorch
- Strawberry Healthy

## Usage

The model is automatically loaded by the `disease_detector.py` service in the Gemini backend. It provides:

- Disease classification with confidence scores
- Treatment recommendations for detected diseases
- Prevention guidelines

## API Integration

The model is served through the `/disease/detect` endpoint in the Gemini backend. Send a POST request with an image file to get disease detection results.

Example:
```bash
curl -X POST -F "image=@plant_image.jpg" http://localhost:8080/disease/detect
```

## Model Architecture

The model uses a custom Convolutional Neural Network (CNN) architecture with:
- Multiple convolutional layers with batch normalization
- Max pooling layers for downsampling
- Fully connected layers for classification
- Dropout for regularization

## Performance

- Input preprocessing: Image resizing to 224x224, normalization
- Inference time: Typically < 1 second on modern hardware
- Accuracy: Varies by disease type and image quality

## Notes

- The model was trained on a diverse dataset of plant leaf images
- Best results are obtained with clear, well-lit images of individual leaves
- The model includes a "healthy" class for plants without visible diseases
- Confidence scores indicate the model's certainty in its prediction
