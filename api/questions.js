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
    if (previousAnswers && previousAnswers.length > 0) {
        // **FÖRBÄTTRAD PROMPT FÖR FUSION OCH FÖRDJUPNING**
        console.log('Generating questions based on previous answers for fusion and deepening.');
        prompt = `
        Du är en frågegenerator. Din uppgift är att analysera de underliggande ämnesområdena i följande ${previousAnswers.length} markerade frågor och skapa en intellektuell "fusion" av dessa ämnen:
        
        Markerade frågor: ${previousAnswers.join(', ')}.

        Generera **exakt ${batchSize} nya, avancerade och djuplodande ja/nej-frågor** som utforskar det kombinerade ämnesområdet som skapas genom fusionen. 
        
        Varje fråga ska ha:
        - En **titel** som sammanfattar frågan.
        - En **frågetext** (ja/nej-formulering).
        - En **svårighetsgrad** (heltal 1-10, där 1=lätt, 10=svår).

        Frågorna måste:
        1. Representera en fusion av de markerade ämnesområdena.
        2. Gå djupare än de ursprungliga frågorna.
        3. Vara relevanta och hålla sig till det fuserade ämnesområdet.
        4. Vara formulerade som ja/nej-frågor.
        5. Ha varierande svårighetsgrader.

        Returnera svaret som en JSON-array med exakt ${batchSize} objekt:
        [
            {
                "title": "Kort titel",
                "text": "Frågetext?",
                "difficulty": 1-10
            },
            ...
        ]
        Endast JSON-array, ingen text utanför.
        `;
    } else {
        // ... (befintlig kod för initiala frågor)
        console.log('Generating initial questions without previous answers.');
        prompt = `
        Du är en frågegenerator. Skapa exakt ${batchSize} nya, unika och intressanta ja/nej-frågor om olika ämnen.

        Varje fråga ska ha:
        - En **titel** som sammanfattar frågan.
        - En **frågetext** (ja/nej-formulering).
        - En **svårighetsgrad** (heltal 1-10, där 1=lätt, 10=svår).

        Frågorna ska ha varierande svårighetsgrader och täcka olika ämnesområden.

        Returnera svaret som en JSON-array med exakt ${batchSize} objekt:
        [
            {
                "title": "Kort titel",
                "text": "Frågetext?",
                "difficulty": 1-10
            },
            ...
        ]
        Endast JSON-array, ingen text utanför.
        `;
    }
    // ... (resterande kod i funktionen)
    try {
        // ... (befintlig anrop till ai.models.generateContent)
        const response = await ai.models.generateContent({
            model: model,
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: "array",
                    items: {
                        type: "object",
                        properties: {
                            title: { type: "string" },
                            text: { type: "string" },
                            difficulty: { type: "integer", minimum: 1, maximum: 10 }
                        },
                        required: ["title", "text", "difficulty"]
                    }
                }
            }
        });
        let data = response.text.trim();
        if (data.startsWith('{')) {
            data = JSON.parse(data).questions;
        } else {
            data = JSON.parse(data);
        }
        while (data.length < batchSize) {
            data.push({
                title: `Dummy titel ${data.length + 1}`,
                text: `(AI kunde inte generera tillräckligt många frågor, dummy ${data.length + 1})`,
                difficulty: 1
            });
        }
        // Debug: logga vad som returneras till klienten
        console.log("Returning questions to client:", data.slice(0, batchSize));
        return data.slice(0, batchSize);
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