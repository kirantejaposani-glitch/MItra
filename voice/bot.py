"""Mitra live voice engine.

Real-time conversation with streaming speech, built on Pipecat with Sarvam AI,
following Sarvam's official guide "Build a voice agent with Pipecat":
  https://docs.sarvam.ai/api/integration/build-voice-agent-with-pipecat

She just talks; Sarvam detects when she stops, the model answers and the
reply is spoken as it is generated. She can interrupt Mitra at any time.

What Mitra knows about her (name, medicines, notes, family guidance) comes
from the Mitra server, and every finished turn is sent back to it, so it can
save symptoms, raise family alerts and show the doctor QR on her screen.

Run:  python bot.py -t webrtc            (the Mitra server proxies to port 7860)
Needs SARVAM_API_KEY. MITRA_URL defaults to http://localhost:3000.
"""
import asyncio
import os
import time

import aiohttp
from dotenv import load_dotenv
from loguru import logger
from pipecat.frames.frames import EndFrame, LLMRunFrame, TTSSpeakFrame
from pipecat.pipeline.pipeline import Pipeline
from pipecat.pipeline.worker import PipelineWorker
from pipecat.processors.aggregators.llm_context import LLMContext
from pipecat.processors.aggregators.llm_response_universal import LLMContextAggregatorPair, LLMUserAggregatorParams
from pipecat.runner.types import RunnerArguments
from pipecat.runner.utils import create_transport
from pipecat.services.sarvam.llm import SarvamLLMService
from pipecat.services.sarvam.stt import SarvamSTTService
from pipecat.services.sarvam.tts import SarvamTTSService
from pipecat.transports.base_transport import TransportParams
from pipecat.turns.user_start import ExternalUserTurnStartStrategy
from pipecat.turns.user_stop import ExternalUserTurnStopStrategy
from pipecat.turns.user_turn_strategies import UserTurnStrategies
from pipecat.workers.runner import WorkerRunner

# Same .env as the Mitra server (one folder up), then a local one if present.
load_dotenv(os.path.join(os.path.dirname(__file__), "..", ".env"))
load_dotenv(override=True)

MITRA_URL = os.getenv("MITRA_URL", "http://localhost:3000")
# A warm voice for Telugu / Hindi / English; change with SARVAM_TTS_SPEAKER.
VOICE = os.getenv("SARVAM_TTS_SPEAKER", "priya")
# Words that mean "show the doctor / the prescription": acted on the moment she
# finishes speaking, without waiting for the AI.
DOCTOR_WORDS = ("doctor", "dr ", "డాక్టర్", "డాక్టరు", "వైద్యుడ", "डॉक्टर", "डाक्टर")
SHOP_WORDS = ("medical shop", "pharmacy", "మెడికల్ షాప్", "మందుల షాప్", "मेडिकल", "दवा की दुकान")

# Elderly people pause while talking: wait this long after she stops before
# deciding she has finished (Pipecat's default is 0.5 s, too quick for her).
PAUSE_SECONDS = float(os.getenv("LIVE_PAUSE_SECONDS", "1.5"))

# End the conversation after this many seconds with nothing said.
IDLE_SECONDS = int(os.getenv("LIVE_IDLE_SECONDS", "60"))


async def mitra_get(path):
    async with aiohttp.ClientSession() as http:
        async with http.get(f"{MITRA_URL}{path}") as res:
            return await res.json()


async def mitra_post(path, body):
    try:
        async with aiohttp.ClientSession() as http:
            async with http.post(f"{MITRA_URL}{path}", json=body) as res:
                return await res.json()
    except Exception as err:  # the conversation must go on even if this fails
        logger.warning(f"Mitra server not reachable: {err}")
        return {}


async def bot(runner_args: RunnerArguments):
    """One conversation with her."""
    if not os.getenv("SARVAM_API_KEY"):
        logger.error("SARVAM_API_KEY is not set: live voice needs it.")
        return

    ctx = await mitra_get("/api/voice/context")
    language = ctx.get("language", "te-IN")

    transport = await create_transport(
        runner_args,
        {"webrtc": lambda: TransportParams(audio_in_enabled=True, audio_out_enabled=True)},
    )

    stt = SarvamSTTService(
        api_key=os.getenv("SARVAM_API_KEY"),
        # Sarvam detects when she stops speaking; "unknown" also handles mixed languages.
        settings=SarvamSTTService.Settings(
            vad_signals=True,
            language="unknown",
            # Hear her sooner, also while Mitra is talking, so she can interrupt.
            high_vad_sensitivity=True,
        ),
    )
    tts = SarvamTTSService(
        api_key=os.getenv("SARVAM_API_KEY"),
        settings=SarvamTTSService.Settings(
            model="bulbul:v3", voice=VOICE, language=language,
            min_buffer_size=30,  # start speaking sooner (Sarvam minimum)
        ),
    )
    llm = SarvamLLMService(
        api_key=os.getenv("SARVAM_API_KEY"),
        settings=SarvamLLMService.Settings(
            model="sarvam-105b",
            # Sarvam production guide: "none" turns thinking OFF for voice
            # (first word in ~0.3 s instead of ~9 s). "low" still thinks.
            reasoning_effort="none",
            max_tokens=120,  # short replies: easier to follow, easier to interrupt
        ),
    )

    messages = [{"role": "system", "content": ctx["system"]}]
    context = LLMContext(messages)
    aggregators = LLMContextAggregatorPair(
        context,
        user_params=LLMUserAggregatorParams(
            user_turn_strategies=UserTurnStrategies(
                # Sarvam hears her start: Mitra stops talking at once.
                start=[ExternalUserTurnStartStrategy(enable_interruptions=True)],
                # ...but Mitra only answers after a real pause.
                stop=[ExternalUserTurnStopStrategy(timeout=PAUSE_SECONDS)],
            ),
        ),
    )

    pipeline = Pipeline([
        transport.input(),
        stt,
        aggregators.user(),
        llm,
        tts,
        transport.output(),
        aggregators.assistant(),
    ])

    # Our own idle rule (below) ends the call; Pipecat's 5-minute one is too long.
    worker = PipelineWorker(pipeline, idle_timeout_secs=None)
    runner = WorkerRunner(handle_sigint=runner_args.handle_sigint)
    await runner.add_workers(worker)

    # Each finished exchange goes to the Mitra server: it saves symptoms,
    # raises alerts and tells her screen to show the doctor QR, etc.
    turn = {"user": "", "last": time.monotonic(), "ended": False}

    @stt.event_handler("on_speech_started")
    async def on_speech_started(service, *args):
        logger.info("🎤 Sarvam heard her start speaking")

    @aggregators.user().event_handler("on_user_turn_started")
    async def on_user_turn_started(aggregator, *args):
        turn["last"] = time.monotonic()
        logger.info("✋ Her turn started: Mitra should stop talking now")

    @aggregators.user().event_handler("on_user_turn_stopped")
    async def on_user_turn_stopped(aggregator, strategy, message):
        turn["user"] = (getattr(message, "content", None) or "").strip()
        turn["last"] = time.monotonic()
        said = f" {turn['user'].lower()} "
        if any(w in said for w in DOCTOR_WORDS):
            await mitra_post("/api/voice/action", {"action": "doctor"})
        elif any(w in said for w in SHOP_WORDS):
            await mitra_post("/api/voice/action", {"action": "prescription"})

    @aggregators.assistant().event_handler("on_assistant_turn_stopped")
    async def on_assistant_turn_stopped(aggregator, message):
        said = (getattr(message, "content", None) or "").strip()
        turn["last"] = time.monotonic()
        if turn["user"]:
            await mitra_post("/api/voice/turn", {"user": turn["user"], "assistant": said})
            turn["user"] = ""

    async def end_when_idle():
        """Nothing said for IDLE_SECONDS: say goodbye and hang up."""
        while not turn["ended"]:
            await asyncio.sleep(5)
            if time.monotonic() - turn["last"] < IDLE_SECONDS:
                continue
            turn["ended"] = True
            logger.info(f"No talk for {IDLE_SECONDS}s: ending the conversation")
            await worker.queue_frames([TTSSpeakFrame(ctx["goodbye"])])
            await asyncio.sleep(6)  # let the goodbye play
            await mitra_post("/api/voice/ended", {})  # her screen stops listening
            await worker.queue_frames([EndFrame()])

    @transport.event_handler("on_client_connected")
    async def on_client_connected(transport, client):
        logger.info("She connected")
        turn["last"] = time.monotonic()
        messages.append({"role": "system", "content": ctx["greeting"]})
        await worker.queue_frames([LLMRunFrame()])
        asyncio.create_task(end_when_idle())

    @transport.event_handler("on_client_disconnected")
    async def on_client_disconnected(transport, client):
        logger.info("She hung up")
        turn["ended"] = True
        await runner.cancel()

    await runner.run()


if __name__ == "__main__":
    from pipecat.runner.run import main

    main()
