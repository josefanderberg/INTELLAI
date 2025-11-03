let questions = [];
let currentIndex = 0;
let answeredQuestions = [];
let markedQuestions = [];
let isLoading = false;
let showAISolution = false;
let userConfidence = null;
let totalScore = 0;
let showMore = false;

async function fetchQuestions(spinQuestions = []) {
    isLoading = true;
    renderQuestions();
    const res = await fetch('http://localhost:3000/api/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ previousAnswers: spinQuestions, batchSize: 10 })
    });
    const data = await res.json();
    // Debug: logga vad som faktiskt kommer från API:t
    console.log("API response:", data);
    questions = data.questions || [];
    currentIndex = 0;
    isLoading = false;
}

function renderQuestions() {
    const container = document.getElementById('questions-container');
    container.innerHTML = '';

    if (isLoading) {
        container.innerHTML = `
            <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; min-height:180px;">
                <div class="loader" style="margin-bottom:1.2rem;"></div>
                <div style="color:#357ae8; font-size:1.15rem;">Hämtar 10 nya AI-frågor...</div>
            </div>
        `;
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
    counterDiv.style.textAlign = "center";
    counterDiv.style.marginBottom = "1rem";
    counterDiv.style.fontSize = "1.1rem";
    counterDiv.style.color = "#357ae8";
    counterDiv.innerHTML = `Frågor kvar: <span style="font-weight:bold">${questionsLeft}</span>`;
    container.appendChild(counterDiv);

    // Visa EN fråga åt gången
    const q = questions[currentIndex];

    // Fallback om q saknar egenskaper
    const title = q?.title ?? "Fråga";
    const text = q?.text ?? "Ingen frågetext";
    const difficulty = typeof q?.difficulty === "number" ? q.difficulty : 1;
    const aiAnswer = ["Ja", "Nej"].includes(q?.aiAnswer) ? q.aiAnswer : "Ja";
    const aiConfidence = typeof q?.aiConfidence === "number" ? q.aiConfidence : 50;
    const explanation = q?.explanation ?? "Ingen förklaring tillgänglig.";

    const questionDiv = document.createElement('div');
    questionDiv.className = "single-question";
    questionDiv.style.margin = "0 auto";
    questionDiv.style.maxWidth = "500px";
    questionDiv.style.padding = "1.2rem";
    questionDiv.style.borderRadius = "10px";
    questionDiv.style.background = "#f7faff";
    questionDiv.style.boxShadow = "0 2px 8px rgba(80,120,255,0.07)";

    // Titel
    const titleEl = document.createElement('h3');
    titleEl.textContent = title;
    titleEl.style.color = "#2d3a4a";
    titleEl.style.marginBottom = "0.7rem";
    questionDiv.appendChild(titleEl);

    // Svårighetsgrad som prickar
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
        // Skala 0-100 med Nej/Ja labels
        const scaleDiv = document.createElement('div');
        scaleDiv.style.display = "flex";
        scaleDiv.style.flexDirection = "column";
        scaleDiv.style.alignItems = "center";
        scaleDiv.style.marginBottom = "1.2rem";

        const input = document.createElement('input');
        input.type = "range";
        input.min = "0";
        input.max = "100";
        input.value = "50";
        input.style.width = "80%";
        input.oninput = () => {
            valueSpan.textContent = input.value + "%";
        };
        scaleDiv.appendChild(input);

        // Labels under slidern
        const labelRow = document.createElement('div');
        labelRow.style.display = "flex";
        labelRow.style.justifyContent = "space-between";
        labelRow.style.width = "80%";
        labelRow.style.marginTop = "0.3rem";
        labelRow.innerHTML = `<span style="color:#357ae8; font-weight:bold;">Nej</span><span style="color:#357ae8; font-weight:bold;">Ja</span>`;
        scaleDiv.appendChild(labelRow);

        const valueSpan = document.createElement('span');
        valueSpan.textContent = "50%";
        valueSpan.style.marginTop = "0.5rem";
        valueSpan.style.fontWeight = "bold";
        valueSpan.style.color = "#2d3a4a";
        scaleDiv.appendChild(valueSpan);

        // Svara-knapp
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
        // Visa AI:s svar och Next-knapp + poäng
        const aiDiv = document.createElement('div');
        aiDiv.style.marginTop = "1.2rem";
        aiDiv.style.background = "#eaf3ff";
        aiDiv.style.padding = "0.7rem";
        aiDiv.style.borderRadius = "8px";
        aiDiv.style.fontSize = "1.02rem";

        // Färg på AI-procent
        let aiColor = "#357ae8";
        if (aiConfidence >= 80) aiColor = "green";
        else if (aiConfidence <= 20) aiColor = "red";

        aiDiv.innerHTML = `<strong>AI:s svar:</strong> ${aiAnswer} <span style="color:${aiColor};">${aiConfidence}%</span><br>
            <strong>Din säkerhet:</strong> ${userConfidence}%<br>
            <strong>Förklaring:</strong> ${explanation}`;

        // Läs mer-knapp
        const moreBtn = document.createElement('button');
        moreBtn.textContent = showMore ? "Stäng" : "Läs mer";
        moreBtn.className = "answer-btn";
        moreBtn.style.background = "#eaeaea";
        moreBtn.style.color = "#357ae8";
        moreBtn.style.padding = "0.5rem 1.2rem";
        moreBtn.style.fontSize = "1rem";
        moreBtn.style.border = "none";
        moreBtn.style.borderRadius = "8px";
        moreBtn.style.cursor = "pointer";
        moreBtn.style.marginTop = "1.1rem";
        moreBtn.onclick = () => {
            showMore = !showMore;
            renderQuestions();
        };
        aiDiv.appendChild(moreBtn);

        if (showMore) {
            aiDiv.innerHTML += `<div style="margin-top:1.2rem;">
                <strong>Motargument:</strong><br>
                <span style="color:#d32f2f;">${q.counterArgument ?? "Motargument saknas."}</span>
                <br><br>
                <strong>Ultimat sammanfattning:</strong><br>
                <span style="color:#2d3a4a;">${q.ultimateSummary ?? "Sammanfattning saknas."}</span>
            </div>`;
        }

        // Poängräkning
        const diff = Math.abs(aiConfidence - userConfidence);
        let scoreText = "";
        if (diff <= 10) {
            scoreText = `<span style="color:green; font-weight:bold;">Du fick 1 poäng!</span>`;
        } else {
            scoreText = `<span style="color:#357ae8;">Du fick 0 poäng.</span>`;
        }
        aiDiv.innerHTML += `<br>${scoreText}<br>Totalt: <span style="font-weight:bold;">${totalScore}</span>`;

        questionDiv.appendChild(aiDiv);

        // Next-knapp
        const nextBtnContainer = document.createElement('div');
        nextBtnContainer.style.display = "flex";
        nextBtnContainer.style.justifyContent = "center";
        nextBtnContainer.style.marginTop = "1.2rem";
        const nextBtn = document.createElement('button');
        nextBtn.textContent = "Next";
        nextBtn.className = "next-btn";
        nextBtn.style.background = "#eaeaea";
        nextBtn.style.color = "#357ae8";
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
    ul.style.gap = "0.7rem";
    answeredQuestions.forEach(qObj => {
        // Card container
        const li = document.createElement('li');
        li.style.perspective = "700px";
        li.style.width = "320px";
        li.style.height = "170px";
        li.style.margin = "0.5rem";
        li.style.position = "relative";

        // Card element
        const card = document.createElement('div');
        card.className = "flip-card";
        card.style.width = "100%";
        card.style.height = "100%";
        card.style.position = "absolute";
        card.style.transition = "transform 0.5s";
        card.style.transformStyle = "preserve-3d";
        card.style.cursor = "pointer";

        // Front
        const front = document.createElement('div');
        front.className = "flip-card-front";
        front.style.background = "#f7faff";
        front.style.borderRadius = "10px";
        front.style.boxShadow = "0 2px 8px rgba(80,120,255,0.07)";
        front.style.padding = "1.2rem";
        front.style.position = "absolute";
        front.style.width = "100%";
        front.style.height = "100%";
        front.style.backfaceVisibility = "hidden";
        front.style.display = "flex";
        front.style.flexDirection = "column";
        front.style.justifyContent = "center";
        front.style.alignItems = "center";
        front.innerHTML = `<div style="font-weight:bold; font-size:1.1rem; color:#2d3a4a; margin-bottom:0.7rem;">${qObj.title}</div>
            <div style="font-size:1.02rem; color:#357ae8;">Ditt svar: ${qObj.answer}</div>`;

        // Back
        const back = document.createElement('div');
        back.className = "flip-card-back";
        back.style.background = "#eaf3ff";
        back.style.borderRadius = "10px";
        back.style.boxShadow = "0 2px 8px rgba(80,120,255,0.07)";
        back.style.padding = "1.2rem";
        back.style.position = "absolute";
        back.style.width = "100%";
        back.style.height = "100%";
        back.style.backfaceVisibility = "hidden";
        back.style.transform = "rotateY(180deg)";
        back.style.display = "flex";
        back.style.flexDirection = "column";
        back.style.justifyContent = "center";
        back.style.alignItems = "center";

        // Färg på AI-procent
        let aiColor = "#357ae8";
        if (typeof qObj.aiConfidence === "number" && qObj.aiConfidence >= 80) aiColor = "green";
        else if (typeof qObj.aiConfidence === "number" && qObj.aiConfidence <= 20) aiColor = "red";

        back.innerHTML = `<div style="font-weight:bold; font-size:1.1rem; color:#2d3a4a; margin-bottom:0.7rem;">
            AI:s svar: ${["Ja","Nej"].includes(qObj.aiAnswer) ? qObj.aiAnswer : "Ja"} 
            <span style="color:${aiColor};">(${typeof qObj.aiConfidence === "number" ? qObj.aiConfidence : 50}%)</span>
            </div>
            <div style="font-size:1.02rem; color:#357ae8; margin-bottom:0.7rem;">${qObj.explanation ?? "Ingen förklaring tillgänglig."}</div>
            <button class="answer-btn" style="background:#eaeaea; color:#357ae8; padding:0.5rem 1.2rem; font-size:1rem; border:none; border-radius:8px; cursor:pointer; margin-top:0.7rem;" onclick="this.nextElementSibling.style.display = this.nextElementSibling.style.display === 'block' ? 'none' : 'block';">Läs mer</button>
            <div style="display:none; margin-top:1.1rem;">
                <strong>Motargument:</strong><br>
                <span style="color:#d32f2f;">${qObj.counterArgument ?? "Motargument saknas."}</span>
                <br><br>
                <strong>Ultimat sammanfattning:</strong><br>
                <span style="color:#2d3a4a;">${qObj.ultimateSummary ?? "Sammanfattning saknas."}</span>
            </div>
        `;

        // Flip logic
        let flipped = false;
        card.onclick = () => {
            flipped = !flipped;
            card.style.transform = flipped ? "rotateY(180deg)" : "rotateY(0deg)";
        };

        card.appendChild(front);
        card.appendChild(back);

        // Markering
        if (markedQuestions.includes(qObj.title)) {
            card.style.border = "2px solid #357ae8";
        }

        li.appendChild(card);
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
    renderChosenQuestions();
}

function handleQuestionSelect(questionObj, confidence) {
    userConfidence = confidence;
    // Poängräkning
    const aiConfidence = typeof questionObj.aiConfidence === "number" ? questionObj.aiConfidence : 50;
    const diff = Math.abs(aiConfidence - confidence);
    if (diff <= 10) {
        totalScore += 1;
    }
    answeredQuestions.unshift({ ...questionObj, userConfidence: confidence });
    // Markera direkt
    if (!markedQuestions.includes(questionObj.title)) {
        markedQuestions.push(questionObj.title);
    }
    showAISolution = true;
    renderQuestions();
}

function handleNextClick() {
    showAISolution = false;
    userConfidence = null;
    currentIndex += 1;
    renderQuestions();
}

async function initQuestions() {
    answeredQuestions = [];
    markedQuestions = [];
    showAISolution = false;
    await fetchQuestions([]);
    renderQuestions();
    renderChosenQuestions();
}

function attachFetchMoreListener() {
    const fetchBtn = document.getElementById('fetch-more-btn');
    if (fetchBtn) {
        fetchBtn.onclick = async () => {
            console.log('Hämta fler frågor klickad, markerade frågor:', markedQuestions);
            isLoading = true;
            renderQuestions();
            await fetchQuestions(markedQuestions.length > 0 ? markedQuestions : []);
            isLoading = false;
            renderQuestions();
            renderChosenQuestions();
        };
    }
}

function unmarkAllQuestions() {
    markedQuestions = [];
    renderChosenQuestions();
}

window.addEventListener('DOMContentLoaded', () => {
    initQuestions();
    const unmarkBtn = document.getElementById('unmark-questions-btn');
    if (unmarkBtn) {
        unmarkBtn.onclick = unmarkAllQuestions;
    }
});





