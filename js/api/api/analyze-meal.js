// api/analyze-meal.js
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Missing GEMINI_API_KEY in Vercel' });
  }

  try {
    const { description, imageBase64 } = req.body;

    const parts = [
      {
        text: `Estimate calories and protein in grams for this meal${description ? `: "${description}"` : ''}.
Return ONLY valid JSON:
{
  "mealName": "Meal name",
  "calories": 500,
  "protein": 30,
  "breakdown": "1-sentence breakdown"
}`
      }
    ];

    if (imageBase64) {
      parts.push({
        inline_data: {
          mime_type: 'image/jpeg',
          data: imageBase64.split(',')[1]
        }
      });
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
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

    return res.status(200).json(JSON.parse(rawText));
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}