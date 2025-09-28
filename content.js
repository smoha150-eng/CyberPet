// CyberPet content script
(function() {
  // Prevent double-injection
  if (window.__cyberpetInjected) return;
  window.__cyberpetInjected = true;

  // Default state
  const state = {
    happiness: 90,
    mood: 'happy', // happy | sad | tired
    lastInteraction: Date.now()
  };

  // Create widget DOM
  const widget = document.createElement('div');
  widget.id = 'cyberpet-widget';
  widget.innerHTML = `
    <div id="cyberpet-header">
      <div id="cyberpet-title">CyberPet 🐾</div>
      <div style="font-size:12px;color:#6b7280">Demo</div>
    </div>
    <div id="cyberpet-face">😺</div>
    <div id="cyberpet-status">I'm feeling great!</div>
    <div id="cyberpet-actions">
      <button class="cyber-btn" id="btn-care">Give Treat</button>
      <button class="cyber-btn" id="btn-reset">Reset</button>
    </div>
    <div id="cyber-happiness"><div class="fill" style="width:90%"></div></div>
    <div class="small-note">(Auto-reacts to demo page actions)</div>
    <div id="cyber-break-rec" style="display:none; font-size:12px; margin-top:4px; color:#2563eb"></div>
  `;
  document.body.appendChild(widget);

  // Elements
  const face = document.getElementById('cyberpet-face');
  const status = document.getElementById('cyberpet-status');
  const fill = document.querySelector('#cyber-happiness .fill');
  const btnCare = document.getElementById('btn-care');
  const btnReset = document.getElementById('btn-reset');
  const breakUI = document.getElementById('cyber-break-rec');

  // Utility: clamp value
  function clamp(v, lo=0, hi=100){ return Math.max(lo, Math.min(hi, v)); }

  // --- USAGE TRACKER ---
  let usage = JSON.parse(localStorage.getItem('__cyberpet_usage') || '{}');
  const today = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
  if (!usage[today]) usage[today] = 0; // minutes spent today

  // increment usage every minute
  setInterval(() => {
    usage[today] = (usage[today] || 0) + 1; 
    localStorage.setItem('__cyberpet_usage', JSON.stringify(usage));
    updateUI();
  }, 60000);

  // --- BREAK RECOMMENDATION ---
  function getBreakRecommendation() {
    const days = Object.keys(usage).slice(-7); // last 7 days
    const total = days.reduce((sum, d) => sum + (usage[d] || 0), 0);
    const avg = days.length ? total / days.length : 0;

    // heuristic: 1 minute break for every 10 minutes avg use
    const recommended = Math.max(5, Math.round(avg / 10));
    return recommended;
  }

  // update UI from state
  function updateUI() {
    fill.style.width = `${state.happiness}%`;

    if (state.mood === 'happy') {
      face.textContent = '😺';
      face.className = 'face-happy';
      status.textContent = "Yay! You're doing safe things!";
      breakUI.style.display = 'none';
    } else if (state.mood === 'sad') {
      face.textContent = '😿';
      face.className = 'face-sad';
      status.textContent = "Oh no — risky action detected!";
      breakUI.style.display = 'none';
    } else if (state.mood === 'tired') {
      face.textContent = '😴';
      face.className = 'face-tired';
      status.textContent = "Too long on the page — let's rest a bit.";
      const rec = getBreakRecommendation();
      breakUI.textContent = `💡 Recommended Break: ${rec} min`;
      breakUI.style.display = 'block';
    }
  }

  function askQuestion(questionObj) {
    const modal = document.getElementById('cyberpet-question-modal');
    const text = document.getElementById('cyberpet-question-text');
    const answerInput = document.getElementById('cyberpet-question-answer');
    const submitBtn = document.getElementById('cyberpet-question-submit');
    const cancelBtn = document.getElementById('cyberpet-question-cancel');

    text.textContent = questionObj.q;
    answerInput.value = "";
    modal.style.display = 'block';
    answerInput.focus();

    function checkAnswer() {
      const userAnswer = answerInput.value.trim().toLowerCase();
      if (userAnswer === questionObj.a.toLowerCase()) {
        react('treat');
        alert("Correct! Treat given! 🎉");
        state.happiness = clamp(state.happiness + 20);
        state.mood = 'happy';
      } else {
        alert("Oops, that's not right. Try again later!");
        answerInput.value = "";
      }
    }

    submitBtn.onclick = checkAnswer;
    cancelBtn.onclick = () => { modal.style.display = 'none'; };
  }

  // Pet reaction handler
  function react(action) {
    state.lastInteraction = Date.now();

    switch(action) {
      case 'strongPassword':
        state.happiness = clamp(state.happiness + 12);
        state.mood = 'happy';
        break;
      case 'weakPassword':
        state.happiness = clamp(state.happiness - 18);
        state.mood = 'sad';
        break;
      case 'clickedLink':
        state.happiness = clamp(state.happiness - 22);
        state.mood = 'sad';
        break;
      case 'longBrowsing':
        state.happiness = clamp(state.happiness - 10);
        state.mood = 'tired';
        break;
      case 'reset':
        state.happiness = 90;
        state.mood = 'happy';
        break;
    }
    localStorage.setItem('__cyberpet_state', JSON.stringify(state));
    updateUI();
  }

  // Load persisted state if present
  try {
    const persisted = JSON.parse(localStorage.getItem('__cyberpet_state') || 'null');
    if (persisted && typeof persisted.happiness === 'number') {
      state.happiness = clamp(persisted.happiness);
      state.mood = persisted.mood || state.mood;
    }
  } catch(e) {}

  updateUI();

  // Hook into demo page events
  document.addEventListener('click', function(evt) {
    const el = evt.target;
    if (!el) return;
    if (el.matches && el.matches('a.phishing')) {
      evt.preventDefault();
      react('clickedLink');
    }
    if (el.matches && el.matches('button.check-password')) {
      const input = document.querySelector('.demo-password');
      const pw = input ? input.value : '';
      if (!pw || pw.length < 6 || pw === '123456') react('weakPassword');
      else react('strongPassword');
    }
    state.lastInteraction = Date.now();
  }, true);

  document.addEventListener('blur', (evt) => {
    const el = evt.target;
    if (el && el.matches && el.matches('.demo-password')) {
      const pw = el.value || '';
      if (!pw || pw.length < 6 || pw === '123456') react('weakPassword');
      else react('strongPassword');
    }
  }, true);

  // Long-browsing detector (10s demo)
  setInterval(() => {
    const now = Date.now();
    if ((now - state.lastInteraction) > 10000) { // 10s inactive
      react('longBrowsing');
      state.lastInteraction = now;
    }
  }, 5000);

  // Demo override for fake data
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.shiftKey && e.key === "D") {
      const fake = prompt("Enter fake daily minutes (comma for last 7 days)", "60,70,80,90,100,110,120");
      if (fake) {
        const arr = fake.split(",").map(x=>parseInt(x.trim(),10)||0);
        const days = Object.keys(usage).slice(-arr.length);
        days.forEach((d,i)=> usage[d] = arr[i]);
        localStorage.setItem('__cyberpet_usage', JSON.stringify(usage));
        updateUI();
        alert("Demo data injected!");
      }
    }
  });

  // Buttons
  btnCare.addEventListener('click', () => {
    const questions = [
      {q: "5 + 7 =", a: "12"},
      {q: "Synonym of 'happy'?", a: "joyful"},
      {q: "Next number: 2,4,6,?", a: "8"}
    ];
    const selected = questions[Math.floor(Math.random() * questions.length)];
    askQuestion(selected);
  });

  btnReset.addEventListener('click', () => react('reset'));

  // Small entrance animation
  widget.style.transform = 'translateY(18px)';
  widget.style.opacity = '0';
  setTimeout(() => { 
    widget.style.transition = 'all 350ms ease'; 
    widget.style.transform = 'translateY(0)'; 
    widget.style.opacity = '1'; 
  }, 30);

})();
