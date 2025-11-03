// Fil: ./api/questions.js

console.log('questions.js router loaded');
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
        
        Frågorna måste:
        1. **Representera en fusion** av de markerade ämnesområdena.
        2. **Gå djupare** än de ursprungliga frågorna (vara mer avancerade/utmanande).
        3. Vara **relevanta** och hålla sig till det fuserade ämnesområdet.
        4. Vara formulerade som **ja/nej-frågor**.
        
        Returnera exakt ${batchSize} frågor, varken fler eller färre.
        Returnera svaret som en JSON-array med exakt ${batchSize} strängar, t.ex. ["Fråga 1?", "Fråga 2?", ...]. **Endast JSON-array, ingen text utanför.**
        `;
    } else {
        // ... (befintlig kod för initiala frågor)
        console.log('Generating initial questions without previous answers.');
        prompt = `
        Du är en frågegenerator. Skapa exakt ${batchSize} nya, unika och intressanta ja/nej-frågor om olika ämnen. Returnera exakt ${batchSize} frågor, varken fler eller färre. Returnera svaret som en JSON-array med exakt ${batchSize} strängar, t.ex. ["Fråga 1?", "Fråga 2?", ...]. Endast JSON-array, ingen text utanför.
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
                        type: "string"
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
            data.push(`(AI kunde inte generera tillräckligt många frågor, dummy ${data.length + 1})`);
        }
        return data.slice(0, batchSize);
    } catch (error) {
        return ['Kunde inte hämta nya frågor.', 'Försök igen?'];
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