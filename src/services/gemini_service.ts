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

RÈGLES STRICTES DE COHÉRENCE ET IDENTIFICATION NOMS UNIQUEMENT (SANS AUCUNE DESCRIPTION) :
1. VÉRIFICATION IMPÉRATIVE DE LA CATÉGORIE ("${category}") :
   - Si l'image correspond manifestement à un AUTRE règne ou groupe (par exemple : un animal comme une vipère ou un serpent soumis sous la catégorie "Arbres", ou un insecte soumis sous "Plantes", ou une plante sous "Animaux") :
     * Ne force ABSOLUMENT PAS une identification dans la mauvaise catégorie (ne renvoie JAMAIS une espèce d'arbre pour un animal).
     * Renvoie un "confidence_score" de 0.
     * Dans "common_name", indique "Catégorie incorrecte".
     * Dans "species_name", indique "".
     * Dans "description", laisse la chaîne vide "".

2. RENVOI UNIQUEMENT DU NOM COMMUN ET DU NOM SCIENTIFIQUE :
   - Si le spécimen appartient bien à la catégorie "${category}", identifie l'espèce exacte.
   - Renvoie 'common_name', 'species_name' (nom scientifique latin binomial) et 'family'.
   - NE RÉDIGE AUCUNE DESCRIPTION TEXTUELLE. Laisse obligatoirement le champ 'description' à "".

${geoContext}

Renvoie STRICTEMENT un JSON valide :
{
  "common_name": "Nom commun français exact ou 'Catégorie incorrecte'",
  "species_name": "Nom scientifique latin binomial ou ''",
  "family": "Famille botanique ou zoologique",
  "confidence_score": 90,
  "description": ""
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
    "gemini-3.8-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-2.0-flash-exp",
    "gemini-2.5-flash",
    "gemini-2.0-flash"
  ];

  let geminiRes = null;
  let usedModel = "";
  let lastErrorDetail = "";

  for (const modelName of activeModels) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        console.log(`[ANALYSE_NATURE] 🚀 Identification Google Gemini API (${modelName}, essai ${attempt})...`);
        geminiRes = await axios.post(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${geminiKey}`,
          {
            contents: [{ parts: geminiParts }],
            generationConfig: {
              response_mime_type: "application/json",
              temperature: 0.1,
              maxOutputTokens: 80,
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
        console.error(`[ANALYSE_NATURE] ❌ Échec du modèle (${modelName}, essai ${attempt}) :`, errMsg);
        if (attempt === 1) {
          await new Promise((r) => setTimeout(r, 600));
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
    const geminiText = geminiRes.data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    const jRes = JSON.parse(geminiText);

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

/**
 * 🎙️ RECONNAISSANCE BIOACOUSTIQUE ROBUSTE VIA GOOGLE FILES API MULTIMODALE
 */
export async function analyzeAudioWithBioacoustics(
  audioBase64: string,
  lat?: number,
  lng?: number,
): Promise<NatureAnalysisResult> {
  const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

  console.log(`[BIOACOUSTIQUE] 📥 Entrée analyse audio. Taille reçue : ${audioBase64 ? audioBase64.length : 0} car.`);

  if (!geminiKey || !audioBase64 || audioBase64.length < 100) {
    return {
      success: false,
      commonName: "",
      speciesName: "",
      family: "",
      description: "",
      score: 0,
      engine: "Bioacoustique",
      error: "Données audio insuffisantes ou clé API non configurée.",
    };
  }

  const promptText = `
Tu es un EXPERT BIOACOUSTICIEN MONDIAL EN RECONNAISSANCE DES CHANTS D'OISEAUX ET CRIS D'ANIMAUX.
Ecoute attentivement cet extrait audio.
Identifie l'espèce animale ou l'oiseau qui émet ce chant, sifflement, croassement ou cri (ex: Merle noir, Chouette hulule, Cerf élaphe, Grenouille verte, Chevreuil, Rossignol, Rouge-gorge, Mésange charbonnière, Pinson des arbres, etc.).

RÈGLES STRICTES :
1. Si l'extrait contient un chant d'oiseau ou un cri d'animal identifiable :
   - Renvoie 'common_name' (Nom commun français exact), 'species_name' (Nom scientifique latin binomial) et 'family'.
   - Renvoie 'confidence_score' entre 40 et 100.
2. Si le son ne contient que du bruit de fond, de la voix humaine parlée ou aucun animal identifiable :
   - Renvoie 'confidence_score' à 0.
   - Dans 'common_name', renvoie "".
   - Dans 'species_name', renvoie "".
3. NE RÉDIGE AUCUNE DESCRIPTION TEXTUELLE. Laisse 'description' à "".

Renvoie STRICTEMENT un JSON valide :
{
  "common_name": "Nom commun français",
  "species_name": "Nom latin binomial",
  "family": "Famille zoologique ou ornithologique",
  "confidence_score": 90,
  "description": ""
}
`;

  const cleanB64 = audioBase64.replace(/^data:audio\/\w+;base64,/, "").trim();
  const audioBuffer = Buffer.from(cleanB64, "base64");

  console.log(`[BIOACOUSTIQUE] 🔊 Audio Buffer décodé : ${audioBuffer.length} octets (~${(audioBuffer.length / 1024).toFixed(1)} KB)`);

  // 1. TENTATIVE 1 : VIA GOOGLE UPLOAD FILES API (STRATÉGIE OFFICIELLE GOOGLE AUDIO)
  try {
    console.log("[BIOACOUSTIQUE] 🚀 Téléversement du fichier audio vers Google Files API...");
    const uploadRes = await axios.post(
      `https://generativelanguage.googleapis.com/upload/v1beta/files?key=${geminiKey}`,
      audioBuffer,
      {
        headers: {
          "X-Goog-Upload-Command": "start, upload, finalize",
          "X-Goog-Upload-Header-Content-Length": audioBuffer.length.toString(),
          "X-Goog-Upload-Header-Content-Type": "audio/aac",
          "Content-Type": "audio/aac",
        },
        timeout: 20000,
      }
    );

    const fileUri = uploadRes.data?.file?.uri;
    const mimeType = uploadRes.data?.file?.mimeType || "audio/aac";

    if (fileUri) {
      console.log(`[BIOACOUSTIQUE] ✅ Fichier audio téléversé sur Google Files : URI='${fileUri}' (Type: ${mimeType})`);

      // 🎯 DÉFINITION EXCLUSIVE DES MODÈLES RÉCLAMÉS PAR L'API GOOGLE AUDIO
      const activeModels = [
        "gemini-3.8-flash",
        "gemini-3.5-flash-lite",
        "gemini-3.5-flash",
        "gemini-2.0-flash-exp",
        "gemini-2.5-flash",
        "gemini-2.0-flash"
      ];

      for (const modelName of activeModels) {
        try {
          console.log(`[BIOACOUSTIQUE] 🚀 Analyse Bioacoustique Google Files (${modelName})...`);
          const genRes = await axios.post(
            `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${geminiKey}`,
            {
              contents: [
                {
                  parts: [
                    { text: promptText },
                    {
                      file_data: {
                        mime_type: mimeType,
                        file_uri: fileUri,
                      },
                    },
                  ],
                },
              ],
              generationConfig: {
                response_mime_type: "application/json",
                temperature: 0.1,
                maxOutputTokens: 80,
              },
            },
            { timeout: 30000 }
          );

          if (genRes.data?.candidates?.[0]?.content?.parts?.[0]?.text) {
            const jRes = JSON.parse(genRes.data.candidates[0].content.parts[0].text);
            const cName = jRes.common_name || jRes.commonName || "";
            const sName = jRes.species_name || jRes.speciesName || "";
            const family = jRes.family || "";
            const score = Number(jRes.confidence_score) || 0;

            console.log(`[BIOACOUSTIQUE] ✅ Résultat Gemini Files API (${modelName}) : '${cName}' (${sName}) - Score: ${score}%`);

            return {
              success: true,
              commonName: cName,
              speciesName: sName,
              family: family,
              description: "",
              score: score,
              engine: `Google Gemini Audio Files (${modelName})`,
            };
          }
        } catch (mErr: any) {
          console.warn(`[BIOACOUSTIQUE] ⚠️ Échec analyse Files API modèle ${modelName} :`, mErr?.response?.data?.error?.message || mErr.message);
        }
      }
    }
  } catch (uErr: any) {
    console.warn("[BIOACOUSTIQUE] ⚠️ Téléversement Google Files API échoué :", uErr?.response?.data?.error?.message || uErr.message);
  }

  // 2. FALLBACK TENTATIVE 2 : VIA INLINE DATA DIRECTEMENT SUR MODÈLE EXPÉRIMENTAL
  try {
    console.log("[BIOACOUSTIQUE] 🚀 Tentative de secours via Inline Data (gemini-2.0-flash-exp)...");
    const fallbackRes = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key=${geminiKey}`,
      {
        contents: [
          {
            parts: [
              { text: promptText },
              {
                inline_data: {
                  mime_type: "audio/aac",
                  data: cleanB64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          response_mime_type: "application/json",
          temperature: 0.1,
          maxOutputTokens: 80,
        },
      },
      { timeout: 25000 }
    );

    if (fallbackRes.data?.candidates?.[0]?.content?.parts?.[0]?.text) {
      const jRes = JSON.parse(fallbackRes.data.candidates[0].content.parts[0].text);
      const cName = jRes.common_name || jRes.commonName || "";
      const sName = jRes.species_name || jRes.speciesName || "";
      const family = jRes.family || "";
      const score = Number(jRes.confidence_score) || 0;

      return {
        success: true,
        commonName: cName,
        speciesName: sName,
        family: family,
        description: "",
        score: score,
        engine: "Google Gemini Audio Inline",
      };
    }
  } catch (fErr: any) {
    console.warn("[BIOACOUSTIQUE] ⚠️ Fallback Inline Data échoué :", fErr?.response?.data?.error?.message || fErr.message);
  }

  return {
    success: false,
    commonName: "",
    speciesName: "",
    family: "",
    description: "",
    score: 0,
    engine: "Bioacoustique",
    error: "Aucun chant d'oiseau ni cri d'animal certifié n'a été détecté dans cet extrait sonore.",
  };
}
