# AgriSmart

**The AI-Powered Farming Companion**

AgriSmart is a comprehensive smart farming mobile application built using React Native (Expo) that empowers farmers with AI-driven insights, real-time weather updates, IoT-based soil testing, and multilingual accessibility.

This intelligent assistant helps farmers make informed decisions about crop management, pest and disease control, market trends, and government schemes - all in one unified, easy-to-use platform.

---

## Table of Contents

- [Key Highlights](#key-highlights)
- [Features Overview](#features-overview)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Installation and Setup](#installation-and-setup)
- [Running the Application](#running-the-application)
- [API Endpoints](#api-endpoints)
- [Multilingual Support](#multilingual-support)
- [IoT Soil Sensor Workflow](#iot-soil-sensor-workflow)
- [Project Structure](#project-structure)
- [Contributing](#contributing)
- [License](#license)

---

## Key Highlights

| Feature | Description |
|---------|-------------|
| AI + IoT Integration | Combines artificial intelligence with Internet of Things devices for smart farming |
| Multilingual Support | English, Hindi, Tamil, Telugu, Kannada, Marathi, and more |
| Offline Caching | Key data cached for offline access in rural areas |
| Cross-Platform | Supports both Android and iOS devices |
| Real-Time Data | Live weather and IoT sensor data feeds |
| Community Platform | Interactive forum for farmers to connect and share |

---

## Features Overview

- [x] **Crop Recommendation** - AI model suggests suitable crops based on region, soil type, temperature, humidity, soil moisture, and pH
- [x] **Pest Detection** - Image recognition to identify pest species with control measures and recommended pesticides
- [x] **Disease Detection** - CNN-based deep learning models to detect crop diseases from leaf images with treatment recommendations
- [x] **Market Prices** - Real-time commodity market prices across regions with historical data and trend charts
- [x] **Profit and Loss Calculator** - Calculate estimated profit/loss based on crop yield, production costs, and market price
- [x] **Community Forum** - Social platform for farmers with multilingual posts and topic tagging
- [x] **Weather Information** - 7-day forecast with temperature, humidity, wind speed, UV index, and more via WeatherAPI.com
- [x] **AI Chatbot Assistant** - NLP-powered conversational assistant with voice capabilities (STT/TTS)
- [x] **Smart Farming Calendar** - Sowing/harvesting schedules, weather alerts, and reminders synced with crop cycle data
- [x] **Soil Testing (IoT)** - Connected IoT devices measure soil pH, moisture, nutrients, and temperature
- [x] **Farmer Course (Learning Hub)** - Curated video and text courses on modern farming techniques
- [x] **Fertilizer and Crop Rotation Planner** - Suggestions based on soil composition and crop type
- [x] **Government Schemes** - Current agricultural and subsidy schemes with application links and eligibility info
- [x] **Yield Prediction** - ML models predict expected yield based on weather, soil conditions, and crop data
- [x] **AI Smart Helpline** - 24/7 AI-powered virtual helpline with localized support and emergency guidance
- [x] **Smart Mapping** - Geolocation-based farm insights with Google Maps integration

---

## Architecture

The following diagram illustrates the high-level architecture of the AgriSmart platform:

```mermaid
flowchart TB
    subgraph Client["Mobile Application"]
        APP["React Native (Expo)"]
        CACHE["AsyncStorage Cache"]
    end

    subgraph Backend["Backend Services"]
        GEMINI["Gemini Backend<br/>Flask - Port 8080"]
        ML["ML Server<br/>Flask - Port 5001"]
    end

    subgraph External["External Services"]
        WEATHER["WeatherAPI.com"]
        GOOGLE["Google Cloud<br/>Speech-to-Text"]
        GEMINI_API["Google Gemini API"]
        SUPABASE["Supabase<br/>Auth & Database"]
    end

    subgraph IoT["IoT Layer"]
        SENSORS["Soil Sensors<br/>ESP32 / NodeMCU"]
        MQTT["MQTT / WiFi / BLE"]
    end

    APP <--> GEMINI
    APP <--> ML
    APP <--> WEATHER
    APP <--> SUPABASE
    APP --> CACHE

    GEMINI <--> GEMINI_API
    GEMINI <--> GOOGLE

    SENSORS --> MQTT
    MQTT --> APP
    MQTT --> GEMINI
```

### Component Description

| Component | Description |
|-----------|-------------|
| Mobile Application | React Native (Expo) app supporting Android/iOS with offline caching |
| Gemini Backend | Flask server handling AI chat, voice processing, and Gemini API integration |
| ML Server | Flask server for crop yield prediction using trained machine learning models |
| IoT Layer | ESP32/NodeMCU devices with DHT11 sensors transmitting via MQTT/WiFi/BLE |
| External Services | WeatherAPI for forecasts, Google Cloud for STT, Gemini for AI, Supabase for auth |

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React Native (Expo), NativeWind, React Navigation |
| Backend | Flask (Python), Node.js |
| AI/ML | Google Gemini API, TensorFlow, scikit-learn |
| Database | Supabase (PostgreSQL), Firebase/Firestore |
| IoT | ESP32, NodeMCU, MQTT Protocol, DHT11 Sensors |
| APIs | WeatherAPI.com, Government Schemes API |
| Authentication | Supabase Auth (Email/Google OAuth) |
| Speech | Google Speech-to-Text, Expo Speech (TTS) |
| Hosting | Vercel (Backend), Expo Go (Development) |

---

## Prerequisites

Before setting up the project, ensure you have the following installed:

- **Node.js** (v18 or higher)
- **npm** or **yarn** package manager
- **Python** (v3.9 or higher)
- **Expo CLI** (`npm install -g expo-cli`)
- **Git**

### Required API Keys

You will need to obtain the following API keys:

| Service | Purpose | Registration Link |
|---------|---------|-------------------|
| WeatherAPI | Weather data and forecasts | [weatherapi.com/signup](https://www.weatherapi.com/signup.aspx) |
| Google Gemini | AI chatbot and voice assistant | [makersuite.google.com](https://makersuite.google.com/app/apikey) |
| Google Cloud | Speech-to-Text (optional) | [console.cloud.google.com](https://console.cloud.google.com/) |
| Supabase | Authentication and database | [supabase.com](https://supabase.com/dashboard) |

---

## Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/<your-username>/AgriSmart.git
cd AgriSmart
```

### 2. Install Frontend Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Copy the example environment file and add your credentials:

```bash
cp .env.example .env
```

Edit the `.env` file with your API keys:

```env
# Weather API
EXPO_PUBLIC_WEATHER_API_KEY=your_weatherapi_key_here

# Backend URLs
EXPO_PUBLIC_BACKEND_URL=http://localhost:8080
EXPO_PUBLIC_ML_SERVER_URL=http://localhost:5001

# Gemini API
GEMINI_API_KEY=your_gemini_api_key_here
MODEL_NAME=gemini-2.5-flash

# Google Speech-to-Text (Optional)
GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json
```

### 4. Set Up Gemini Backend

```bash
cd gemini-backend

# Create and activate virtual environment
python -m venv .venv

# Activate (Linux/macOS)
source .venv/bin/activate

# Activate (Windows)
.venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Create backend .env file
cp .env.example .env
# Edit .env with your GEMINI_API_KEY
```

### 5. Set Up ML Server

```bash
cd ml_server

# Run setup script (Linux/macOS)
chmod +x run.sh
./run.sh

# Or manually
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

---

## Running the Application

### Start All Services

Open three terminal windows/tabs and run each service:

**Terminal 1 - Start Gemini Backend (Port 8080)**
```bash
cd gemini-backend
source .venv/bin/activate  # or .venv\Scripts\activate on Windows
python app.py
```

**Terminal 2 - Start ML Server (Port 5001)**
```bash
cd ml_server
source venv/bin/activate
python app.py
```

**Terminal 3 - Start Expo App**
```bash
# From project root
npm start

# Or with cache clear
npm run start:clear
```

### Running on Device

1. Install the **Expo Go** app on your mobile device
2. Scan the QR code displayed in the terminal
3. The app will load on your device

### Running on Emulator

```bash
# Android
npm run android

# iOS (macOS only)
npm run ios
```

---

## API Endpoints

### Gemini Backend (Port 8080)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Health check - returns `{"ok": true}` |
| POST | `/generate` | Generate AI response - body: `{"prompt": "your question"}` |
| POST | `/voice` | Voice chat - multipart form with `audio` file |

### ML Server (Port 5001)

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/predict` | Predict crop yield - body: `{crop, season, state, area, year, rainfall}` |
| POST | `/other-crops` | Bulk prediction - body: `{crops: [...], season, state, area, year, rainfall}` |

---

## Multilingual Support

AgriSmart supports the following languages with automatic detection and manual switching:

| Language | Code | Status |
|----------|------|--------|
| English | en | Fully Supported |
| Hindi | hi | Fully Supported |
| Tamil | ta | Fully Supported |
| Telugu | te | Fully Supported |
| Kannada | kn | Fully Supported |
| Marathi | mr | Fully Supported |

Language preferences can be changed in the Settings screen within the application.

---

## IoT Soil Sensor Workflow

```mermaid
sequenceDiagram
    participant Sensor as IoT Sensor<br/>(ESP32/NodeMCU)
    participant Gateway as MQTT/WiFi Gateway
    participant Backend as Gemini Backend
    participant App as Mobile App
    participant AI as AI Models

    Sensor->>Sensor: Collect soil data<br/>(pH, moisture, temp, nutrients)
    Sensor->>Gateway: Transmit via MQTT/WiFi/BLE
    Gateway->>Backend: Forward sensor data
    Backend->>AI: Analyze soil conditions
    AI->>Backend: Generate recommendations
    Backend->>App: Push notifications & data
    App->>App: Display real-time<br/>soil conditions & crop suggestions
```

### Supported Sensors

| Sensor | Measurements |
|--------|--------------|
| DHT11/DHT22 | Temperature, Humidity |
| Soil Moisture Sensor | Soil moisture levels |
| pH Sensor | Soil pH value |
| NPK Sensor | Nitrogen, Phosphorus, Potassium levels |

---

## Project Structure

```
AgriSmart/
├── src/
│   ├── components/      # Reusable UI components
│   ├── config/          # Configuration files (API, Supabase)
│   ├── data/            # Static data files
│   ├── i18n/            # Internationalization (translations)
│   ├── navigation/      # React Navigation setup
│   ├── screens/         # Application screens
│   ├── services/        # API service modules
│   ├── store/           # Redux store and slices
│   └── utils/           # Utility functions
├── gemini-backend/      # Flask backend for Gemini AI
├── ml_server/           # ML prediction server
├── assets/              # Images, fonts, and static assets
├── .env.example         # Environment variable template
├── app.json             # Expo configuration
├── package.json         # Node.js dependencies
└── tsconfig.json        # TypeScript configuration
```

---

## Contributing

Contributions are welcome. Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/new-feature`)
3. Commit your changes (`git commit -m 'Add new feature'`)
4. Push to the branch (`git push origin feature/new-feature`)
5. Open a Pull Request

Please ensure your code follows the existing coding style and includes appropriate tests.

---

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

---

## Support

For questions, issues, or feature requests, please open an issue on the GitHub repository or contact the development team.
