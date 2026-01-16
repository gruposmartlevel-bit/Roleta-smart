// CONFIGURATION
const PRIZES = [
    { id: 1, label: "1 Mês de Tráfego Pago", weight: 25, color: "#60a5fa" },      // Muted Blue
    { id: 2, label: "Avaliação de Posicionamento", weight: 50, color: "#52525b" }, // Zinc 600
    { id: 3, label: "Vídeo Criativo da Marca", weight: 20, color: "#fbbf24" },     // Muted Amber
    { id: 4, label: "Site Gratuito (One Page)", weight: 5, color: "#f87171" },     // Muted Red
    { id: 5, label: "App Próprio Gratuito", weight: 0.1, color: "#4ade80" }        // Muted Green
];

// Normalize weights to ensure they equal 100% exactly (floating point handling)
const totalWeight = PRIZES.reduce((sum, p) => sum + p.weight, 0); // ~100.1
// We will use a cumulative weight calculation for valid selection

const WHATSAPP_NUMBER = "18998236252";

// STATE
let currentState = {
    termsAccepted: false,
    userData: {},
    prizeWon: null
};

// DOM ELEMENTS
const screens = {
    terms: document.getElementById('screen-terms'),
    form: document.getElementById('screen-form'),
    wheel: document.getElementById('screen-wheel'),
    result: document.getElementById('screen-result')
};

// SOUNDS
// Simple Web Audio API beeps
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playTickSound() {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(800, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.1);

    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.1);

    osc.start();
    osc.stop(audioCtx.currentTime + 0.1);
}

function playWinSound() {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.type = 'sine';

    // Fanfare-like sequence
    const now = audioCtx.currentTime;
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.setValueAtTime(554, now + 0.2);
    osc.frequency.setValueAtTime(659, now + 0.4);

    gain.gain.setValueAtTime(0.3, now);
    gain.gain.linearRampToValueAtTime(0, now + 1.5);

    osc.start();
    osc.stop(now + 1.5);
}

// NAVIGATION
function showScreen(screenName) {
    Object.values(screens).forEach(s => s.classList.remove('active'));
    screens[screenName].classList.add('active');
}

// LOGIC: Terms
const termsCheckbox = document.getElementById('terms-checkbox');
const btnToForm = document.getElementById('btn-to-form');

termsCheckbox.addEventListener('change', (e) => {
    btnToForm.disabled = !e.target.checked;
});

btnToForm.addEventListener('click', () => {
    currentState.termsAccepted = true;
    showScreen('form');
});

// LOGIC: Form
const userForm = document.getElementById('user-form');

userForm.addEventListener('submit', (e) => {
    e.preventDefault();
    currentState.userData = {
        name: document.getElementById('input-name').value,
        doc: document.getElementById('input-doc').value,
        company: document.getElementById('input-company').value,
        role: document.getElementById('input-role').value,
        area: document.getElementById('input-area').value
    };
    showScreen('wheel');
    drawWheel(); // Ensure wheel is drawn
});

// LOGIC: Wheel
const canvas = document.getElementById('wheel-canvas');
const ctx = canvas.getContext('2d');
const wheelElement = document.getElementById('wheel-element');
const btnSpin = document.getElementById('btn-spin');

const arc = 2 * Math.PI / PRIZES.length;

function drawWheel() {
    const radius = canvas.width / 2;

    // Clear
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.translate(radius, radius);

    PRIZES.forEach((prize, i) => {
        const angle = i * arc;
        ctx.beginPath();
        ctx.fillStyle = prize.color;

        // Draw segment
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, radius, angle, angle + arc);
        ctx.lineTo(0, 0);
        ctx.fill();

        // Add text
        ctx.save();
        ctx.rotate(angle + arc / 2);
        ctx.fillStyle = "#fff";
        ctx.font = "bold 14px Outfit, sans-serif";
        ctx.textAlign = "right";
        ctx.shadowColor = "rgba(0,0,0,0.5)";
        ctx.shadowBlur = 4;

        // Wrap text simply or just show partial
        ctx.fillText(prize.label.substring(0, 15) + (prize.label.length > 15 ? "..." : ""), radius - 20, 5);

        ctx.restore();
    });

    ctx.translate(-radius, -radius);
}

function determinePrize() {
    const random = Math.random() * totalWeight;
    let accumulatedWeight = 0;

    for (let prize of PRIZES) {
        accumulatedWeight += prize.weight;
        if (random <= accumulatedWeight) {
            return prize;
        }
    }
    return PRIZES[0]; // Fallback
}

btnSpin.addEventListener('click', () => {
    if (currentState.prizeWon) return; // Already spun

    btnSpin.disabled = true;
    const selectedPrize = determinePrize();
    currentState.prizeWon = selectedPrize;

    // Calculate rotation
    const prizeIndex = PRIZES.findIndex(p => p.id === selectedPrize.id);

    // arc is the size of one slice in radians
    // 0 degrees is usually at 3 o'clock in canvas. 
    // css transform rotate starts at 12 o'clock.
    // We need to align the marker (top center) with the center of the selected slice.

    // Calculate the angle to land on the center of the slice
    // We add extra full rotations (5 * 360) for effect
    const sliceCenter = prizeIndex * (360 / PRIZES.length) + (360 / PRIZES.length / 2);

    // The wheel rotates clockwise. The marker is at the top (270deg in canvas logic, or 0deg in CSS).
    // To land a specific slice at the top, we need to rotate the wheel such that the slice moves TO the top.
    // CSS Rotation:
    // If slice 0 is at 0-72 deg (assuming 5 prizes). Center is 36.
    // To get 36 deg to the top (0 deg css), we rotate -36 deg? No, usually + to spin.
    // Let's rely on relative rotation: 
    // Land position = 360 - sliceCenter + 90 (adjustment for top marker? Trial and error often needed here, let's do standard calc).

    // Actually simpler:
    // If we want index 0 to be at top. CSS 0deg = index 0 starts at 3 oclock? No, usually CSS 0 is top.
    // Let's assume drawn segments start at 3 o'clock (0 rad) in canvas.
    // 0 rad = 3 o'clock. Top is -90 deg.
    // So segment 0 is at 3 o'clock. To bring it to top (-90/270), we rotate -90 degrees.

    // Let's just create a huge rotation value + the specific offset.
    // "Degrees to rotate" = (360 - slice_center_angle_in_degrees) + constant_offset

    // Since we can't easily visualize:
    // 360 / 5 = 72 deg per slice.
    // Slice 0: 0-72. Center 36.
    // Slice 1: 72-144. Center 108.
    // Current marker is TOP.
    // Canvas 0 is RIGHT.
    // So Slice 0 is RIGHT.
    // To move Slice 0 (RIGHT) to Marker (TOP), we need to Rotate Counter Clockwise 90deg (or Clockwise 270deg).

    const sliceAngle = 360 / PRIZES.length;
    const targetIndexAngle = prizeIndex * sliceAngle; // Start of the slice relative to 0 (Right)
    // Center of slice relative to 0 (Right)
    const targetMiddleAngle = targetIndexAngle + (sliceAngle / 2);

    // We want this angle to be at -90 (Top).
    // Rotation required = -90 - targetMiddleAngle.
    // Add multiple 360s.
    // Make it positive for clockwise spin.

    const spins = 10;
    const baseRotation = 360 * spins;

    // Example: Target is Slice 0 (36 deg). We want it at -90 (270).
    // Current pos: 36. Goal: 270. Dist: 234.
    // Actually, CSS rotate(X deg) rotates the whole image X deg clockwise.
    // So 0 (Right) moves to 90 (Bottom).
    // We want 0 (Right) to move to 270 (Top). So rotation = 270.
    // Result: Rotation = 270 - targetMiddleAngle.

    let rotation = baseRotation + (270 - targetMiddleAngle);

    wheelElement.style.transform = `rotate(${rotation}deg)`;

    // Play tick sounds? (Simulate by timing)
    let tickInterval = setInterval(playTickSound, 150);
    setTimeout(() => clearInterval(tickInterval), 5000); // Stop ticks before end

    // Show result after animation
    setTimeout(() => {
        finishSpin(selectedPrize);
    }, 5000); // 5s matches CSS transition
});

function finishSpin(prize) {
    playWinSound();

    // Confetti
    confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 }
    });

    document.getElementById('result-display').textContent = prize.label;

    setTimeout(() => {
        showScreen('result');
    }, 1500);
}

// LOGIC: WhatsApp Share
const btnShare = document.getElementById('btn-share');

btnShare.addEventListener('click', () => {
    const { name, doc, company, role, area } = currentState.userData;
    const prize = currentState.prizeWon.label;

    const message = `Olá! Acabei de ganhar um prêmio na *Roleta Smart*! 🎉%0A%0A` +
        `*Prêmio:* ${prize}%0A%0A` +
        `*Meus Dados:*%0A` +
        `Nome: ${name}%0A` +
        `CPF/CNPJ: ${doc}%0A` +
        `Empresa: ${company}%0A` +
        `Cargo: ${role}%0A` +
        `Área: ${area}%0A%0A` +
        `Gostaria de resgatar meu prêmio!`;

    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${message}`;

    window.open(url, '_blank');
});

// INITIALIZE
drawWheel();
