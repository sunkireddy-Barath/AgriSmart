import os
import tempfile
import base64
from flask import Flask, request, jsonify, make_response
from flask_cors import CORS
from dotenv import load_dotenv
import google.generativeai as genai
from google.cloud import speech_v1p1beta1 as speech
from google.cloud import texttospeech # <--- NEW IMPORT for TTS
from PIL import Image
import io
import time

load_dotenv()

API_KEY = os.getenv("GEMINI_API_KEY")
MODEL_NAME = os.getenv("MODEL_NAME", "gemini-2.5-flash")
GOOGLE_APPLICATION_CREDENTIALS = os.getenv("GOOGLE_APPLICATION_CREDENTIALS")

# Track service status
SERVICE_STATUS = {
    "gemini_configured": False,
    "speech_configured": False,
    "tts_configured": False, # <--- NEW STATUS
    "disease_detector_loaded": False,
    "start_time": time.time()
}

# Configure Gemini if API key is available
if API_KEY:
    if not API_KEY.startswith("AIza") and API_KEY != "your_real_key_here":
        print(f"[WARNING] API key format may be incorrect. Gemini keys typically start with 'AIza'")
    genai.configure(api_key=API_KEY)
    SERVICE_STATUS["gemini_configured"] = True
    print(f"[INFO] Gemini API configured with model: {MODEL_NAME}")
else:
    print("[WARNING] GEMINI_API_KEY not set. AI features will not work.")

# Check Speech/TTS configuration
if GOOGLE_APPLICATION_CREDENTIALS and os.path.exists(GOOGLE_APPLICATION_CREDENTIALS):
    # Set GOOGLE_APPLICATION_CREDENTIALS environment variable for the Google Cloud clients
    creds_path = os.path.abspath(GOOGLE_APPLICATION_CREDENTIALS)
    os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = creds_path
    
    SERVICE_STATUS["speech_configured"] = True
    SERVICE_STATUS["tts_configured"] = True # TTS uses the same credentials
    print(f"[INFO] Speech-to-Text and Text-to-Speech configured")
else:
    print("[WARNING] GOOGLE_APPLICATION_CREDENTIALS not set or file not found. Voice/TTS features will not work.")


# Initialize disease detector
try:
    from disease_detector import get_detector
    detector = get_detector()
    SERVICE_STATUS["disease_detector_loaded"] = True
    print("[INFO] Disease detector initialized successfully")
except Exception as e:
    print(f"[ERROR] Failed to initialize disease detector: {e}")
    SERVICE_STATUS["disease_detector_loaded"] = False

app = Flask(__name__)
# Enable CORS for all routes with explicit configuration
CORS(app, resources={
    r"/*": {
        "origins": "*",
        "methods": ["GET", "POST", "OPTIONS"],
        "allow_headers": ["Content-Type", "Authorization"]
    }
})

@app.route("/health")
def health():
    """Basic health check - always returns 200 if server is running"""
    return jsonify({"ok": True, "service": "gemini-backend"})

@app.route("/ready")
def ready():
    """Readiness check - returns detailed service status"""
    uptime = time.time() - SERVICE_STATUS["start_time"]
    return jsonify({
        "ok": SERVICE_STATUS["gemini_configured"],
        "service": "gemini-backend",
        "gemini_ready": SERVICE_STATUS["gemini_configured"],
        "speech_ready": SERVICE_STATUS["speech_configured"],
        "tts_ready": SERVICE_STATUS["tts_configured"], # <--- ADDED TTS STATUS
        "disease_detector_ready": SERVICE_STATUS["disease_detector_loaded"],
        "model": MODEL_NAME,
        "uptime_seconds": round(uptime, 2)
    })


@app.route("/generate", methods=["POST", "OPTIONS"])
def generate():
    # Handle preflight OPTIONS request
    if request.method == "OPTIONS":
        return jsonify({}), 200
    
    try:
        print(f"[DEBUG] Received request from: {request.remote_addr}")
        data = request.get_json(force=True)
        if not data:
            return jsonify({"error": "Invalid JSON body"}), 400
            
        prompt = data.get("prompt", "")
        print(f"[DEBUG] Prompt received: {prompt[:50]}...")

        if not prompt or not prompt.strip():
            return jsonify({"error": "Missing or empty prompt"}), 400

        try:
            # Use gemini-2.5-flash model
            print("[DEBUG] Calling Gemini API...")
            model = genai.GenerativeModel("gemini-2.5-flash")
            chat = model.start_chat(history=[])
            response = chat.send_message(prompt)

            reply = getattr(response, "text", None) or str(response)
            print(f"[DEBUG] Response received: {reply[:50]}...")

            return jsonify({"reply": reply})
        except Exception as model_error:
            error_msg = str(model_error)
            # Check for API key errors
            if "API key" in error_msg or "API_KEY" in error_msg:
                return jsonify({
                    "error": "Invalid Gemini API key. Please check your GEMINI_API_KEY in .env file.",
                    "details": error_msg
                }), 401
            else:
                return jsonify({"error": f"Gemini API error: {error_msg}"}), 500

    except ValueError as e:
        return jsonify({"error": f"Invalid request: {str(e)}"}), 400
    except Exception as e:
        return jsonify({"error": str(e)}), 500

def transcribe_google(local_path: str, language_code: str = "en-US") -> str:
    """Helper: transcribe file with Google Speech-to-Text (sync for short files)."""
    if not SERVICE_STATUS["speech_configured"]:
        raise Exception("Speech-to-Text is not configured.")
        
    try:
        client = speech.SpeechClient()
        
        with open(local_path, "rb") as f:
            content = f.read()
        
        audio = speech.RecognitionAudio(content=content)
        
        config = speech.RecognitionConfig(
            encoding=speech.RecognitionConfig.AudioEncoding.ENCODING_UNSPECIFIED,
            language_code=language_code,
            enable_automatic_punctuation=True,
        )
        
        response = client.recognize(config=config, audio=audio)
        
        parts = [r.alternatives[0].transcript for r in response.results if r.alternatives]
        return " ".join(parts).strip()
    
    except Exception as e:
        app.logger.exception("Transcription error")
        raise


def synthesize_tts(text_to_speak: str) -> bytes: # <--- NEW TTS HELPER FUNCTION
    """
    Helper: Synthesizes speech using Google Text-to-Speech.
    Returns the MP3 audio content as bytes.
    """
    if not SERVICE_STATUS["tts_configured"]:
        raise Exception("Text-to-Speech is not configured.")
        
    client = texttospeech.TextToSpeechClient()
    synthesis_input = texttospeech.SynthesisInput(text=text_to_speak)

    # Configure the voice request
    voice = texttospeech.VoiceSelectionParams(
        language_code="en-US", ssml_gender=texttospeech.SsmlVoiceGender.NEUTRAL
    )

    # Select the type of audio file you want
    audio_config = texttospeech.AudioConfig(
        audio_encoding=texttospeech.AudioEncoding.MP3
    )

    response = client.synthesize_speech(
        input=synthesis_input, voice=voice, audio_config=audio_config
    )

    return response.audio_content


@app.route("/voice", methods=["POST", "OPTIONS"])
def voice():
    """
    STT -> Gemini Chatbot -> Text Response
    (Modified for cleaner logic)
    """
    if request.method == "OPTIONS":
        return jsonify({}), 200
        
    if "audio" not in request.files:
        return jsonify({"error": "missing audio file"}), 400
        
    f = request.files["audio"]
    if f.filename == "":
        return jsonify({"error": "empty audio file"}), 400
        
    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=".m4a")
    tmp_path = tmp.name
    tmp.close()
    f.save(tmp_path)
    
    try:
        language_code = request.form.get("language_code", "en-US")
        
        # 1. Transcribe (STT)
        print(f"[DEBUG] Transcribing audio from: {tmp_path}")
        transcript = transcribe_google(tmp_path, language_code=language_code)
        
        if not transcript:
            return jsonify({"error": "No speech detected in audio", "transcript": "", "reply": ""}), 400
            
        # 2. Generate Chatbot Reply (Gemini)
        print("[DEBUG] Calling Gemini API with transcript...")
        model = genai.GenerativeModel(MODEL_NAME)
        response = model.generate_content(transcript)
        reply_text = getattr(response, "text", None) or str(response)
        
        # 3. Synthesize Speech (TTS)
        # Note: We are doing server-side TTS here for completeness, but often
        # TTS is called separately or handled on the client.
        print("[DEBUG] Synthesizing speech...")
        audio_bytes = synthesize_tts(reply_text)
        
        # 4. Return
        return jsonify({
            "transcript": transcript,
            "reply": reply_text,
            "reply_audio_base64": base64.b64encode(audio_bytes).decode('utf-8')
        })
        
    except Exception as e:
        app.logger.exception("voice error")
        return jsonify({"error": str(e)}), 500
        
    finally:
        try:
            os.unlink(tmp_path)
        except Exception:
            pass

@app.route("/speak", methods=["POST", "OPTIONS"]) # <--- NEW TTS ENDPOINT
def speak():
    """
    TTS Only: Takes text and returns Base64 encoded audio (MP3).
    """
    if request.method == "OPTIONS":
        return jsonify({}), 200
        
    try:
        data = request.get_json(force=True)
        text = data.get("text")
        
        if not text or not text.strip():
            return jsonify({"error": "Missing 'text' in body"}), 400

        # Synthesize speech
        audio_bytes = synthesize_tts(text)
        
        # Encode as Base64 for JSON transmission
        base64_audio = base64.b64encode(audio_bytes).decode('utf-8')
        
        return jsonify({
            "audio_base64": base64_audio
        })
        
    except Exception as e:
        app.logger.exception("TTS error")
        return jsonify({"error": str(e)}), 500

# (Keep /pest/detect and /disease/detect endpoints as is)
# ... [Original /pest/detect code here] ...
@app.route("/pest/detect", methods=["POST", "OPTIONS"])
def pest_detect():
    # ... (Original implementation) ...
    # This part is omitted for brevity, assume it remains the same
    # except for the import of disease_detector.
    
    if request.method == "OPTIONS":
        return jsonify({}), 200
    
    try:
        print(f"[DEBUG] Pest detection request from: {request.remote_addr}")
        
        image_data = None
        description = ""
        
        if request.is_json:
            data = request.get_json(force=True)
            image_data = data.get("image")
            description = data.get("description", "")
        else:
            if "image" in request.files:
                file = request.files["image"]
                if file.filename:
                    image_data = file.read()
            elif "image" in request.form:
                image_data = request.form.get("image")
            description = request.form.get("description", "")
        
        if not image_data and not description.strip():
            return jsonify({
                "success": False,
                "error": "Please provide either an image or description of the pest"
            }), 400
        
        pest_prompt = """Analyze this agricultural pest/disease image and provide a detailed response in the following JSON format:
{
  "pestName": "Name of the pest or disease",
  "whyOccurring": "Detailed explanation of why this pest/disease is occurring (environmental factors, causes, conditions)",
  "recommendations": [
    "Recommendation 1 for curing/treating the pest",
    "Recommendation 2 for curing/treating the pest",
    "Recommendation 3 for curing/treating the pest"
  ]
}

Provide real, accurate agricultural information based on the image. Focus on:
1. Accurate pest/disease identification
2. Root causes and environmental factors
3. Practical, actionable treatment recommendations
4. Organic and chemical treatment options where applicable

If the image is not clear or you cannot identify the pest, please indicate that in the response."""

        if description.strip():
            pest_prompt += f"\n\nAdditional context provided by user: {description}"
        
        try:
            print("[DEBUG] Initializing Gemini model for pest detection...")
            model = genai.GenerativeModel("gemini-2.5-flash")
            
            if image_data:
                if isinstance(image_data, str):
                    if image_data.startswith('data:image'):
                        image_data = image_data.split(',')[1]
                    
                    try:
                        image_bytes = base64.b64decode(image_data)
                        image = Image.open(io.BytesIO(image_bytes))
                    except Exception as e:
                        print(f"[ERROR] Failed to decode base64 image: {e}")
                        return jsonify({
                            "success": False,
                            "error": "Invalid image format. Please provide a valid image."
                        }), 400
                else:
                    image = Image.open(io.BytesIO(image_data))
                
                img_byte_arr = io.BytesIO()
                if image.mode != 'RGB':
                    image = image.convert('RGB')
                image.save(img_byte_arr, format='JPEG')
                img_byte_arr.seek(0)
                
                print("[DEBUG] Calling Gemini API with image...")
                response = model.generate_content([pest_prompt, image])
            else:
                print("[DEBUG] Calling Gemini API with text description...")
                response = model.generate_content(pest_prompt)
            
            response_text = getattr(response, "text", None) or str(response)
            print(f"[DEBUG] Gemini response received: {response_text[:200]}...")
            
            import json
            import re
            
            json_match = re.search(r'\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}', response_text, re.DOTALL)
            if json_match:
                try:
                    result_data = json.loads(json_match.group())
                except json.JSONDecodeError:
                    result_data = {
                        "pestName": "Unknown Pest",
                        "whyOccurring": response_text,
                        "recommendations": response_text.split('\n')[:5]
                    }
            else:
                result_data = {
                    "pestName": "Unknown Pest",
                    "whyOccurring": response_text,
                    "recommendations": [line.strip() for line in response_text.split('\n') if line.strip()][:5]
                }
            
            if isinstance(result_data.get("recommendations"), str):
                result_data["recommendations"] = [result_data["recommendations"]]
            elif not isinstance(result_data.get("recommendations"), list):
                result_data["recommendations"] = []
            
            return jsonify({
                "success": True,
                "result": result_data
            })
            
        except Exception as model_error:
            error_msg = str(model_error)
            print(f"[ERROR] Gemini API error: {error_msg}")
            
            if "API key" in error_msg or "API_KEY" in error_msg:
                return jsonify({
                    "success": False,
                    "error": "Invalid Gemini API key. Please check your GEMINI_API_KEY in .env file.",
                    "details": error_msg
                }), 401
            
            return jsonify({
                "success": False,
                "error": f"Error analyzing pest image: {error_msg}"
            }), 500
            
    except Exception as e:
        print(f"[ERROR] Pest detection error: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500

# ... [Original /disease/detect code here] ...
@app.route("/disease/detect", methods=["POST", "OPTIONS"])
def disease_detect():
    # ... (Original implementation) ...
    # This part is omitted for brevity, assume it remains the same
    if request.method == "OPTIONS":
        return jsonify({}), 200

    try:
        print(f"[DEBUG] Disease detection request from: {request.remote_addr}")

        image_data = None

        if request.is_json:
            data = request.get_json(force=True)
            image_data = data.get("image")
        else:
            if "image" in request.files:
                file = request.files["image"]
                if file.filename:
                    image_data = file.read()

        if not image_data:
            return jsonify({
                "success": False,
                "error": "Please provide an image for disease detection"
            }), 400

        # Save image temporarily
        import tempfile
        import base64
        from disease_detector import get_detector

        with tempfile.NamedTemporaryFile(delete=False, suffix='.jpg') as tmp_file:
            if isinstance(image_data, str):
                if image_data.startswith('data:image'):
                    image_data = image_data.split(',')[1]

                try:
                    image_bytes = base64.b64decode(image_data)
                    tmp_file.write(image_bytes)
                except Exception as e:
                    return jsonify({
                        "success": False,
                        "error": "Invalid image format"
                    }), 400
            else:
                tmp_file.write(image_data)

            tmp_path = tmp_file.name

        try:
            # Get disease detector and make prediction
            detector = get_detector()
            result = detector.predict(tmp_path)

            return jsonify({
                "success": True,
                "result": {
                    "diseaseName": result['disease_name'],
                    "confidence": result['confidence'],
                    "isHealthy": result['is_healthy'],
                    "description": result['treatment']['description'],
                    "recommendations": result['treatment']['cures'],
                    "prevention": result['treatment']['prevention']
                }
            })

        except Exception as model_error:
            print(f"[ERROR] Disease detection model error: {model_error}")
            return jsonify({
                "success": False,
                "error": f"Model prediction failed: {str(model_error)}"
            }), 500

        finally:
            try:
                os.unlink(tmp_path)
            except Exception:
                pass

    except Exception as e:
        print(f"[ERROR] Disease detection error: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500

if __name__ == "__main__":
    port = int(os.getenv("PORT", 8080))
    print(f"[INFO] Starting Flask server on 0.0.0.0:{port}")
    print(f"[INFO] Backend URL: http://0.0.0.0:{port}")
    print(f"[INFO] Model: {MODEL_NAME}")
    print(f"[INFO] API Key: {'Set' if API_KEY else 'Missing'}")
    
    # Check Google Speech/TTS credentials
    if GOOGLE_APPLICATION_CREDENTIALS:
        creds_path = os.path.abspath(GOOGLE_APPLICATION_CREDENTIALS)
        if os.path.exists(creds_path):
            print(f"[INFO] Google Speech/TTS: Credentials found at {creds_path}")
        else:
            print(f"[WARNING] Google Speech/TTS: Credentials file not found at {creds_path}")
            print("[WARNING] Voice and TTS endpoints will not work without valid credentials")
            print("[INFO] See SPEECH_SETUP.md for setup instructions")
    elif os.getenv("GOOGLE_APPLICATION_CREDENTIALS"):
        print(f"[INFO] Google Speech/TTS: Using system environment variable")
    else:
        print("[WARNING] Google Speech/TTS: No credentials configured")
        print("[WARNING] Voice and TTS endpoints will not work without credentials")
        print("[INFO] Set GOOGLE_APPLICATION_CREDENTIALS in .env or as environment variable")
        print("[INFO] See SPEECH_SETUP.md for setup instructions")
    
    app.run(host="0.0.0.0", port=port, debug=True)
