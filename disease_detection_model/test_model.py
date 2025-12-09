#!/usr/bin/env python3
"""
Test script for the plant disease detection model.
This script verifies that the model can be loaded and performs basic inference.
"""

import sys
import os
import torch
import json
from PIL import Image
import numpy as np

# Add the gemini-backend directory to Python path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'gemini-backend'))

from disease_detector import PlantDiseaseDetector

def test_model_loading():
    """Test if the model can be loaded successfully"""
    print("🔍 Testing model loading...")

    model_path = os.path.join(os.path.dirname(__file__), 'plant_disease_model_1_latest.pt')

    if not os.path.exists(model_path):
        print(f"❌ Model file not found: {model_path}")
        return False

    try:
        detector = PlantDiseaseDetector(model_path)
        print("✅ Model loaded successfully")
        print(f"   - Classes: {len(detector.class_names)}")
        print(f"   - Device: {detector.device}")
        return True
    except Exception as e:
        print(f"❌ Failed to load model: {e}")
        return False

def test_class_labels():
    """Test if class labels are loaded correctly"""
    print("\n🔍 Testing class labels...")

    classes_file = os.path.join(os.path.dirname(__file__), 'classes.json')

    try:
        with open(classes_file, 'r') as f:
            data = json.load(f)

        classes = data.get('classes', [])
        metadata = data.get('metadata', {})

        print("✅ Class labels loaded successfully")
        print(f"   - Classes: {len(classes)}")
        print(f"   - Model version: {metadata.get('version', 'unknown')}")
        print(f"   - Input size: {metadata.get('input_size', 'unknown')}")

        # Show first few classes
        print("   - Sample classes:")
        for i, cls in enumerate(classes[:5]):
            print(f"     {i+1}. {cls}")
        if len(classes) > 5:
            print(f"     ... and {len(classes) - 5} more")

        return True
    except Exception as e:
        print(f"❌ Failed to load class labels: {e}")
        return False

def test_model_inference():
    """Test basic model inference with a dummy input"""
    print("\n🔍 Testing model inference...")

    try:
        model_path = os.path.join(os.path.dirname(__file__), 'plant_disease_model_1_latest.pt')
        detector = PlantDiseaseDetector(model_path)

        # Create a dummy RGB image (224x224)
        dummy_image = Image.fromarray(np.random.randint(0, 255, (224, 224, 3), dtype=np.uint8))

        # Save temporarily for testing
        temp_path = '/tmp/dummy_plant.jpg'
        dummy_image.save(temp_path)

        try:
            # Test inference
            result = detector.predict(temp_path)

            print("✅ Model inference successful")
            print(f"   - Predicted: {result['disease_name']}")
            print(f"   - Confidence: {result['confidence']:.1f}%")
            print(f"   - Healthy: {result['is_healthy']}")
            print(f"   - Treatment steps: {len(result['treatment']['cures'])}")

            return True
        finally:
            # Clean up
            if os.path.exists(temp_path):
                os.remove(temp_path)

    except Exception as e:
        print(f"❌ Model inference failed: {e}")
        return False

def main():
    """Run all tests"""
    print("🧪 Plant Disease Detection Model Test Suite")
    print("=" * 50)

    tests = [
        test_class_labels,
        test_model_loading,
        test_model_inference,
    ]

    passed = 0
    total = len(tests)

    for test in tests:
        if test():
            passed += 1

    print("\n" + "=" * 50)
    print(f"📊 Test Results: {passed}/{total} tests passed")

    if passed == total:
        print("🎉 All tests passed! Model is ready for use.")
        return 0
    else:
        print("⚠️  Some tests failed. Please check the issues above.")
        return 1

if __name__ == "__main__":
    sys.exit(main())
