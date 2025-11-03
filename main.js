let questions = [];
let currentIndex = 0;
let answeredQuestions = [];
let markedQuestions = [];
let isLoading = false;

async function fetchQuestions(spinQuestions = []) {
    isLoading = true;
    renderQuestions();
    const res = await fetch('http://localhost:3000/api/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ previousAnswers: spinQuestions, batchSize: 30 })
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
                <div style="color:#357ae8; font-size:1.15rem;">Hämtar 30 nya AI-frågor...</div>
            </div>
        `;
        return;
    }

    if (questions.length === 0 || currentIndex >= questions.length) {
        container.innerHTML = '<div style="text-align:center; color:#357ae8; font-size:1.2rem;">Inga fler frågor.</div>';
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
    const aiAnswer = q?.aiAnswer ?? "Vet inte";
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

    // Svårighetsgrad
    const diffEl = document.createElement('div');
    diffEl.textContent = `Svårighetsgrad: ${difficulty}/10`;
    diffEl.style.color = "#4f8cff";
    diffEl.style.marginBottom = "0.7rem";
    questionDiv.appendChild(diffEl);

    // Frågetext
    const textEl = document.createElement('div');
    textEl.textContent = text;
    textEl.style.fontSize = "1.15rem";
    textEl.style.marginBottom = "1.2rem";
    questionDiv.appendChild(textEl);

    // Svarsknappar
    const btnContainer = document.createElement('div');
    btnContainer.style.display = "flex";
    btnContainer.style.justifyContent = "center";
    btnContainer.style.gap = "1.2rem";
    ["Ja", "Nej", "Vet inte"].forEach(answer => {
        const btn = document.createElement('button');
        btn.type = "button";
        btn.textContent = answer;
        btn.className = "answer-btn";
        btn.style.background = "#4f8cff";
        btn.style.color = "#fff";
        btn.style.padding = "0.7rem 2rem";
        btn.style.fontSize = "1.05rem";
        btn.style.border = "none";
        btn.style.borderRadius = "8px";
        btn.style.cursor = "pointer";
        btn.onclick = () => handleQuestionSelect(q, answer);
        btnContainer.appendChild(btn);
    });
    questionDiv.appendChild(btnContainer);

    // AI:s svar och förklaring
    const aiDiv = document.createElement('div');
    aiDiv.style.marginTop = "1.2rem";
    aiDiv.style.background = "#eaf3ff";
    aiDiv.style.padding = "0.7rem";
    aiDiv.style.borderRadius = "8px";
    aiDiv.style.fontSize = "1.02rem";
    aiDiv.innerHTML = `<strong>AI:s svar:</strong> ${aiAnswer}<br><strong>Förklaring:</strong> ${explanation}`;
    questionDiv.appendChild(aiDiv);

    // Skip-knapp
    const skipBtnContainer = document.createElement('div');
    skipBtnContainer.style.display = "flex";
    skipBtnContainer.style.justifyContent = "center";
    skipBtnContainer.style.marginTop = "1.2rem";
    const skipBtn = document.createElement('button');
    skipBtn.textContent = "Skip";
    skipBtn.className = "skip-btn";
    skipBtn.style.background = "#eaeaea";
    skipBtn.style.color = "#357ae8";
    skipBtn.style.padding = "0.7rem 2rem";
    skipBtn.style.fontSize = "1.05rem";
    skipBtn.style.border = "none";
    skipBtn.style.borderRadius = "8px";
    skipBtn.style.cursor = "pointer";
    skipBtn.addEventListener('click', handleSkipClick);
    skipBtnContainer.appendChild(skipBtn);
    questionDiv.appendChild(skipBtnContainer);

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
        const li = document.createElement('li');
        li.style.display = "flex";
        li.style.justifyContent = "center";
        li.style.width = "100%";
        const btn = document.createElement('button');
        btn.type = "button";
        btn.textContent = `${qObj.title} (${qObj.answer})`;
        btn.className = "answered-btn";
        if (markedQuestions.includes(qObj.title)) {
            btn.classList.add("marked");
        }
        btn.style.maxWidth = "320px";
        btn.style.margin = "0 auto";
        btn.style.display = "block";
        btn.style.textAlign = "center";
        btn.addEventListener('click', () => handleMarkQuestion(qObj.title));
        li.appendChild(btn);

        // Visa AI:s svar och förklaring även här
        const aiDiv = document.createElement('div');
        aiDiv.style.marginTop = "0.3rem";
        aiDiv.style.background = "#eaf3ff";
        aiDiv.style.padding = "0.4rem";
        aiDiv.style.borderRadius = "6px";
        aiDiv.style.fontSize = "0.97rem";
        aiDiv.innerHTML = `<strong>AI:</strong> ${qObj.aiAnswer ?? "Vet inte"}<br><strong>Förklaring:</strong> ${qObj.explanation ?? "Ingen förklaring tillgänglig."}`;
        li.appendChild(aiDiv);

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

function handleQuestionSelect(questionObj, answer) {
    answeredQuestions.unshift({ ...questionObj, answer });
    // Markera direkt
    if (!markedQuestions.includes(questionObj.title)) {
        markedQuestions.push(questionObj.title);
    }
    console.log('Valda frågor:', answeredQuestions);
    console.log('Markerade frågor:', markedQuestions);
    currentIndex += 1;
    renderQuestions();
}

function handleSkipClick() {
    currentIndex += 1;
    renderQuestions();
}

async function initQuestions() {
    answeredQuestions = [];
    markedQuestions = [];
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





