# Pest Detection Setup Guide

## API Key Configuration

**IMPORTANT:** Update the `.env` file in the `gemini-backend` directory with your Gemini API key:

```bash
GEMINI_API_KEY=AIzaSyBfNkMQCPQGyzUxuwrP0LWd7VngfEK8uvo
MODEL_NAME=gemini-2.5-flash
PORT=8080
```

**To update the .env file:**
1. Navigate to the `gemini-backend` directory
2. Open the `.env` file (or create it if it doesn't exist)
3. Set `GEMINI_API_KEY=AIzaSyBfNkMQCPQGyzUxuwrP0LWd7VngfEK8uvo`
4. Save the file
5. Restart the Flask server

## Installation

1. Install Python dependencies:
```bash
cd gemini-backend
pip install -r requirements.txt
```

2. Make sure you have the following packages:
   - flask
   - flask-cors
   - python-dotenv
   - google-generativeai
   - Pillow
   - requests

## Running the Backend

Start the Flask server:
```bash
python app.py
```

The server will start on `http://localhost:8080`

## API Endpoint

### POST `/pest/detect`

**Request Body:**
```json
{
  "image": "base64_encoded_image_string",
  "description": "optional description of pest symptoms"
}
```

**Response:**
```json
{
  "success": true,
  "result": {
    "pestName": "Name of the pest",
    "whyOccurring": "Explanation of why the pest is occurring",
    "recommendations": [
      "Recommendation 1",
      "Recommendation 2",
      "Recommendation 3"
    ]
  }
}
```

## Features

- Image analysis using Google Gemini 2.5 Flash model
- Real-time pest identification
- Detailed explanations of pest occurrence
- Actionable treatment recommendations
- Supports both image upload and text description

## Notes

- The API accepts base64-encoded images
- Images are automatically converted to RGB format for Gemini API
- The model provides real, accurate agricultural information
- Response includes structured JSON with pest name, causes, and recommendations

