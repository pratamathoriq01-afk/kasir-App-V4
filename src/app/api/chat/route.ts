import { streamText } from "ai";
import { google } from "@ai-sdk/google";
import { openai, createOpenAI } from "@ai-sdk/openai";
import { anthropic } from "@ai-sdk/anthropic";
import { groq } from "@ai-sdk/groq";
import { createDeepSeek } from "@ai-sdk/deepseek";

export const dynamic = "force-dynamic";

// NVIDIA NIM OpenAI-Compatible Providers
const nvidiaDeepSeek = createOpenAI({
  apiKey: process.env.NVIDIA_DEEPSEEK_API_KEY || "",
  baseURL: "https://integrate.api.nvidia.com/v1",
});

const nvidiaMuse = createOpenAI({
  apiKey: process.env.NVIDIA_MUSE_API_KEY || "",
  baseURL: "https://integrate.api.nvidia.com/v1",
});

const nvidiaGemma = createOpenAI({
  apiKey: process.env.NVIDIA_GEMMA_API_KEY || "",
  baseURL: "https://integrate.api.nvidia.com/v1",
});

// Direct DeepSeek Provider
const deepseek = createDeepSeek({
  apiKey: process.env.DEEPSEEK_API_KEY || "",
});

export async function POST(req: Request) {
  try {
    const { messages, modelPreference } = await req.json();

    // 💡 PILIHAN MODEL BERDASARKAN SETTING ATAU PREFERENSI
    let activeModel;

    switch (modelPreference) {
      case "deepseek-v4":
      case "nvidia-deepseek":
        activeModel = nvidiaDeepSeek("deepseek-ai/deepseek-v4-pro-0813");
        break;
      case "muse-glimmer":
      case "nvidia-muse":
        activeModel = nvidiaMuse("meta/muse-glimmer-30b");
        break;
      case "diffusiongemma":
      case "nvidia-gemma":
        activeModel = nvidiaGemma("google/diffusiongemma-26b-a4b-it");
        break;
      case "openai":
        activeModel = openai("gpt-4o-mini");
        break;
      case "claude":
      case "anthropic":
        activeModel = anthropic("claude-3-5-haiku-20241022");
        break;
      case "groq":
        activeModel = groq("llama-3.3-70b-versatile");
        break;
      case "deepseek":
        activeModel = deepseek("deepseek-chat");
        break;
      case "gemini":
      default:
        // Default to NVIDIA DeepSeek V4 Pro if available, fallback to Gemini
        if (process.env.NVIDIA_DEEPSEEK_API_KEY) {
          activeModel = nvidiaDeepSeek("deepseek-ai/deepseek-v4-pro-0813");
        } else {
          activeModel = google("gemini-1.5-flash");
        }
        break;
    }

    const result = streamText({
      model: activeModel,
      messages,
      system:
        "Anda adalah Asisten Kasir Pintar & AI Financial Advisor resmi Kedai Nyamleng Malang. Tugas Anda membantu kasir dan pemilik toko menganalisis penjualan, merekomendasikan strategi produk, dan menjawab pertanyaan dengan ramah, profesional, dan presisi berbasis data keuangan.",
    });

    return result.toTextStreamResponse();
  } catch (error) {
    console.error("Terjadi kesalahan pada AI Server:", error);
    return new Response(
      JSON.stringify({ error: "Gagal memproses permintaan AI" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
