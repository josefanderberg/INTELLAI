// Fil: ./api/questions.js (KORRIGERAD SORTERING, SVÅRIGHETSGRAD OCH PROMPT-HANTERING)

const express = require('express');
const router = express.Router();
require('dotenv').config();
const { GoogleGenAI } = require('@google/genai');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI(GEMINI_API_KEY);
const model = "gemini-2.5-flash";

const example = `[
    {
        "title": "Finns det fri vilja?",
        "text": "Kan kvantmekaniken motbevisa att vi har fri vilja?",
        "difficulty": 9,
        "aiAnswer": "Ja",
        "aiConfidence": 85,
        "explanation": "Vissa tolkningar av kvantmekaniken antyder ett grundläggande slumpmoment, vilket utmanar determinismen.",
        "learning": "Denna fråga berör den klassiska kompatibilismen mot libertarianismen. Determinism säger att varje händelse är orsakad, vilket utmanas av kvantmekanikens icke-deterministiska syn."
    }
]`;
// FÖRENKLADE OCH TYDLIGARE KRAV
const mustHaveFields = `
    # JSON KRAV
    * Alla fält ("title", "text", "difficulty", "aiAnswer", "aiConfidence", "explanation", "learning") MÅSTE inkluderas.
    * "text": MÅSTE vara en kort, jordnära och icke-akademisk fråga (max 15 ord).
    * **Om frågan är en uppföljning, ska titeln vara: 'Ursprunglig Titel (Utvecklingsnivå)'.**
    * **Uppföljningsfrågor måste ha ett högre 'difficulty' än föregående nivå.**
    * "aiAnswer": Måste vara exakt "Ja" eller "Nej".
    * "aiConfidence": Heltal 0-100. (0=100% säker på "Nej", 100=100% säker på "Ja", undvik 50).
    * "explanation": Max 1 mening. Måste logiskt STÖDJA DITT BINÄRA SVAR ("aiAnswer").
    * "learning": Ska vara en fullständig sammanfattning och motivering av ämnet, INKLUSIVE eventuella motargument/alternativa synpunkter. (Max tre korta meningar).
    * "difficulty": Heltal från 1 (lättast) till 10 (svårast).
    `;


// ÄNDRAD SIGNATUR: Tar nu emot optionalTopic och optionalDifficulty
async function generateNewQuestions(previousAnswers = [], optionalTopic = null, optionalDifficulty = null, batchSize = 10) {
    let prompt;
    
    // NYTT: Bygg prompt-del för svårighetsgrad
    let difficultyPrompt = "";
    if (optionalDifficulty) {
        difficultyPrompt = `Fokusera på att generera de nya frågorna med en svårighetsgrad runt ${optionalDifficulty} (1=lätt, 10=svårt).`;
    }

    // NYTT: Lägg till optionalTopic i topicInfo om det finns
    let topicInfo = previousAnswers.join('; ');
    if (optionalTopic && optionalTopic.trim().length > 0) {
        topicInfo = `Ämne: ${optionalTopic.trim()}; ${topicInfo}`;
    }

    const numFollowUp = previousAnswers.filter(t => t.match(/\(\d+\)$/)).length;
    const numNewQuestions = batchSize - numFollowUp;

    if (topicInfo.length > 0) {
        console.log('Generating questions based on marked topics and/or optional topic.');
        prompt = `
Du är en frågegenerator. Din uppgift är att leverera exakt ${batchSize} frågor.

**Huvuduppgift:** Analysera följande ämnen/titlar: ${topicInfo}.

**1. Utvecklingsfrågor (${numFollowUp} st):**
För varje titel som har ett nummer inom parentes (t.ex. 'Kulturens syfte (2)'), generera en **ny, djupare, mer avancerad** uppföljningsfråga baserad på den ursprungliga titeln. Titeln ska öka nivån, t.ex. 'Kulturens syfte (3)'. Uppföljningsfrågor MÅSTE ha en högre 'difficulty'.

**2. Nya Frågor (${numNewQuestions} st):**
Generera ${numNewQuestions} nya, unika ja/nej-frågor. ${difficultyPrompt}

**Krav för alla frågor:**
* **Frågorna måste vara korta, jordnära och enkla att läsa, inte akademiskt röriga.**

${mustHaveFields}
Returnera endast en JSON-array med exakt ${batchSize} objekt, EXAKT enligt detta format:
${example}
`;
    } else {
        console.log('Generating initial questions without marked topics.');
        prompt = `
Du är en frågegenerator. Skapa exakt ${batchSize} nya, unika och intressanta ja/nej-frågor om olika ämnen. ${difficultyPrompt}

**Se till att frågorna är korta, jordnära och enkla att läsa, inte akademiskt röriga.**

${mustHaveFields}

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

        // Steg 1: Separera utvecklingsfrågor (Follow-ups) från nya frågor
        const allQuestions = arr.slice(0, batchSize);

        const followUpQuestions = allQuestions.filter(q => q.title.match(/\(\d+\)$/));
        let finalOthers = allQuestions.filter(q => !q.title.match(/\(\d+\)$/));

        // Steg 2: Sortera de nya frågorna (de som inte är follow-up) baserat på AI:ns difficulty.
        finalOthers.sort((a, b) => {
            const diffA = typeof a.difficulty === 'number' ? a.difficulty : 5;
            const diffB = typeof b.difficulty === 'number' ? b.difficulty : 5;
            return diffA - diffB; // Lättast först
        });

        // Steg 3: Samla ihop - Utvecklingsfrågorna MÅSTE komma först.
        let combinedQuestions = [...followUpQuestions, ...finalOthers];
        
        // Fyll på med dummy-objekt om AI inte levererade tillräckligt
        while (combinedQuestions.length < batchSize) {
            const isJa = combinedQuestions.length % 2 === 0;
            combinedQuestions.push({
                title: `Dummy titel ${combinedQuestions.length + 1}`,
                text: `(AI saknar frågetext, dummy ${combinedQuestions.length + 1})`,
                difficulty: 5, // Default till 5
                aiAnswer: isJa ? "Ja" : "Nej",
                aiConfidence: isJa ? 75 : 25, 
                explanation: "Ingen förklaring tillgänglig.",
                learning: "Ingen utökad lärdom tillgänglig." 
            });
        }
        
        combinedQuestions = combinedQuestions.slice(0, batchSize);

        // Steg 4: Validera och rensa data. BEHÅLL AI:s difficulty.
        combinedQuestions = combinedQuestions.map((q, i) => {
            let confidence;
            let initialConfidence = typeof q.aiConfidence === "number" && q.aiConfidence >= 0 && q.aiConfidence <= 100 
                                    ? Math.round(q.aiConfidence) 
                                    : 50; 

            // Säkerställer att confidence inte är 50
            if (initialConfidence === 50) {
                confidence = Math.random() < 0.5 ? 49 : 51;
            } else {
                confidence = initialConfidence;
            }
            
            // Justera svaret baserat på den validerade confidence
            const answer = confidence >= 51 ? "Ja" : "Nej";
            
            // NYTT: Behåll AI:s svårighetsgrad (eller default till 5 om den är trasig)
            const finalDifficulty = typeof q.difficulty === 'number' && q.difficulty >= 1 && q.difficulty <= 10 ? q.difficulty : 5;


            return {
                title: typeof q.title === "string" && q.title.length > 0 ? q.title : `Dummy titel ${i + 1}`,
                text: typeof q.text === "string" && q.text.length > 0 ? q.text : `(AI saknar frågetext, dummy ${i + 1})`,
                difficulty: finalDifficulty, // ANVÄNDER AI:s SVÅRIGHETSGRAD
                aiAnswer: answer,
                aiConfidence: confidence,
                explanation: typeof q.explanation === "string" && q.explanation.length > 0 ? q.explanation : "Ingen förklaring tillgänglig.",
                learning: typeof q.learning === "string" && q.learning.length > 0 ? q.learning : "Ingen utökad lärdom tillgänglig.", 
            };
        });

        // SLUTLIG SORTERING:
        // Vi måste sortera igen eftersom valideringen kan ha ändrat ordningen på follow-ups och others.
        
        const finalFollowUps = combinedQuestions.filter(q => q.title.match(/\(\d+\)$/));
        const finalOthersSorted = combinedQuestions.filter(q => !q.title.match(/\(\d+\)$/));
        
        // Sortera de icke-utvecklade frågorna igen efter deras FAKTISKA difficulty (som AI:n gav)
        finalOthersSorted.sort((a, b) => a.difficulty - b.difficulty);
        
        let finalSortedList = [...finalFollowUps, ...finalOthersSorted];

        console.log("Returning questions to client:", finalSortedList.slice(0, batchSize));
        return finalSortedList.slice(0, batchSize);
    } catch (error) {
        console.error("Error generating questions from AI:", error);
        return [{
            title: "Fel",
            text: "Kunde inte hämta nya frågor (API-fel).",
            difficulty: 1,
            aiAnswer: "Nej",
            aiConfidence: 10,
            explanation: "Ingen förklaring tillgänglig.",
            learning: "Ingen förklaring tillgänglig." 
        }];
    }
}

// KORRIGERAD ROUTE: Tar emot nya fält och skickar dem vidare
router.post('/questions', async (req, res) => {
    console.log('POST /api/questions called');
    const { previousAnswers, batchSize, optionalTopic, optionalDifficulty } = req.body;
    
    console.log('previousAnswers:', previousAnswers);
    console.log('optionalTopic:', optionalTopic);
    console.log('optionalDifficulty:', optionalDifficulty);
    console.log('batchSize:', batchSize);

    const newQuestions = await generateNewQuestions(
        previousAnswers || [], 
        optionalTopic || null, 
        optionalDifficulty || null, 
        batchSize || 10
    );
    res.json({
        questions: newQuestions
    });
});

module.exports = router;