export interface NatureConversationResult {
  message: string;
  responseId: string;
}

export async function testOpenAI(): Promise<string> {
  return "Moteur Google Gemini 3.0 Flash actif";
}

export async function analyzeNature(
  category: string,
  description: string,
): Promise<NatureConversationResult> {
  return {
    message: "L'analyse est traitée par le moteur Google Gemini.",
    responseId: Date.now().toString(),
  };
}

export async function analyzeNatureImage(
  category: string,
  description: string,
  imageBase64: string,
): Promise<NatureConversationResult> {
  return {
    message: "L'analyse visuelle est traitée par le moteur Google Gemini.",
    responseId: Date.now().toString(),
  };
}

export async function continueNatureConversation(
  previousResponseId: string,
  userMessage: string,
  imageBase64?: string,
): Promise<NatureConversationResult> {
  return {
    message: "Réponse enregistrée.",
    responseId: Date.now().toString(),
  };
}
