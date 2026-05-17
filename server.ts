import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Gemini API Initialization (Lazy)
  const genAI = process.env.GEMINI_API_KEY 
    ? new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      }) 
    : null;

  // API Route: Generate Hook
  app.post("/api/generate-hook", async (req, res) => {
    try {
      if (!genAI) {
        return res.status(500).json({ error: "Gemini API Key not configured." });
      }

      const { niche, trend } = req.body;
      
      const prompt = `You are a viral content strategist for Indian Gen Z creators. 
      Generate 3 highly engaging hooks for a Reel/TikTok in the ${niche} niche based on this trend: "${trend}".
      The hooks should be punchy, culturally relevant to India, and use a mix of English and Hindi (Hinglish).
      Return only a JSON array of strings. No markdown formatting.`;

      const result = await genAI.models.generateContent({
        model: "gemini-1.5-flash",
        contents: prompt
      });
      
      const text = result.text;
      if (!text) throw new Error("No response from Gemini");

      // Attempt to parse JSON
      const cleanText = text.replace(/```json|```/g, "").trim();
      res.json({ hooks: JSON.parse(cleanText) });
    } catch (error: any) {
      console.error("Gemini Error:", error);
      
      // Check for quota exceeded (429)
      if (error?.status === 429 || error?.message?.includes("429") || error?.message?.includes("quota")) {
        return res.status(429).json({ 
          error: "QUOTA_EXCEEDED",
          message: "Our AI brain is currently overwhelmed by virality. Please try again in 60 seconds." 
        });
      }
      
      res.status(500).json({ error: "INTERNAL_ERROR", message: "Failed to generate hooks." });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
