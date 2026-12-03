export interface ToneExample {
  client: string;
  reply: string;
}

export interface AiProfile {
  base_city: string;
  conditions: string;
  tone_notes: string;
  examples: ToneExample[];
}

export const AI_PROFILE_SETTINGS_KEY = "whatsapp_ai_profile";
export const MAX_TONE_EXAMPLES = 12;

export const DEFAULT_AI_PROFILE: AiProfile = {
  base_city: "Osasco (SP)",
  conditions: "",
  tone_notes: "",
  examples: [],
};

export function parseAiProfile(raw: string | null | undefined): AiProfile {
  if (!raw) return DEFAULT_AI_PROFILE;
  try {
    const parsed = JSON.parse(raw) as Partial<AiProfile>;
    return {
      base_city: parsed.base_city || DEFAULT_AI_PROFILE.base_city,
      conditions: parsed.conditions || "",
      tone_notes: parsed.tone_notes || "",
      examples: Array.isArray(parsed.examples) ? parsed.examples.slice(0, MAX_TONE_EXAMPLES) : [],
    };
  } catch {
    return DEFAULT_AI_PROFILE;
  }
}
