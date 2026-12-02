import { Router, Request, Response } from "express";

import {
  analyzeNature,
  analyzeNatureImage,
  continueNatureConversation,
  testOpenAI,
} from "../services/openai_service";

import { analyzeFauneWithGemini } from "../services/gemini_service";

const router = Router();

/**
 * Test simple de la connexion IA.
 * GET /ai/test
 */
router.get(
  "/test",
  async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    try {
      const result = await testOpenAI();

      res.status(200).json({
        success: true,
        result,
      });
    } catch (error: unknown) {
      console.error("AI TEST ERROR:", error);

      const message =
        error instanceof Error
          ? error.message
          : "Erreur inconnue pendant le test IA.";

      res.status(500).json({
        success: false,
        error: message,
      });
    }
  },
);

/**
 * Première analyse.
 * POST /ai/analyze
 */
router.post(
  "/analyze",
  async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    try {
      const category =
        typeof req.body.category === "string"
          ? req.body.category.trim()
          : "Animaux";

      const description =
        typeof req.body.description === "string"
          ? req.body.description.trim()
          : "";

      const imageBase64 =
        typeof req.body.imageBase64 === "string"
          ? req.body.imageBase64.trim()
          : (typeof req.body.allImagesBase64 === "object" && Array.isArray(req.body.allImagesBase64) && req.body.allImagesBase64.length > 0
              ? req.body.allImagesBase64[0]
              : "");

      const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

      console.log(`[ANALYSE_ANIMAUX] 🌐 Route /ai/analyze appelée. Catégorie : '${category}'`);
      console.log(`[ANALYSE_ANIMAUX] 🔑 Clé GEMINI_API_KEY présente : ${Boolean(geminiKey) ? 'OUI' : 'NON'}`);
      console.log(`[ANALYSE_ANIMAUX] 🔑 Clé OPENAI_API_KEY présente : ${Boolean(process.env.OPENAI_API_KEY) ? 'OUI' : 'NON'}`);

      // 🐾 UTILISATION PRIORITAIRE DE GEMINI 2.0 FLASH VISION POUR TOUTE ANALYSE FAUNE / VISUELLE
      if (geminiKey || category.toLowerCase().includes("anim") || category.toLowerCase().includes("faun") || category.toLowerCase().includes("trace")) {
        const geminiResult = await analyzeFauneWithGemini(category, description, imageBase64);

        if (geminiResult.success && geminiResult.commonName.length > 0) {
          res.status(200).json({
            success: true,
            commonName: geminiResult.commonName,
            speciesName: geminiResult.speciesName,
            family: geminiResult.family,
            description: geminiResult.description,
            score: geminiResult.score,
            engine: geminiResult.engine,
          });
          return;
        } else if (!process.env.OPENAI_API_KEY) {
          res.status(200).json({
            success: false,
            error: geminiResult.error || "GEMINI_API_KEY requise sur le serveur Render.",
            commonName: "",
            speciesName: "",
            score: 0,
          });
          return;
        }
      }

      // 🌿 REPLI SECOURS VERS OPENAI SI GEMINI NON PRÉSENT
      const result =
        imageBase64.length > 0
          ? await analyzeNatureImage(
              category,
              description,
              imageBase64,
            )
          : await analyzeNature(
              category,
              description,
            );

      res.status(200).json({
        success: true,
        message: result.message,
        commonName: category,
        speciesName: "",
        score: 80,
        responseId: result.responseId,
      });
    } catch (error: unknown) {
      console.error("[ANALYSE_ANIMAUX] ❌ AI ANALYZE ERROR:", error);

      const message =
        error instanceof Error
          ? error.message
          : "Erreur inconnue pendant l'analyse.";

      res.status(200).json({
        success: false,
        error: message,
        commonName: "",
        speciesName: "",
        score: 0,
      });
    }
  },
);

/**
 * Suite de la conversation.
 * POST /ai/continue
 */
router.post(
  "/continue",
  async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    try {
      const previousResponseId =
        typeof req.body.previousResponseId === "string"
          ? req.body.previousResponseId.trim()
          : "";

      const userMessage =
        typeof req.body.userMessage === "string"
          ? req.body.userMessage.trim()
          : "";

      const imageBase64 =
        typeof req.body.imageBase64 === "string"
          ? req.body.imageBase64.trim()
          : "";

      const result =
        await continueNatureConversation(
          previousResponseId,
          userMessage,
          imageBase64.length > 0
            ? imageBase64
            : undefined,
        );

      res.status(200).json({
        success: true,
        message: result.message,
        responseId: result.responseId,
      });
    } catch (error: unknown) {
      console.error("[ANALYSE_ANIMAUX] ❌ AI CONTINUE ERROR:", error);

      const message =
        error instanceof Error
          ? error.message
          : "Erreur inconnue pendant la conversation.";

      res.status(200).json({
        success: false,
        error: message,
      });
    }
  },
);

export default router;
