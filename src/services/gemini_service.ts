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
  imagesBase64?: string | string[],
  lat?: number,
  lng?: number,
): Promise<NatureAnalysisResult> {
  const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

  const imagesList: string[] = Array.isArray(imagesBase64)
    ? imagesBase64.filter((img) => typeof img === "string" && img.length > 50).slice(0, 3)
    : typeof imagesBase64 === "string" && imagesBase64.length > 50
    ? [imagesBase64]
    : [];

  console.log(`[ANALYSE_NATURE] 📥 Entrée analyse pour la catégorie : '${category}'`);
  console.log(`[ANALYSE_NATURE] 📍 Coordonnées GPS reçues : ${lat !== undefined && lng !== undefined ? `Lat ${lat}, Lng ${lng}` : 'Non fournies'}`);
  console.log(`[ANALYSE_NATURE] 🔑 GEMINI_API_KEY présente sur le serveur : ${Boolean(geminiKey) ? 'OUI (OK)' : 'NON (ABSENTE)'}`);
  console.log(`[ANALYSE_NATURE] 📸 Nombre de photos transmises à l'analyse IA : ${imagesList.length}`);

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
Tu es un EXPERT MONDIAL EN BOTANIQUE, MYCOLOGIE, ZOOLOGIE ET IDENTIFICATION DE LA NATURE.
Examine attentivement l'image (ou les images sous plusieurs angles : Chapeau, Lames/Pores, Pied/Volva/Anneau) avec la plus haute rigueur scientifique.
La catégorie sélectionnée par l'utilisateur dans l'application est : "${category}".
Précisions anatomiques et pastilles sélectionnées sur le terrain : "${description}".

RÈGLES STRICTES DE COHÉRENCE ET IDENTIFICATION NOMS UNIQUEMENT (SANS AUCUNE DESCRIPTION) :
1. VÉRIFICATION IMPÉRATIVE DE LA CATÉGORIE ("${category}") :
   - Si la photo correspond manifestement à un AUTRE règne ou groupe (par exemple : une plante sous la catégorie "Champignons", ou un animal sous "Arbres") :
     * Renvoie un "confidence_score" de 0.
     * Dans "common_name", indique "Catégorie incorrecte".
     * Dans "species_name", indique "".
     * Dans "description", laisse la chaîne vide "".

2. RIGUEUR MYCOLOGIQUE ET IDENTIFICATION NOMS UNIQUEMENT :
   - Si les photos montrent un champignon (ex: Sarcodon imbricatus / Hydne écailleux, Hydnum repandum / Pied de mouton, Morchella conica / Morille conique, Amanita muscaria / Amanite tue-mouche, Amanita phalloides / Amanite phalloïde, Boletus edulis / Cèpe de Bordeaux, Cantharellus cibarius / Girolle, Russula / Russule, Agaricus, etc.) :
     * Identifie l'espèce exacte avec précision absolue en examinant le chapeau, l'hyménophore (lames/pores/aiguillons), l'anneau, la volve et le pied.
     * Renvoie 'common_name' (Nom commun français exact), 'species_name' (Nom scientifique latin binomial) et 'family'.
     * NE RÉDIGE AUCUNE DESCRIPTION TEXTUELLE. Laisse obligatoirement le champ 'description' à "".

3. VETO OBLIGATOIRE ET STRICT SUR LES PASTILLES TERRAIN ANATOMIQUES :
   Si les précisions terrain ("${description}") contiennent :
   - "Aiguillons" ou "Picots" :
     * ÉLIMINE STRICTEMENT TOUTES LES ESPÈCES À LAMES VRAIES, À PORES OU À TUBES (ex: Lentin, Polypore, Russule, Agaric, Bolet).
     * Tu DOIS restreindre ton identification EXCLUSIVEMENT aux champignons à hydnes / aiguillons pendants (ex: Sarcodon imbricatus / Hydne écailleux, Hydnum repandum / Pied de mouton, Hydnum rufescens, Phellodon, Auriscalpium, Hydnellum, etc.).
   - "Tubes" ou "Pores" :
     * ÉLIMINE STRICTEMENT les espèces à lames vraies ou à aiguillons. Restreins ton identification aux Bolets, Cèpes, Suillus, Leccinum, Gyroporus, Tylopilus et Polypores.
   - "Plis" ou "Chanterelle" :
     * ÉLIMINE les espèces à lames tranchantes détachables. Restreins aux Chanterelles, Girolles et Trompettes (Cantharellus, Craterellus, Pseudocraterellus).
   - "Volve" :
     * Restreins l'identification aux espèces possédant une volve (Amanita, Volvariella).

${geoContext}

Renvoie STRICTEMENT un JSON valide :
{
  "common_name": "Nom commun français exact ou 'Catégorie incorrecte'",
  "species_name": "Nom scientifique latin binomial ou ''",
  "family": "Famille botanique, mycologique ou zoologique",
  "confidence_score": 90,
  "description": ""
}
`;

  const geminiParts: any[] = [{ text: promptText }];
  for (const b64 of imagesList) {
    const cleanB64 = b64.replace(/^data:image\/\w+;base64,/, "");
    geminiParts.push({
      inline_data: { mime_type: "image/jpeg", data: cleanB64 },
    });
  }

  // 🎯 DÉFINITION EXCLUSIVE DES MODÈLES INSTANTANÉS HAUTE DÉBIT ET HAUTE PRÉCISION
  const activeModels = [
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-3.8-flash",
    "gemini-2.0-flash",
    "gemini-2.5-flash"
  ];

  let geminiRes = null;
  let usedModel = "";
  let lastErrorDetail = "";

  for (const modelName of activeModels) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        console.log(`[ANALYSE_NATURE] 🚀 Identification Google Gemini API (${modelName}, essai ${attempt})...`);
        geminiRes = await axios.post(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${geminiKey}`,
          {
            contents: [{ parts: geminiParts }],
            generationConfig: {
              response_mime_type: "application/json",
              temperature: 0.1,
              maxOutputTokens: 150,
            },
          },
          { timeout: 40000 }
        );
        if (geminiRes && geminiRes.data) {
          usedModel = modelName;
          break;
        }
      } catch (modelErr: any) {
        const errMsg = modelErr?.response?.data?.error?.message || modelErr.message || "Erreur inconnue";
        lastErrorDetail = `${modelName}: ${errMsg}`;
        console.error(`[ANALYSE_NATURE] ❌ Échec du modèle (${modelName}, essai ${attempt}) :`, errMsg);
        if (attempt < 3) {
          await new Promise((r) => setTimeout(r, 800));
        }
      }
    }
    if (geminiRes && geminiRes.data) break;
  }

  if (!geminiRes || !geminiRes.data) {
    console.error("[ANALYSE_NATURE] ❌ Aucun modèle Gemini n'a pu répondre. Dernier détail :", lastErrorDetail);
    return {
      success: false,
      commonName: "",
      speciesName: "",
      family: "",
      description: "⚠️ Le service d'analyse IA est temporairement très sollicité. Veuillez relancer l'analyse dans quelques secondes.",
      score: 0,
      engine: "Google Gemini",
      error: lastErrorDetail,
    };
  }

  try {
    const rawText = geminiRes.data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    // 🧹 NETTOYEUR ROBUSTE PARSING MARKDOWN JSON
    const cleanText = rawText
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .trim();

    const jRes = JSON.parse(cleanText);

    const cName = jRes.common_name || jRes.commonName || "";
    const sName = jRes.species_name || jRes.speciesName || "";
    const family = jRes.family || "";
    const desc = jRes.description || "";
    const score = Number(jRes.confidence_score) || 0;

    console.log(`[ANALYSE_NATURE] ✅ Identification Noms Gemini (${usedModel}) : '${cName}' (${sName}) - Score: ${score}%`);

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
      description: "⚠️ Le service d'analyse IA est temporairement très sollicité. Veuillez relancer l'analyse dans quelques secondes.",
      score: 0,
      engine: "Google Gemini",
      error: errorMsg,
    };
  }
}
