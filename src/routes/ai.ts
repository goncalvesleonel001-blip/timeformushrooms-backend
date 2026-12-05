import { Router, Request, Response } from "express";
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
    res.status(200).json({
      success: true,
      message: "API IA opérationnelle (Moteur Google Gemini)",
    });
  },
);

/**
 * Analyse Nature Visuelle (Google Gemini).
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

      // 🛡️ REGLE PHOTOS : Récupérer jusqu'à 3 photos transmises pour l'analyse multi-angles (Chapeau, Lames, Pied)
      let imagesBase64List: string[] = [];
      if (typeof req.body.allImagesBase64 === "object" && Array.isArray(req.body.allImagesBase64) && req.body.allImagesBase64.length > 0) {
        imagesBase64List = req.body.allImagesBase64.filter((img: any) => typeof img === "string" && img.length > 50).slice(0, 3);
      } else if (typeof req.body.imageBase64 === "string" && req.body.imageBase64.length > 50) {
        imagesBase64List = [req.body.imageBase64.trim()];
      }

      const lat =
        typeof req.body.lat === "number"
          ? req.body.lat
          : (typeof req.body.latitude === "number" ? req.body.latitude : undefined);

      const lng =
        typeof req.body.lng === "number"
          ? req.body.lng
          : (typeof req.body.longitude === "number" ? req.body.longitude : undefined);

      console.log(`[ANALYSE_NATURE] 🌐 Route /ai/analyze appelée. Catégorie : '${category}' | Photos: ${imagesBase64List.length} | GPS: ${lat}, ${lng}`);
      if (description.trim().length > 0) {
        console.log(`[ANALYSE_NATURE] 🏷️ Précisions / Pastilles terrain transmises : "${description}"`);
      }

      const geminiResult = await analyzeFauneWithGemini(category, description, imagesBase64List, lat, lng);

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
