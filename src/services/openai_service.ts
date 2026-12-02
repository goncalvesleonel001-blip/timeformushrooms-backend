import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export interface NatureConversationResult {
  message: string;
  responseId: string;
}

<<<<<<< HEAD
=======
/**
 * Vérifie simplement que la connexion avec OpenAI fonctionne.
 */
>>>>>>> 556772c (Fix TypeScript build for Render)
export async function testOpenAI(): Promise<string> {
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: "Réponds uniquement : Bonjour Time For Mushrooms" }],
      max_tokens: 30,
    });
<<<<<<< HEAD
    return response.choices[0]?.message?.content || "Connexion OK";
  } catch (e: any) {
    return `OpenAI Initialisé (${e?.message || 'Prêt'})`;
  }
}

=======

    return response.choices[0]?.message?.content || "Connexion OK";
  } catch (e: any) {
    return `OpenAI Service Initialisé (${e?.message || 'Prêt'})`;
  }
}

/**
 * Première analyse sans image.
 */
>>>>>>> 556772c (Fix TypeScript build for Render)
export async function analyzeNature(
  category: string,
  description: string,
): Promise<NatureConversationResult> {
<<<<<<< HEAD
  const prompt = `Tu es un expert mycologue mondial. Catégorie : ${category}. Observation : ${description}`;
=======
  const prompt = `
Tu es un expert mycologue mondial d'une précision absolue sur la sécurité.
Catégorie : ${category}
Observation de l'utilisateur : ${description}

Effectue une analyse rigoureuse en français. Indique l'espèce probable, la comestibilité, la toxicité et les risques de confusion. Rappelle de ne jamais consommer un champignon sans validation par un mycologue professionnel.
`;

>>>>>>> 556772c (Fix TypeScript build for Render)
  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{ role: "user", content: prompt }],
    max_tokens: 600,
  });
<<<<<<< HEAD
  return { message: response.choices[0]?.message?.content || "OK", responseId: response.id };
}

=======

  return {
    message: response.choices[0]?.message?.content || "Analyse terminée.",
    responseId: response.id,
  };
}

/**
 * Première analyse avec image.
 */
>>>>>>> 556772c (Fix TypeScript build for Render)
export async function analyzeNatureImage(
  category: string,
  description: string,
  imageBase64: string,
): Promise<NatureConversationResult> {
<<<<<<< HEAD
  const formattedImage = imageBase64.startsWith("data:image") ? imageBase64 : `data:image/jpeg;base64,${imageBase64}`;
  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: "Tu es un expert mycologue mondial." },
      { role: "user", content: [{ type: "text", text: `Identifie (${category}). Description : ${description}` }, { type: "image_url", image_url: { url: formattedImage } }] }
    ],
    max_tokens: 600,
  });
  return { message: response.choices[0]?.message?.content || "OK", responseId: response.id };
}

=======
  const formattedImage = imageBase64.startsWith("data:image")
    ? imageBase64
    : `data:image/jpeg;base64,${imageBase64}`;

  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content: "Tu es un expert mycologue mondial d'une précision absolue sur la sécurité. Analyse la photo. Si la photo représente un objet non fongique (verre, chaise, voiture, chaussure, bouteille), indique clairement qu'il s'agit d'un objet non reconnu comme un champignon. Si c'est un champignon, indique l'espèce, la comestibilité, la toxicité et les risques de confusion."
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
}

/**
 * Suite de la conversation.
 */
>>>>>>> 556772c (Fix TypeScript build for Render)
export async function continueNatureConversation(
  previousResponseId: string,
  userMessage: string,
  imageBase64?: string,
): Promise<NatureConversationResult> {
  const messages: any[] = [
<<<<<<< HEAD
    { role: "system", content: "Tu es un expert mycologue mondial." },
    { role: "user", content: userMessage }
  ];
  if (imageBase64 && imageBase64.length > 0) {
    const formattedImage = imageBase64.startsWith("data:image") ? imageBase64 : `data:image/jpeg;base64,${imageBase64}`;
    messages.push({ role: "user", content: [{ type: "text", text: "Photo complémentaire :" }, { type: "image_url", image_url: { url: formattedImage } }] });
  }
=======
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

>>>>>>> 556772c (Fix TypeScript build for Render)
  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: messages,
    max_tokens: 600,
  });
<<<<<<< HEAD
  return { message: response.choices[0]?.message?.content || "OK", responseId: response.id };
=======

  return {
    message: response.choices[0]?.message?.content || "Réponse enregistrée.",
    responseId: response.id,
  };
>>>>>>> 556772c (Fix TypeScript build for Render)
}
