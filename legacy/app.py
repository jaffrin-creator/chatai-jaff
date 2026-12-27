"""
A small AI chatbot with a web interface.

It talks to any "OpenAI-compatible" API, so the same code works with:
  - Google Gemini   (free tier)  -> PROVIDER=gemini
  - OpenAI                       -> PROVIDER=openai
  - Ollama (local model)         -> PROVIDER=ollama

Settings live in the .env file next to this one.
"""

import os

import gradio as gr
from dotenv import load_dotenv
from openai import OpenAI

# Load settings from .env into environment variables.
load_dotenv()

# How the assistant should behave. Change this text to change its personality.
SYSTEM_PROMPT = "You are a helpful, friendly assistant. Answer clearly and concisely."

# Ready-made settings for each provider.
PROVIDERS = {
    "gemini": {
        "base_url": "https://generativelanguage.googleapis.com/v1beta/openai/",
        "model": "gemini-2.5-flash",
        "key_env": "GEMINI_API_KEY",
    },
    "openai": {
        "base_url": None,  # None = use OpenAI's default address
        "model": "gpt-4o-mini",
        "key_env": "OPENAI_API_KEY",
    },
    "ollama": {
        "base_url": "http://localhost:11434/v1",
        "model": "llama3.2",
        "key_env": None,  # Ollama does not need a real key
    },
}


def build_client():
    """Create the API client from the .env settings."""
    provider = os.getenv("PROVIDER", "gemini").lower()
    preset = PROVIDERS.get(provider)
    if preset is None:
        raise SystemExit(
            f"Unknown PROVIDER '{provider}'. Use one of: {', '.join(PROVIDERS)}"
        )

    base_url = os.getenv("BASE_URL") or preset["base_url"]
    model = os.getenv("MODEL") or preset["model"]

    # Find the API key: a generic API_KEY wins, otherwise the provider's key.
    api_key = os.getenv("API_KEY")
    if not api_key and preset["key_env"]:
        api_key = os.getenv(preset["key_env"])
    if not api_key and provider == "ollama":
        api_key = "ollama"  # placeholder, ignored by Ollama

    if not api_key:
        raise SystemExit(
            f"No API key found for '{provider}'.\n"
            f"Open .env and set {preset['key_env']}=your_key_here"
        )

    return OpenAI(api_key=api_key, base_url=base_url), model


client, MODEL = build_client()


def chat(message, history):
    """Called by Gradio every time you send a message. Streams the reply."""
    # Turn the chat history into the format the API expects.
    messages = [{"role": "system", "content": SYSTEM_PROMPT}]
    for turn in history:
        messages.append({"role": turn["role"], "content": turn["content"]})
    messages.append({"role": "user", "content": message})

    try:
        stream = client.chat.completions.create(
            model=MODEL, messages=messages, stream=True
        )
        reply = ""
        for chunk in stream:
            piece = chunk.choices[0].delta.content or ""
            reply += piece
            yield reply  # Gradio shows each piece as it arrives
    except Exception as error:  # noqa: BLE001 - show any error to the user
        yield (
            f"**Something went wrong.**\n\n`{error}`\n\n"
            "Check that your API key in `.env` is correct and that the model "
            "name is valid."
        )


demo = gr.ChatInterface(
    fn=chat,
    type="messages",
    title="My AI Assistant",
    description=f"Powered by `{MODEL}`. Type a message to start chatting.",
)

if __name__ == "__main__":
    demo.launch(inbrowser=True)
