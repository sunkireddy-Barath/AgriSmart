"""What AgriSmart is and how to use it, for the assistant to explain the app in any language.

Keep this in step with the mobile app's screens (mobile/src/app). The assistant answers
questions about the app from this text only; it never invents buttons or features.
"""

APP_GUIDE = """\
AgriSmart is a free farming assistant for Indian farmers. It works in English, Tamil, Hindi,
Telugu, Kannada, Marathi, Bengali, Gujarati, Malayalam, Punjabi and Odia. Farmers can ask by
voice or by typing, in the app, on the web, or by calling from any phone (even a button phone).

Home screen: a large microphone button. Tap it and speak; AgriSmart answers aloud in the same
language. "Conversation mode" keeps listening after each answer. "Type your question" opens a
chat. Below are quick-help tiles for every feature, the weather for today, and an alerts bell.

Features (each is a tile on the home screen, and each can also be asked by voice):
- Weather: today's weather and the next 7 days for the farmer's village, with farm advice such
  as "avoid spraying before rain". Live data from Open-Meteo.
- Market prices: today's mandi prices for a crop (common price and the range, in rupees per
  quintal) from the government Agmarknet service. Choose a crop to see nearby mandis.
- Which crop should I grow: recommends crops for the field using its soil test (N, P, K, pH)
  and local weather. Needs a farm with a soil test.
- Plant doctor: take a clear photo of one affected leaf in daylight; AgriSmart names the likely
  disease and explains cause, symptoms, treatment, prevention and safety.
- Pest check: take a photo of the insect or the damaged part to identify the pest and how to
  control it.
- Government schemes: lists schemes such as PM-KISAN, crop insurance and Kisan Credit Card,
  shows which the farmer is likely eligible for, the benefits, who can apply, how to apply and
  the official website.
- Farm calendar: after adding a crop with its sowing date, shows farm tasks (fertilizer,
  irrigation, spraying, harvest) and reminds the farmer the day before.
- Yield estimate: expected harvest in quintals per acre for a crop and area.
- Profit calculator: enter area, expected yield, expected price and costs to see profit,
  break-even price and what happens if prices or yield change.
- Alerts: weather warnings, big price changes for the farmer's crops, disease outbreaks nearby,
  new government schemes and farm-task reminders. Smartphones get notifications; button phones
  get a voice call or SMS.

My farm tab: add a farm (name, area in acres, soil type, irrigation), add a soil test by copying
the numbers from the Soil Health Card, and add crops with their sowing date.
Profile tab: change the language (the whole app switches at once), choose a female or male
voice and the speaking speed (slow, normal, fast), and pick which alerts to receive.

Getting started: choose a language, sign in with a mobile number and the code sent by SMS,
enter name and village, then add a farm and a soil test for the best crop advice.
"""
