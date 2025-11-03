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

    if (questions.length === 0) {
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

    if (currentIndex >= questions.length) {
        const fetchBtn = document.createElement('button');
        fetchBtn.textContent = "Hämta fler frågor baserat på dina val";
        fetchBtn.className = "fetch-more-btn";
        fetchBtn.style.marginTop = "2rem";
        fetchBtn.style.display = "block";
        fetchBtn.style.width = "100%";
        fetchBtn.style.background = "#4f8cff";
        fetchBtn.style.color = "#fff";
        fetchBtn.style.padding = "0.9rem 0";
        fetchBtn.style.fontSize = "1.15rem";
        fetchBtn.style.border = "none";
        fetchBtn.style.borderRadius = "10px";
        fetchBtn.style.cursor = "pointer";
        fetchBtn.id = "fetch-more-btn";
        container.appendChild(fetchBtn);
        renderChosenQuestions();
        attachFetchMoreListener();
        return;
    }

    // Visa 3 frågor åt gången
    const current = questions.slice(currentIndex, currentIndex + 3);

    container.innerHTML += `<h2>Fråga</h2><ul></ul>`;
    const ul = container.querySelector('ul');
    current.forEach(q => {
        const li = document.createElement('li');
        const btn = document.createElement('button');
        btn.type = "button";
        btn.textContent = q;
        btn.setAttribute('data-question', q);
        btn.className = "question-btn";
        btn.addEventListener('click', () => handleQuestionSelect(q));
        li.appendChild(btn);
        ul.appendChild(li);
    });

    // Skip-knapp centrerad under frågorna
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
    container.appendChild(skipBtnContainer);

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
    answeredQuestions.forEach(q => {
        const li = document.createElement('li');
        li.style.marginRight = "0.5rem";
        const btn = document.createElement('button');
        btn.type = "button";
        btn.textContent = q;
        btn.className = "answered-btn";
        btn.style.background = markedQuestions.includes(q) ? "#bfc7d5" : "#eaeaea";
        btn.style.color = "#333";
        btn.style.padding = "0.5rem 1rem";
        btn.style.border = "none";
        btn.style.borderRadius = "6px";
        btn.style.marginBottom = "0.5rem";
        btn.style.fontSize = "1rem";
        btn.style.cursor = "pointer";
        btn.addEventListener('click', () => handleMarkQuestion(q));
        li.appendChild(btn);
        ul.appendChild(li);
    });
    chosenContainer.appendChild(ul);
}

function handleMarkQuestion(q) {
    if (markedQuestions.includes(q)) {
        markedQuestions = markedQuestions.filter(x => x !== q);
    } else {
        markedQuestions.push(q);
    }
    renderChosenQuestions();
}

function handleQuestionSelect(questionText) {
    answeredQuestions.unshift(questionText);
    // Markera direkt
    if (!markedQuestions.includes(questionText)) {
        markedQuestions.push(questionText);
    }
    if (currentIndex + 3 < questions.length) {
        currentIndex += 3;
        renderQuestions();
    } else {
        currentIndex = questions.length;
        renderQuestions();
    }
}

function handleSkipClick() {
    if (currentIndex + 3 < questions.length) {
        currentIndex += 3;
        renderQuestions();
    } else {
        currentIndex = questions.length;
        renderQuestions();
    }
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
            isLoading = true;
            renderQuestions();
            await fetchQuestions(markedQuestions.length > 0 ? markedQuestions : []);
            isLoading = false;
            renderQuestions();
            renderChosenQuestions();
        };
    }
}

function resetChosenQuestions() {
    answeredQuestions = [];
    markedQuestions = [];
    renderQuestions();
    renderChosenQuestions();
}

function unmarkAllQuestions() {
    markedQuestions = [];
    renderChosenQuestions();
}

window.addEventListener('DOMContentLoaded', () => {
    initQuestions();
    const resetBtn = document.getElementById('reset-questions-btn');
    if (resetBtn) {
        resetBtn.onclick = resetChosenQuestions;
    }
    const unmarkBtn = document.getElementById('unmark-questions-btn');
    if (unmarkBtn) {
        unmarkBtn.onclick = unmarkAllQuestions;
    }
});





