import torch
import torch.nn as nn
import torchvision.transforms as transforms
from PIL import Image
import os
import numpy as np
import json
from typing import Dict, Any, Tuple
import logging

logger = logging.getLogger(__name__)

class PlantDiseaseDetector:
    def __init__(self, model_path: str):
        self.model_path = model_path
        self.model = None
        self.device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
        self.transform = self._get_transform()
        self.class_names = self._get_class_names()
        self.load_model()

    def _get_transform(self):
        """Get image transformation for model input"""
        return transforms.Compose([
            transforms.Resize((224, 224)),
            transforms.ToTensor(),
            transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])
        ])

    def _get_class_names(self):
        """Get disease class names - load from JSON file if available, otherwise use defaults"""
        classes_file = os.path.join(os.path.dirname(self.model_path), 'classes.json')

        try:
            if os.path.exists(classes_file):
                with open(classes_file, 'r') as f:
                    data = json.load(f)
                    classes = data.get('classes', [])
                    if len(classes) > 0:
                        logger.info(f"Loaded {len(classes)} class names from {classes_file}")
                        return classes
        except Exception as e:
            logger.warning(f"Failed to load classes from {classes_file}: {e}")

        # Fallback to hardcoded classes
        logger.info("Using hardcoded class names")
        return [
            'Apple Scab', 'Apple Black Rot', 'Apple Cedar Apple Rust', 'Apple Healthy',
            'Blueberry Healthy', 'Cherry Marssonina Leaf Blotch', 'Cherry Healthy',
            'Corn Cercospora Leaf Spot Gray Leaf Spot', 'Corn Common Rust', 'Corn Northern Leaf Blight', 'Corn Healthy',
            'Grape Black Rot', 'Grape Black Measles', 'Grape Leaf Blight', 'Grape Healthy',
            'Orange Haunglongbing Citrus greening', 'Peach Bacterial Spot', 'Peach Healthy',
            'Pepper bell Bacterial Spot', 'Pepper bell Healthy',
            'Potato Early Blight', 'Potato Late Blight', 'Potato Healthy',
            'Raspberry Healthy', 'Soybean Healthy', 'Squash Powdery Mildew',
            'Strawberry Leaf Scorch', 'Strawberry Healthy', 'Tomato Bacterial Spot',
            'Tomato Early Blight', 'Tomato Late Blight', 'Tomato Leaf Mold',
            'Tomato Septoria Leaf Spot', 'Tomato Spider Mites Two-Spotted Spider Mite',
            'Tomato Target Spot', 'Tomato Tomato Yellow Leaf Curl Virus',
            'Tomato Tomato Mosaic Virus', 'Tomato Healthy', 'Unknown Disease'
        ]

    def load_model(self):
        """Load the PyTorch model"""
        try:
            if os.path.exists(self.model_path):
                logger.info(f"Loading model from {self.model_path}")

                # Try different loading approaches
                # Try loading the model - it might be a state_dict
                checkpoint = torch.load(self.model_path, map_location=self.device, weights_only=False)

                if isinstance(checkpoint, dict):
                    # Check if it's a state_dict or a checkpoint with state_dict
                    if 'state_dict' in checkpoint:
                        # PyTorch Lightning or similar checkpoint format
                        state_dict = checkpoint['state_dict']
                        logger.info("Loading from checkpoint['state_dict']")
                    elif all(isinstance(k, str) and not k.startswith('__') for k in checkpoint.keys()):
                        # Looks like a direct state_dict
                        state_dict = checkpoint
                        logger.info(f"Loading direct state_dict with {len(state_dict)} keys")
                        # Debug: print first few keys
                        keys = list(state_dict.keys())[:10]
                        logger.info(f"First 10 state_dict keys: {keys}")
                    else:
                        # Try to find model in checkpoint
                        if 'model' in checkpoint:
                            self.model = checkpoint['model']
                            logger.info("Loaded complete model from checkpoint")
                        else:
                            raise ValueError("Unknown checkpoint format")

                    # If we have a state_dict, create architecture and load it
                    if 'state_dict' in locals():
                        # Try the custom CNN architecture first
                        self.model = self._create_simple_cnn(len(self.class_names))
                        try:
                            self.model.load_state_dict(state_dict)
                            logger.info("State dict loaded into custom CNN architecture")
                        except Exception as e:
                            logger.warning(f"Failed to load state_dict into custom CNN: {e}")
                            # Try with strict=False
                            try:
                                self.model.load_state_dict(state_dict, strict=False)
                                logger.warning("State dict loaded with strict=False - some layers may be missing")
                            except Exception as e2:
                                logger.error(f"Failed to load state_dict even with strict=False: {e2}")
                                raise RuntimeError("Could not load state_dict into any architecture")
                else:
                    # It's a complete model
                    self.model = checkpoint
                    logger.info("Loaded complete model object")

                # Move to device and set to eval mode (only if it's a complete model)
                if hasattr(self.model, 'to'):
                    self.model.to(self.device)
                if hasattr(self.model, 'eval'):
                    self.model.eval()
                logger.info(f"Model successfully loaded and ready for inference")

                # Test forward pass with dummy input
                dummy_input = torch.randn(1, 3, 224, 224).to(self.device)
                with torch.no_grad():
                    test_output = self.model(dummy_input)
                    logger.info(f"Model test forward pass successful. Output shape: {test_output.shape}")

            else:
                raise FileNotFoundError(f"Model file not found: {self.model_path}")
        except Exception as e:
            logger.error(f"Error loading model: {str(e)}")
            raise

    def _create_model_architecture(self):
        """Create model architecture - tries common architectures"""
        num_classes = len(self.class_names)

        # Try different common architectures
        architectures = [
            ('resnet50', lambda: self._create_resnet(50, num_classes)),
            ('resnet34', lambda: self._create_resnet(34, num_classes)),
            ('resnet18', lambda: self._create_resnet(18, num_classes)),
            ('efficientnet', lambda: self._create_efficientnet(num_classes)),
            ('vgg16', lambda: self._create_vgg(num_classes)),
        ]

        for arch_name, create_func in architectures:
            try:
                logger.info(f"Trying to create {arch_name} architecture")
                model = create_func()
                logger.info(f"Successfully created {arch_name} architecture")
                return model
            except Exception as e:
                logger.warning(f"Failed to create {arch_name}: {e}")
                continue

        # Fallback to a simple CNN
        logger.info("Using fallback CNN architecture")
        return self._create_simple_cnn(num_classes)

    def _create_resnet(self, layers, num_classes):
        """Create ResNet architecture"""
        if layers == 18:
            model = torch.hub.load('pytorch/vision:v0.10.0', 'resnet18', pretrained=False)
        elif layers == 34:
            model = torch.hub.load('pytorch/vision:v0.10.0', 'resnet34', pretrained=False)
        elif layers == 50:
            model = torch.hub.load('pytorch/vision:v0.10.0', 'resnet50', pretrained=False)
        else:
            raise ValueError(f"Unsupported ResNet layers: {layers}")

        model.fc = nn.Linear(model.fc.in_features, num_classes)
        return model

    def _create_resnet_18(self, num_classes):
        """Create ResNet-18 architecture"""
        return self._create_resnet(18, num_classes)

    def _create_resnet_34(self, num_classes):
        """Create ResNet-34 architecture"""
        return self._create_resnet(34, num_classes)

    def _create_efficientnet(self, num_classes):
        """Create EfficientNet architecture"""
        try:
            model = torch.hub.load('NVIDIA/DeepLearningExamples:torchhub', 'nvidia_efficientnet_b0', pretrained=False)
            model.classifier.fc = nn.Linear(model.classifier.fc.in_features, num_classes)
            return model
        except:
            # Fallback if NVIDIA hub is not available
            raise ImportError("EfficientNet not available")

    def _create_vgg(self, num_classes):
        """Create VGG architecture"""
        model = torch.hub.load('pytorch/vision:v0.10.0', 'vgg16', pretrained=False)
        model.classifier[6] = nn.Linear(4096, num_classes)
        return model

    def _create_simple_cnn(self, num_classes):
        """Create a CNN architecture exactly matching the actual model structure"""
        class PlantDiseaseCNN(nn.Module):
            def __init__(self, num_classes):
                super(PlantDiseaseCNN, self).__init__()

                # Exact architecture based on state_dict keys and error messages
                self.conv_layers = nn.Sequential(
                    # 0: Conv2d(3, 32, kernel_size=3, padding=1)
                    nn.Conv2d(3, 32, kernel_size=3, padding=1),
                    # 1: BatchNorm2d(32) - Missing in my architecture
                    nn.BatchNorm2d(32),
                    nn.ReLU(inplace=True),
                    # 3: Conv2d(32, 32, kernel_size=3, padding=1)
                    nn.Conv2d(32, 32, kernel_size=3, padding=1),
                    # 4: BatchNorm2d(32) - Missing in my architecture
                    nn.BatchNorm2d(32),
                    nn.ReLU(inplace=True),
                    nn.MaxPool2d(kernel_size=2, stride=2),
                    # 7: Conv2d(32, 64, kernel_size=3, padding=1)
                    nn.Conv2d(32, 64, kernel_size=3, padding=1),
                    # 8: BatchNorm2d(64) - Missing in my architecture
                    nn.BatchNorm2d(64),
                    nn.ReLU(inplace=True),
                    # 10: Conv2d(64, 64, kernel_size=3, padding=1)
                    nn.Conv2d(64, 64, kernel_size=3, padding=1),
                    # 11: BatchNorm2d(64) - Missing in my architecture
                    nn.BatchNorm2d(64),
                    nn.ReLU(inplace=True),
                    nn.MaxPool2d(kernel_size=2, stride=2),
                    # 14: Conv2d(64, 128, kernel_size=3, padding=1)
                    nn.Conv2d(64, 128, kernel_size=3, padding=1),
                    # 15: BatchNorm2d(128) - Missing in my architecture
                    nn.BatchNorm2d(128),
                    nn.ReLU(inplace=True),
                    # 17: Conv2d(128, 128, kernel_size=3, padding=1)
                    nn.Conv2d(128, 128, kernel_size=3, padding=1),
                    # 18: BatchNorm2d(128) - Missing in my architecture
                    nn.BatchNorm2d(128),
                    nn.ReLU(inplace=True),
                    nn.MaxPool2d(kernel_size=2, stride=2),
                    # 21: Conv2d(128, 256, kernel_size=3, padding=1)
                    nn.Conv2d(128, 256, kernel_size=3, padding=1),
                    # 22: BatchNorm2d(256) - Missing in my architecture
                    nn.BatchNorm2d(256),
                    nn.ReLU(inplace=True),
                    # 24: Conv2d(256, 256, kernel_size=3, padding=1)
                    nn.Conv2d(256, 256, kernel_size=3, padding=1),
                    # 25: BatchNorm2d(256) - Missing in my architecture
                    nn.BatchNorm2d(256),
                    nn.ReLU(inplace=True),
                    nn.MaxPool2d(kernel_size=2, stride=2),
                )

                # Output size calculation: 224 -> 112 -> 56 -> 28 -> 14, so 14*14*256 = 50176
                self.dense_layers = nn.Sequential(
                    nn.Flatten(),
                    # Dense layer 1: 50176 -> 1024
                    nn.Linear(50176, 1024),
                    nn.ReLU(inplace=True),
                    nn.Dropout(0.5),
                    # Dense layer 4: 1024 -> num_classes (39)
                    nn.Linear(1024, num_classes),
                )

            def forward(self, x):
                x = self.conv_layers(x)
                x = self.dense_layers(x)
                return x

        return PlantDiseaseCNN(num_classes)

    def preprocess_image(self, image_path: str) -> torch.Tensor:
        """Preprocess image for model inference"""
        try:
            image = Image.open(image_path).convert('RGB')
            return self.transform(image).unsqueeze(0).to(self.device)
        except Exception as e:
            logger.error(f"Error preprocessing image: {str(e)}")
            raise

    def predict(self, image_path: str) -> Dict[str, Any]:
        """Predict disease from image"""
        if self.model is None:
            raise ValueError("Model not loaded")

        try:
            # Preprocess image
            input_tensor = self.preprocess_image(image_path)

            # Make prediction
            with torch.no_grad():
                outputs = self.model(input_tensor)
                probabilities = torch.softmax(outputs, dim=1)
                confidence, predicted_class = torch.max(probabilities, 1)

            # Get results
            disease_name = self.class_names[predicted_class.item()]
            confidence_score = confidence.item() * 100

            # Determine if healthy
            is_healthy = 'healthy' in disease_name.lower()

            # Get treatment recommendations
            treatment = self._get_treatment_recommendations(disease_name)

            return {
                'disease_name': disease_name,
                'confidence': round(confidence_score, 2),
                'is_healthy': is_healthy,
                'treatment': treatment,
                'status': 'success'
            }

        except Exception as e:
            logger.error(f"Error during prediction: {str(e)}")
            return {
                'disease_name': 'Unknown',
                'confidence': 0.0,
                'is_healthy': False,
                'treatment': {
                    'description': 'Unable to analyze image. Please ensure the image shows a clear leaf.',
                    'cures': ['Try taking a clearer photo of the leaf', 'Ensure good lighting'],
                    'prevention': ['Consult with local agricultural experts']
                },
                'status': 'error',
                'error': str(e)
            }

    def _get_treatment_recommendations(self, disease_name: str) -> Dict[str, Any]:
        """Get treatment recommendations based on disease type"""
        treatments = {
            'Apple Scab': {
                'description': 'Fungal disease affecting apple leaves and fruit.',
                'cures': [
                    'Apply fungicide sprays during growing season',
                    'Remove and destroy infected leaves and fruit',
                    'Improve air circulation around trees'
                ],
                'prevention': [
                    'Plant resistant varieties',
                    'Avoid overhead watering',
                    'Apply dormant sprays in winter'
                ]
            },
            'Tomato Late Blight': {
                'description': 'Serious fungal disease that can destroy tomato crops quickly.',
                'cures': [
                    'Apply copper-based fungicides immediately',
                    'Remove all infected plant parts',
                    'Improve air circulation'
                ],
                'prevention': [
                    'Use disease-resistant varieties',
                    'Water at soil level, not on leaves',
                    'Rotate crops annually',
                    'Space plants for good air flow'
                ]
            },
            'Potato Late Blight': {
                'description': 'Devastating disease that caused the Irish Potato Famine.',
                'cures': [
                    'Apply fungicides immediately when symptoms appear',
                    'Remove infected plants and tubers',
                    'Destroy all plant debris'
                ],
                'prevention': [
                    'Use certified disease-free seed potatoes',
                    'Avoid overhead irrigation',
                    'Plant in well-drained soil',
                    'Crop rotation for at least 3 years'
                ]
            },
            'Grape Black Rot': {
                'description': 'Common fungal disease affecting grapevines.',
                'cures': [
                    'Apply fungicide sprays during growing season',
                    'Prune infected canes and clusters',
                    'Remove mummified fruit'
                ],
                'prevention': [
                    'Prune vines properly for air circulation',
                    'Apply dormant sprays in winter',
                    'Remove fallen leaves and fruit'
                ]
            }
        }

        # Default treatment for unknown diseases
        default_treatment = {
            'description': f'{disease_name} detected. Please consult local agricultural experts for specific treatment.',
            'cures': [
                'Apply appropriate fungicide or pesticide',
                'Remove infected plant parts',
                'Improve plant care practices'
            ],
            'prevention': [
                'Regular plant monitoring',
                'Proper watering and fertilization',
                'Good sanitation practices'
            ]
        }

        return treatments.get(disease_name, default_treatment)

# Global detector instance
detector = None

def get_detector() -> PlantDiseaseDetector:
    """Get or create disease detector instance"""
    global detector
    if detector is None:
        model_path = os.path.join(os.path.dirname(__file__), '..', 'disease_detection_model', 'plant_disease_model_1_latest.pt')
        detector = PlantDiseaseDetector(model_path)
    return detector
