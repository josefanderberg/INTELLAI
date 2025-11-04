// Fil: ./main.js

let questions = [];
let currentIndex = 0;
let answeredQuestions = [];
let markedQuestions = [];
let isLoading = false;
let showAISolution = false;
// userConfidence ska lagra VÄRDET för den fråga som visas just nu, om det är inställt.
let userConfidence = null; 
let totalScore = 0;
let showMore = false;

// --- API HÄMTNING ---

async function fetchQuestions(spinQuestions = [], optionalTopic = null) {
    isLoading = true;
    renderQuestions();
    
    // Förbered listan av ämnen som ska skickas
    let promptList = spinQuestions;
    if (optionalTopic && optionalTopic.trim().length > 0) {
        // Lägg till det fria ämnet i listan av ämnen/titlar som skickas till AI:n
        promptList.unshift(`Ämne: ${optionalTopic.trim()}`);
    }
    
    const res = await fetch('http://localhost:3000/api/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Använd den kombinerade listan (markerade frågor + ämne)
        body: JSON.stringify({ previousAnswers: promptList, batchSize: 10 })
    });
    const data = await res.json();
    console.log("API response:", data);
    questions = data.questions || [];
    currentIndex = 0;
    isLoading = false;
}

// --- RENDERING AV AKTUELL FRÅGA ---

function renderQuestions() {
    // ... (Koden för counterDiv och frågor kvar är oförändrad) ...

    const container = document.getElementById('questions-container');
    container.innerHTML = '';

    if (isLoading) {
        // ... (Koden för loader är oförändrad) ...
        container.innerHTML = `
            <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; min-height:180px;">
                <div class="loader" style="margin-bottom:1.2rem;"></div>
                <div style="color:#357ae8; font-size:1.15rem;">Hämtar 10 nya AI-frågor...</div>
            </div>
        `;
        renderChosenQuestions();
        attachFetchMoreListener();
        return;
    }

    if (questions.length === 0 || currentIndex >= questions.length) {
        container.innerHTML = `<div style="text-align:center; color:#357ae8; font-size:1.2rem;">Inga fler frågor.<br><br>Poäng: <span style="font-weight:bold">${totalScore}</span></div>`;
        renderChosenQuestions();
        attachFetchMoreListener();
        return;
    }

    const questionsLeft = questions.length - currentIndex;
    const counterDiv = document.createElement('div');
    
    // Poängvisning och Frågor kvar (Poäng nu i svart)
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
    // ... (resten av variabeldeklarationen är oförändrad) ...
    const title = q?.title ?? "Fråga";
    const text = q?.text ?? "Ingen frågetext";
    const difficulty = typeof q?.difficulty === "number" ? q.difficulty : 1;
    const aiAnswer = ["Ja", "Nej"].includes(q?.aiAnswer) ? q.aiAnswer : "Ja";
    const aiConfidence = typeof q?.aiConfidence === "number" ? q.aiConfidence : 50;
    const explanation = q?.explanation ?? "Ingen förklaring tillgänglig.";
    const counterArgument = q?.counterArgument ?? "Motargument saknas.";
    const ultimateSummary = q?.ultimateSummary ?? "Sammanfattning saknas.";

    const questionDiv = document.createElement('div');
    questionDiv.className = "single-question";
    questionDiv.style.margin = "0 auto";
    questionDiv.style.maxWidth = "500px";
    questionDiv.style.padding = "1.2rem";
    questionDiv.style.borderRadius = "10px";
    questionDiv.style.background = "#f7faff";
    questionDiv.style.boxShadow = "0 2px 8px rgba(80,120,255,0.07)";

    // ... (headerDiv, titleEl, markBtn logik oförändrad) ...

    // Titel och Markera
    const headerDiv = document.createElement('div');
    headerDiv.style.display = "flex";
    headerDiv.style.justifyContent = "space-between";
    headerDiv.style.alignItems = "center";
    
    const titleEl = document.createElement('h3');
    titleEl.textContent = title;
    titleEl.style.color = "#2d3a4a";
    titleEl.style.marginBottom = "0";
    titleEl.style.marginTop = "0";
    
    const markBtn = document.createElement('button');
    const isMarked = markedQuestions.includes(title);
    
    // NYTT: Add+ knapp för aktuell fråga (Visar checkmark när markerad)
    markBtn.textContent = isMarked ? '✓' : '+ Add'; // Checkmark symbol
    markBtn.style.background = 'none';
    markBtn.style.border = 'none';
    markBtn.style.color = '#4f8cff';
    markBtn.style.fontWeight = 'bold';
    markBtn.style.cursor = 'pointer';
    markBtn.style.fontSize = isMarked ? '1.5rem' : '1rem'; // Större checkmark
    markBtn.style.lineHeight = '1';
    markBtn.style.padding = isMarked ? '0 0.5rem' : '0.5rem 1rem';
    markBtn.style.borderRadius = '5px';
    if (isMarked) {
         markBtn.style.border = '1px solid #4f8cff';
    }
    // Vid klick på markera, SKA vi INTE ändra userConfidence.
    markBtn.onclick = () => handleMarkQuestion(title);

    headerDiv.appendChild(titleEl);
    headerDiv.appendChild(markBtn);
    questionDiv.appendChild(headerDiv);

    // ... (Svårighetsgrad och Frågetext oförändrad) ...

    // Svårighetsgrad
    const diffEl = document.createElement('div');
    diffEl.style.display = "flex";
    diffEl.style.gap = "0.2rem";
    diffEl.style.marginBottom = "0.7rem";
    for (let i = 1; i <= 10; i++) {
        const dot = document.createElement('span');
        dot.style.display = "inline-block";
        dot.style.width = "13px";
        dot.style.height = "13px";
        dot.style.borderRadius = "50%";
        dot.style.background = i <= difficulty ? "#4f8cff" : "#eaeaea";
        dot.style.border = "1px solid #cfd8e3";
        diffEl.appendChild(dot);
    }
    questionDiv.appendChild(diffEl);

    // Frågetext
    const textEl = document.createElement('div');
    textEl.textContent = text;
    textEl.style.fontSize = "1.15rem";
    textEl.style.marginBottom = "1.2rem";
    questionDiv.appendChild(textEl);


    // Svarsskala eller AI-svar + Next
    if (!showAISolution) {
        // Hämta sparad konfidens (eller default 50) för reglaget
        const initialValue = userConfidence !== null ? userConfidence : 50; 
        
        const scaleDiv = document.createElement('div');
        scaleDiv.style.display = "flex";
        scaleDiv.style.flexDirection = "column";
        scaleDiv.style.alignItems = "center";
        scaleDiv.style.marginBottom = "1.2rem";

        const input = document.createElement('input');
        input.type = "range";
        input.min = "0";
        input.max = "100";
        input.value = initialValue; // Sätter sliderns värde till det sparade
        input.style.width = "80%";
        input.oninput = () => {
            valueSpan.textContent = input.value + "%";
            userConfidence = parseInt(input.value, 10); // NYTT: Uppdatera userConfidence direkt
        };
        scaleDiv.appendChild(input);

        const labelRow = document.createElement('div');
        labelRow.style.display = "flex";
        labelRow.style.justifyContent = "space-between";
        labelRow.style.width = "80%";
        labelRow.style.marginTop = "0.3rem";
        labelRow.innerHTML = `<span style="color:#357ae8; font-weight:bold;">Nej</span><span style="color:#357ae8; font-weight:bold;">Ja</span>`;
        scaleDiv.appendChild(labelRow);

        const valueSpan = document.createElement('span');
        valueSpan.textContent = initialValue + "%"; // Sätter texten till det sparade
        valueSpan.style.marginTop = "0.5rem";
        valueSpan.style.fontWeight = "bold";
        valueSpan.style.color = "#2d3a4a";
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
        // Använder det aktuella värdet i slidern (eller det sparade) vid klick
        answerBtn.onclick = () => handleQuestionSelect(q, parseInt(input.value, 10)); 
        scaleDiv.appendChild(answerBtn);

        questionDiv.appendChild(scaleDiv);
    } else {
        // ... (Logik för AI-svar och Next-knapp oförändrad) ...
        // Detta block körs ENDAST efter att användaren har svarat, 
        // så userConfidence är satt till det värde som användes vid Svara-klicket.

        const aiDiv = document.createElement('div');
        aiDiv.style.marginTop = "1.2rem";
        aiDiv.style.background = "#eaf3ff";
        aiDiv.style.padding = "0.7rem";
        aiDiv.style.borderRadius = "8px";
        aiDiv.style.fontSize = "1.02rem";
        aiDiv.style.textAlign = "left";

        const diff = Math.abs(aiConfidence - userConfidence);
        let scoreText = "";
        if (diff <= 10) {
            scoreText = `<span style="color:green; font-weight:bold;">+1 Poäng</span>`;
        }

        let aiColor = "#357ae8";
        if (aiConfidence >= 80) aiColor = "green";
        else if (aiConfidence <= 20) aiColor = "red";
        
        // Poängvisning längst till höger och förklaring
        aiDiv.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center;">
                <div>
                    <strong>AI:s svar:</strong> ${aiAnswer} <span style="color:${aiColor};">${aiConfidence}%</span>
                </div>
                <div>
                    ${scoreText}
                </div>
            </div>
            <strong>Din säkerhet:</strong> ${userConfidence}%<br>
            <strong>Förklaring:</strong> ${explanation}`;
        
        // Läs mer-knapp och detaljer (Toggle-logik implementerad)
        const moreBtnContainer = document.createElement('div');
        moreBtnContainer.style.marginTop = "1.1rem";
        
        const moreBtn = document.createElement('button');
        moreBtn.textContent = showMore ? "Stäng detaljer" : "Läs mer (Detaljer)";
        moreBtn.className = "answer-btn";
        moreBtn.style.background = "#eaeaea";
        moreBtn.style.color = "#357ae8";
        moreBtn.style.padding = "0.5rem 1.2rem";
        moreBtn.style.fontSize = "1rem";
        moreBtn.style.border = "none";
        moreBtn.style.borderRadius = "8px";
        moreBtn.style.cursor = "pointer";
        moreBtn.style.display = "block";
        moreBtn.style.width = "fit-content";
        moreBtn.onclick = () => {
            showMore = !showMore; // Toggle showMore
            renderQuestions();
        };
        moreBtnContainer.appendChild(moreBtn);
        aiDiv.appendChild(moreBtnContainer);

        if (showMore) {
            aiDiv.innerHTML += `<div style="margin-top:1.2rem; text-align:left;">
                <hr style="border: 0; border-top: 1px solid #cfd8e3; margin: 10px 0;">
                <strong>Motargument:</strong><br>
                <span style="color:#d32f2f; font-size:0.95rem;">${counterArgument}</span>
                <br><br>
                <strong>Ultimat sammanfattning:</strong><br>
                <span style="color:#2d3a4a; font-size:0.95rem;">${ultimateSummary}</span>
            </div>`;
        }

        questionDiv.appendChild(aiDiv);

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
    attachFetchMoreListener();
}

// ... (renderChosenQuestions, handleMarkQuestion oförändrad) ...
function renderChosenQuestions() {
    const chosenContainer = document.getElementById('chosen-questions-container');
    chosenContainer.innerHTML = '';
    if (answeredQuestions.length === 0) return;

    const ul = document.createElement('ul');
    ul.style.listStyle = "none";
    ul.style.padding = "0";
    ul.style.display = "flex";
    ul.style.flexWrap = "wrap";
    ul.style.justifyContent = "center";
    ul.style.gap = "1rem";
    
    answeredQuestions.forEach(qObj => {
        const li = document.createElement('li');
        li.style.width = "300px";
        li.style.background = "#fff";
        li.style.borderRadius = "10px";
        li.style.boxShadow = "0 2px 8px rgba(80,120,255,0.1)";
        li.style.padding = "1rem";
        li.style.position = "relative";
        li.style.border = "1px solid #eaf3ff";

        const isMarked = markedQuestions.includes(qObj.title);
        
        // Stjärna/Markeringsknapp i övre högra hörnet (Ljusblå)
        const starBtn = document.createElement('button');
        starBtn.textContent = isMarked ? '★' : '☆';
        starBtn.style.position = 'absolute';
        starBtn.style.top = '10px';
        starBtn.style.right = '10px';
        starBtn.style.background = 'none';
        starBtn.style.border = 'none';
        starBtn.style.color = isMarked ? '#4f8cff' : '#cfd8e3'; // Ljusblå markerad, ljusgrå omarkerad
        starBtn.style.fontSize = '1.5rem';
        starBtn.style.cursor = 'pointer';
        starBtn.onclick = (e) => {
            e.stopPropagation();
            handleMarkQuestion(qObj.title);
        };
        li.appendChild(starBtn);

        // Titel
        const titleEl = document.createElement('div');
        titleEl.style.fontWeight = "bold";
        titleEl.style.fontSize = "1.1rem";
        titleEl.style.color = "#2d3a4a";
        titleEl.style.marginBottom = "0.5rem";
        titleEl.textContent = qObj.title;
        li.appendChild(titleEl);

        // Frågetext (förkortad)
        const textSnippet = qObj.text ? (qObj.text.substring(0, 75) + (qObj.text.length > 75 ? '...' : '')) : 'Ingen text';
        const textEl = document.createElement('div');
        textEl.style.fontSize = "0.95rem";
        textEl.style.color = "#555";
        textEl.style.marginBottom = "1rem";
        textEl.textContent = textSnippet;
        li.appendChild(textEl);

        // Ditt svar
        const answerEl = document.createElement('div');
        answerEl.style.fontSize = "1rem";
        answerEl.style.color = "#357ae8";
        answerEl.innerHTML = `<strong>Ditt svar:</strong> ${qObj.userConfidence}%`;
        li.appendChild(answerEl);

        ul.appendChild(li);
    });
    chosenContainer.appendChild(ul);
}

function handleMarkQuestion(title) {
    if (markedQuestions.includes(title)) {
        markedQuestions = markedQuestions.filter(x => x !== title);
    } else {
        markedQuestions.push(title);
    }
    // userConfidence ska INTE nollställas här
    renderQuestions();
    renderChosenQuestions();
}

function handleQuestionSelect(questionObj, confidence) {
    // Sätt userConfidence till det värde som precis valdes
    userConfidence = confidence; 
    
    const aiConfidence = typeof questionObj.aiConfidence === "number" ? questionObj.aiConfidence : 50;
    const diff = Math.abs(aiConfidence - confidence);
    if (diff <= 10) {
        totalScore += 1;
    }
    
    answeredQuestions.unshift({ 
        ...questionObj, 
        userConfidence: confidence,
    });
    
    showAISolution = true;
    renderQuestions();
}

function handleNextClick() {
    showAISolution = false;
    userConfidence = null; // Nollställs endast när vi går till nästa fråga.
    showMore = false;
    currentIndex += 1;
    renderQuestions();
}

async function initQuestions() {
    answeredQuestions = [];
    markedQuestions = [];
    showAISolution = false;
    // Använd topic-input direkt vid initiering
    const topic = document.getElementById('topic-input')?.value || '';
    await fetchQuestions([], topic); 
    renderQuestions();
    renderChosenQuestions();
}

function attachFetchMoreListener() {
    const fetchBtn = document.getElementById('fetch-more-btn');
    if (fetchBtn) {
        fetchBtn.onclick = async () => {
            const topic = document.getElementById('topic-input')?.value || ''; // Hämta texten
            console.log('Hämta fler frågor klickad, markerade frågor:', markedQuestions, 'Ämne:', topic);
            isLoading = true;
            renderQuestions();
            // Skicka med både markerade frågor OCH den fria texten
            await fetchQuestions(markedQuestions.length > 0 ? markedQuestions : [], topic);
            isLoading = false;
            renderQuestions();
            renderChosenQuestions();
        };
    }
}

function unmarkAllQuestions() {
    markedQuestions = [];
    renderChosenQuestions();
    if (questions.length > 0 && currentIndex < questions.length) {
        renderQuestions();
    }
}

window.addEventListener('DOMContentLoaded', () => {
    initQuestions();
    const unmarkBtn = document.getElementById('unmark-questions-btn');
    if (unmarkBtn) {
        unmarkBtn.onclick = unmarkAllQuestions;
    }
});