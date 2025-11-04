// Fil: ./main.js (KORRIGERAD LOGIK FÖR MARKERING, SVÅRIGHETSGRAD OCH HÄMTNING)

let questions = [];
let currentIndex = 0;
let answeredQuestions = [];
let markedQuestions = []; // Innehåller EXAKTA titlar, t.ex. "Kulturens syfte (2)"
let isLoading = false;
let showAISolution = false;
let userConfidence = null; 
let totalScore = 0;
let showMore = false; // Styr om den utökade förklaringen ska visas
let expandedAnswer = null; 

// --- KONSTANTER FÖR LOKAL LAGRING ---
const STORAGE_KEY_QUESTIONS = 'unansweredQuestions';
const STORAGE_KEY_ANSWERS = 'answeredQuestions';
const STORAGE_KEY_SCORE = 'totalScore';

// --- API HÄMTNING ---

// NY SIGNATUR: Lägg till optionalDifficulty
async function fetchQuestions(spinQuestions = [], optionalTopic = null, optionalDifficulty = null) {
    isLoading = true;
    renderQuestions();
    
    // promptList används inte längre som tidigare, vi skickar fälten direkt
    
    try {
        const res = await fetch('http://localhost:3000/api/questions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            // NYTT: Skickar alla fälten till servern
            body: JSON.stringify({ 
                previousAnswers: spinQuestions, 
                optionalTopic: optionalTopic, 
                optionalDifficulty: optionalDifficulty, 
                batchSize: 10 
            }) 
        });

        if (!res.ok) {
            throw new Error(`HTTP error! status: ${res.status}`);
        }
        
        const data = await res.json();
        
        questions = data.questions && Array.isArray(data.questions) ? data.questions : [];
        
        // KORRIGERAD LOGIK: Behåll de markerade titlarna genom att ersätta dem
        // med de nya uppföljningsfrågorna (om sådana finns i den nya batchen)
        markedQuestions = []; 
        
        // Leta efter nya frågor som är uppföljningar (har en nivå i titeln)
        const newFollowUps = questions
            .filter(q => q.title.match(/\(\d+\)$/))
            .map(q => q.title);
            
        markedQuestions.push(...newFollowUps);


    } catch (error) {
        console.error("Kunde inte hämta frågor från API:", error);
        questions = []; // Töm frågor vid fel
    }
    
    currentIndex = 0;
    isLoading = false;
    
    // Nya frågor har hämtats, vi återställer interaktionsläget
    showAISolution = false;
    showMore = false;
    userConfidence = null;
    
    saveQuestionsToLocalStorage();
}

// --- LOKAL LAGRING ---

function saveQuestionsToLocalStorage() {
    const unanswered = questions.slice(currentIndex);
    localStorage.setItem(STORAGE_KEY_QUESTIONS, JSON.stringify(unanswered));
}

function loadQuestionsFromLocalStorage() {
    const storedQs = localStorage.getItem(STORAGE_KEY_QUESTIONS);
    if (storedQs) {
        questions = JSON.parse(storedQs);
        currentIndex = 0; 
    }
    
    const storedAs = localStorage.getItem(STORAGE_KEY_ANSWERS);
    if (storedAs) {
        answeredQuestions = JSON.parse(storedAs);
    }
    
    const storedScore = localStorage.getItem(STORAGE_KEY_SCORE);
    if (storedScore) {
        totalScore = parseInt(storedScore, 10);
    }
}

function saveAnswersAndScore() {
    localStorage.setItem(STORAGE_KEY_ANSWERS, JSON.stringify(answeredQuestions));
    localStorage.setItem(STORAGE_KEY_SCORE, totalScore.toString());
}

// --- FUNKTION: Rensa ALLA svar ---

function clearAllAnswers() {
    if (!confirm("Är du säker på att du vill rensa alla tidigare frågor och nollställa din poäng? Detta kan inte ångras.")) {
        return;
    }

    answeredQuestions = [];
    totalScore = 0;
    
    localStorage.removeItem(STORAGE_KEY_ANSWERS);
    localStorage.removeItem(STORAGE_KEY_SCORE);
    
    renderQuestions(); 
    renderChosenQuestions(); 
}

function unmarkAllQuestions() {
    markedQuestions = [];
    renderChosenQuestions();
    renderQuestions();
    renderMarkedTitles(); 
}


// --- RENDERING AV AKTUELL FRÅGA ---

function renderQuestions() {
    const container = document.getElementById('questions-container');
    container.innerHTML = '';
    
    if (isLoading) {
        container.innerHTML += `
            <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; min-height:180px;">
                <div class="loader" style="margin-bottom:1.2rem;"></div>
                <div style="color:#357ae8; font-size:1.15rem;">Hämtar 10 nya AI-frågor...</div>
            </div>
        `;
        renderChosenQuestions();
        renderMarkedTitles();
        attachFetchMoreListener();
        attachClearAllListener(); 
        return; 
    }

    if (questions.length === 0 || currentIndex >= questions.length) {
        container.innerHTML += `<div style="text-align:center; color:#357ae8; font-size:1.2rem;">Inga fler frågor att svara på just nu. <br>Hämta nya frågor nedan!</div>`;
        renderChosenQuestions();
        renderMarkedTitles();
        attachFetchMoreListener();
        attachClearAllListener(); 
        return; 
    }
    
    // Poäng & Frågor Kvar
    const questionsLeft = questions.length - currentIndex;
    const counterDiv = document.createElement('div');
    
    counterDiv.style.display = "flex";
    counterDiv.style.justifyContent = "space-between";
    counterDiv.style.padding = "0 10px";
    counterDiv.style.maxWidth = "500px";
    counterDiv.style.margin = "0 auto 1rem auto";
    counterDiv.style.fontSize = "1.1rem";
    counterDiv.style.color = "#357ae8";

    counterDiv.innerHTML = `
        <div style="font-weight:bold; color:black;">Poäng: ${totalScore}</div>
        <div>Frågor kvar: <span style="font-weight:bold">${questionsLeft}</span></div>
    `;
    container.appendChild(counterDiv); 

    const q = questions[currentIndex];
    const title = q?.title ?? "Fråga";
    const text = q?.text ?? "Ingen frågetext";
    const difficulty = typeof q?.difficulty === "number" ? q.difficulty : 1;
    const aiAnswer = ["Ja", "Nej"].includes(q?.aiAnswer) ? q.aiAnswer : "Ja";
    const aiConfidence = typeof q?.aiConfidence === "number" ? q.aiConfidence : 50;
    
    const explanation = q?.explanation ?? "Ingen kort förklaring.";
    const learning = q?.learning ?? "Ingen fullständig lärdom tillgänglig."; 


    const questionDiv = document.createElement('div');
    questionDiv.className = "single-question";
    questionDiv.style.margin = "0 auto";
    questionDiv.style.maxWidth = "500px";
    questionDiv.style.padding = "1.5rem"; 
    questionDiv.style.borderRadius = "10px";
    questionDiv.style.background = "#f7faff";
    questionDiv.style.boxShadow = "0 2px 8px rgba(80,120,255,0.07)";

    const headerDiv = document.createElement('div');
    headerDiv.style.display = "flex";
    headerDiv.style.justifyContent = "space-between";
    headerDiv.style.alignItems = "center";
    
    const titleEl = document.createElement('h3');
    titleEl.textContent = title;
    titleEl.style.color = "#2d3a4a";
    titleEl.style.marginBottom = "0";
    titleEl.style.marginTop = "0";
    
    // NY LOGIK: Kollar om titeln EXAKT finns i markedQuestions
    const isMarked = markedQuestions.includes(title);

    const markBtn = document.createElement('button');
    
    markBtn.textContent = isMarked ? '✓ Avmarkera' : '+ Lägg till';
    markBtn.style.background = 'none';
    markBtn.style.border = isMarked ? '1px solid #4f8cff' : 'none';
    markBtn.style.color = '#4f8cff';
    markBtn.style.fontWeight = 'bold';
    markBtn.style.cursor = 'pointer';
    markBtn.style.fontSize = '1rem';
    markBtn.style.lineHeight = '1';
    markBtn.style.padding = '0.5rem 1rem';
    markBtn.style.borderRadius = '5px';
    
    // Skicka den EXAKTA titeln (inkl. eventuellt (N)) till toggle-funktionen
    markBtn.onclick = () => handleMarkQuestion(title);

    headerDiv.appendChild(titleEl);
    headerDiv.appendChild(markBtn);
    questionDiv.appendChild(headerDiv);

    // Svårighetsgrad som text
    const diffEl = document.createElement('div');
    diffEl.style.fontSize = "0.9rem";
    diffEl.style.color = "#555";
    diffEl.style.marginBottom = "1.5rem"; 
    diffEl.innerHTML = `<strong>Svårighetsgrad:</strong> ${difficulty}`;
    questionDiv.appendChild(diffEl);

    // Frågetext
    const textEl = document.createElement('div');
    textEl.textContent = text;
    textEl.style.fontSize = "1.15rem";
    textEl.style.marginBottom = "2rem"; 
    questionDiv.appendChild(textEl);


    // Svarsmekanism (Slider)
    if (!showAISolution) {
        
        if (userConfidence === null) {
            userConfidence = 50; 
        }
        const initialValue = userConfidence; 
        
        const scaleDiv = document.createElement('div');
        scaleDiv.style.display = "flex";
        scaleDiv.style.flexDirection = "column";
        scaleDiv.style.alignItems = "center";
        scaleDiv.style.marginBottom = "1.2rem";

        const input = document.createElement('input');
        input.type = "range";
        input.min = "0";
        input.max = "100";
        input.value = initialValue; 
        input.style.width = "100%";
        input.style.maxWidth = "400px";
        input.style.appearance = "none";
        input.style.background = "transparent";
        input.style.cursor = "pointer";
        input.style.height = "30px"; 
        input.style.margin = "1rem 0";
        
        // --- INBÄDDAD STYLING FÖR SLIDER ---
        if (!document.getElementById('slider-style')) {
             const style = document.createElement('style');
             style.id = 'slider-style';
             style.textContent = `
                /* Chrome, Safari, Edge, Blink */
                .custom-slider::-webkit-slider-runnable-track {
                    width: 100%;
                    height: 30px; 
                    cursor: pointer;
                    background: linear-gradient(to right, #4f8cff 0%, #4f8cff var(--slider-value), #ddd var(--slider-value), #ddd 100%);
                    border-radius: 8px;
                    border: 1px solid #cfd8e3;
                }
                .custom-slider::-webkit-slider-thumb {
                    -webkit-appearance: none;
                    height: 30px; 
                    width: 0px; 
                    background: transparent;
                    cursor: pointer;
                    box-shadow: none;
                    border: none;
                }
                /* Firefox */
                .custom-slider::-moz-range-track {
                    width: 100%;
                    height: 30px;
                    cursor: pointer;
                    background: #ddd;
                    border-radius: 8px;
                    border: 1px solid #cfd8e3;
                }
                .custom-slider::-moz-range-progress {
                    background: #4f8cff;
                    height: 30px;
                    border-radius: 8px;
                    border: none;
                }
                .custom-slider::-moz-range-thumb {
                    height: 30px; 
                    width: 0px; 
                    background: transparent;
                    cursor: pointer;
                    border: none;
                }
                /* Generell stil */
                .custom-slider:focus::-webkit-slider-runnable-track {
                    background: linear-gradient(to right, #4f8cff 0%, #4f8cff var(--slider-value), #c5c5c5 var(--slider-value), #c5c5c5 100%);
                }
            `;
            document.head.appendChild(style);
        }
        
        input.style.setProperty('--slider-value', `${initialValue}%`);
        input.className = "custom-slider";
        // --- SLUT INBÄDDAD STYLING ---

        const valueSpan = document.createElement('span');
        valueSpan.textContent = `${initialValue}%`;
        valueSpan.style.marginTop = "0.5rem";
        valueSpan.style.fontWeight = "bold";
        valueSpan.style.color = "#2d3a4a";
        
        input.oninput = () => {
            const newVal = parseInt(input.value, 10);
            valueSpan.textContent = newVal + "%";
            userConfidence = newVal;
            input.style.setProperty('--slider-value', `${newVal}%`);
        };
        
        scaleDiv.appendChild(input);
        
        const labelRow = document.createElement('div');
        labelRow.style.display = "flex";
        labelRow.style.justifyContent = "space-between";
        labelRow.style.width = "100%";
        labelRow.style.maxWidth = "400px";
        labelRow.style.marginTop = "0.3rem";
        labelRow.innerHTML = `<span style="color:#357ae8; font-weight:bold;">Nej</span><span style="color:#357ae8; font-weight:bold;">Ja</span>`;
        scaleDiv.appendChild(labelRow);


        scaleDiv.appendChild(valueSpan);

        const answerBtn = document.createElement('button');
        answerBtn.textContent = "Svara";
        answerBtn.className = "answer-btn";
        answerBtn.style.background = "#4f8cff";
        answerBtn.style.color = "#fff";
        answerBtn.style.padding = "0.7rem 2rem";
        answerBtn.style.fontSize = "1.05rem";
        answerBtn.style.border = "none";
        answerBtn.style.borderRadius = "8px";
        answerBtn.style.cursor = "pointer";
        answerBtn.style.marginTop = "1.2rem";
        answerBtn.onclick = () => handleQuestionSelect(q, parseInt(input.value, 10)); 
        scaleDiv.appendChild(answerBtn);

        questionDiv.appendChild(scaleDiv);
    } else {
        // AI-svarslogiken efter användaren har svarat
        
        const signedDiff = userConfidence - aiConfidence; 
        const absDiff = Math.abs(signedDiff);
        
        let diffColor = "black"; 
        if (absDiff <= 10) {
            diffColor = "green"; 
        } else if (absDiff <= 20) {
            diffColor = "#357ae8"; 
        }
        
        let diffDisplay = `${signedDiff > 0 ? '+' : ''}${signedDiff}%`;
        let correctText = absDiff <= 10 ? `<span style="color:green; font-weight:bold;"> (+1 Poäng)</span>` : '';
        
        const feedbackString = `
            <strong>AI:</strong> ${aiConfidence}% 
            <strong>Du:</strong> ${userConfidence}% 
            <strong>Skillnad:</strong> <span style="color:${diffColor}; font-weight:bold;">${diffDisplay}</span>${correctText}
        `;


        const aiDiv = document.createElement('div');
        aiDiv.className = "ai-response-details";
        aiDiv.style.marginTop = "1.2rem";
        aiDiv.style.background = "#eaf3ff";
        aiDiv.style.padding = "0.7rem";
        aiDiv.style.borderRadius = "8px";
        aiDiv.style.fontSize = "1.02rem";
        aiDiv.style.textAlign = "left";
        
        // 1. Statiskt innehåll (feedback och kort förklaring)
        const staticContent = document.createElement('div');
        staticContent.innerHTML = `
            <div style="font-weight:bold; margin-bottom: 0.5rem;">${feedbackString}</div>
            <strong>AI:s svar:</strong> ${aiAnswer} <br>
            <strong>Förklaring:</strong> ${explanation}`;
        aiDiv.appendChild(staticContent);
        
        // --- LOGIK FÖR VISA MER (LEARNING) ---
        
        const deepExplanationContainer = document.createElement('div');
        deepExplanationContainer.className = 'deep-explanation-container';
        aiDiv.appendChild(deepExplanationContainer);

        const moreBtnContainer = document.createElement('div');
        moreBtnContainer.style.marginTop = "1.1rem";
        
        const moreBtn = document.createElement('button');
        moreBtn.className = "answer-btn";
        moreBtn.style.padding = "0.5rem 1.2rem";
        moreBtn.style.fontSize = "1rem";
        moreBtn.style.border = "none";
        moreBtn.style.borderRadius = "8px";
        moreBtn.style.cursor = "pointer";
        moreBtn.style.display = "block";
        moreBtn.style.width = "fit-content";
        moreBtn.style.margin = "0 auto";


        if (showMore) {
            // Fördjupning visas
            moreBtn.textContent = "Stäng fördjupning";
            moreBtn.style.background = "#eaeaea"; 
            moreBtn.style.color = "#357ae8";

            // ANVÄND NYA FÄLTET 'learning'
            deepExplanationContainer.innerHTML = `<div style="margin-top:1.2rem; text-align:left;">
                <hr style="border: 0; border-top: 1px solid #cfd8e3; margin: 10px 0;">
                <p style="font-weight: bold; margin: 0 0 5px 0; color: #2d3a4a;">Lärdom & Fördjupning:</p>
                <span style="color:black; font-size:0.95rem;">${learning}</span> 
            </div>`;
            
            // Klickhanterare för att stänga
            moreBtn.onclick = () => {
                showMore = false;
                renderQuestions(); 
            };
            
        } else {
            // Fördjupning är stängd
             moreBtn.textContent = "Visa mer & Fördjupning";
             moreBtn.style.background = "#4f8cff"; 
             moreBtn.style.color = "#fff";
             
             // Klickhanterare för att öppna
             moreBtn.onclick = () => {
                showMore = true;
                renderQuestions(); 
            };
        }

        moreBtnContainer.appendChild(moreBtn);
        aiDiv.appendChild(moreBtnContainer);

        questionDiv.appendChild(aiDiv);
        
        // Next-knapp logiken
        const nextBtnContainer = document.createElement('div');
        nextBtnContainer.style.display = "flex";
        nextBtnContainer.style.justifyContent = "center";
        nextBtnContainer.style.marginTop = "1.2rem";
        const nextBtn = document.createElement('button');
        nextBtn.textContent = "Nästa fråga";
        nextBtn.className = "next-btn";
        nextBtn.style.background = "#4f8cff";
        nextBtn.style.color = "#fff";
        nextBtn.style.padding = "0.7rem 2rem";
        nextBtn.style.fontSize = "1.05rem";
        nextBtn.style.border = "none";
        nextBtn.style.borderRadius = "8px";
        nextBtn.style.cursor = "pointer";
        nextBtn.onclick = handleNextClick;
        nextBtnContainer.appendChild(nextBtn);
        questionDiv.appendChild(nextBtnContainer);
    }

    container.appendChild(questionDiv);
    
    renderChosenQuestions();
    renderMarkedTitles();
    attachFetchMoreListener();
    attachClearAllListener();
}


// --- RENDERING OCH HANTERINGSFUNKTIONER ---

function renderMarkedTitles() {
    const listContainer = document.getElementById('marked-titles-list');
    if (!listContainer) return;
    
    // Visar de EXAKTA titlarna i markedQuestions
    if (markedQuestions.length === 0) {
        listContainer.innerHTML = 'Inga frågor markerade.';
        listContainer.style.color = '#777';
        listContainer.style.fontStyle = 'italic';
    } else {
        listContainer.style.color = '#2d3a4a';
        listContainer.style.fontStyle = 'normal';
        listContainer.innerHTML = markedQuestions.map(title => 
            `<span style="display:inline-block; background:#eaf3ff; padding: 4px 8px; margin: 3px; border-radius: 5px; border: 1px solid #d0e0ff;">${title}</span>`
        ).join(' ');
    }
}


function renderChosenQuestions() {
    const chosenContainer = document.getElementById('chosen-questions-container');
    chosenContainer.innerHTML = '';
    
    if (answeredQuestions.length === 0) {
        chosenContainer.innerHTML = `<p style="text-align:center; color:#777; font-size:1rem; padding: 20px 0;">Du har ännu inte svarat på några frågor.</p>`;
        return;
    }

    const ul = document.createElement('ul');
    ul.style.listStyle = "none";
    ul.style.padding = "0";
    ul.style.display = "flex";
    ul.style.flexWrap = "wrap";
    ul.style.justifyContent = "center";
    ul.style.gap = "1.5rem"; 
    ul.style.maxWidth = "100%";

    answeredQuestions.forEach((qObj, index) => {
        const isExpanded = expandedAnswer === index;
        
        // NY LOGIK: Kollar om denna EXAKTA titel är markerad
        const isMarked = markedQuestions.includes(qObj.title);
        
        const aiConfidence = qObj.aiConfidence;
        const userConfidence = qObj.userConfidence;
        
        const signedDiff = userConfidence - aiConfidence; 
        const absDiff = Math.abs(signedDiff);
        const correct = absDiff <= 10;
        
        let diffColor = "black"; 
        if (absDiff <= 10) {
            diffColor = "green"; 
        } else if (absDiff <= 20) {
            diffColor = "#357ae8"; 
        }
        
        let diffDisplay = `${signedDiff > 0 ? '+' : ''}${signedDiff}%`;
        let correctText = correct ? `<span style="color:green; font-weight:bold;"> RÄTT</span>` : '';
        
        const feedbackString = `
            <strong>AI:</strong> ${aiConfidence}% 
            <strong>Du:</strong> ${userConfidence}% 
            <strong>Skillnad:</strong> <span style="color:${diffColor}; font-weight:bold;">${diffDisplay}</span>${correctText}
        `;

        const li = document.createElement('li');
        li.style.flex = "1 1 100%"; 
        li.style.minWidth = "300px";
        li.style.maxWidth = "700px";
        li.style.margin = "0 auto";
        li.style.background = "#fff";
        li.style.borderRadius = "10px";
        li.style.boxShadow = isExpanded ? "0 4px 12px rgba(80,120,255,0.2)" : "0 2px 8px rgba(80,120,255,0.1)";
        li.style.padding = "1rem 1.5rem";
        li.style.position = "relative";
        li.style.border = isExpanded ? "1px solid #4f8cff" : "1px solid #eaf3ff";
        li.style.cursor = "pointer"; 
        li.style.transition = "box-shadow 0.2s, border 0.2s";

        li.onclick = () => {
            expandedAnswer = isExpanded ? null : index;
            renderChosenQuestions();
        };

        const topRow = document.createElement('div');
        topRow.style.display = "flex";
        topRow.style.justifyContent = "space-between";
        topRow.style.alignItems = "center";
        topRow.style.marginBottom = "0.5rem";

        const titleAndMark = document.createElement('div');
        titleAndMark.style.display = "flex";
        titleAndMark.style.alignItems = "center";
        titleAndMark.style.gap = "0.7rem";
        
        const titleEl = document.createElement('div');
        titleEl.style.fontWeight = "bold";
        titleEl.style.fontSize = "1.1rem";
        titleEl.style.color = "#2d3a4a";
        titleEl.textContent = qObj.title;

        const markBtn = document.createElement('button');
        
        markBtn.textContent = isMarked ? `✓ Avmarkera` : `Markera för utveckling`;
        markBtn.style.background = isMarked ? '#eaf3ff' : 'none';
        markBtn.style.border = isMarked ? '1px solid #4f8cff' : 'none';
        markBtn.style.color = '#4f8cff';
        markBtn.style.fontWeight = 'bold';
        markBtn.style.cursor = 'pointer';
        markBtn.style.fontSize = '0.9rem';
        markBtn.style.lineHeight = '1';
        markBtn.style.padding = '0.5rem 1rem';
        markBtn.style.borderRadius = '5px';
        
        markBtn.onclick = (e) => {
            e.stopPropagation(); 
            // Skickar den EXAKTA titeln (t.ex. Titel (2)) för enkel toggle
            handleMarkQuestion(qObj.title); 
        };

        titleAndMark.appendChild(titleEl);
        
        if (isExpanded) {
            titleAndMark.appendChild(markBtn);
        } else {
            // Liten markering om den redan är markerad, även när den är stängd
             if (isMarked) {
                 const checkmark = document.createElement('span');
                 checkmark.textContent = ` (Markerad)`;
                 checkmark.style.color = '#4f8cff';
                 checkmark.style.fontWeight = 'bold';
                 checkmark.style.fontSize = '0.9rem';
                 titleAndMark.appendChild(checkmark);
             }
        }


        topRow.appendChild(titleAndMark);
        li.appendChild(topRow);

        const confidenceRow = document.createElement('div');
        confidenceRow.style.fontSize = "0.95rem";
        confidenceRow.style.color = "#555";
        confidenceRow.innerHTML = feedbackString; 
        li.appendChild(confidenceRow);

        if (isExpanded) {
            const detailsDiv = document.createElement('div');
            detailsDiv.style.marginTop = "1rem";
            detailsDiv.style.paddingTop = "1rem";
            detailsDiv.style.borderTop = "1px solid #cfd8e3";
            detailsDiv.style.fontSize = "0.95rem";
            
            const explanationText = qObj.explanation ?? 'Kort förklaring saknas.';
            const learningText = qObj.learning ?? 'Fullständig lärdom saknas.';

            const cornerScore = correct ? 
                `<div style="position:absolute; bottom:10px; right:10px; font-weight:bold; color:green; font-size:1.5rem;">+1</div>` : 
                '';

            detailsDiv.innerHTML = `
                ${cornerScore}
                <p style="font-weight: bold; margin: 0 0 5px 0; color: #2d3a4a;">Fråga:</p>
                <p style="margin: 0 0 10px 0; color: #333;">${qObj.text}</p>
                
                <p style="font-weight: bold; margin: 0 0 5px 0; color: #2d3a4a;">**AI:s Förklaring (Kort):**</p>
                <p style="margin: 0 0 10px 0; color: #555;">${explanationText}</p>
                
                <p style="font-weight: bold; margin: 0 0 5px 0; color: #2d3a4a;">**Lärdom & Fördjupning:**</p>
                <p style="margin: 0; color: #2d3a4a;">${learningText}</p>


                <div style="margin-top: 1.5rem; text-align: center;">
                    <button onclick="expandedAnswer = null; renderChosenQuestions();"
                        style="background:#f0f5ff; color:#357ae8; border:1px solid #cfd8e3; border-radius:8px; padding:0.5rem 1.5rem; font-size:0.95rem; cursor:pointer; font-weight:500;">
                        Stäng detaljer
                    </button>
                </div>
            `;
            li.appendChild(detailsDiv);
        }

        ul.appendChild(li);
    });
    chosenContainer.appendChild(ul);
}


/**
 * Korrigerad: Hanterar enkel TILL/FRÅN-markering av titlar (toggle).
 * Titeln hanteras EXAKT som den skickas in (inkl. eventuell nivå).
 */
function handleMarkQuestion(titleToToggle) {
    const index = markedQuestions.indexOf(titleToToggle);
    
    if (index !== -1) {
        // Om titeln finns, ta bort den (Avmarkera)
        markedQuestions.splice(index, 1);
        console.log(`Titel avmarkerad: ${titleToToggle}`);
    } else {
        // Om titeln inte finns, lägg till den (Markera)
        markedQuestions.push(titleToToggle);
        console.log(`Titel markerad: ${titleToToggle}`);
    }
    
    // Rensa dubbletter för säkerhets skull
    markedQuestions = [...new Set(markedQuestions)];

    renderQuestions();
    renderChosenQuestions();
    renderMarkedTitles();
}

function handleQuestionSelect(questionObj, confidence) {
    userConfidence = confidence; 
    
    const aiConfidence = typeof questionObj.aiConfidence === "number" ? questionObj.aiConfidence : 50;
    const diff = Math.abs(aiConfidence - confidence);
    if (diff <= 10) {
        totalScore += 1;
    }
    
    // Inkludera de nya fälten i det besvarade objektet
    answeredQuestions.unshift({ 
        ...questionObj, 
        userConfidence: confidence,
        explanation: questionObj.explanation, 
        learning: questionObj.learning, 
    });
    
    saveAnswersAndScore();
    
    showAISolution = true;
    showMore = false; // Säkerställer att djupförklaringen är stängd initialt
    renderQuestions();
}

function handleNextClick() {
    showAISolution = false;
    userConfidence = null; 
    showMore = false;
    currentIndex += 1;
    
    saveQuestionsToLocalStorage();
    
    renderQuestions();
}

// FIX: Återställ de temporära visningslägena vid initiering
async function initQuestions() {
    loadQuestionsFromLocalStorage(); 
    
    // VIKTIGT: Återställer visningsläget när sidan laddas om
    showAISolution = false; 
    userConfidence = null; 
    showMore = false;
    expandedAnswer = null;
    
    renderQuestions(); 
    renderChosenQuestions();
}

function attachFetchMoreListener() {
    const fetchBtn = document.getElementById('fetch-more-btn');
    if (fetchBtn) {
        fetchBtn.onclick = async () => {
            const topic = document.getElementById('topic-input')?.value || '';
            
            // NYTT: Hämta svårighetsgraden
            const difficultyInput = document.getElementById('difficulty-input')?.value;
            let difficulty = null;
            if (difficultyInput && !isNaN(parseInt(difficultyInput, 10)) && parseInt(difficultyInput, 10) >= 1 && parseInt(difficultyInput, 10) <= 10) {
                difficulty = parseInt(difficultyInput, 10);
            }
            // SLUT NYTT
            
            const questionsToSpin = [...markedQuestions]; 
            
            // Rensar fälten VIsUELLT
            const topicInput = document.getElementById('topic-input');
            if (topicInput) topicInput.value = ''; 
            const diffInput = document.getElementById('difficulty-input');
            if (diffInput) diffInput.value = '';

            isLoading = true;
            renderQuestions();
            
            // NYTT: Skicka med svårighetsgrad. markedQuestions hanteras INUTI fetchQuestions
            await fetchQuestions(questionsToSpin, topic, difficulty);
            
            isLoading = false;
            renderQuestions();
        };
    }
    
    const unmarkBtn = document.getElementById('unmark-questions-btn');
    if (unmarkBtn) {
        unmarkBtn.onclick = unmarkAllQuestions;
    }
}

function attachClearAllListener() {
    const clearBtn = document.getElementById('clear-all-answers-btn');
    if (clearBtn) {
        clearBtn.onclick = clearAllAnswers;
    }
}


document.addEventListener('DOMContentLoaded', () => {
    initQuestions();
    // Lägger till lyssnare för de statiska knapparna vid initiering
    attachFetchMoreListener(); 
    attachClearAllListener(); 
});