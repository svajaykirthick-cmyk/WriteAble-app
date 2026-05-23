// --- CONFIGURATION ---
const firebaseConfig = {
    apiKey: "YOUR_FIREBASE_API_KEY",
    authDomain: "your-app.firebaseapp.com",
    projectId: "your-app",
    storageBucket: "your-app.appspot.com",
    messagingSenderId: "123",
    appId: "123"
};

const GEMINI_API_KEY = "YOUR_GEMINI_API_KEY";

// Initialize Firebase
if (typeof firebase !== 'undefined') {
    firebase.initializeApp(firebaseConfig);
}
const auth = typeof firebase !== 'undefined' ? firebase.auth() : null;
const db = typeof firebase !== 'undefined' ? firebase.firestore() : null;

const state = {
    history: ['login-screen'],
    isRecording: false,
    timer: null
};

// Authentication
async function handleLogin() {
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    
    if (auth && email && password && firebaseConfig.apiKey !== "YOUR_FIREBASE_API_KEY") {
        try {
            await auth.signInWithEmailAndPassword(email, password);
            showToast("Logged in successfully!");
            navigateTo('dashboard-screen');
        } catch (error) {
            showToast("Error: " + error.message);
        }
    } else {
        // Fallback for prototype without API keys
        showToast('Login mocked! Set Firebase Config for real auth.');
        navigateTo('dashboard-screen');
    }
}

async function handleSignup() {
    const name = document.getElementById('signup-name').value;
    const email = document.getElementById('signup-email').value;
    const password = document.getElementById('signup-password').value;

    if (auth && email && password && firebaseConfig.apiKey !== "YOUR_FIREBASE_API_KEY") {
        try {
            const userCredential = await auth.createUserWithEmailAndPassword(email, password);
            await db.collection("users").doc(userCredential.user.uid).set({
                name: name,
                email: email,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            showToast("Account created successfully!");
            navigateTo('dashboard-screen');
        } catch (error) {
            showToast("Error: " + error.message);
        }
    } else {
        showToast('Signup mocked! Set Firebase Config for real auth.');
        navigateTo('dashboard-screen');
    }
}

function logout() {
    if (auth && firebaseConfig.apiKey !== "YOUR_FIREBASE_API_KEY") {
        auth.signOut().then(() => resetToLogin());
    } else {
        resetToLogin();
    }
}

function resetToLogin() {
    state.history = ['login-screen'];
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById('login-screen').classList.add('active');
    speakAction('Logged out');
}

// Navigation
function navigateTo(screenId) {
    const currentScreenId = state.history[state.history.length - 1];
    if (currentScreenId === screenId) return;

    const currentScreen = document.getElementById(currentScreenId);
    const nextScreen = document.getElementById(screenId);

    if (currentScreen) {
        currentScreen.classList.remove('active');
        currentScreen.classList.add('animating-out');
        setTimeout(() => currentScreen.classList.remove('animating-out'), 300);
    }
    
    if (nextScreen) {
        nextScreen.classList.add('active');
    }

    state.history.push(screenId);
    speakAction(`Navigating to ${screenId.replace('-', ' ')}`);
}

function navigateBack() {
    if (state.history.length > 1) {
        const currentScreenId = state.history.pop();
        const prevScreenId = state.history[state.history.length - 1];

        const currentScreen = document.getElementById(currentScreenId);
        const prevScreen = document.getElementById(prevScreenId);

        if (currentScreen) {
            currentScreen.classList.remove('active');
        }
        if (prevScreen) {
            prevScreen.classList.add('active');
        }
        speakAction('Going back');
    }
}

let recognition = null;
if ('webkitSpeechRecognition' in window) {
    recognition = new webkitSpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
} else {
    console.warn("Speech recognition not supported in this browser.");
}

// Speech to text via Web Speech API
function toggleRecording(textAreaId) {
    const micBtn = document.getElementById('write-mic-btn');
    const textArea = document.getElementById(textAreaId || 'write-text-area');

    if (!recognition) {
        showToast("Speech recognition not supported on this browser.");
        return;
    }

    state.isRecording = !state.isRecording;

    if (state.isRecording) {
        if(micBtn) micBtn.classList.add('recording');
        if(textArea) textArea.value = '';
        speakAction('Recording started');

        recognition.onresult = (event) => {
            let finalTranscript = '';
            for (let i = event.resultIndex; i < event.results.length; ++i) {
                if (event.results[i].isFinal) {
                    finalTranscript += event.results[i][0].transcript;
                }
            }
            if (finalTranscript && textArea) {
                textArea.value += finalTranscript + ' ';
            }
        };
        
        recognition.onspeechend = () => {
            if(state.isRecording) toggleRecording(textAreaId);
        };
        
        recognition.start();
    } else {
        recognition.stop();
        if(micBtn) micBtn.classList.remove('recording');
        speakAction('Recording stopped');
    }
}

function dismissAI() {
    const aiPanel = document.getElementById('ai-suggestion-panel');
    if(aiPanel) aiPanel.classList.add('hidden');
}

// OCR Scanning with Tesseract JS
async function processScanImage(event) {
    const file = event.target.files[0];
    if (!file) return;

    speakAction('Scanning document');
    const overlay = document.getElementById('scan-overlay');
    overlay.classList.remove('hidden');

    try {
        if (typeof Tesseract !== 'undefined') {
            const result = await Tesseract.recognize(file, 'eng');
            const text = result.data.text;
            
            overlay.classList.add('hidden');
            navigateTo('write-screen');
            const textArea = document.getElementById('write-text-area');
            if(textArea) textArea.value = text;
            showToast('Scan complete');
        } else {
            throw new Error("Tesseract not loaded");
        }
    } catch(err) {
        overlay.classList.add('hidden');
        showToast('Failed to scan image.');
        console.error(err);
    }
    event.target.value = ''; // Reset input
}

// AI Output flow via Gemini API
async function goToAiOutput() {
    const textArea = document.getElementById('write-text-area');
    const originalText = textArea ? textArea.value.trim() : "";

    if (!originalText) {
        showToast('Please enter some text to improve.');
        return;
    }

    if (GEMINI_API_KEY === "YOUR_GEMINI_API_KEY") {
        showToast('Processing mocked! Set Gemini API Key for real AI.');
        document.querySelector('#original-tab-content .fade-text').innerText = originalText;
        const loading = document.getElementById('loading-overlay');
        loading.classList.remove('hidden');
        setTimeout(() => {
            loading.classList.add('hidden');
            navigateTo('ai-output-screen');
        }, 1500);
        return;
    }

    speakAction('Processing with AI');
    const loading = document.getElementById('loading-overlay');
    loading.classList.remove('hidden');

    try {
        const prompt = "You are an AI writing assistant for students. Improve this text for grammar, flow, and clarity. Only output the final improved text without extra quotes or formatting.\n\nOriginal Text:\n" + originalText;
        
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
        });
        
        const data = await response.json();
        const improvedText = data.candidates[0].content.parts[0].text;
        
        document.getElementById('improved-text-content').innerText = improvedText.trim();
        document.querySelector('#original-tab-content .fade-text').innerText = originalText;
        
        loading.classList.add('hidden');
        navigateTo('ai-output-screen');
    } catch (e) {
        console.error(e);
        loading.classList.add('hidden');
        showToast("Error processing text via Gemini.");
    }
}

// AI Output Text interaction
function switchTab(tabType, element) {
    // Update tabs
    const tabs = document.querySelectorAll('.tab');
    tabs.forEach(t => t.classList.remove('active'));
    element.classList.add('active');

    // Update content
    const improvedContent = document.getElementById('improved-tab-content');
    const originalContent = document.getElementById('original-tab-content');

    if (tabType === 'improved') {
        if(improvedContent) improvedContent.classList.remove('hidden');
        if(originalContent) originalContent.classList.add('hidden');
    } else {
        if(originalContent) originalContent.classList.remove('hidden');
        if(improvedContent) improvedContent.classList.add('hidden');
    }
}

function applySuggestion(original, replacement) {
    const textElem = document.getElementById('improved-text-content');
    if(textElem) {
        textElem.innerHTML = textElem.innerHTML.replace(
            '<span class="simplification" title="fun things">enjoyable activities</span>',
            `fun things`
        );
    }
    showToast(`Changed "${original}" to "${replacement}"`);
    
    // hide the chip
    if(event && event.target) {
        event.target.style.display = 'none';
    }
}

function playAudio(elementId) {
    speakAction('Playing text to speech');
    showToast('Playing audio...');
}

// Utilities
function showToast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// Accessibility features
function toggleHighContrast() {
    const isChecked = document.getElementById('high-contrast-toggle').checked;
    if (isChecked) {
        document.body.classList.add('theme-high-contrast');
        speakAction('High contrast enabled');
    } else {
        document.body.classList.remove('theme-high-contrast');
        speakAction('High contrast disabled');
    }
}

function toggleLargeText() {
    const isChecked = document.getElementById('large-text-toggle').checked;
    if (isChecked) {
        document.body.classList.add('theme-large-text');
        speakAction('Large text enabled');
    } else {
        document.body.classList.remove('theme-large-text');
        speakAction('Large text disabled');
    }
}

function speakAction(message) {
    const isVoiceGuidanceOn = document.getElementById('voice-guidance-toggle') && 
                              document.getElementById('voice-guidance-toggle').checked;
    if (isVoiceGuidanceOn && window.speechSynthesis) {
        const utterance = new SpeechSynthesisUtterance(message);
        window.speechSynthesis.speak(utterance);
    }
}
