# 🦊 Lingolo — World-Class AI Language Immersion

**Lingolo** is a next-generation, AI-native language immersion PWA for both **Kids** and **Adults** covering **13 global & Indian languages** at equal depth:

- **Global (5)**: Spanish, French, German, Mandarin Chinese, English
- **Indian (8)**: Hindi, Bengali, Kannada, Marathi, Malayalam, Telugu, Punjabi, Gujarati

## Why Lingolo Goes Far Beyond Traditional Flashcard Apps

1. **Concept-First Interactive Scenes**: Tap objects directly inside illustrated scenes (like the interactive *"Say Where Your Things Are"* room) instead of memorizing isolated word translations.
2. **Authentic Regional Accents**: Switch between Madrid, Mexico City & Buenos Aires Spanish; Beijing & Taipei Mandarin; Bengaluru & Mysuru Kannada; Kolkata & Dhaka Bengali; Pune & Mumbai Marathi; and more — powered by **`gemini-3.8-flash-lite-tts`** with seamless Web Speech fallback.
3. **Live AI Conversation Worlds**: Practice real voiced roleplay (Madrid Churro Café, Bengaluru Filter Coffee Darshini, Kolkata Mishti Shop, Taipei Night Market, etc.) with **Gemini Live WebRTC (`gemini-live-1`)**, Zero-Freeze Scaffolding phrase starters, and Passport Stamps.
4. **First-Class Script Studio**:
   - **Abugida "Matra Lego" Lab** for all 8 Indian scripts (snap base consonants + vowel matras to build and hear real syllables, plus aspirated/retroflex mouth tips).
   - **Mandarin 4-Tone Pitch Contour & Visual Radical Story Lab**.
   - **Latin Phoneme & Mouth-Position Lab** (`rr`, `ñ`, French nasals, German umlauts, English `th`/`w-v`).
   - **Interactive Stroke-Tracing Canvas** for mouse, trackpad, finger, and Apple Pencil.
5. **Everyday Spoken vs. Polite Formal Toggle**: Hear how locals *actually* speak side-by-side with polite/formal forms.
6. **Any-to-Any Language Matrix & Cognate Accelerator**: Learn any of the 13 languages from any native language, automatically surfacing Sanskrit/Dravidian/Romance/Germanic bridges.
7. **FSRS Memory Science + Contextual Mini-Stories**: Tracks individual word stability & forgetting curves, weaving due words into voiced mini-stories.
8. **Snap & Learn Camera**: Point your camera at everyday objects to learn them in your target language via Gemini multimodal vision (`gemini-helium`).
9. **Dual Kid Explorer + Adult Mastery Profiles & Parent Pulse**: Unlimited zero-stress hearts, customizable Travel Buddy, Fluency Meters, and a dedicated Family/Parent dashboard.

## Getting Started

```bash
npm install
cp .env.example .env.local
# Optional: Add GEMINI_API_KEY in .env.local to unlock Gemini Live WebRTC,
# Gemini 3.8 regional-accent TTS, Gemini Helium tutoring & Snap-and-Learn vision.
# Without an API key, Lingolo works immediately with browser speech & full local worlds!
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) on Mac, iPad, or mobile.
