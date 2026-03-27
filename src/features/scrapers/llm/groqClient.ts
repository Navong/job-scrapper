import Groq from "groq-sdk";

export const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// Free tier: llama-3.3-70b-versatile (best quality), llama3-8b-8192 (fastest)
export const GROQ_TEXT_MODEL = process.env.GROQ_TEXT_MODEL ?? "llama-3.3-70b-versatile";
