# Mitra · మిత్ర

**A voice companion for older people who cannot read, type or use apps, in their own language.**
Built for the *India Runs on Voice* hackathon (Scaler × Wispr Flow), theme: **healthcare access**.

**▶ Demo video (2:39): https://youtu.be/HRUrnmve0ls**

Indiramma garu is 85. She has a smartphone but uses none of its AI assistants: they expect her to read and
type in English, they don't understand her Telugu, they don't know her, and they wait to be asked.
Mitra is built around her. She says *"Mitra"* and talks. Mitra remembers what she said, reminds her
to take the right tablet with a photo of it, speaks for her in front of the doctor, and alerts the family
when something is wrong.

<p>
<img src="docs/screen-home.jpg" width="200" alt="Her screen: the marigold Mitra button and only the next tablets">
<img src="docs/screen-reminder.jpg" width="200" alt="Tablet reminder with a photo of the tablet">
<img src="docs/screen-doctor.jpg" width="200" alt="Health summary and current prescription for the doctor">
<img src="docs/screen-alert.jpg" width="200" alt="Urgent alert with call buttons for the family">
</p>

## Run it (no keys needed)

```bash
docker compose up --build
```

Open **http://localhost:3000** in Chrome. The first start loads a **sample record** (Indiramma garu: her
conditions, six medicines with tablet photos, sample prescriptions, an X-ray report and two weeks of doses),
so there is something to see at once. Set `DEMO_DATA=0` to start empty.

Without keys, Mitra uses Chrome's own speech recognition and voice (Telugu, Hindi and English) and simple
built-in replies; features that need a key say "key not set".

Without Docker: `npm install` then `npm start`. Tests: `npm test`.

### Keys (all optional) — copy `.env.example` to `.env`

| Variable | Adds |
|---|---|
| `SARVAM_API_KEY` | [Sarvam AI](https://dashboard.sarvam.ai): Indian-language speech recognition (saaras), natural Telugu voice (bulbul:v3) and the AI conversation (sarvam-105b) |
| `TELEGRAM_BOT_TOKEN` | Family alerts on Telegram: urgent alerts and missed tablets at once, plus a daily update |
| `PUBLIC_URL` | Public address used inside the doctor's QR code |

### Live conversation (optional, needs `SARVAM_API_KEY`)

Real-time voice built on Sarvam's official Pipecat voice agent: she just talks, Mitra answers as it speaks,
and she can interrupt it.

```bash
docker compose --profile live up --build
```

Or without Docker, in a second window: `cd voice`, `pip install -r requirements.txt`, `python bot.py -t webrtc`.
Mitra switches to live mode on its own when the engine is running.

## What it does

- **She talks, Mitra remembers.** "నా కుడి భుజం నొప్పిగా ఉంది" ("my right shoulder hurts") is saved for the doctor
  automatically. Nothing to read, no yes/no popups. Repeats are not saved twice.
- **Judges seriousness against what is normal for her.** The AI compares what she says with what the family wrote
  as usual for her. Usual aches are just noted; something new is flagged for the doctor; something dangerous
  (chest pain, a fall, breathlessness) raises an **urgent alert**: a Telegram message to the family at once and big
  call and WhatsApp buttons on her screen.
- **Tablets.** Her screen shows only the **next** time and its one or two tablet photos. At that time Mitra says
  "ఇందిరమ్మ గారు, రాత్రి ఎనిమిదిన్నర అయింది…" ("Indiramma garu, it's half past eight at night…") and shows the
  photo. Missed doses are told to the family.
- **"Mitra, talk to the doctor."** Her health summary and current prescription appear at once, with a QR code the
  doctor scans for her full record (all prescriptions, tests, X-rays, visits; valid 15 minutes). Mitra can also speak
  a short summary.
- **"Mitra, show the prescription."** For the pharmacist at the medical shop.
- **Spoken prescriptions become schedules** ("Paracetamol 650, after breakfast and dinner, 30 days"), read back
  before saving because a wrong dose could harm her.
- **Family page** (⚙ Family): the family sets her name, conditions, what is normal for her, how to talk to her, when
  and whom to alert, by **talking with Mitra** in their own language (English, Telugu or Hindi) or by typing.

Mitra never diagnoses, never suggests or changes medicines, and only repeats what was recorded.

## How it is built

| Part | Files |
|---|---|
| Server: Node.js + Express, JSON-file record, photo uploads, QR codes | `server.js`, `src/store.js` |
| Her conversation and seriousness judgement (Sarvam chat) | `src/talk.js`, `src/live.js`, `src/chat.js` |
| Live voice engine: Pipecat with Sarvam speech-to-text, LLM and text-to-speech over WebRTC | `voice/bot.py`, `public/live.js` |
| Simple offline commands in Telugu, Hindi, English and mixed speech | `src/intent.js` |
| Spoken prescriptions to schedules | `src/extract.js` |
| Doctor summary, natural Telugu times ("సాయంత్రం ఆరు గంటలకు") | `src/summary.js`, `public/speaktime.js` |
| Family interview by voice | `src/interview.js`, `public/family-talk.js` |
| Telegram alerts and daily update | `src/telegram.js` |
| Screens: her screen, family page, doctor page | `public/` |
| Sample record for the demo (all documents marked SAMPLE) | `scripts/seed-demo.js`, `demo/files/` |

Design: a marigold-and-tulasi palette chosen for ageing eyes (which lose blue first), the Baloo Tammudu 2 font
(bundled, works offline), and a fluid marigold button that shows whether Mitra is waiting, listening or speaking.

## Limits of this prototype

- One patient per installation; the family page has no login yet.
- It runs as a web app; the hands-free "Mitra" wake word works while her screen is open.
- Next: an Android app with an on-device wake word and volume-button launch, WhatsApp alerts, Wispr Flow dictation
  on the family page, reading handwritten prescriptions from photos, and importing records from ABHA.

## License

MIT
