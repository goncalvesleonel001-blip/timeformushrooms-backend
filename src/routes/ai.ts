import { Router, Request, Response } from "express";
import { analyzeFauneWithGemini, analyzeAudioWithBioacoustics } from "../services/gemini_service";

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
    res.status(200).json({
      success: true,
      message: "API IA opérationnelle (Moteur Google Gemini 2.0 Flash / BirdNET)",
    });
  },
);

/**
 * Analyse Nature Visuelle (Google Gemini 2.0 Flash).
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
          : "Nature";

      const description =
        typeof req.body.description === "string"
          ? req.body.description.trim()
          : "";

      // 🛡️ REGLE UNIQUE PHOTO : Prendre uniquement la 1ere photo transmise
      const imageBase64 =
        typeof req.body.imageBase64 === "string"
          ? req.body.imageBase64.trim()
          : (typeof req.body.allImagesBase64 === "object" && Array.isArray(req.body.allImagesBase64) && req.body.allImagesBase64.length > 0
              ? req.body.allImagesBase64[0]
              : "");

      const lat =
        typeof req.body.lat === "number"
          ? req.body.lat
          : (typeof req.body.latitude === "number" ? req.body.latitude : undefined);

      const lng =
        typeof req.body.lng === "number"
          ? req.body.lng
          : (typeof req.body.longitude === "number" ? req.body.longitude : undefined);

      const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

      console.log(`[ANALYSE_NATURE] 🌐 Route /ai/analyze appelée. Catégorie : '${category}' | GPS: ${lat}, ${lng}`);

      const geminiResult = await analyzeFauneWithGemini(category, description, imageBase64, lat, lng);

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
      } else {
        res.status(200).json({
          success: false,
          error: geminiResult.error || "Service d'analyse visuelle momentanément indisponible.",
          commonName: "",
          speciesName: "",
          score: 0,
        });
        return;
      }
    } catch (error: unknown) {
      console.error("[ANALYSE_NATURE] ❌ AI ANALYZE ERROR:", error);

      res.status(200).json({
        success: false,
        error: "Erreur lors du traitement de l'analyse visuelle.",
        commonName: "",
        speciesName: "",
        score: 0,
      });
    }
  },
);

/**
 * 🎙️ Reconnaissance Bioacoustique (Chants d'Oiseaux / Cris d'Animaux).
 * POST /ai/analyze_audio
 */
router.post(
  "/analyze_audio",
  async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    try {
      const audioBase64 = typeof req.body.audioBase64 === "string" ? req.body.audioBase64.trim() : "";
      const lat = typeof req.body.lat === "number" ? req.body.lat : undefined;
      const lng = typeof req.body.lng === "number" ? req.body.lng : undefined;

      console.log(`[BIOACOUSTIQUE] 🎙️ Route /ai/analyze_audio appelée. Taille audio : ${audioBase64.length} car.`);

      const audioResult = await analyzeAudioWithBioacoustics(audioBase64, lat, lng);

      res.status(200).json(audioResult);
    } catch (error: unknown) {
      console.error("[BIOACOUSTIQUE] ❌ AI AUDIO ANALYZE ERROR:", error);
      res.status(200).json({
        success: false,
        error: "Erreur lors du traitement de l'analyse bioacoustique.",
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
    res.status(200).json({
      success: true,
      message: "L'analyse est complétée pour cette fiche.",
    });
  },
);

export default router;
