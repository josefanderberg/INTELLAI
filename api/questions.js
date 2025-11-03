// Fil: ./api/questions.js

const express = require('express');
const router = express.Router();
require('dotenv').config();
const { GoogleGenAI } = require('@google/genai');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI(GEMINI_API_KEY);
const model = "gemini-2.5-flash";

async function generateNewQuestions(previousAnswers = [], batchSize = 30) {
    let prompt;
    const example = `
[
  {
    "title": "Musik och hälsa",
    "text": "Kan musik verkligen påverka vår fysiska hälsa?",
    "difficulty": 5
  },
  {
    "title": "Global uppvärmning",
    "text": "Är global uppvärmning främst orsakad av mänsklig aktivitet?",
    "difficulty": 7
  }
]
`;
    if (previousAnswers && previousAnswers.length > 0) {
        console.log('Generating questions based on previous answers for fusion and deepening.');
        prompt = `
Du är en frågegenerator. Din uppgift är att analysera de underliggande ämnesområdena i följande ${previousAnswers.length} markerade frågor och skapa en intellektuell "fusion" av dessa ämnen.

Markerade frågor: ${previousAnswers.join(', ')}.

Generera exakt ${batchSize} nya, avancerade och djuplodande ja/nej-frågor som utforskar det kombinerade ämnesområdet som skapas genom fusionen.

Varje fråga ska vara ett JSON-objekt med:
- "title": En kort titel som sammanfattar frågan.
- "text": Frågetexten, formulerad som en ja/nej-fråga.
- "difficulty": Svårighetsgrad (heltal 1-10, där 1=lätt, 10=svår).

Returnera svaret som en JSON-array med exakt ${batchSize} objekt, och EXAKT enligt detta format:
${example}
Endast JSON-array, ingen text utanför.
Om du inte kan skapa objekt, returnera ändå en array med dummy-objekt enligt formatet ovan.
`;
    } else {
        console.log('Generating initial questions without previous answers.');
        prompt = `
Du är en frågegenerator. Skapa exakt ${batchSize} nya, unika och intressanta ja/nej-frågor om olika ämnen.

Varje fråga ska vara ett JSON-objekt med:
- "title": En kort titel som sammanfattar frågan.
- "text": Frågetexten, formulerad som en ja/nej-fråga.
- "difficulty": Svårighetsgrad (heltal 1-10, där 1=lätt, 10=svår).

Returnera svaret som en JSON-array med exakt ${batchSize} objekt, och EXAKT enligt detta format:
${example}
Endast JSON-array, ingen text utanför.
Om du inte kan skapa objekt, returnera ändå en array med dummy-objekt enligt formatet ovan.
`;
    }
    try {
        const response = await ai.models.generateContent({
            model: model,
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            config: {
                responseMimeType: "application/json"
            }
        });
        let data = response.text.trim();
        // Logga AI-svaret
        console.log("Raw AI response:", data);

        // Försök parsa till array
        let arr;
        try {
            arr = JSON.parse(data);
        } catch (e) {
            // Om AI returnerar { questions: [...] }
            arr = JSON.parse(data).questions;
        }

        // Om arrayen är strängar, konvertera till objekt
        if (Array.isArray(arr) && typeof arr[0] === "string") {
            arr = arr.map((text, i) => ({
                title: `Fråga ${i + 1}`,
                text,
                difficulty: 5
            }));
        }

        // Validera att varje fråga har title, text och difficulty
        arr = arr.map((q, i) => ({
            title: typeof q.title === "string" && q.title.length > 0 ? q.title : `Dummy titel ${i + 1}`,
            text: typeof q.text === "string" && q.text.length > 0 ? q.text : `(AI saknar frågetext, dummy ${i + 1})`,
            difficulty: typeof q.difficulty === "number" && q.difficulty >= 1 && q.difficulty <= 10 ? q.difficulty : 5
        }));

        while (arr.length < batchSize) {
            arr.push({
                title: `Dummy titel ${arr.length + 1}`,
                text: `(AI kunde inte generera tillräckligt många frågor, dummy ${arr.length + 1})`,
                difficulty: 5
            });
        }
        console.log("Returning questions to client:", arr.slice(0, batchSize));
        return arr.slice(0, batchSize);
    } catch (error) {
        return [{
            title: "Fel",
            text: "Kunde inte hämta nya frågor.",
            difficulty: 1
        }];
    }
}
router.post('/questions', async (req, res) => {
    console.log('POST /api/questions called');
    console.log('previousAnswers:', req.body.previousAnswers);
    console.log('batchSize:', req.body.batchSize);
    const { previousAnswers, batchSize } = req.body;
    const newQuestions = await generateNewQuestions(previousAnswers || [], batchSize || 30);
    res.json({
        questions: newQuestions
    });
});

module.exports = router;