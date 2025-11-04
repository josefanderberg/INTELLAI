// Fil: ./api/questions.js

const express = require('express');
const router = express.Router();
require('dotenv').config();
const { GoogleGenAI } = require('@google/genai');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI(GEMINI_API_KEY);
const model = "gemini-2.5-flash";

async function generateNewQuestions(previousAnswers = [], batchSize = 10) {
    let prompt;
    // UPPDATERAT EXEMPEL MED NYA FÄLT
    const example = `
[
  {
    "title": "Musik och hälsa",
    "text": "Kan musik verkligen påverka vår fysiska hälsa?",
    "difficulty": 5,
    "aiAnswer": "Ja",
    "aiConfidence": 85,
    "explanation": "Forskning visar att musik kan påverka stressnivåer och välmående.",
    "counterArgument": "Vissa studier är inte reproducerbara, och effekten kan vara en placebo.",
    "ultimateSummary": "Musik har en bevisad positiv effekt på välmående, men kausaliteten i fysisk hälsa kräver mer forskning."
  },
  {
    "title": "Kulturens syfte",
    "text": "Är kulturens huvudsyfte att bevara traditioner och det historiska arvet?",
    "difficulty": 7,
    "aiAnswer": "Nej",
    "aiConfidence": 20,
    "explanation": "Kultur har många syften, inte bara att bevara traditioner.",
    "counterArgument": "Utan fokus på bevarande riskerar samhällen att förlora sin identitet och historiska förståelse.",
    "ultimateSummary": "Kultur är ett komplext fenomen med både bevarande och nyskapande funktioner, där det senare ofta är viktigast."
  }
]
`;
    // UPPDATERADE KRAV MED NYA FÄLT OCH TYDLIGGÖRANDE AV KONFIDENS SKALA
    const mustHaveFields = `
VIKTIGT: Varje fråga MÅSTE ha alla fält: "title", "text", "difficulty", "aiAnswer", "aiConfidence", "explanation", "counterArgument" och "ultimateSummary".
"aiAnswer" ska ALLTID vara "Ja" eller "Nej" (aldrig "Vet inte").
"aiConfidence" är ett heltal mellan 0 och 100 som visar AI:ns konfidens/sannolikhet för att svaret är "Ja".
- 0% innebär 100% säker på "Nej".
- 100% innebär 100% säker på "Ja".
- 50% är neutralt/osäkert. Undvik 50% som ett svar.
"explanation" ska vara max en mening.
"counterArgument" ska vara en kort, stark invändning eller alternativ synpunkt till frågan/aiAnswer (max två meningar).
"ultimateSummary" ska vara en kort slutgiltig sammanfattning av ämnet (max två meningar).
Fälten får aldrig utelämnas.
`;

    if (previousAnswers && previousAnswers.length > 0) {
        console.log('Generating questions based on previous answers for fusion and deepening.');
        prompt = `
Du är en frågegenerator. Din uppgift är att analysera de underliggande ämnesområdena i följande ${previousAnswers.length} markerade frågor och skapa en intellektuell "fusion" av dessa ämnen.

Markerade frågor: ${previousAnswers.join(', ')}.

Generera exakt ${batchSize} nya, avancerade och djuplodande ja/nej-frågor som utforskar det kombinerade ämnesområdet som skapas genom fusionen.

${mustHaveFields}

Returnera svaret som en JSON-array med exakt ${batchSize} objekt, och EXAKT enligt detta format:
${example}
Endast JSON-array, ingen text utanför.
Om du inte kan skapa objekt, returnera ändå en array med dummy-objekt enligt formatet ovan.
`;
    } else {
        console.log('Generating initial questions without previous answers.');
        prompt = `
Du är en frågegenerator. Skapa exakt ${batchSize} nya, unika och intressanta ja/nej-frågor om olika ämnen.

${mustHaveFields}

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
            try {
                arr = JSON.parse(data).questions;
            } catch (e2) {
                // Sista utvägen: returnera tom array för fallback
                arr = [];
            }
        }

        // Se till att arr är en array
        if (!Array.isArray(arr)) {
            arr = [];
        }

        // --- NY KORRIGERAD KONFIDENSLOGIK: aiAnswer bestäms av aiConfidence ---
        arr = arr.map((q, i) => {
            let confidence;
            // Hämta initialt konfidensvärde (runda till heltal)
            let initialConfidence = typeof q.aiConfidence === "number" && q.aiConfidence >= 0 && q.aiConfidence <= 100 
                                    ? Math.round(q.aiConfidence) 
                                    : 50; // Default till 50 om saknas

            // Hantera 50% gränsfallet: Slumpa Ja (51) eller Nej (49)
            if (initialConfidence === 50) {
                confidence = Math.random() < 0.5 ? 49 : 51;
            } else {
                confidence = initialConfidence;
            }

            // Bestäm det binära svaret baserat på den korrigerade konfidensen
            const answer = confidence >= 51 ? "Ja" : "Nej";

            // För att vara extra säker, se till att confidence inte är 50 efter denna logik
            if (confidence === 50) {
                 confidence = answer === "Ja" ? 51 : 49;
            }
            
            // Returnera validerat/kompletterat objekt
            return {
                title: typeof q.title === "string" && q.title.length > 0 ? q.title : `Dummy titel ${i + 1}`,
                text: typeof q.text === "string" && q.text.length > 0 ? q.text : `(AI saknar frågetext, dummy ${i + 1})`,
                difficulty: typeof q.difficulty === "number" && q.difficulty >= 1 && q.difficulty <= 10 ? q.difficulty : 5,
                aiAnswer: answer, // NYTT: Bestäms här!
                aiConfidence: confidence, // NYTT: Det råa konfidensvärdet
                explanation: typeof q.explanation === "string" && q.explanation.length > 0 ? q.explanation : "Ingen förklaring tillgänglig.",
                counterArgument: typeof q.counterArgument === "string" && q.counterArgument.length > 0 ? q.counterArgument : "Motargument saknas.",
                ultimateSummary: typeof q.ultimateSummary === "string" && q.ultimateSummary.length > 0 ? q.ultimateSummary : "Sammanfattning saknas."
            };
        });

        // Fyll på med dummy-objekt om AI inte levererade tillräckligt
        while (arr.length < batchSize) {
            const isJa = arr.length % 2 === 0;
            arr.push({
                title: `Dummy titel ${arr.length + 1}`,
                text: `(AI kunde inte generera tillräckligt många frågor, dummy ${arr.length + 1})`,
                difficulty: 5,
                aiAnswer: isJa ? "Ja" : "Nej",
                aiConfidence: isJa ? 75 : 25, // Ungefärlig variation för dummies
                explanation: "Ingen förklaring tillgänglig.",
                counterArgument: "Motargument saknas.",
                ultimateSummary: "Sammanfattning saknas."
            });
        }
        console.log("Returning questions to client:", arr.slice(0, batchSize));
        return arr.slice(0, batchSize);
    } catch (error) {
        console.error("Error generating questions from AI:", error);
        // Generellt felhantering
        return [{
            title: "Fel",
            text: "Kunde inte hämta nya frågor (API-fel).",
            difficulty: 1,
            aiAnswer: "Nej",
            aiConfidence: 10,
            explanation: "Ingen förklaring tillgänglig.",
            counterArgument: "Ett fel uppstod vid AI-anropet.",
            ultimateSummary: "Kontrollera serverloggen och API-nyckeln."
        }];
    }
}
router.post('/questions', async (req, res) => {
    console.log('POST /api/questions called');
    console.log('previousAnswers:', req.body.previousAnswers);
    console.log('batchSize:', req.body.batchSize);
    const { previousAnswers, batchSize } = req.body;
    const newQuestions = await generateNewQuestions(previousAnswers || [], batchSize || 10);
    res.json({
        questions: newQuestions
    });
});

module.exports = router;