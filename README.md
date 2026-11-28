# Mitra · మిత్ర

**A voice-first medical companion for people who cannot read, type or use apps.**
Built for the *India Runs on Voice* hackathon (Scaler × Wispr Flow), theme: **Healthcare access**.

Mitra is the patient's voice and memory. An older person, or anyone who cannot read English,
talks to Mitra in her own language. Mitra remembers what she said, speaks for her in front of
the doctor, keeps her medical record, and reminds her to take the right tablet by voice and picture.

## The core flow (what this prototype does end to end)

1. **She talks, Mitra remembers.** She holds one button and speaks: *"రెండు రోజులుగా తల తిరుగుతోంది"*
   ("I have been feeling dizzy for two days"). Mitra reads it back and saves it only after she says "yes".
2. **At the clinic: "Mitra, talk to the doctor."** Mitra speaks a 30-second summary to the doctor.
   Its own sentences are in English and her words are played in her language. It also shows a QR code.
3. **The doctor scans the QR code** and sees her full record: her symptoms in her own words, current
   medicines, doses taken or missed, past prescriptions, test reports and X-rays, and previous doctors.
   The link works for 15 minutes only. The doctor uploads a photo of the new prescription and can add the
   medicine schedule.
4. **At the medical shop: "Mitra, show the prescription."** Mitra shows the prescription to the pharmacist.
   The pharmacist takes one photo of each medicine.
5. **At tablet time** Mitra speaks ("Amma, it is time to take Amlodipine. This tablet.") and shows the photo
   of the right tablet. She says "done". If she does not answer, Mitra asks again every 5 minutes. After
   3 tries it marks the dose missed and alerts the family. After a dose, Mitra asks how she feels and
   saves the answer for the next doctor visit.

Mitra never diagnoses and never gives medical advice. It only repeats what was recorded.

## Run it

```bash
docker compose up --build
```

Then open **http://localhost:3000** in Chrome. On a phone, open the same address over your network.

It starts **without any secret keys**. Without keys it uses the browser's own speech recognition and voice,
which supports Telugu, Hindi and English in Chrome.

Without Docker:

```bash
npm install
npm start
```

### Optional keys

| Variable | What it adds |
|---|---|
| `SARVAM_API_KEY` | Understanding spoken prescriptions in Telugu/Hindi (Sarvam chat), and better speech recognition and natural voice for Indian languages and accents, using [Sarvam AI](https://dashboard.sarvam.ai). Without it, `/api/stt` and `/api/tts` answer "key not set" and the browser voice is used. |
| `PUBLIC_URL` | The public address of your server, used inside the doctor's QR code. |
| `TELEGRAM_BOT_TOKEN` | **Automatic family alerts** on Telegram: urgent alerts and missed tablets instantly, and a daily update at the family's chosen time. Family members link themselves with a private "Connect on Telegram" link on the family page, so strangers who find the bot get nothing. |

Copy `.env.example` to `.env` and fill in the values.

## Pages

| Page | Who uses it |
|---|---|
| `/` | The patient. One microphone button, today's tablets, nothing to read. |
| `/family.html` | The family member who installs Mitra: language, family phone, medicines, tablet photos, uploads of reports, alerts. |
| `/doctor.html?t=…` | The doctor, opened only through the QR code. |

**Hands-free:** tap **👂 Mitra** once, and from then on she only has to say *"Mitra"* followed by what she
wants, for example *"మిత్ర, డాక్టర్ తో మాట్లాడు"*. Background talk without the word "Mitra" is ignored. Answers like
"yes" or "done" need no wake word while Mitra is waiting for them. This works while the Mitra screen is open.
Waking it with the phone locked needs a native Android app with an on-device wake-word engine, which is a next step.

The small ⌨ at the bottom left of the patient screen lets you type instead of speaking. It is for testing on
a computer without a microphone.

## Natural conversation (with a Sarvam key)

With `SARVAM_API_KEY` set, anything she says that is not a clear command goes to Sarvam's chat model
(`sarvam-105b`). It knows her medicines and recent notes and answers like a caring grandchild, in her language,
in one or two short sentences that Mitra speaks aloud. When she mentions a new symptom, Mitra **saves it
automatically** and says it will tell the doctor at her next visit, so she never has to answer yes/no for it.
Repeats are not saved twice. If Mitra got it wrong, she says *"అది తప్పు, తీసేయ్"* ("that's wrong, remove it").
Medicine schedules still get one spoken read-back ("సరేనా?", "is that right?") before saving, because a wrong
dose or time could harm her.
Mitra never diagnoses and never suggests or changes medicines. Without a key, or with no internet, Mitra uses its
simple built-in replies.

## Family guidance

On the family page (⚙) the family can **Talk with Mitra**: Mitra interviews them by voice, one question at a time
(her name and how to call her, language, age, medical history, what is normal for her, allergies, medicines, how
to talk to her, when and whom to alert, daily update time), replies in their language (English → English,
English + Telugu → Telugu, English + Hindi → Hindi) and saves everything as they talk. They can also **write about her** ("Tell Mitra about her", 🎤): Sarvam's AI fills in
the form below for them to check and save. Or dictate into any box with Wispr Flow. The page holds:
- **How Mitra calls her**, for example *"ఇందిరమ్మ గారు"*. Mitra uses this name in every sentence.
- **Her conditions, allergies and usual problems** (what is normal for her), **how to talk to her** and **when to
  alert them**. The AI follows these and judges what she says against what is normal for her.
- **Who to call:** each family member can be chosen for urgent alerts, missed tablets and a daily update.
  Messages open in WhatsApp, ready to send, so no paid SMS service is needed.

After each tablet, Mitra asks how she is feeling today. The AI then decides how serious her answer is:
- **Small talk** gets a kind reply, and nothing is saved.
- **Something worth telling the doctor**: Mitra asks her by voice whether to remind the doctor at her next visit,
  and saves it if she agrees.
- **Urgent** (a fall, chest pain, dizziness, or anything the family listed): it is saved and an alert goes to the
  chosen family members, with big call and WhatsApp buttons on her screen.

## What she can say

| Telugu | Hindi | English | Mitra does |
|---|---|---|---|
| డాక్టర్ తో మాట్లాడు | डॉक्टर से बात करो | Talk to the doctor | Spoken summary and QR code |
| చీటీ చూపించు | पर्चा दिखाओ | Show the prescription | Prescription for the shop |
| వేసుకున్నాను | ले ली | Done | Marks the tablet as taken |
| ఏ మాత్ర? | कौन सी दवा? | Which medicine? | Reads her medicines |
| కాపాడండి | बचाओ | Help | Calls the family |
| డాక్టర్ గారు పారాసిటమాల్ ఇచ్చారు, మధ్యాహ్నం రాత్రి, 5 రోజులు | पैरासिटामोल, दोपहर और रात, 5 दिन | Paracetamol, after lunch and dinner, 5 days | Turns it into a medicine schedule, reads it back, saves after "yes" |
| anything else | anything else | anything else | Reads it back and saves it after "yes" |

## How it is built

- **Server:** Node.js and Express (`server.js`). The record is a JSON file plus uploaded photos in `data/`.
- **Understanding speech:** `src/intent.js` uses simple keyword rules in Telugu, Hindi, English and mixed
  speech, so it works with no AI key.
- **Doctor summary:** `src/summary.js`. It only repeats recorded facts.
- **Voice:** `public/voice.js`. It uses Sarvam AI when a key is set and the browser otherwise.
- **Tests:** `npm test` checks the intent rules.

## Limits of this prototype

- It holds one patient per installation, and the family page has no login.
- Missed-dose alerts are saved on the family page. Sending them by SMS or call needs a provider key.
- The doctor, family or patient can **speak the prescription** ("Paracetamol 500 mg after lunch and dinner,
  5 days"). With `SARVAM_API_KEY` set, Sarvam's chat model (`sarvam-105b`) understands Telugu, Hindi and mixed speech;
  without a key, simple rules handle clear English. Mitra always reads it back before saving.
- Reading handwritten prescription photos automatically is a next step.
- Next steps: importing records from ABHA, booking lab tests at home, comparing medicine prices,
  a home-screen shortcut or power-button launch, and learning each user's accent from her corrections.

## License

MIT

## Live conversation (recommended)

Real-time voice: she taps the mic once and just talks; Mitra answers as it
speaks, and she can interrupt. Built on Sarvam's official Pipecat voice agent.

In a second window:

```
cd voice
pip install -r requirements.txt
python bot.py -t webrtc
```

Keep `npm start` running in the first window. Mitra switches to live mode
automatically when the engine is running (and uses hold-to-talk when it isn't).
