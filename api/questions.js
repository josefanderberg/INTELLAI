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


/**
 * NY FUNKTION: Skapar en prompt för en uppföljningsfråga baserat på full kontext.
 * @param {object} questionObj - Det fullständiga frågeobjektet från klienten.
 * @returns {string} Den specifika prompten för AI:n.
 */
function createFollowUpPrompt(questionObj) {
    // Försöker matcha 'Titel (N)'
    const match = questionObj.title.match(/(.*)\s\((\d+)\)$/);
    let baseTitle;
    let newLevel;
    let currentDifficulty = typeof questionObj.difficulty === 'number' ? questionObj.difficulty : 5;
    
    if (match) {
        baseTitle = match[1];
        const currentLevel = parseInt(match[2], 10);
        newLevel = currentLevel + 1;
    } else {
        baseTitle = questionObj.title;
        newLevel = 2; // Startar på nivå (2)
    }

    const newTitle = `${baseTitle} (${newLevel})`;
    
    // Garanterar att svårighetsgraden ökar (max 10)
    const newDifficulty = Math.min(10, currentDifficulty + 1);

    return `
        - **FORTSÄTTNING FRÅGA**: Använd frågan nedan som grund för en NY, mer avancerad, fördjupande eller relaterad fråga.
        - **TITEL**: MÅSTE vara EXAKT "${newTitle}".
        - **NY SVÅRIGHETSGRAD**: MÅSTE vara minst ${newDifficulty} (högre än föregående nivå).
        - **TIDIGARE FRÅGETEXT**: "${questionObj.text}"
        - **TIDIGARE KORT FÖRKLARING**: "${questionObj.explanation}"
        - **TIDIGARE LÄRDOM/FÖRDJUPNING**: "${questionObj.learning}"
        - **MÅL**: Skapa en ny ja/nej-fråga som bygger på denna information och utmanar användaren mer.
    `;
}


// ÄNDRAD SIGNATUR: Tar nu emot array av objekt i previousAnswers
async function generateNewQuestions(previousAnswers = [], optionalTopic = null, optionalDifficulty = null, batchSize = 10) {
    const followUpQuestionsPrompts = [];
    const generalPrompts = [];
    
    // 1. Skapa Prompter för uppföljningsfrågor (baserat på markerade frågor med full kontext)
    if (previousAnswers && previousAnswers.length > 0) {
        previousAnswers.forEach(qObj => {
            if (qObj && qObj.title) {
                // Skapa en specifik, detaljerad prompt för uppföljningsfrågan
                followUpQuestionsPrompts.push(createFollowUpPrompt(qObj));
            }
        });
    }

    // 2. Skapa allmänna/nya frågor (för att fylla batchen)
    let generalTopic = optionalTopic && optionalTopic.trim() !== '' ? optionalTopic.trim() : "Diverse intellektuella teman";
    
    let diffConstraint = '';
    if (optionalDifficulty && typeof optionalDifficulty === 'number') {
        diffConstraint = `Fokusera på att generera frågor med svårighetsgrad runt ${optionalDifficulty}.`;
    }
    
    const countFollowUp = followUpQuestionsPrompts.length;
    const countNew = batchSize - countFollowUp;
    
    if (countNew > 0) {
        const generalPrompt = `Generera exakt ${countNew} NYA, originella, intellektuella sanning/falskt-frågor. Dessa frågor får INTE vara en uppföljning (ingen (N) i titeln). De nya frågorna ska handla om ämnet: ${generalTopic}. ${diffConstraint}`;
        generalPrompts.push(generalPrompt);
    }
    
    const combinedPrompts = [...followUpQuestionsPrompts, ...generalPrompts];
    
    if (combinedPrompts.length === 0) {
         return [{
            title: "Ingen input",
            text: "Du måste antingen ange ett ämne eller markera en fråga för att få nya frågor.",
            difficulty: 1,
            aiAnswer: "Nej",
            aiConfidence: 10,
            explanation: "Ingen förklaring tillgänglig.",
            learning: "Ingen förklaring tillgänglig." 
        }];
    }

    // Kombinera alla instruktioner till en enda prompt för AI:n
    const systemInstruction = `Du är en intelligent och utmanande AI som genererar sanning/falskt-frågor i JSON-format. Varje svar MÅSTE vara en lista av JSON-objekt som strikt följer detta format och dessa krav. ${mustHaveFields} Använd INTE markdown runt JSON-utdata. Här är ett exempelsvar: ${example}. Svara enbart med JSON-listan.`;
    
    const userPrompt = combinedPrompts.join('\n\n---\n\n'); 

    console.log('Final AI Prompt:', userPrompt);


    try {
        const response = await ai.models.generateContent({
            model: model,
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            config: {
                systemInstruction: systemInstruction,
                responseMimeType: "application/json",
                responseSchema: {
                    type: "array",
                    items: {
                        type: "object",
                        properties: {
                            title: { type: "string" },
                            text: { type: "string" },
                            difficulty: { type: "integer" },
                            aiAnswer: { type: "string" },
                            aiConfidence: { type: "integer" },
                            explanation: { type: "string" },
                            learning: { type: "string" },
                        },
                        required: ["title", "text", "difficulty", "aiAnswer", "aiConfidence", "explanation", "learning"],
                    },
                },
            },
        });

        const rawJsonText = response.text.trim();
        let questionsList;
        
        try {
            questionsList = JSON.parse(rawJsonText);
        } catch (e) {
            console.error("Failed to parse JSON from AI:", rawJsonText);
            questionsList = [];
        }
        
        if (!Array.isArray(questionsList)) {
            questionsList = [questionsList]; // Hantera om AI:n returnerar ett enda objekt
        }
        
        // --- VALIDERING & SORTERING ---

        // Steg 1: Separera i de två grupperna baserat på AI:s output
        const followUpQuestions = questionsList.filter(q => q.title && q.title.match(/\(\d+\)$/));
        let finalOthers = questionsList.filter(q => q.title && !q.title.match(/\(\d+\)$/));

        // Steg 2: Sortera de nya frågorna efter svårighetsgrad
        finalOthers.sort((a, b) => {
            const diffA = typeof a.difficulty === 'number' ? a.difficulty : 5;
            const diffB = typeof b.difficulty === 'number' ? b.difficulty : 5;
            return diffA - diffB; // Lättast först
        });

        // Steg 3: Samla ihop - Uppföljningsfrågor MÅSTE komma först.
        let combinedQuestions = [...followUpQuestions, ...finalOthers];

        // Steg 4: Validera data och säkerställ korrekt fältstruktur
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
            
            // Behåll AI:s svårighetsgrad (eller default till 5 om den är trasig)
            const finalDifficulty = typeof q.difficulty === 'number' && q.difficulty >= 1 && q.difficulty <= 10 ? q.difficulty : 5;

            return {
                title: typeof q.title === "string" && q.title.length > 0 ? q.title : `Dummy titel ${i + 1}`,
                text: typeof q.text === "string" && q.text.length > 0 ? q.text : `(AI saknar frågetext, dummy ${i + 1})`,
                difficulty: finalDifficulty,
                aiAnswer: answer,
                aiConfidence: confidence,
                explanation: typeof q.explanation === "string" && q.explanation.length > 0 ? q.explanation : "Ingen förklaring tillgänglig.",
                learning: typeof q.learning === "string" && q.learning.length > 0 ? q.learning : "Ingen utökad lärdom tillgänglig.", 
            };
        }).slice(0, batchSize);

        
        console.log("Returning questions to client:", combinedQuestions);
        return combinedQuestions;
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

// KORRIGERAD ROUTE: Tar emot array av objekt i previousAnswers
router.post('/questions', async (req, res) => {
    console.log('POST /api/questions called');
    // previousAnswers är nu en array av objekt med full kontext
    const { previousAnswers, batchSize, optionalTopic, optionalDifficulty } = req.body; 
    
    console.log('Number of marked questions (full context):', previousAnswers ? previousAnswers.length : 0);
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