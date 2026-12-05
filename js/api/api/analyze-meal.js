// api/analyze-meal.js
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Missing GEMINI_API_KEY in Vercel environment variables' });
  }

  try {
    const { description, imageBase64 } = req.body;

    const parts = [
      {
        text: `You are an expert sports nutritionist estimating meal macros for a 21-year-old male body recomposition tracker.
Analyze the provided meal photo and/or text description${description ? `: "${description}"` : ''}.
Account for realistic portion sizes, cooking oils/sauces (like hollandaise, butter, or stew fats), and Mozambican/Portuguese or South African dishes when relevant.
Return ONLY valid JSON matching this exact schema:
{
  "mealName": "Concise descriptive meal name",
  "calories": 550,
  "protein": 32,
  "breakdown": "Brief 1-sentence breakdown of items & portion assumptions"
}`
      }
    ];

    if (imageBase64) {
      // Strip data:image/jpeg;base64, prefix
      const base64Data = imageBase64.split(',')[1];
      parts.push({
        inline_data: {
          mime_type: 'image/jpeg',
          data: base64Data
        }
      });
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            response_mime_type: 'application/json',
            temperature: 0.2
          }
        })
      }
    );

    const data = await response.json();
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error(data.error?.message || 'No response from Gemini');
    }

    const parsed = JSON.parse(rawText);
    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}