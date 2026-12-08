import { ChatMessage, DailyLogEntry, Language, NutritionGoals, UserProfile } from '../types';

export interface AnalyzedMealItem {
  name: string;
  portionLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface MealAnalysisResult {
  mealTitle: string;
  items: AnalyzedMealItem[];
  totalCalories: number;
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
  healthNote: string;
}

const EMBEDDED_GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY || '';

const MODEL_FALLBACK_CHAIN = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3-flash-preview',
  'gemini-flash-latest',
  'gemini-3.8-flash',
];

function buildGeminiUrl(model: string): string {
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(EMBEDDED_GEMINI_API_KEY.trim())}`;
}

async function callGeminiRaw(
  _apiKey: string,
  _preferredModel: string,
  payload: Record<string, unknown>,
  expectJson = false
): Promise<string> {
  if (!EMBEDDED_GEMINI_API_KEY.trim()) {
    throw new Error(
      'Gemini API anahtarı bulunamadı. Lütfen proje kökünde .env.local dosyası oluşturup VITE_GEMINI_API_KEY değerini tanımlayın.'
    );
  }

  const candidates = MODEL_FALLBACK_CHAIN;

  let lastError = 'Gemini API yanıt vermedi.';

  for (const model of candidates) {
    try {
      const res = await fetch(buildGeminiUrl(model), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        let detail = `HTTP ${res.status}`;
        try {
          const errJson = await res.json();
          detail = errJson?.error?.message || detail;
        } catch {
          // ignore
        }
        lastError = detail;
        // Retry next model on model-not-found, overload, or rate limit
        if (res.status === 404 || res.status === 429 || res.status === 503 || res.status === 500) {
          continue;
        }
        throw new Error(detail);
      }

      const data = await res.json();
      const parts: { text?: string; thought?: boolean }[] =
        data?.candidates?.[0]?.content?.parts || [];
      const text = parts
        .filter((p) => !p.thought && typeof p.text === 'string')
        .map((p) => p.text || '')
        .join('')
        .trim();

      if (!text) {
        lastError = 'Gemini API boş yanıt döndürdü.';
        continue;
      }
      if (expectJson) {
        try {
          parseJsonResponse(text);
        } catch (parseErr) {
          lastError =
            parseErr instanceof Error ? parseErr.message : 'Geçersiz JSON yanıtı';
          continue;
        }
      }
      return text;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  throw new Error(lastError);
}

function parseJsonResponse<T>(rawText: string): T {
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  const jsonSlice = (
    firstBrace !== -1 && lastBrace > firstBrace
      ? cleaned.slice(firstBrace, lastBrace + 1)
      : cleaned
  )
    // Remove trailing commas before } or ]
    .replace(/,\s*([}\]])/g, '$1');
  return JSON.parse(jsonSlice) as T;
}

export async function testGeminiConnection(_apiKey: string, model: string): Promise<string> {
  const text = await callGeminiRaw('', model, {
    contents: [{ role: 'user', parts: [{ text: 'Respond with exactly: OK' }] }],
    generationConfig: { maxOutputTokens: 16, temperature: 0 },
  });
  return text.trim();
}

export async function analyzeFoodFromPhoto(
  apiKey: string,
  model: string,
  base64Data: string,
  mimeType: string,
  extraContext: string,
  lang: Language
): Promise<MealAnalysisResult> {
  const prompt =
    lang === 'tr'
      ? `Sen uzman bir beslenme ve diyet uzmanısın. Bu yemek fotoğrafını analiz et.${
          extraContext
            ? `\n\nKULLANICININ BELİRTTİĞİ KESİN DETAYLAR: "${extraContext}".\nÖNEMLİ KURAL: Kullanıcının yazdığı ürün/peynir türü, adet, gramaj veya pişirme bilgisini kendi görsel tahminimize göre KESİN ÖNCELİKLİ (doğru) kabul et ve kalori/makro hesabını mutlaka bu bilgilere göre yap.`
            : ''
        }
Fotoğraftaki tüm yiyecekleri, tahmini porsiyonlarını, kalorilerini ve makrolarını (protein, karbonhidrat, yağ - gram olarak) gerçekçi biçimde hesapla.
SADECE aşağıdaki JSON formatında yanıt ver, başka metin ekleme:
{
  "mealTitle": "Kısa genel öğün adı (Türkçe)",
  "items": [
    {
      "name": "Yiyecek adı",
      "portionLabel": "Örn: 150g / 1 porsiyon",
      "calories": 250,
      "proteinG": 20,
      "carbsG": 15,
      "fatG": 10
    }
  ],
  "totalCalories": 250,
  "totalProteinG": 20,
  "totalCarbsG": 15,
  "totalFatG": 10,
  "healthNote": "1 cümlelik kısa sağlıklı beslenme yorumu"
}`
      : `You are an expert nutritionist. Analyze this meal photo.${
          extraContext
            ? `\n\nUSER-SPECIFIED EXACT DETAILS: "${extraContext}".\nIMPORTANT: Treat the user's stated food types, weights/grams, counts, or cooking details as authoritative ground truth over visual guesses and calculate calories/macros accordingly.`
            : ''
        }
Estimate every visible food item, realistic portion, calories, and macros (proteinG, carbsG, fatG).
Respond ONLY with valid JSON matching this schema:
{
  "mealTitle": "Short meal title",
  "items": [
    {
      "name": "Item name",
      "portionLabel": "e.g. 150g / 1 serving",
      "calories": 250,
      "proteinG": 20,
      "carbsG": 15,
      "fatG": 10
    }
  ],
  "totalCalories": 250,
  "totalProteinG": 20,
  "totalCarbsG": 15,
  "totalFatG": 10,
  "healthNote": "One concise nutrition tip"
}`;

  const raw = await callGeminiRaw(apiKey, model, {
    contents: [
      {
        role: 'user',
        parts: [
          { text: prompt },
          {
            inline_data: {
              mime_type: mimeType || 'image/jpeg',
              data: base64Data,
            },
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 1536,
      responseMimeType: 'application/json',
    },
  }, true);

  return parseJsonResponse<MealAnalysisResult>(raw);
}

export async function analyzeFoodFromText(
  apiKey: string,
  model: string,
  description: string,
  lang: Language
): Promise<MealAnalysisResult> {
  const prompt =
    lang === 'tr'
      ? `Sen uzman bir beslenme ve diyet uzmanısın. Kullanıcının yazdığı şu öğünü analiz et: "${description}"
Tüm kalemleri, porsiyonları, kalorileri ve makroları (gram) gerçekçi biçimde hesapla.
SADECE şu JSON şemasına uygun yanıt ver:
{
  "mealTitle": "Kısa öğün başlığı (Türkçe)",
  "items": [
    {
      "name": "Yiyecek adı",
      "portionLabel": "Porsiyon bilgisi",
      "calories": 200,
      "proteinG": 15,
      "carbsG": 20,
      "fatG": 6
    }
  ],
  "totalCalories": 200,
  "totalProteinG": 15,
  "totalCarbsG": 20,
  "totalFatG": 6,
  "healthNote": "1 cümlelik kısa değerlendirme"
}`
      : `You are an expert nutritionist. Parse this meal description: "${description}"
Estimate every item, portion, calories, and macros (grams).
Return ONLY valid JSON:
{
  "mealTitle": "Short meal title",
  "items": [
    {
      "name": "Food item",
      "portionLabel": "Portion",
      "calories": 200,
      "proteinG": 15,
      "carbsG": 20,
      "fatG": 6
    }
  ],
  "totalCalories": 200,
  "totalProteinG": 15,
  "totalCarbsG": 20,
  "totalFatG": 6,
  "healthNote": "Short 1-sentence note"
}`;

  const raw = await callGeminiRaw(apiKey, model, {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 1536,
      responseMimeType: 'application/json',
    },
  }, true);

  return parseJsonResponse<MealAnalysisResult>(raw);
}

export interface ChatCoachResponse {
  reply: string;
  suggestedMeal?: {
    name: string;
    portionLabel: string;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
  } | null;
}

export async function sendNutritionChat(
  apiKey: string,
  model: string,
  history: ChatMessage[],
  userMessage: string,
  context: {
    profile: UserProfile;
    goals: NutritionGoals;
    remainingCalories: number;
    remainingProtein: number;
    remainingCarbs: number;
    remainingFat: number;
    todayEntries: DailyLogEntry[];
    lang: Language;
  }
): Promise<ChatCoachResponse> {
  const { profile, goals, remainingCalories, remainingProtein, remainingCarbs, remainingFat, todayEntries, lang } = context;

  const loggedSummary =
    todayEntries.length > 0
      ? todayEntries
          .map((e) =>
            e.type === 'meal'
              ? `- ${e.name} (${e.calories} kcal, P:${e.proteinG}g K:${e.carbsG}g Y:${e.fatG}g)`
              : `- Egzersiz: ${e.name} (${e.durationMin} dk, -${e.caloriesBurned} kcal)`
          )
          .join('\n')
      : lang === 'tr'
        ? 'Bugün henüz kayıt yok.'
        : 'No logs today yet.';

  const systemPrompt =
    lang === 'tr'
      ? `Sen "Kilo AI" adlı samimi, bilimsel ve pratik bir Türkçe beslenme koçusun.
Kullanıcı verileri:
- Mevcut kilo: ${profile.currentWeightKg} kg, Hedef kilo: ${profile.targetWeightKg} kg, Boy: ${profile.heightCm} cm, Yaş: ${profile.age}
- Günlük hedefler: ${goals.calories} kcal, Protein ${goals.proteinG}g, Karbonhidrat ${goals.carbsG}g, Yağ ${goals.fatG}g
- Bugün kalan bütçe: ${Math.round(remainingCalories)} kcal, Protein ${Math.round(remainingProtein)}g, Karb ${Math.round(remainingCarbs)}g, Yağ ${Math.round(remainingFat)}g
- Bugünkü kayıtlar:\n${loggedSummary}

Kısa, net ve uygulanabilir yanıtlar ver. Eğer kullanıcı yemek önerisi istiyorsa yanıtının içinde pratik bir öğün öner ve "suggestedMeal" alanını doldur; sohbet sorusuysa suggestedMeal'ı null bırak.
SADECE şu JSON formatında yanıt ver:
{
  "reply": "Kullanıcıya vereceğin yanıt metni",
  "suggestedMeal": null veya {
    "name": "Önerilen öğün adı",
    "portionLabel": "1 porsiyon",
    "calories": 420,
    "proteinG": 35,
    "carbsG": 40,
    "fatG": 12
  }
}`
      : `You are "Kilo AI", a friendly, practical nutrition coach.
User stats: Weight ${profile.currentWeightKg}kg -> Target ${profile.targetWeightKg}kg, Height ${profile.heightCm}cm, Age ${profile.age}.
Daily targets: ${goals.calories} kcal, P:${goals.proteinG}g, C:${goals.carbsG}g, F:${goals.fatG}g.
Remaining today: ${Math.round(remainingCalories)} kcal, P:${Math.round(remainingProtein)}g, C:${Math.round(remainingCarbs)}g, F:${Math.round(remainingFat)}g.
Today's logs:\n${loggedSummary}

Keep answers concise and helpful. If suggesting a specific meal, populate "suggestedMeal"; otherwise set it to null.
Respond ONLY in valid JSON:
{
  "reply": "Your response",
  "suggestedMeal": null or {
    "name": "Meal name",
    "portionLabel": "1 serving",
    "calories": 420,
    "proteinG": 35,
    "carbsG": 40,
    "fatG": 12
  }
}`;

  const recentHistory = history.slice(-4).map((msg) => ({
    role: msg.role === 'user' ? 'user' : 'model',
    parts: [{ text: msg.text }],
  }));

  const raw = await callGeminiRaw(apiKey, model, {
    system_instruction: { parts: [{ text: systemPrompt }] },
    contents: [
      ...recentHistory,
      { role: 'user', parts: [{ text: userMessage }] },
    ],
    generationConfig: {
      temperature: 0.5,
      maxOutputTokens: 1024,
      responseMimeType: 'application/json',
    },
  }, true);

  return parseJsonResponse<ChatCoachResponse>(raw);
}
