export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Missing GEMINI_API_KEY in Vercel environment variables' });
  }

  try {
    const { description = '', imageBase64 = null } = req.body || {};

    if (!description.trim() && !imageBase64) {
      return res.status(400).json({ error: 'Provide a meal description or photo' });
    }

    const parts = [
      {
        text: `You are an expert sports nutritionist estimating meal macros for a 21-year-old male body recomposition tracker.
Analyze the provided meal photo and/or text description${description.trim() ? `: "${description.trim()}"` : ''}.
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
      const commaIndex = imageBase64.indexOf(',');
      const base64Data = commaIndex >= 0 ? imageBase64.slice(commaIndex + 1) : imageBase64;
      if (!base64Data) {
        return res.status(400).json({ error: 'Invalid photo data' });
      }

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
    if (!response.ok) {
      throw new Error(data.error?.message || `Gemini request failed (${response.status})`);
    }

    const rawText = data.candidates?.[0]?.content?.parts?.map((part) => part.text).filter(Boolean).join('');
    if (!rawText) {
      throw new Error('No response from Gemini');
    }

    let parsed;
    try {
      parsed = JSON.parse(rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''));
    } catch {
      throw new Error('Gemini returned malformed nutrition data');
    }

    return res.status(200).json({
      mealName: String(parsed.mealName || description.trim() || 'Estimated meal'),
      calories: Math.max(0, Number(parsed.calories) || 0),
      protein: Math.max(0, Number(parsed.protein) || 0),
      breakdown: String(parsed.breakdown || '')
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Estimation failed' });
  }
}
