import axios from "axios";

export interface NatureAnalysisResult {
  success: boolean;
  commonName: string;
  speciesName: string;
  family: string;
  description: string;
  score: number;
  engine: string;
  error?: string;
}

export async function analyzeFauneWithGemini(
  category: string,
  description: string,
  imageBase64?: string,
): Promise<NatureAnalysisResult> {
  const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

  console.log(`[ANALYSE_ANIMAUX] 📥 Entrée analyse pour la catégorie : '${category}'`);
  console.log(`[ANALYSE_ANIMAUX] 🔑 GEMINI_API_KEY présente sur le serveur : ${Boolean(geminiKey) ? 'OUI (OK)' : 'NON (ABSENTE)'}`);
  console.log(`[ANALYSE_ANIMAUX] 📸 Image Base64 reçue : ${imageBase64 ? `${imageBase64.length} caractères` : 'Aucune'}`);

  if (!geminiKey) {
    console.warn("[ANALYSE_ANIMAUX] ⚠️ GEMINI_API_KEY non trouvée dans les variables d'environnement.");
    return {
      success: false,
      commonName: "",
      speciesName: "",
      family: "",
      description: "⚠️ GEMINI_API_KEY non configurée sur le serveur Render. Veuillez ajouter GEMINI_API_KEY dans le Dashboard Render.",
      score: 0,
      engine: "Aucun",
      error: "GEMINI_API_KEY absente du serveur Render.",
    };
  }

  const promptText = `
Tu es un EXPERT MONDIAL EN ZOOLOGIE ET EN IDENTIFICATION DE LA FAUNE ET DES TRACES.
Examine la photo avec la plus haute précision. Identifie l'espèce exacte observée (${category}).
- Si c'est un chevreuil, renvoie "Chevreuil d'Europe" (Capreolus capreolus).
- Si c'est un sanglier, renvoie "Sanglier d'Europe" (Sus scrofa).
- Si c'est un escargot, renvoie "Escargot de Bourgogne" (Helix pomatia) ou l'espèce exacte.
- Si c'est une tortue, renvoie "Cistude d'Europe" (Emys orbicularis) ou l'espèce exacte.

Renvoie STRICTEMENT un JSON valide :
{
  "common_name": "Nom commun français exact",
  "species_name": "Nom scientifique latin binomial",
  "family": "Famille zoologique",
  "confidence_score": 90,
  "description": "Description détaillée de l'espèce observée, ses caractéristiques physiques, son habitat, son régime alimentaire et son comportement."
}
`;

  const geminiParts: any[] = [{ text: promptText }];
  if (imageBase64 && imageBase64.length > 50) {
    const cleanB64 = imageBase64.replace(/^data:image\/\w+;base64,/, "");
    geminiParts.push({
      inline_data: { mime_type: "image/jpeg", data: cleanB64 },
    });
  }

  const activeModels = [
    "gemini-2.5-flash",
    "gemini-2.0-flash",
    "gemini-2.5-flash-lite",
    "gemini-1.5-flash-latest"
  ];

  let geminiRes = null;
  let usedModel = "";
  let lastErrorDetail = "";

  for (const modelName of activeModels) {
    try {
      console.log(`[ANALYSE_ANIMAUX] 🚀 Tentative visuelle vers Google Gemini API (${modelName})...`);
      geminiRes = await axios.post(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${geminiKey}`,
        {
          contents: [{ parts: geminiParts }],
          generationConfig: { response_mime_type: "application/json", temperature: 0.1 },
        },
        { timeout: 20000 }
      );
      if (geminiRes && geminiRes.data) {
        usedModel = modelName;
        break;
      }
    } catch (modelErr: any) {
      const errMsg = modelErr?.response?.data?.error?.message || modelErr.message || "Erreur inconnue";
      lastErrorDetail = `${modelName}: ${errMsg}`;
      console.error(`[ANALYSE_ANIMAUX] ❌ Échec du modèle (${modelName}) :`, errMsg);
    }
  }

  if (!geminiRes || !geminiRes.data) {
    console.error("[ANALYSE_ANIMAUX] ❌ Aucun modèle Gemini n'a pu répondre. Dernier détail :", lastErrorDetail);
    return {
      success: false,
      commonName: "",
      speciesName: "",
      family: "",
      description: `⚠️ Échec de l'API Gemini (${lastErrorDetail}).`,
      score: 0,
      engine: "Google Gemini",
      error: lastErrorDetail,
    };
  }

  try {
    const geminiText = geminiRes.data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    const jRes = JSON.parse(geminiText);

    const cName = jRes.common_name || jRes.commonName || "";
    const sName = jRes.species_name || jRes.speciesName || "";
    const family = jRes.family || "";
    const desc = jRes.description || "";
    const score = Number(jRes.confidence_score) || 90;

    console.log(`[ANALYSE_ANIMAUX] ✅ Résultat Gemini (${usedModel}) obtenu : '${cName}' (${sName}) - Score: ${score}%`);

    return {
      success: true,
      commonName: cName,
      speciesName: sName,
      family: family,
      description: desc,
      score: score,
      engine: `Google Gemini (${usedModel})`,
    };
  } catch (err: any) {
    const errorMsg = err?.message || "Erreur de parsing JSON Gemini";
    console.error("[ANALYSE_ANIMAUX] ❌ Erreur de parsing Gemini:", errorMsg);

    return {
      success: false,
      commonName: "",
      speciesName: "",
      family: "",
      description: `⚠️ Erreur de réponse Gemini (${errorMsg}).`,
      score: 0,
      engine: "Google Gemini",
      error: errorMsg,
    };
  }
}
