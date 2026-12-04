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
  lat?: number,
  lng?: number,
): Promise<NatureAnalysisResult> {
  const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

  console.log(`[ANALYSE_NATURE] 📥 Entrée analyse pour la catégorie : '${category}'`);
  console.log(`[ANALYSE_NATURE] 📍 Coordonnées GPS reçues : ${lat !== undefined && lng !== undefined ? `Lat ${lat}, Lng ${lng}` : 'Non fournies'}`);
  console.log(`[ANALYSE_NATURE] 🔑 GEMINI_API_KEY présente sur le serveur : ${Boolean(geminiKey) ? 'OUI (OK)' : 'NON (ABSENTE)'}`);
  console.log(`[ANALYSE_NATURE] 📸 Image Base64 reçue : ${imageBase64 ? `${imageBase64.length} caractères` : 'Aucune'}`);

  if (!geminiKey) {
    console.warn("[ANALYSE_NATURE] ⚠️ GEMINI_API_KEY non trouvée dans les variables d'environnement.");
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

  const geoContext =
    lat !== undefined && lng !== undefined
      ? `\n[INDICE GÉOLOCALISATION GPS & BIOME]: L'observation se situe aux coordonnées GPS (Latitude: ${lat}, Longitude: ${lng}). Utilise ce contexte géographique comme indice de répartition écologique pour favoriser les espèces locales/indigènes de cette zone géographique, tout en considérant la position GPS comme un facteur de probabilité et non une certitude absolue.`
      : "";

  const promptText = `
Tu es un EXPERT MONDIAL EN BOTANIQUE, ZOOLOGIE ET IDENTIFICATION DE LA NATURE.
Examine l'image soumise avec la plus haute rigueur scientifique.
La catégorie sélectionnée par l'utilisateur dans l'application est : "${category}".

RÈGLES STRICTES DE COHÉRENCE ET IDENTIFICATION MINIMALE ULTRA-RAPIDE :
1. VÉRIFICATION IMPÉRATIVE DE LA CATÉGORIE ("${category}") :
   - Si l'image correspond manifestement à un AUTRE règne ou groupe (par exemple : un animal comme une vipère ou un serpent soumis sous la catégorie "Arbres", ou un insecte soumis sous "Plantes", ou une plante sous "Animaux") :
     * Ne force ABSOLUMENT PAS une identification dans la mauvaise catégorie (ne renvoie JAMAIS une espèce d'arbre pour un animal).
     * Renvoie un "confidence_score" de 0.
     * Dans "common_name", indique "Catégorie incorrecte".
     * Dans "species_name", indique "".
     * Dans "description", rédige un message d'invitation clair et courtois pour réorienter l'utilisateur. Exemple : "Ce n'est pas un arbre, merci d'utiliser l'onglet 'Reptiles' ou 'Animaux'."

2. IDENTIFICATION MINIMALE DE L'ESPÈCE (ECONOMIE MAXIMALE DE TOKENS) :
   - Si le spécimen appartient bien à la catégorie "${category}", identifie l'espèce exacte.
   - Renvoie 'common_name', 'species_name' (nom scientifique latin binomial) et 'family'.
   - Rédige une 'description' ULTRA-COURTE (maximum 1 seule phrase courte). Ne rédige pas de long texte afin de consommer un minimum de tokens et de laisser la priorité aux fiches locales et à la recherche Mode IA.

${geoContext}

Renvoie STRICTEMENT un JSON valide :
{
  "common_name": "Nom commun français exact ou 'Catégorie incorrecte'",
  "species_name": "Nom scientifique latin binomial ou ''",
  "family": "Famille botanique ou zoologique",
  "confidence_score": 90,
  "description": "Une seule phrase ultra-courte de synthèse."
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
    "gemini-2.0-flash",
    "gemini-2.0-flash-lite",
    "gemini-2.5-flash-lite",
    "gemini-3.5-flash-lite"
  ];

  let geminiRes = null;
  let usedModel = "";
  let lastErrorDetail = "";

  for (const modelName of activeModels) {
    try {
      console.log(`[ANALYSE_NATURE] 🚀 Identification ultra-rapide vers Google Gemini API (${modelName})...`);
      geminiRes = await axios.post(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${geminiKey}`,
        {
          contents: [{ parts: geminiParts }],
          generationConfig: {
            response_mime_type: "application/json",
            temperature: 0.1,
            maxOutputTokens: 120,
          },
        },
        { timeout: 35000 }
      );
      if (geminiRes && geminiRes.data) {
        usedModel = modelName;
        break;
      }
    } catch (modelErr: any) {
      const errMsg = modelErr?.response?.data?.error?.message || modelErr.message || "Erreur inconnue";
      lastErrorDetail = `${modelName}: ${errMsg}`;
      console.error(`[ANALYSE_NATURE] ❌ Échec du modèle (${modelName}) :`, errMsg);
    }
  }

  if (!geminiRes || !geminiRes.data) {
    console.error("[ANALYSE_NATURE] ❌ Aucun modèle Gemini n'a pu répondre. Dernier détail :", lastErrorDetail);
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
    const score = Number(jRes.confidence_score) || 0;

    console.log(`[ANALYSE_NATURE] ✅ Identification Gemini (${usedModel}) : '${cName}' (${sName}) - Score: ${score}%`);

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
    console.error("[ANALYSE_NATURE] ❌ Erreur de parsing Gemini:", errorMsg);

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
