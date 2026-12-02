import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || "dummy_key",
});

export interface NatureConversationResult {
  message: string;
  responseId: string;
}

/**
 * Vérifie si la connexion avec OpenAI fonctionne sans faire planter le serveur.
 */
export async function testOpenAI(): Promise<string> {
  if (!process.env.OPENAI_API_KEY) {
    return "OpenAI non configuré (Clé absente)";
  }
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: "Réponds uniquement : OK" }],
      max_tokens: 10,
    });
    return response.choices[0]?.message?.content || "Connexion OK";
  } catch (e: any) {
    return `OpenAI Service (Notice non bloquante: ${e?.message || 'Inactif'})`;
  }
}

/**
 * Première analyse texte.
 */
export async function analyzeNature(
  category: string,
  description: string,
): Promise<NatureConversationResult> {
  const prompt = `
Tu es un expert mycologue mondial d'une précision absolue sur la sécurité.
Catégorie : ${category}
Observation de l'utilisateur : ${description}

Effectue une analyse rigoureuse en français. Indique l'espèce probable, la comestibilité, la toxicité et les risques de confusion.
`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 600,
    });

    return {
      message: response.choices[0]?.message?.content || "Analyse terminée.",
      responseId: response.id,
    };
  } catch (e: any) {
    return {
      message: `Analyse non disponible via OpenAI (${e?.message || 'Service non configuré'}).`,
      responseId: Date.now().toString(),
    };
  }
}

/**
 * Première analyse avec image.
 */
export async function analyzeNatureImage(
  category: string,
  description: string,
  imageBase64: string,
): Promise<NatureConversationResult> {
  const formattedImage = imageBase64.startsWith("data:image")
    ? imageBase64
    : `data:image/jpeg;base64,${imageBase64}`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: "Tu es un expert mycologue et zoologue mondial d'une précision absolue. Analyse la photo. Indique l'espèce, la famille, le comportement, la comestibilité/toxicité si applicable."
        },
        {
          role: "user",
          content: [
            { type: "text", text: `Identifie ce spécimen (${category}). Description : ${description}` },
            { type: "image_url", image_url: { url: formattedImage } }
          ]
        }
      ],
      max_tokens: 600,
    });

    return {
      message: response.choices[0]?.message?.content || "Analyse terminée.",
      responseId: response.id,
    };
  } catch (e: any) {
    return {
      message: `Analyse visuelle OpenAI indisponible (${e?.message || 'Erreur de clé'}).`,
      responseId: Date.now().toString(),
    };
  }
}

/**
 * Suite de la conversation.
 */
export async function continueNatureConversation(
  previousResponseId: string,
  userMessage: string,
  imageBase64?: string,
): Promise<NatureConversationResult> {
  const messages: any[] = [
    { role: "system", content: "Tu es un expert mycologue mondial d'une précision absolue. Poursuis la conversation avec l'utilisateur." },
    { role: "user", content: userMessage }
  ];

  if (imageBase64 && imageBase64.length > 0) {
    const formattedImage = imageBase64.startsWith("data:image")
      ? imageBase64
      : `data:image/jpeg;base64,${imageBase64}`;
    messages.push({
      role: "user",
      content: [
        { type: "text", text: "Voici une photo complémentaire de mon observation :" },
        { type: "image_url", image_url: { url: formattedImage } }
      ]
    });
  }

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: messages,
      max_tokens: 600,
    });

    return {
      message: response.choices[0]?.message?.content || "Réponse enregistrée.",
      responseId: response.id,
    };
  } catch (e: any) {
    return {
      message: `Suite de conversation indisponible (${e?.message || 'Erreur'}).`,
      responseId: Date.now().toString(),
    };
  }
}
