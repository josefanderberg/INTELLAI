// Fil: ./api/questions.js (UPPDATERAD MED instruktioner för KORTARE & JORDNÄRA FRÅGOR)

const express = require('express');
const router = express.Router();
require('dotenv').config();
const { GoogleGenAI } = require('@google/genai');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI(GEMINI_API_KEY);
const model = "gemini-2.5-flash";

async function generateNewQuestions(previousAnswers = [], batchSize = 10) {
    let prompt;
    // UPPDATERAT EXEMPEL MED DE NYA FÄLTEN
    const example = `
[
  {
    "title": "Musik och hälsa",
    "text": "Kan musik verkligen påverka vår fysiska hälsa?",
    "difficulty": 5,
    "aiAnswer": "Ja",
    "aiConfidence": 85,
    "explanation": "Forskning visar att musik kan påverka stressnivåer och välmående.",
    "learning": "Musik har en bevisad positiv effekt på välmående. Vissa studier är dock inte reproducerbara, och kausaliteten i fysisk hälsa kräver mer forskning."
  },
  {
    "title": "Kulturens syfte",
    "text": "Är kulturens huvudsyfte att bevara traditioner och det historiska arvet?",
    "difficulty": 7,
    "aiAnswer": "Nej",
    "aiConfidence": 20,
    "explanation": "Kultur har många syften, inte bara att bevara traditioner.",
    "learning": "Kultur är ett komplext fenomen med både bevarande och nyskapande funktioner, där det senare ofta är viktigast. Utan fokus på bevarande riskerar dock samhällen att förlora sin identitet."
  }
]
`;
    // FÖRENKLADE OCH TYDLIGARE KRAV
    const mustHaveFields = `
    # JSON KRAV
    * Alla fält ("title", "text", "difficulty", "aiAnswer", "aiConfidence", "explanation", "learning") MÅSTE inkluderas.
    * **"text": MÅSTE vara en kort, jordnära och icke-akademisk fråga (max 15 ord).**
    * "aiAnswer": Måste vara exakt "Ja" eller "Nej".
    * "aiConfidence": Heltal 0-100. (0=100% säker på "Nej", 100=100% säker på "Ja", undvik 50).
    * "explanation": Max 1 mening. Måste logiskt STÖDJA DITT BINÄRA SVAR ("aiAnswer").
    * "learning": Ska vara en fullständig sammanfattning och motivering av ämnet, INKLUSIVE eventuella motargument/alternativa synpunkter. (Max tre korta meningar).
    * "difficulty": Heltal från 1 (lättast) till 10 (svårast).
    `;

    if (previousAnswers && previousAnswers.length > 0) {
        console.log('Generating questions based on marked topics.');
        prompt = `
Du är en frågegenerator. Analysera de underliggande ämnesområdena i följande ${previousAnswers.length} markerade ämnen/titlar: ${previousAnswers.join(', ')}.

Generera exakt ${batchSize} nya, avancerade och djuplodande ja/nej-frågor som intellektuellt "fusionerar" dessa ämnen. **Se till att frågorna är korta, jordnära och enkla att läsa, inte akademiskt röriga.**

${mustHaveFields}
Se till att generera frågor med olika "difficulty" från 1 till 10.

Returnera endast en JSON-array med exakt ${batchSize} objekt, EXAKT enligt detta format:
${example}
`;
    } else {
        console.log('Generating initial questions without marked topics.');
        prompt = `
Du är en frågegenerator. Skapa exakt ${batchSize} nya, unika och intressanta ja/nej-frågor om olika ämnen. **Se till att frågorna är korta, jordnära och enkla att läsa, inte akademiskt röriga.**

${mustHaveFields}
Se till att generera frågor med olika "difficulty" från 1 till 10.

Returnera endast en JSON-array med exakt ${batchSize} objekt, EXAKT enligt detta format:
${example}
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

        let arr;
        try {
            arr = JSON.parse(data);
        } catch (e) {
            try {
                arr = JSON.parse(data).questions;
            } catch (e2) {
                arr = [];
            }
        }

        if (!Array.isArray(arr)) {
            arr = [];
        }

        // Fyll på med dummy-objekt om AI inte levererade tillräckligt
        while (arr.length < batchSize) {
            const isJa = arr.length % 2 === 0;
            // Ger dummy-frågor en sekventiell svårighetsgrad för sortering
            arr.push({
                title: `Dummy titel ${arr.length + 1}`,
                text: `(AI saknar frågetext, dummy ${arr.length + 1})`,
                difficulty: arr.length + 1, 
                aiAnswer: isJa ? "Ja" : "Nej",
                aiConfidence: isJa ? 75 : 25, 
                explanation: "Ingen förklaring tillgänglig.",
                learning: "Ingen utökad lärdom tillgänglig." // NYTT FÄLT
            });
        }
        
        // Trimma till 10 frågor ifall AI gav mer
        arr = arr.slice(0, batchSize);


        // 1. SORTERA: Sortera baserat på AI:ns rapporterade svårighetsgrad.
        arr.sort((a, b) => {
            const diffA = typeof a.difficulty === 'number' ? a.difficulty : 5;
            const diffB = typeof b.difficulty === 'number' ? b.difficulty : 5;
            return diffA - diffB;
        });


        // 2. Tvinga sekventiell svårighetsgrad (1 till 10) och validera konfidens.
        arr = arr.map((q, i) => {
            let confidence;
            let initialConfidence = typeof q.aiConfidence === "number" && q.aiConfidence >= 0 && q.aiConfidence <= 100 
                                    ? Math.round(q.aiConfidence) 
                                    : 50; 

            // Hantera 50% gränsfallet: Slumpa Ja (51) eller Nej (49)
            if (initialConfidence === 50) {
                confidence = Math.random() < 0.5 ? 49 : 51;
            } else {
                confidence = initialConfidence;
            }

            const answer = confidence >= 51 ? "Ja" : "Nej";

            if (confidence === 50) {
                 confidence = answer === "Ja" ? 51 : 49;
            }
            
            // NYTT: Tvinga svårighetsgraden att vara index + 1
            const enforcedDifficulty = i + 1;

            return {
                title: typeof q.title === "string" && q.title.length > 0 ? q.title : `Dummy titel ${i + 1}`,
                text: typeof q.text === "string" && q.text.length > 0 ? q.text : `(AI saknar frågetext, dummy ${i + 1})`,
                difficulty: enforcedDifficulty, // ENFORCED: 1, 2, 3... 10
                aiAnswer: answer,
                aiConfidence: confidence,
                explanation: typeof q.explanation === "string" && q.explanation.length > 0 ? q.explanation : "Ingen förklaring tillgänglig.",
                learning: typeof q.learning === "string" && q.learning.length > 0 ? q.learning : "Ingen utökad lärdom tillgänglig.", // NYTT FÄLT
            };
        });

        console.log("Returning questions to client:", arr.slice(0, batchSize));
        return arr.slice(0, batchSize);
    } catch (error) {
        console.error("Error generating questions from AI:", error);
        return [{
            title: "Fel",
            text: "Kunde inte hämta nya frågor (API-fel).",
            difficulty: 1,
            aiAnswer: "Nej",
            aiConfidence: 10,
            explanation: "Ingen förklaring tillgänglig.",
            learning: "Ingen förklaring tillgänglig." // NYTT FÄLT I FELHANTERAREN
        }];
    }
}
router.post('/questions', async (req, res) => {
    console.log('POST /api/questions called');
    console.log('previousAnswers:', req.body.previousAnswers);
    console.log('batchSize:', req.body.batchSize);
    const { previousAnswers, batchSize } = req.body;
    // previousAnswers kommer från de markerade frågorna i frontend (main.js)
    const newQuestions = await generateNewQuestions(previousAnswers || [], batchSize || 10);
    res.json({
        questions: newQuestions
    });
});

module.exports = router;