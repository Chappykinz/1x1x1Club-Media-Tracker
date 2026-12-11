const USERS = ["Andrew", "Tom", "Ross", "Sean"];
const MEDIA_TYPES = ["game", "movie", "book"];

const USER_COLORS = {
    "Andrew": "#FF6B6B",
    "Tom": "#4ECDC4",
    "Ross": "#FFE66D",
    "Sean": "#845EC2"
};

// Google Custom Search config
const GOOGLE_SEARCH_KEY = "AIzaSyA0cwsJVUkP4qu5JAgPGMXvdxOVnI_gZ8E";
const GOOGLE_SEARCH_CX = "d320397d89639490a";

// --- Firebase Setup ---
const firebaseConfig = {
    apiKey: "AIzaSyA0cwsJVUkP4qu5JAgPGMXvdxOVnI_gZ8E",
    authDomain: "x1x1club-tracking.firebaseapp.com",
    databaseURL: "https://x1x1club-tracking-default-rtdb.firebaseio.com",
    projectId: "x1x1club-tracking",
    storageBucket: "x1x1club-tracking.firebasestorage.app",
    messagingSenderId: "743826958343",
    appId: "1:743826958343:web:b09f02da3c2cc160e3a2a2"
};

// Initialize Firebase
if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}
const db = firebase.database();
const auth = firebase.auth();

// Listen for Auth State changes
let isDataLoaded = false;
auth.onAuthStateChanged((user) => {
    if (user && !isDataLoaded) {
        isDataLoaded = true;
        loadData();
    }
});

// --- Data Management ---
let state = {
    months: [],
    currentMonthId: null,
    viewMode: 'month', // 'month', 'stats', 'badges', or 'wishlist'
    wishlists: {} // keyed by username, each is an array of wishlist items
};

function getDefaultMonthId(months) {
    if (!months || months.length === 0) return null;
    const now = new Date();
    const currentSortKey = now.getFullYear() * 100 + (now.getMonth() + 1);
    const match = months.find(m => m.sortKey === currentSortKey);
    if (match) return match.id;
    // Fallback: most recent month
    const sorted = [...months].sort((a, b) => (b.sortKey || 0) - (a.sortKey || 0));
    return sorted[0].id;
}

async function loadData() {
    db.ref('mediaTrackerState/months').on('value', async (snapshot) => {
        const monthsData = snapshot.val();

        if (monthsData) {
            state.months = monthsData;
            // Set current month to the current calendar month (or most recent as fallback)
            if (!state.currentMonthId && state.months.length > 0) {
                state.currentMonthId = getDefaultMonthId(state.months);
            }
            render();
            autoBackfillMetacriticScores();
            maybeTriggerOneTimeWrapped();
        } else {
            // Firebase is empty, attempt to migrate local data up
            const saved = localStorage.getItem('mediaTrackerState');
            if (saved) {
                const parsed = JSON.parse(saved);
                state.months = parsed.months || [];
                db.ref('mediaTrackerState/months').set(state.months);
            } else {
                try {
                    const response = await fetch('data.json');
                    if (response.ok) {
                        const parsedJson = await response.json();
                        state.months = parsedJson.months || [];
                        db.ref('mediaTrackerState/months').set(state.months);
                    }
                } catch (e) {
                    console.log("No initial data found.");
                }
            }
            if (!state.currentMonthId && state.months.length > 0) {
                state.currentMonthId = getDefaultMonthId(state.months);
            }
            render();
            autoBackfillMetacriticScores();
            maybeTriggerOneTimeWrapped();
        }
    }, (error) => {
        console.error("Firebase Months Read Error:", error);
        alert("Error loading data from Firebase: " + error.message + "\n\nThis usually means the Database Rules are blocking access.");
    });

    // Load wishlists from Firebase
    db.ref('mediaTrackerState/wishlists').on('value', (snapshot) => {
        const wishlistData = snapshot.val();
        state.wishlists = wishlistData || {};
        // Re-render if we're on the wishlist page
        if (state.viewMode === 'wishlist') {
            render();
        }
    }, (error) => {
        console.error("Firebase Wishlist Read Error:", error);
    });
}

function saveData() {
    // Save months to Firebase
    db.ref('mediaTrackerState/months').set(state.months);
}

window.getRatingColor = function (rating) {
    if (!rating && rating !== 0) return 'var(--text-secondary)';
    const r = parseFloat(rating);
    if (r >= 10) return '#4caf50';
    if (r >= 9) return '#8bc34a';
    if (r >= 8) return '#cddc39';
    if (r >= 7) return '#ffeb3b';
    if (r >= 6) return '#ffc107';
    if (r >= 5) return '#ff9800';
    if (r >= 4) return '#ff5722';
    if (r >= 3) return '#f44336';
    if (r >= 2) return '#e91e63';
    return '#9c27b0';
}

// --- Metacritic Helpers & Lookup ---
const METACRITIC_SCORES = {
    // Games
    'cat quest 3': 80,
    'cat quest iii': 80,
    'stellar blade': 82,
    'armored core 6': 86,
    'armored core vi': 86,
    'armored core vi: fires of rubicon': 86,
    'aliens dark descent': 75,
    'aliens: dark descent': 75,
    'hogwarts legacy': 84,
    'metaphor refantazio': 94,
    'metaphor: refantazio': 94,
    'tunic': 85,
    'warhammer 40k rogue trader': 78,
    'warhammer 40,000: rogue trader': 78,
    'deeprock galactic: survivor': 86,
    'deep rock galactic: survivor': 86,
    'grounded': 83,
    'split fiction': 91,
    'high on life': 67,
    'god of war ragnarok': 94,
    'god of war ragnarök': 94,
    'enshrouded': 88,
    'clair obscur: expedetion 33': 92,
    'clair obscur: expedition 33': 92,
    'expedition 33': 92,
    'v rising (pc)': 85,
    'v rising': 85,
    'cobalt core': 94,
    'doom the dark ages': 85,
    'doom: the dark ages': 85,
    'vampire survivor': 86,
    'vampire survivors': 86,
    'return of the obra dinn': 91,
    'tactical breach wizards': 87,
    'death stranding': 84,
    'kingdom cum deliverance ii': 88,
    'kindgom come deliverance ii': 88,
    'kingdom come deliverance ii': 88,
    'kingdom come: deliverance ii': 88,
    'pentiment': 88,
    'borderlands 4': 84,
    'hades 2': 94,
    'hades ii': 94,
    'arc raiders': 87,
    'ghost of yotei': 87,
    'ghost of yōtei': 87,
    'kunitsu-gami: path of the goddess': 80,
    'kunitsu-gami': 80,
    'astro bot': 94,
    'shadow gambit: the cursed crew': 84,
    'shadow gambit': 84,
    'evil west': 73,
    'dispatch': 89,
    'blue prince': 92,

    // Movies
    'hit man': 83,
    'sonic 3': 59,
    'sonic the hedgehog 3': 59,
    'wicked': 73,
    'wicked 2': 58,
    'wicked: for good': 58,
    'dark city': 66,
    'nosferatu': 83,
    'captain america: brave new world': 43,
    'captain america brave new world': 43,
    'ministry of ungentlemanly warfare': 55,
    'the ministry of ungentlemanly warfare': 55,
    'parasite': 96,
    'rashomon': 98,
    'the brutalist': 90,
    'brutalist': 90,
    'sinners': 84,
    'no other land': 93,
    'how to train your dragon 2': 77,
    'heretic': 71,
    'friendship': 72,
    'the wild robot': 85,
    'wild robot': 85,
    'mickey 17': 72,
    'fantastic four': 64,
    'the fantastic four: first steps': 64,
    'phoenician scheme': 70,
    'the phoenician scheme': 70,
    'naked gun': 79,
    'the naked gun': 79,
    'kpop demon hunters': 75,
    'formula 1': 68,
    'f1': 68,
    'f1: the movie': 68,
    'alien': 89,
    'the lighthouse': 83,
    'lighthouse': 83,
    '28 years later': 78,
    'one battle after another': 96,
    'weapons': 81,
    'warfare': 78,
    'como agua para chocolate': 80,
    'frankenstein': 73,
    'the substance': 78,
    'substance': 78,
    'eddington': 65,
    'ballerina': 60,
    'greyhound': 64,
    'splitsville': 74
};

// Goodreads average ratings converted to a 100-point scale (5-star rating × 20)
const GOODREADS_SCORES = {
    "old man's war": 85, // 4.24
    'lock in': 79, // 3.95
    'locked in': 79, // 3.95
    'leviathan wakes': 85, // 4.27
    'the mercy of gods': 83, // 4.14
    'mercy of gods': 83,
    'nevernight': 84, // 4.19
    'empire of the damned': 91, // 4.54
    'educated': 89, // 4.47
    'pay any price': 78, // 3.91
    'the last honest man': 83, // 4.14
    'last honest man': 83,
    'the way of kings': 93, // 4.66
    'the way of kings (the stormlight archive)': 93,
    'words of radiance': 95, // 4.76
    'oathbringer': 92, // 4.62
    'oathbringer (stormlight chronicles book 3)': 92,
    'mistborn': 89, // 4.47
    'mistborn: the final empire': 89,
    'the shadow of the gods': 86, // 4.32
    'shadow of the gods': 86,
    'fury of the gods': 89, // 4.45
    'the fury of the gods': 89,
    'the fellowship of the ring': 88, // 4.39
    'the two towers': 90, // 4.48
    'the return of the king': 91, // 4.57
    'dungeon crawler carl': 90, // 4.52
    'sapiens': 87, // 4.36
    'nexus': 83, // 4.15
    'nexus: a brief history of information networks from the stone age to ai': 83,
    'five total strangers': 72, // 3.59
    'five strangers': 72,
    'the woman in the window': 79, // 3.95
    'the kind worth killing': 81, // 4.03
    'i, claudius': 85, // 4.26
    'claudius the god': 85, // 4.23
    'american war': 75, // 3.74
    'with the old breed': 90, // 4.52
    'with the old blood': 90,
    'the pillars of the earth': 87, // 4.34
    'pillars of the earth': 87,
    'all the demons are here': 77, // 3.84
    'original sin': 73, // 3.65
    'razorblade tears': 86, // 4.29
    'king of ashes': 79, // 3.95
    'in other lands': 84, // 4.18
    'the house in the cerulean sea': 88, // 4.40
    'the house on the cerulean sea': 88,
    'a prayer for owen meany': 85, // 4.24
    'the world according to garp': 82, // 4.09
    'jurassic park': 82, // 4.10
    'snowblind': 72, // 3.58
    'ararat': 68, // 3.41
    'the blade itself': 84, // 4.20
    'the devils': 84, // 4.19
    'devils': 84,
    'the lies of locke lamora': 86, // 4.28
    'lies of locke lamora': 86,
    'the left hand of darkness': 82, // 4.10
    'left hand of darkness': 82,
    'the fifth season': 86, // 4.31
    'city of inmates': 87, // 4.33
    'bad mexicans': 84, // 4.19
    'frankenstein': 78, // 3.88
    'the plot': 76, // 3.82
    'the sequel': 75, // 3.75
    'the guns of august': 84, // 4.18
    'the proud tower': 83, // 4.16
    'tomorrow, and tomorrow, and tomorrow': 83, // 4.17
    'tomorrow and tomorrow and tomorrow': 83,
    'tomorrow, tomorrow, and tomorrow': 83,
    'freefall': 75, // 3.75
    'chip war': 88, // 4.41
    'chip wars': 88,
    'the crusades': 85, // 4.27
    'the fault in our stars': 83, // 4.14
    'the anthropocene reviewed': 88, // 4.39
    'anthropocene reviewed': 88,
    'burr': 82 // 4.08
};

window.normalizeReferenceScore = function (rawVal, type) {
    if (rawVal === undefined || rawVal === null || rawVal === '') return null;
    const num = parseFloat(rawVal);
    if (isNaN(num) || num <= 0) return null;
    // If a book score is entered on Goodreads's 5-star scale (e.g. 4.25), convert to 100-point scale (× 20)
    if (type === 'book' && num <= 5) {
        return Math.max(0, Math.min(100, Math.round(num * 20)));
    }
    return Math.max(0, Math.min(100, Math.round(num)));
};

window.lookupMetacriticScore = function (title, type, entry, month) {
    if (type !== 'game' && type !== 'movie' && type !== 'book') return null;

    // 1. Check explicit entry override
    if (entry && entry.metacritic !== undefined && entry.metacritic !== null && entry.metacritic !== '') {
        const val = normalizeReferenceScore(entry.metacritic, type);
        if (val !== null) return val;
    }

    // 2. Check dictator globalPicks override
    if (month && month.mode === 'dictator' && month.globalPicks) {
        const globalMeta = month.globalPicks[type + 'Metacritic'];
        if (globalMeta !== undefined && globalMeta !== null && globalMeta !== '') {
            const val = normalizeReferenceScore(globalMeta, type);
            if (val !== null) return val;
        }
    }

    // 3. Check if another user in the same month (or across months) has a score for a similar title
    if (title && state && state.months) {
        for (const m of state.months) {
            if (m.mode === 'dictator' && m.globalPicks && m.globalPicks[type] && isSimilarTitle(m.globalPicks[type], title)) {
                const gm = m.globalPicks[type + 'Metacritic'];
                if (gm !== undefined && gm !== null && gm !== '') {
                    const val = normalizeReferenceScore(gm, type);
                    if (val !== null) return val;
                }
            }
            for (const u of USERS) {
                const e = m.entries?.[u]?.[type];
                if (e && e.metacritic !== undefined && e.metacritic !== null && e.metacritic !== '') {
                    const eTitle = (m.mode === 'dictator' && m.globalPicks) ? m.globalPicks[type] : e.title;
                    if (eTitle && isSimilarTitle(eTitle, title)) {
                        const val = normalizeReferenceScore(e.metacritic, type);
                        if (val !== null) return val;
                    }
                }
            }
        }
    }

    // 4. Check static dictionary (exact or fuzzy)
    if (!title) return null;
    const key = title.toLowerCase().trim();
    const dict = type === 'book' ? GOODREADS_SCORES : METACRITIC_SCORES;
    if (dict[key] !== undefined) return dict[key];

    for (const [k, score] of Object.entries(dict)) {
        if (isSimilarTitle(k, title)) return score;
    }

    return null;
};

window.getMetacriticColor = function (score) {
    const s = parseInt(score, 10);
    if (isNaN(s)) return 'var(--text-secondary)';
    if (s >= 61) return '#66cc33'; // Metacritic Green
    if (s >= 40) return '#ffcc33'; // Metacritic Yellow
    return '#ff3333'; // Metacritic Red
};

window.evaluateMetacriticMatch = function (userRating, metaScore) {
    const r = parseFloat(userRating);
    const m = parseInt(metaScore, 10);
    if (isNaN(r) || isNaN(m)) return null;
    const scaledUser = r * 10;
    const diff = scaledUser - m; // positive means user rated higher than critics
    const absDiff = Math.abs(diff);
    const isMatch = absDiff <= 9; // Within ±9 points (e.g. 10/10 = 91-100, 7/10 = 61-79)
    return {
        isMatch,
        diff,
        absDiff,
        direction: isMatch ? 'match' : (diff > 0 ? 'higher' : 'lower')
    };
};

const attemptedMetaFetches = new Set();
let isBackfillingMetacritic = false;

async function autoBackfillMetacriticScores() {
    if (isBackfillingMetacritic || !state.months || state.months.length === 0) return;
    isBackfillingMetacritic = true;

    try {
        let changedSync = false;
        const missingToFetch = new Map();

        // Pass 1: Immediately populate any past/existing entries from METACRITIC_SCORES / GOODREADS_SCORES or sibling entries
        state.months.forEach(month => {
            MEDIA_TYPES.forEach(type => {
                if (month.mode === 'dictator' && month.globalPicks) {
                    const gTitle = (month.globalPicks[type] || '').trim();
                    const gMeta = month.globalPicks[type + 'Metacritic'];
                    if (gTitle && (gMeta === undefined || gMeta === null || gMeta === '')) {
                        const known = lookupMetacriticScore(gTitle, type, null, month);
                        if (known !== null && known !== undefined) {
                            month.globalPicks[type + 'Metacritic'] = known;
                            changedSync = true;
                        } else {
                            const key = `${type}::${gTitle.toLowerCase()}`;
                            if (!attemptedMetaFetches.has(key)) {
                                missingToFetch.set(key, { title: gTitle, type });
                            }
                        }
                    }
                }

                USERS.forEach(user => {
                    const entry = month.entries?.[user]?.[type];
                    if (!entry) return;
                    const eTitle = (month.mode === 'dictator' && month.globalPicks)
                        ? (month.globalPicks[type] || '').trim()
                        : (entry.title || '').trim();
                    if (!eTitle) return;

                    if (entry.metacritic === undefined || entry.metacritic === null || entry.metacritic === '') {
                        const known = lookupMetacriticScore(eTitle, type, entry, month);
                        if (known !== null && known !== undefined) {
                            entry.metacritic = known;
                            changedSync = true;
                        } else {
                            const key = `${type}::${eTitle.toLowerCase()}`;
                            if (!attemptedMetaFetches.has(key)) {
                                missingToFetch.set(key, { title: eTitle, type });
                            }
                        }
                    }
                });
            });
        });

        if (changedSync) {
            saveData();
            render();
        }

        // Pass 2: Automatically fetch any remaining past/existing titles from the web and save them
        if (missingToFetch.size > 0) {
            let changedAsync = false;
            for (const [key, { title, type }] of missingToFetch.entries()) {
                attemptedMetaFetches.add(key);
                const score = await fetchMetacriticScoreFromWeb(title, type);
                if (score !== null && score !== undefined) {
                    if (type === 'book') {
                        GOODREADS_SCORES[title.toLowerCase().trim()] = score;
                    } else {
                        METACRITIC_SCORES[title.toLowerCase().trim()] = score;
                    }
                    state.months.forEach(month => {
                        if (month.mode === 'dictator' && month.globalPicks) {
                            const gTitle = (month.globalPicks[type] || '').trim();
                            if (gTitle && isSimilarTitle(gTitle, title) && !month.globalPicks[type + 'Metacritic']) {
                                month.globalPicks[type + 'Metacritic'] = score;
                                changedAsync = true;
                            }
                        }
                        USERS.forEach(user => {
                            const entry = month.entries?.[user]?.[type];
                            if (!entry) return;
                            const eTitle = (month.mode === 'dictator' && month.globalPicks)
                                ? (month.globalPicks[type] || '').trim()
                                : (entry.title || '').trim();
                            if (eTitle && isSimilarTitle(eTitle, title) && (entry.metacritic === undefined || entry.metacritic === null || entry.metacritic === '')) {
                                entry.metacritic = score;
                                changedAsync = true;
                            }
                        });
                    });
                }
            }

            if (changedAsync) {
                saveData();
                render();
            }
        }
    } finally {
        isBackfillingMetacritic = false;
    }
}

// --- DOM Elements ---
const nav = document.getElementById('month-nav');
const adminMenuContainer = document.getElementById('admin-menu-container');
const adminDropdownBtn = document.getElementById('admin-dropdown-btn');
const adminDropdownContent = document.getElementById('admin-dropdown-content');
const addMonthBtn = document.getElementById('add-month-btn');
const deleteMonthBtn = document.getElementById('delete-month-btn');
const newMonthModal = document.getElementById('new-month-modal');
const newMonthForm = document.getElementById('new-month-form');
const cancelNewMonthBtn = document.getElementById('cancel-new-month');
const modeSelect = document.getElementById('month-mode-input');
const dictatorGroup = document.getElementById('dictator-select-group');
const mainContent = document.getElementById('main-content');
const statsBtn = document.getElementById('stats-btn');

// --- Theme Toggle ---
(function initTheme() {
    const saved = localStorage.getItem('colorTheme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    // Determine effective theme: saved preference wins; otherwise use system
    const isDark = saved ? saved === 'dark' : prefersDark;
    document.body.classList.toggle('dark-mode', isDark);
    document.body.classList.toggle('light-mode', !isDark);
    const btn = document.getElementById('theme-toggle-btn');
    if (btn) btn.textContent = isDark ? '☀️' : '🌙';
})();

const themeToggleBtn = document.getElementById('theme-toggle-btn');
if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
        const isCurrentlyDark = document.body.classList.contains('dark-mode');
        document.body.classList.toggle('dark-mode', !isCurrentlyDark);
        document.body.classList.toggle('light-mode', isCurrentlyDark);
        themeToggleBtn.textContent = isCurrentlyDark ? '🌙' : '☀️';
        localStorage.setItem('colorTheme', isCurrentlyDark ? 'light' : 'dark');
    });
}

// --- Event Listeners ---
if (adminDropdownBtn) {
    adminDropdownBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        adminDropdownContent.classList.toggle('hidden');
    });
    document.addEventListener('click', (e) => {
        if (!adminMenuContainer.contains(e.target)) {
            adminDropdownContent.classList.add('hidden');
        }
    });
}
deleteMonthBtn.addEventListener('click', () => {
    if (!state.currentMonthId) return;
    const month = state.months.find(m => m.id === state.currentMonthId);
    if (!month) return;

    if (confirm(`Are you sure you want to delete ${month.name}? This action cannot be undone.`)) {
        state.months = state.months.filter(m => m.id !== state.currentMonthId);
        if (state.months.length > 0) {
            state.currentMonthId = state.months[state.months.length - 1].id;
            state.viewMode = 'month';
        } else {
            state.currentMonthId = null;
        }
        saveData();
        render();
    }
});

statsBtn.addEventListener('click', () => {
    state.viewMode = 'stats';
    render();
});

addMonthBtn.addEventListener('click', () => {
    newMonthModal.classList.remove('hidden');
});

cancelNewMonthBtn.addEventListener('click', () => {
    newMonthModal.classList.add('hidden');
    newMonthForm.reset();
    dictatorGroup.classList.add('hidden');
});

modeSelect.addEventListener('change', (e) => {
    if (e.target.value === 'dictator') {
        dictatorGroup.classList.remove('hidden');
    } else {
        dictatorGroup.classList.add('hidden');
    }
});

newMonthForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const monthSelect = document.getElementById('month-select-input');
    const yearSelect = document.getElementById('year-select-input');
    const monthName = monthSelect.options[monthSelect.selectedIndex].text;
    const year = yearSelect.value;
    const name = `${monthName} ${year}`;
    const sortKey = parseInt(year) * 100 + parseInt(monthSelect.value);

    // Prevent duplicate months
    if (state.months.some(m => m.name === name)) {
        alert(`The month "${name}" has already been tracked. Please select a different month or year.`);
        return;
    }

    const mode = document.getElementById('month-mode-input').value;
    const dictator = document.getElementById('dictator-name-input').value;

    // Create new month object
    const newMonth = {
        id: Date.now().toString(),
        name: name,
        sortKey: sortKey,
        mode: mode,
        dictator: mode === 'dictator' ? dictator : null,
        globalPicks: mode === 'dictator' ? { game: '', movie: '', book: '' } : null,
        entries: {}
    };

    // Initialize empty entries for all users
    USERS.forEach(user => {
        newMonth.entries[user] = {
            game: { title: mode === 'dictator' ? '' : '', imageUrl: '', rating: '', thoughts: '' },
            movie: { title: mode === 'dictator' ? '' : '', imageUrl: '', rating: '', thoughts: '' },
            book: { title: mode === 'dictator' ? '' : '', imageUrl: '', rating: '', thoughts: '' }
        };
    });

    state.months.push(newMonth);
    state.currentMonthId = newMonth.id;
    saveData();

    newMonthModal.classList.add('hidden');
    newMonthForm.reset();
    dictatorGroup.classList.add('hidden');

    render();
});

// --- Rendering ---
function render() {
    renderNav();
    renderContent();

    if (currentUser === 'Andrew') {
        adminMenuContainer.classList.remove('hidden');
        if (state.viewMode === 'month' && state.months.length > 0) {
            deleteMonthBtn.classList.remove('hidden');
        } else {
            deleteMonthBtn.classList.add('hidden');
        }
    } else {
        adminMenuContainer.classList.add('hidden');
    }
}

function renderNav() {
    nav.innerHTML = '';

    // Sort months chronologically by sortKey for nav
    const sortedMonths = [...state.months].sort((a, b) => {
        // Fallback for old data without sortKey
        const keyA = a.sortKey || parseInt(a.id);
        const keyB = b.sortKey || parseInt(b.id);
        return keyA - keyB;
    });

    const currentMonthIndex = sortedMonths.findIndex(m => m.id === state.currentMonthId);
    if (currentMonthIndex === -1 && sortedMonths.length > 0) return;

    if (sortedMonths.length > 0) {
        const currentMonth = sortedMonths[currentMonthIndex];
        const prevMonth = currentMonthIndex > 0 ? sortedMonths[currentMonthIndex - 1] : null;
        const nextMonth = currentMonthIndex < sortedMonths.length - 1 ? sortedMonths[currentMonthIndex + 1] : null;

        const activeMonthContainer = document.createElement('div');
        activeMonthContainer.style.display = 'flex';
        activeMonthContainer.style.alignItems = 'center';
        activeMonthContainer.style.gap = '0.5rem';

        if (prevMonth) {
            const leftBtn = document.createElement('button');
            leftBtn.innerHTML = '&larr;';
            leftBtn.style.cssText = 'background:transparent; border:none; color:var(--text-secondary); cursor:pointer; padding: 0.5rem; font-size: 1.2rem;';
            leftBtn.onclick = () => {
                state.currentMonthId = prevMonth.id;
                state.viewMode = 'month';
                saveData();
                render();
            };
            activeMonthContainer.appendChild(leftBtn);
        }

        const centerCol = document.createElement('div');
        centerCol.style.display = 'flex';
        centerCol.style.flexDirection = 'column';
        centerCol.style.alignItems = 'center';

        const currA = document.createElement('a');
        currA.className = `nav-link active`;
        currA.textContent = currentMonth.name;
        currA.onclick = () => {
            state.viewMode = 'month';
            render();
        };
        centerCol.appendChild(currA);

        const returnBtn = document.createElement('a');
        returnBtn.textContent = 'Return to Current Month';
        returnBtn.style.cssText = 'font-size: 0.8rem; color: var(--accent); cursor: pointer; text-decoration: underline; margin-top: 0.2rem;';
        returnBtn.onclick = () => {
            const now = new Date();
            const currentYear = now.getFullYear();
            const currentM = now.getMonth() + 1;
            const currentSortKey = currentYear * 100 + currentM;
            const target = state.months.find(m => m.sortKey === currentSortKey);
            if (target) {
                state.currentMonthId = target.id;
                state.viewMode = 'month';
                saveData();
                render();
            } else {
                alert("This chronological month hasn't been created yet!");
            }
        };
        centerCol.appendChild(returnBtn);

        activeMonthContainer.appendChild(centerCol);

        if (nextMonth) {
            const rightBtn = document.createElement('button');
            rightBtn.innerHTML = '&rarr;';
            rightBtn.style.cssText = 'background:transparent; border:none; color:var(--text-secondary); cursor:pointer; padding: 0.5rem; font-size: 1.2rem;';
            rightBtn.onclick = () => {
                state.currentMonthId = nextMonth.id;
                state.viewMode = 'month';
                saveData();
                render();
            };
            activeMonthContainer.appendChild(rightBtn);
        }

        nav.appendChild(activeMonthContainer);
    }

    // Historical Months Dropdown Feature
    if (sortedMonths.length > 0) {
        const dropdownContainer = document.createElement('div');
        dropdownContainer.style.position = 'relative';
        dropdownContainer.style.display = 'inline-block';
        dropdownContainer.style.marginLeft = '1rem';

        const dropdownBtn = document.createElement('button');
        dropdownBtn.className = 'btn-secondary';
        dropdownBtn.style.padding = '0.4rem 0.8rem';
        dropdownBtn.style.fontSize = '0.9rem';
        dropdownBtn.innerHTML = 'Past Months <span style="font-size:0.7em;">▼</span>';

        const dropdownContent = document.createElement('div');
        dropdownContent.className = 'dropdown-content hidden';

        // Add all months except the current one chronologically descending
        const reversedList = [...sortedMonths].reverse();
        reversedList.forEach(m => {
            if (m.id !== state.currentMonthId) {
                const item = document.createElement('div');
                item.className = 'dropdown-item';
                item.textContent = m.name;
                item.onclick = () => {
                    state.currentMonthId = m.id;
                    state.viewMode = 'month';
                    dropdownContent.classList.add('hidden');
                    saveData();
                    render();
                };
                dropdownContent.appendChild(item);
            }
        });

        // Toggle dropdown
        dropdownBtn.onclick = (e) => {
            e.stopPropagation();
            dropdownContent.classList.toggle('hidden');
        };

        // Close when clicking outside
        document.addEventListener('click', () => {
            dropdownContent.classList.add('hidden');
        }, { once: false });

        dropdownContainer.appendChild(dropdownBtn);
        dropdownContainer.appendChild(dropdownContent);
        nav.appendChild(dropdownContainer);
    }
}

function renderContent() {
    if (state.viewMode === 'stats') {
        renderStats('ALL', 'ALL', 'ALL', 'ALL', 'ALL');
        return;
    }

    if (state.months.length === 0) {
        mainContent.innerHTML = `<div style="text-align:center; padding: 4rem; color:var(--text-secondary);">No months tracked yet. Click "New Month" to start!</div>`;
        return;
    }

    const month = state.months.find(m => m.id === state.currentMonthId);
    if (!month) return;

    const sortedMonths = [...state.months].sort((a, b) => {
        const keyA = a.sortKey || parseInt(a.id);
        const keyB = b.sortKey || parseInt(b.id);
        return keyA - keyB;
    });
    const currentMonthIndex = sortedMonths.findIndex(m => m.id === state.currentMonthId);
    const prevMonth = currentMonthIndex > 0 ? sortedMonths[currentMonthIndex - 1] : null;
    const nextMonth = currentMonthIndex < sortedMonths.length - 1 ? sortedMonths[currentMonthIndex + 1] : null;

    let html = `
        <div class="month-header" style="flex-direction: column; align-items: center; justify-content: center; gap: 1rem;">
            <div style="display: flex; align-items: center; justify-content: center; gap: 1.5rem; width: 100%;">
                ${prevMonth ? `<button class="btn-secondary" style="padding: 0.5rem; border: none;" onclick="state.currentMonthId = '${prevMonth.id}'; saveData(); render();">&larr; Prev</button>` : '<div style="width: 60px;"></div>'}
                <div class="month-title" style="text-align: center; margin: 0;">
                    <h2 style="margin: 0;">${month.name}</h2>
                    <div class="month-meta">
                        ${month.mode === 'regular' ? 'Regular Month' : `Dictator Month (Dictator: ${month.dictator})`}
                    </div>
                </div>
                ${nextMonth ? `<button class="btn-secondary" style="padding: 0.5rem; border: none;" onclick="state.currentMonthId = '${nextMonth.id}'; saveData(); render();">Next &rarr;</button>` : '<div style="width: 60px;"></div>'}
            </div>
            ${month.mode === 'dictator' && currentUser === month.dictator ? `<button class="btn-primary" onclick="showGlobalPicksModal()">Set Dictator Picks</button>` : ''}
        </div>
    `;

    if (month.mode === 'dictator' && (!month.globalPicks || !month.globalPicks.game)) {
        html += `<div style="background: rgba(255, 107, 107, 0.1); border: 1px solid rgba(255, 107, 107, 0.3); padding: 1rem; border-radius: 8px; margin-bottom: 2rem; color: #FF6B6B; text-align: center;">Waiting for ${month.dictator} to set the picks for this month.</div>`;
    }

    html += `<div class="user-grid">`;

    USERS.forEach(user => {
        html += `
            <div class="user-card" id="user-card-${user}">
                <div class="user-card-header">
                    <div class="avatar" style="background: ${USER_COLORS[user] || 'var(--card-hover)'};">${user[0]}</div>
                    <div class="user-name">${user}</div>
                    ${currentUser === user ? `<button class="btn-secondary" style="margin-left:auto; padding: 0.3rem 0.6rem; font-size: 0.8rem;" onclick="startEdit('${user}')">Edit</button>` : '<div style="margin-left:auto;"></div>'}
                </div>
                <div class="media-section" id="view-mode-${user}">
                    ${renderMediaItemsForUser(month, user, false)}
                </div>
                <div class="media-section hidden" id="edit-mode-${user}">
                    ${renderMediaItemsForUser(month, user, true)}
                </div>
            </div>
        `;
    });

    html += `</div>
        <div id="global-picks-modal" class="modal hidden">
            <!-- Modal content injected via JS when editing -->
        </div>
        <div id="review-modal" class="modal hidden" style="z-index: 2000;">
            <div class="modal-content glass-panel" style="max-width: 500px; padding: 2rem;">
                <h3 style="margin-top:0;">Thoughts & Review</h3>
                <div id="review-modal-image-container" style="text-align: center; margin-bottom: 1rem; display: none;">
                    <img id="review-modal-image" src="" style="max-width: 150px; border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.5);" />
                </div>
                <div id="review-modal-text" style="white-space: pre-wrap; margin: 1rem 0; line-height: 1.5; color: var(--text-color);"></div>
                <div style="text-align: right; margin-top: 1.5rem;">
                    <button class="btn-primary" onclick="document.getElementById('review-modal').classList.add('hidden')">Close</button>
                </div>
            </div>
        </div>
    `;

    mainContent.innerHTML = html;
}

function renderMediaItemsForUser(month, user, isEdit) {
    let output = '';
    const userEntries = month.entries[user];

    MEDIA_TYPES.forEach(type => {
        const entry = userEntries[type];
        // In Dictator Mode, the title comes from Global Picks (except for Dictators filling their own sheet if they want)
        const isDictatorMode = month.mode === 'dictator';
        const globalTitle = isDictatorMode && month.globalPicks ? month.globalPicks[type] : '';
        const globalImage = isDictatorMode && month.globalPicks ? month.globalPicks[type + 'Image'] : '';
        const displayTitle = isDictatorMode ? globalTitle : entry.title;
        const displayImage = isDictatorMode ? (globalImage || entry.imageUrl) : entry.imageUrl;
        const titlePlaceholder = type.charAt(0).toUpperCase() + type.slice(1) + ' Title';

        let extraFields = '';
        let extraDisplay = '';
        if (type === 'book') {
            const authorGender = entry.authorGender || '';
            const authorColor = authorGender === 'F' ? '#f472b6' : authorGender === 'M' ? '#60a5fa' : 'var(--text-secondary)';
            extraFields = `
                <input type="text" id="edit-${user}-book-author" value="${entry.author || ''}" placeholder="Author name" style="margin-top: 0.5rem;" />
                <select id="edit-${user}-book-gender" style="margin-top: 0.4rem;">
                    <option value="" ${!authorGender ? 'selected' : ''}>Author Gender?</option>
                    <option value="M" ${authorGender === 'M' ? 'selected' : ''}>Male</option>
                    <option value="F" ${authorGender === 'F' ? 'selected' : ''}>Female</option>
                </select>`;
            if (entry.author) extraDisplay = `<div style="font-size:0.85rem; color:${authorColor}; margin-top:0.2rem;">✍ ${entry.author}</div>`;
        } else if (type === 'game') {
            extraFields = `
                <select id="edit-${user}-game-platform" style="margin-top: 0.5rem;">
                    <option value="" ${!entry.platform ? 'selected' : ''}>Played on...</option>
                    <option value="PC (Keyboard)" ${entry.platform === 'PC (Keyboard)' ? 'selected' : ''}>PC (Keyboard)</option>
                    <option value="PC (Controller)" ${entry.platform === 'PC (Controller)' ? 'selected' : ''}>PC (Controller)</option>
                    <option value="Console - Playstation" ${entry.platform === 'Console - Playstation' ? 'selected' : ''}>Console - Playstation</option>
                    <option value="Console - Nintendo" ${entry.platform === 'Console - Nintendo' ? 'selected' : ''}>Console - Nintendo</option>
                    <option value="Console - Xbox" ${entry.platform === 'Console - Xbox' ? 'selected' : ''}>Console - Xbox</option>
                    <option value="Handheld" ${entry.platform === 'Handheld' ? 'selected' : ''}>Handheld</option>
                    <option value="Multiple" ${entry.platform === 'Multiple' ? 'selected' : ''}>Multiple</option>
                </select>
            `;
            if (entry.platform) extraDisplay = `<div style="font-size:0.85rem; color:var(--accent); margin-top:0.2rem;">🎮 ${entry.platform}</div>`;
        }

        if (isEdit) {
            const currentMeta = entry.metacritic !== undefined && entry.metacritic !== ''
                ? normalizeReferenceScore(entry.metacritic, type) ?? ''
                : (lookupMetacriticScore(displayTitle, type, entry, month) ?? '');
            const isBook = type === 'book';
            const refPlaceholder = isBook ? 'Goodreads Score (0-100 or 1-5★, Optional)' : 'Metacritic Score (0-100, Optional)';
            const refBtnLabel = isBook ? '📚 GR' : '🎯 Meta';
            const refBtnTitle = isBook ? 'Auto-find Goodreads Score' : 'Auto-find Metacritic Score';
            const metaFieldHtml = `
                <div style="display: flex; margin-top: 0.5rem;">
                    <input type="number" id="edit-${user}-${type}-metacritic" value="${currentMeta}" placeholder="${refPlaceholder}" min="0" max="100" step="any" style="flex:1; border-top-right-radius: 0; border-bottom-right-radius: 0;" />
                    <button type="button" class="btn-secondary input-group-btn" onclick="autoFetchMetacritic('${user}', '${type}', ${isDictatorMode})" title="${refBtnTitle}">${refBtnLabel}</button>
                </div>
            `;
            output += `
                <div class="form-group">
                    <div style="font-size: 0.85rem; font-weight: 600; text-transform: uppercase; color: var(--text-secondary); margin-bottom: 0.3rem;">${type}</div>
                    ${isDictatorMode ? `<div style="font-size: 0.9rem; margin-bottom: 0.5rem; padding: 0.5rem; background: rgba(0,0,0,0.2); border-radius: 4px;">${globalTitle || 'Wait for Dictator Pick...'}</div>` :
                    `<input type="text" id="edit-${user}-${type}-title" value="${entry.title || ''}" placeholder="${titlePlaceholder}" />`
                }
                    ${extraFields}
                    <div style="display: flex; margin-top: 0.5rem;">
                        <input type="text" id="edit-${user}-${type}-image" value="${displayImage || ''}" placeholder="Cover Image URL (Optional)" style="flex:1; border-top-right-radius: 0; border-bottom-right-radius: 0;" />
                        <button type="button" class="btn-secondary input-group-btn" onclick="autoFetchImage('${user}', '${type}', ${isDictatorMode})" title="Auto-find Image based on Title">🔍 Fetch</button>
                    </div>
                    <input type="number" id="edit-${user}-${type}-rating" data-original-rating="${entry.rating || ''}" value="${entry.rating || ''}" placeholder="Rating (1-10)" min="1" max="10" step="1" style="margin-top: 0.5rem;" />
                    ${metaFieldHtml}
                    <textarea id="edit-${user}-${type}-thoughts" placeholder="Your thoughts..." rows="3" style="margin-top: 0.5rem;">${entry.thoughts || ''}</textarea>
                </div>
            `;
        } else {
            const titleDisplay = displayTitle ? `<strong>${displayTitle}</strong>${extraDisplay}` : `<span style="opacity: 0.3">No ${type} added</span>`;
            // Wishlist button: only on regular months, only on other users' columns, only when there's a title
            const isRegularMonth = month.mode !== 'dictator';
            const isOtherUser = currentUser && currentUser !== user;
            const escapedTitle = (displayTitle || '').replace(/'/g, "\\'").replace(/"/g, '&quot;');
            const escapedImage = (displayImage || '').replace(/'/g, "\\'").replace(/"/g, '&quot;');
            // Check if already on current user's wishlist
            const userWL = (currentUser && state.wishlists[currentUser]) || [];
            const isOnWishlist = displayTitle && userWL.some(item => item.title.toLowerCase() === displayTitle.toLowerCase() && item.type === type);
            let wishlistHtml = '';
            if (displayTitle && isRegularMonth && isOtherUser) {
                if (isOnWishlist) {
                    wishlistHtml = `<span class="wishlist-on-badge">✓ On Wishlist</span>`;
                } else {
                    wishlistHtml = `<button class="wishlist-add-btn" onclick="addToWishlist('${escapedTitle}', '${type}', '${user}', '${escapedImage}'); render();">📋 + Wishlist</button>`;
                }
            }

            // Metacritic / Goodreads display: Shown once a score is entered; on the active month, also waits until currentUser has rated if it's the same item
            const isCurrentChronologicalMonth = month.id === getDefaultMonthId(state.months);
            const currentUserEntry = currentUser && month.entries[currentUser] ? month.entries[currentUser][type] : null;
            const currentUserTitle = isDictatorMode ? globalTitle : (currentUserEntry ? currentUserEntry.title : '');
            const isSameItemAsCurrentUser = isCurrentChronologicalMonth && currentUser && currentUser !== user && displayTitle && currentUserTitle && isSimilarTitle(displayTitle, currentUserTitle);
            const canShowMetacritic = entry.rating && (!isSameItemAsCurrentUser || (currentUserEntry && currentUserEntry.rating));

            let metacriticHtml = '';
            if (canShowMetacritic) {
                const metaScore = lookupMetacriticScore(displayTitle, type, entry, month);
                if (metaScore !== null && metaScore !== undefined) {
                    const evalResult = evaluateMetacriticMatch(entry.rating, metaScore);
                    const metaColor = getMetacriticColor(metaScore);
                    if (evalResult) {
                        const statusClass = evalResult.isMatch ? 'meta-match' : 'meta-outlier';
                        const statusLabel = evalResult.isMatch
                            ? '✓ Match'
                            : `⚡ Outlier (${evalResult.diff > 0 ? '+' : ''}${Math.round(evalResult.diff)})`;
                        const sourceLabel = type === 'book'
                            ? `Goodreads ${metaScore}/100 (~${(metaScore / 20).toFixed(2)}★)`
                            : `Metacritic ${metaScore}/100`;
                        const tooltipText = evalResult.isMatch
                            ? `Within ±9 pts of ${sourceLabel} (Your rating: ${entry.rating * 10}/100)`
                            : `${Math.abs(Math.round(evalResult.diff))} pts ${evalResult.diff > 0 ? 'higher' : 'lower'} than ${sourceLabel} (Your rating: ${entry.rating * 10}/100)`;
                        metacriticHtml = `
                            <div class="metacritic-row" title="${tooltipText}">
                                <span class="metacritic-badge" style="background: ${metaColor};">${metaScore}</span>
                                <span class="metacritic-status ${statusClass}">${statusLabel}</span>
                            </div>
                        `;
                    }
                }
            }

            output += `
                <div class="user-item">
                    <div class="media-type">${type.toUpperCase()}</div>
                    <div class="media-content">
                        <div class="media-text-content" style="flex: 1;">
                            <div class="media-title-row">
                                <div class="media-title" style="flex:1;">${titleDisplay}</div>
                                <div style="display:flex; flex-direction:column; align-items:flex-end; gap:0.25rem; flex-shrink:0;">
                                    ${entry.rating ? `<div class="media-rating" style="color: ${getRatingColor(entry.rating)};">${entry.rating}/10</div>` : ''}
                                    ${metacriticHtml}
                                </div>
                            </div>
                            ${entry.thoughts ? `<div style="margin-top:0.5rem;"><a class="read-review-link" style="color:var(--accent); cursor:pointer; font-size: 0.9rem; text-decoration:underline;" onclick="showReviewModal(this)" data-image="${displayImage || ''}" data-thoughts="${entry.thoughts.replace(/"/g, '&quot;')}">Read Review</a></div>` : ''}
                            ${wishlistHtml}
                        </div>
                        ${displayImage ? `<img src="${displayImage}" alt="Cover" class="media-thumbnail" style="cursor: zoom-in;" onclick="document.getElementById('image-lightbox-img').src=this.src; document.getElementById('image-lightbox-modal').classList.remove('hidden');" />` : ''}
                    </div>
                </div>
            `;
        }
    });

    const alsoConsumed = userEntries.alsoConsumed || [];
    output += `<hr class="crease-line" style="border: 0; border-top: 1px dashed var(--glass-border); margin: 1rem 0;" />`;
    output += `<div style="font-size: 0.85rem; font-weight: 600; text-transform: uppercase; color: var(--text-secondary); margin-bottom: 0.5rem;">Also consumed:</div>`;

    if (isEdit) {
        output += `<div id="also-consumed-edit-list-${user}" style="display: flex; flex-direction: column; gap: 0.5rem;">`;
        alsoConsumed.forEach((item) => {
            const escapedTitle = (item.title || '').replace(/"/g, '&quot;');
            output += `
                <div class="also-consumed-item-edit" style="display: flex; flex-direction: column; gap: 0.5rem; background: var(--input-bg); padding: 0.5rem; border-radius: 6px; border: 1px solid var(--glass-border);">
                    <input type="text" class="also-consumed-title" value="${escapedTitle}" placeholder="Title" style="width: 100%; padding: 0.4rem; font-size: 0.9rem;" />
                    <div style="display: flex; gap: 0.5rem; align-items: center;">
                        <select class="also-consumed-type" style="padding: 0.4rem; border-radius: 4px; border: 1px solid var(--glass-border); background: var(--input-bg); color: var(--text-primary); flex: 1;">
                            <option value="book" ${item.type === 'book' ? 'selected' : ''}>📕 Book</option>
                            <option value="movie" ${item.type === 'movie' ? 'selected' : ''}>🎬 Movie</option>
                            <option value="tv" ${item.type === 'tv' ? 'selected' : ''}>📺 TV Show</option>
                            <option value="game" ${item.type === 'game' ? 'selected' : ''}>🎮 Game</option>
                        </select>
                        <input type="number" class="also-consumed-rating" data-original-rating="${item.rating || ''}" value="${item.rating || ''}" placeholder="Score" min="1" max="10" step="1" style="width: 70px; padding: 0.4rem; font-size: 0.9rem;" />
                        <button type="button" class="btn-secondary" style="padding: 0.4rem 0.6rem; font-size: 0.8rem; border-color: #F44336; color: #F44336;" onclick="this.closest('.also-consumed-item-edit').remove()" title="Remove">✕</button>
                    </div>
                </div>
            `;
        });
        output += `</div>`;
        output += `<button type="button" class="btn-secondary" style="margin-top: 0.5rem; padding: 0.3rem 0.6rem; font-size: 0.8rem; width: 100%; border: 1px dashed var(--glass-border);" onclick="addAlsoConsumed('${user}')">+ Add Item</button>`;
    } else {
        output += `<div style="display: flex; flex-direction: column; gap: 0.3rem;">`;
        if (alsoConsumed.length === 0) {
            output += `<span style="font-size: 0.85rem; opacity: 0.3;">Nothing else listed</span>`;
        } else {
            alsoConsumed.forEach(item => {
                const escapedTitle = (item.title || '').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
                const icon = item.type === 'book' ? '📕' : item.type === 'movie' ? '🎬' : item.type === 'tv' ? '📺' : item.type === 'game' ? '🎮' : '➖';
                output += `
                    <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.9rem;">
                        <div style="display: flex; align-items: center; gap: 0.5rem; overflow: hidden;">
                            <span style="font-size: 1rem;">${icon}</span>
                            <span style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${escapedTitle}">${escapedTitle}</span>
                        </div>
                        ${item.rating ? `<span style="color: ${getRatingColor(item.rating)}; font-weight: 600; padding-left: 0.5rem; flex-shrink: 0;">${item.rating}/10</span>` : ''}
                    </div>
                `;
            });
        }
        output += `</div>`;
    }

    if (isEdit) {
        output += `
            <div style="display: flex; gap: 0.5rem; margin-top: 1rem;">
                <button class="btn-primary" style="flex:1" onclick="saveEdit('${user}')">Save</button>
                <button class="btn-secondary" style="flex:1" onclick="cancelEdit('${user}')">Cancel</button>
            </div>
        `;
    }

    return output;
}

// --- Interaction Logic ---
window.showReviewModal = function (element) {
    const text = element.getAttribute('data-thoughts');
    const image = element.getAttribute('data-image');
    const modal = document.getElementById('review-modal');

    document.getElementById('review-modal-text').textContent = text;

    const imgContainer = document.getElementById('review-modal-image-container');
    const imgEl = document.getElementById('review-modal-image');
    if (image) {
        imgEl.src = image;
        imgContainer.style.display = 'block';
    } else {
        imgContainer.style.display = 'none';
        imgEl.src = '';
    }

    modal.classList.remove('hidden');
};

window.startEdit = function (user) {
    document.getElementById(`view-mode-${user}`).classList.add('hidden');
    document.getElementById(`edit-mode-${user}`).classList.remove('hidden');
};

window.cancelEdit = function (user) {
    document.getElementById(`view-mode-${user}`).classList.remove('hidden');
    document.getElementById(`edit-mode-${user}`).classList.add('hidden');
};

window.isValidScoreInput = function (newVal, origVal) {
    if (!newVal || newVal.trim() === '') return true;
    // Allow keeping an existing historical half-score untouched
    if (origVal && newVal.trim() === origVal.trim()) return true;
    const num = Number(newVal);
    return Number.isInteger(num) && num >= 1 && num <= 10;
};

window.saveEdit = function (user) {
    const month = state.months.find(m => m.id === state.currentMonthId);
    if (!month) return;

    // Validate integer ratings (1-10) for new/modified scores
    for (const type of MEDIA_TYPES) {
        const ratingEl = document.getElementById(`edit-${user}-${type}-rating`);
        if (ratingEl) {
            const val = ratingEl.value.trim();
            const orig = ratingEl.getAttribute('data-original-rating') || '';
            if (!isValidScoreInput(val, orig)) {
                alert(`Please enter a whole number from 1 to 10 for your ${type} rating (half scores like 7.5 are no longer allowed).`);
                return;
            }
        }
    }

    const listEl = document.getElementById(`also-consumed-edit-list-${user}`);
    if (listEl) {
        const itemEls = listEl.querySelectorAll('.also-consumed-item-edit');
        for (const el of itemEls) {
            const ratingEl = el.querySelector('.also-consumed-rating');
            if (ratingEl) {
                const val = ratingEl.value.trim();
                const orig = ratingEl.getAttribute('data-original-rating') || '';
                if (!isValidScoreInput(val, orig)) {
                    alert(`Please enter a whole number from 1 to 10 for "Also Consumed" scores (half scores are no longer allowed).`);
                    return;
                }
            }
        }
    }

    MEDIA_TYPES.forEach(type => {
        if (month.mode === 'regular') {
            month.entries[user][type].title = document.getElementById(`edit-${user}-${type}-title`).value.trim();
        }
        month.entries[user][type].imageUrl = document.getElementById(`edit-${user}-${type}-image`).value.trim();
        month.entries[user][type].rating = document.getElementById(`edit-${user}-${type}-rating`).value.trim();
        month.entries[user][type].thoughts = document.getElementById(`edit-${user}-${type}-thoughts`).value.trim();

        const metaEl = document.getElementById(`edit-${user}-${type}-metacritic`);
        if (metaEl) {
            const metaVal = metaEl.value.trim();
            if (metaVal !== '') {
                const parsedMeta = normalizeReferenceScore(metaVal, type);
                month.entries[user][type].metacritic = parsedMeta !== null ? parsedMeta : '';
                if (month.mode === 'dictator' && month.globalPicks) {
                    month.globalPicks[type + 'Metacritic'] = month.entries[user][type].metacritic;
                }
            } else {
                month.entries[user][type].metacritic = '';
            }
        }

        if (type === 'book') {
            const authorEl = document.getElementById(`edit-${user}-book-author`);
            const genderEl = document.getElementById(`edit-${user}-book-gender`);
            if (authorEl) month.entries[user][type].author = authorEl.value.trim();
            if (genderEl) month.entries[user][type].authorGender = genderEl.value;
        } else if (type === 'game') {
            const platformEl = document.getElementById(`edit-${user}-game-platform`);
            if (platformEl) month.entries[user][type].platform = platformEl.value;
        }
    });

    const alsoConsumed = [];
    if (listEl) {
        const itemEls = listEl.querySelectorAll('.also-consumed-item-edit');
        itemEls.forEach((el) => {
            const type = el.querySelector('.also-consumed-type').value;
            const title = el.querySelector('.also-consumed-title').value.trim();
            const rating = el.querySelector('.also-consumed-rating').value.trim();
            if (title) {
                alsoConsumed.push({ type, title, rating });
            }
        });
    }
    month.entries[user].alsoConsumed = alsoConsumed;

    saveData();
    render();

    // Asynchronously auto-fetch Metacritic / Goodreads scores in the background if an item has a title & rating but no reference score yet
    MEDIA_TYPES.forEach(type => {
        const entry = month.entries[user][type];
        const title = month.mode === 'dictator' ? (month.globalPicks?.[type] || '') : entry.title;
        const existingMeta = lookupMetacriticScore(title, type, entry, month);
        if (title && entry.rating && (existingMeta === null || existingMeta === undefined)) {
            fetchMetacriticScoreFromWeb(title, type).then(score => {
                if (score !== null) {
                    entry.metacritic = score;
                    if (month.mode === 'dictator' && month.globalPicks) {
                        month.globalPicks[type + 'Metacritic'] = score;
                    }
                    saveData();
                    render();
                }
            });
        }
    });
};

window.addAlsoConsumed = function(user) {
    const listEl = document.getElementById(`also-consumed-edit-list-${user}`);
    if (!listEl) return;
    
    const itemHtml = `
        <div class="also-consumed-item-edit" style="display: flex; flex-direction: column; gap: 0.5rem; background: var(--input-bg); padding: 0.5rem; border-radius: 6px; border: 1px solid var(--glass-border);">
            <input type="text" class="also-consumed-title" placeholder="Title" style="width: 100%; padding: 0.4rem; font-size: 0.9rem;" />
            <div style="display: flex; gap: 0.5rem; align-items: center;">
                <select class="also-consumed-type" style="padding: 0.4rem; border-radius: 4px; border: 1px solid var(--glass-border); background: var(--input-bg); color: var(--text-primary); flex: 1;">
                    <option value="book">📕 Book</option>
                    <option value="movie">🎬 Movie</option>
                    <option value="tv">📺 TV Show</option>
                    <option value="game">🎮 Game</option>
                </select>
                <input type="number" class="also-consumed-rating" placeholder="Score" min="1" max="10" step="1" style="width: 70px; padding: 0.4rem; font-size: 0.9rem;" />
                <button type="button" class="btn-secondary" style="padding: 0.4rem 0.6rem; font-size: 0.8rem; border-color: #F44336; color: #F44336;" onclick="this.closest('.also-consumed-item-edit').remove()" title="Remove">✕</button>
            </div>
        </div>
    `;
    listEl.insertAdjacentHTML('beforeend', itemHtml);
};

window.showGlobalPicksModal = function () {
    const month = state.months.find(m => m.id === state.currentMonthId);
    if (!month) return;

    const gameMeta = month.globalPicks.gameMetacritic !== undefined && month.globalPicks.gameMetacritic !== ''
        ? month.globalPicks.gameMetacritic
        : (lookupMetacriticScore(month.globalPicks.game, 'game', null, month) ?? '');
    const movieMeta = month.globalPicks.movieMetacritic !== undefined && month.globalPicks.movieMetacritic !== ''
        ? month.globalPicks.movieMetacritic
        : (lookupMetacriticScore(month.globalPicks.movie, 'movie', null, month) ?? '');
    const bookMeta = month.globalPicks.bookMetacritic !== undefined && month.globalPicks.bookMetacritic !== ''
        ? (normalizeReferenceScore(month.globalPicks.bookMetacritic, 'book') ?? '')
        : (lookupMetacriticScore(month.globalPicks.book, 'book', null, month) ?? '');

    const modal = document.getElementById('global-picks-modal');
    modal.innerHTML = `
        <div class="modal-content glass-panel">
            <h2>Set Dictator Picks</h2>
            <div class="form-group">
                <label>Video Game</label>
                <input type="text" id="global-game-title" value="${month.globalPicks.game || ''}" placeholder="Game Title..." />
                <div style="display: flex; margin-top: 0.5rem;">
                    <input type="text" id="global-game-image" value="${month.globalPicks.gameImage || ''}" placeholder="Cover Image URL (Optional)" style="flex:1; border-top-right-radius: 0; border-bottom-right-radius: 0;" />
                    <button type="button" class="btn-secondary input-group-btn" onclick="autoFetchGlobalImage('game')" title="Auto-find Image based on Title">🔍 Fetch</button>
                </div>
                <div style="display: flex; margin-top: 0.5rem;">
                    <input type="number" id="global-game-metacritic" value="${gameMeta}" placeholder="Metacritic Score (0-100, Optional)" min="0" max="100" step="1" style="flex:1; border-top-right-radius: 0; border-bottom-right-radius: 0;" />
                    <button type="button" class="btn-secondary input-group-btn" onclick="autoFetchGlobalMetacritic('game')" title="Auto-find Metacritic Score">🎯 Meta</button>
                </div>
            </div>
            <div class="form-group">
                <label>Movie</label>
                <input type="text" id="global-movie-title" value="${month.globalPicks.movie || ''}" placeholder="Movie Title..." />
                <div style="display: flex; margin-top: 0.5rem;">
                    <input type="text" id="global-movie-image" value="${month.globalPicks.movieImage || ''}" placeholder="Cover Image URL (Optional)" style="flex:1; border-top-right-radius: 0; border-bottom-right-radius: 0;" />
                    <button type="button" class="btn-secondary input-group-btn" onclick="autoFetchGlobalImage('movie')" title="Auto-find Image based on Title">🔍 Fetch</button>
                </div>
                <div style="display: flex; margin-top: 0.5rem;">
                    <input type="number" id="global-movie-metacritic" value="${movieMeta}" placeholder="Metacritic Score (0-100, Optional)" min="0" max="100" step="1" style="flex:1; border-top-right-radius: 0; border-bottom-right-radius: 0;" />
                    <button type="button" class="btn-secondary input-group-btn" onclick="autoFetchGlobalMetacritic('movie')" title="Auto-find Metacritic Score">🎯 Meta</button>
                </div>
            </div>
            <div class="form-group">
                <label>Book</label>
                <input type="text" id="global-book-title" value="${month.globalPicks.book || ''}" placeholder="Book Title..." />
                <input type="text" id="global-book-author" value="${month.globalPicks.bookAuthor || ''}" placeholder="Author name" style="margin-top: 0.5rem;" />
                <select id="global-book-gender" style="margin-top: 0.4rem;">
                    <option value="" ${!month.globalPicks.bookAuthorGender ? 'selected' : ''}>Author Gender?</option>
                    <option value="M" ${month.globalPicks.bookAuthorGender === 'M' ? 'selected' : ''}>Male</option>
                    <option value="F" ${month.globalPicks.bookAuthorGender === 'F' ? 'selected' : ''}>Female</option>
                </select>
                <div style="display: flex; margin-top: 0.5rem;">
                    <input type="text" id="global-book-image" value="${month.globalPicks.bookImage || ''}" placeholder="Cover Image URL (Optional)" style="flex:1; border-top-right-radius: 0; border-bottom-right-radius: 0;" />
                    <button type="button" class="btn-secondary input-group-btn" onclick="autoFetchGlobalImage('book')" title="Auto-find Image based on Title">🔍 Fetch</button>
                </div>
                <div style="display: flex; margin-top: 0.5rem;">
                    <input type="number" id="global-book-metacritic" value="${bookMeta}" placeholder="Goodreads Score (0-100 or 1-5★, Optional)" min="0" max="100" step="any" style="flex:1; border-top-right-radius: 0; border-bottom-right-radius: 0;" />
                    <button type="button" class="btn-secondary input-group-btn" onclick="autoFetchGlobalMetacritic('book')" title="Auto-find Goodreads Score">📚 GR</button>
                </div>
            </div>
            <div class="modal-actions">
                <button class="btn-secondary" onclick="document.getElementById('global-picks-modal').classList.add('hidden')">Cancel</button>
                <button class="btn-primary" onclick="saveGlobalPicks()">Save Picks</button>
            </div>
        </div>
    `;
    modal.classList.remove('hidden');
};

window.saveGlobalPicks = function () {
    const monthId = state.currentMonthId;
    const month = state.months.find(m => m.id === monthId);
    if (!month) return;

    month.globalPicks.game = document.getElementById('global-game-title').value;
    month.globalPicks.gameImage = document.getElementById('global-game-image').value;
    const gameMetaEl = document.getElementById('global-game-metacritic');
    if (gameMetaEl) {
        const gm = gameMetaEl.value.trim();
        month.globalPicks.gameMetacritic = gm !== '' ? (normalizeReferenceScore(gm, 'game') ?? '') : '';
    }
    month.globalPicks.movie = document.getElementById('global-movie-title').value;
    month.globalPicks.movieImage = document.getElementById('global-movie-image').value;
    const movieMetaEl = document.getElementById('global-movie-metacritic');
    if (movieMetaEl) {
        const mm = movieMetaEl.value.trim();
        month.globalPicks.movieMetacritic = mm !== '' ? (normalizeReferenceScore(mm, 'movie') ?? '') : '';
    }
    month.globalPicks.book = document.getElementById('global-book-title').value;
    month.globalPicks.bookImage = document.getElementById('global-book-image').value;
    const bookMetaEl = document.getElementById('global-book-metacritic');
    if (bookMetaEl) {
        const bm = bookMetaEl.value.trim();
        month.globalPicks.bookMetacritic = bm !== '' ? (normalizeReferenceScore(bm, 'book') ?? '') : '';
    }
    const bookAuthorEl = document.getElementById('global-book-author');
    const bookGenderEl = document.getElementById('global-book-gender');
    if (bookAuthorEl) month.globalPicks.bookAuthor = bookAuthorEl.value.trim();
    if (bookGenderEl) month.globalPicks.bookAuthorGender = bookGenderEl.value;

    saveData();
    render();
};

// Admin-only: one-click seed function to patch historical Firebase data with authorGender
window.seedAuthorGenderData = function () {
    if (!confirm('This will patch all existing book entries in Firebase with known author/gender data. Run it once only. Proceed?')) return;

    // Complete mapping of book title → { author, gender }
    const BOOK_GENDER_MAP = {
        // Regular months (per-user entries) — title is the key
        "Old Man's War": { author: "John Scalzi", gender: "M" },
        "Leviathan Wakes": { author: "James S.A. Corey", gender: "M" },
        "Nevernight": { author: "Jay Kristoff", gender: "M" },
        "Educated": { author: "Tara Westover", gender: "F" },
        "Pay Any Price": { author: "James Risen", gender: "M" },
        "The Way of Kings": { author: "Brandon Sanderson", gender: "M" },
        "The Shadow of the Gods": { author: "John Gwynne", gender: "M" },
        "The Fellowship of the Ring": { author: "J.R.R. Tolkien", gender: "M" },
        "The Two Towers": { author: "J.R.R. Tolkien", gender: "M" },
        "The Return of the King": { author: "J.R.R. Tolkien", gender: "M" },
        "Dungeon Crawler Carl": { author: "Matt Dinniman", gender: "M" },
        "Sapiens": { author: "Yuval Noah Harari", gender: "M" },
        "Five Total Strangers": { author: "Natalie D. Richards", gender: "F" },
        "The Woman in the Window": { author: "A.J. Finn", gender: "M" },
        "I, Claudius": { author: "Robert Graves", gender: "M" },
        "American War": { author: "Omar El Akkad", gender: "M" },
        "With the Old Breed": { author: "Eugene Sledge", gender: "M" },
        "The Pillars of the Earth": { author: "Ken Follett", gender: "M" },
        "All the Demons Are Here": { author: "Jake Tapper", gender: "M" },
        "Razorblade Tears": { author: "S.A. Cosby", gender: "M" },
        "In Other Lands": { author: "Sarah Rees Brennan", gender: "F" },
        "The House in the Cerulean Sea": { author: "TJ Klune", gender: "M" },
        "A Prayer for Owen Meany": { author: "John Irving", gender: "M" },
        "Jurassic Park": { author: "Michael Crichton", gender: "M" },
        "Snowblind": { author: "Christopher Golden", gender: "M" },
        "The Blade Itself": { author: "Joe Abercrombie", gender: "M" },
        "The Lies of Locke Lamora": { author: "Scott Lynch", gender: "M" },
        // Dictator month global picks — title is the key
        "The Left Hand of Darkness": { author: "Ursula K. Le Guin", gender: "F" },
        "Left Hand of Darkness": { author: "Ursula K. Le Guin", gender: "F" },
        "The Fifth Season": { author: "N.K. Jemisin", gender: "F" },
        "City of Inmates": { author: "Kelly Lytle Hernández", gender: "F" },
        "Frankenstein": { author: "Mary Shelley", gender: "F" },
        "The Plot": { author: "Jean Hanff Korelitz", gender: "F" },
        "The Guns of August": { author: "Barbara Tuchman", gender: "F" },
        "Tomorrow, and Tomorrow, and Tomorrow": { author: "Gabrielle Zevin", gender: "F" },
        // Alt spellings
        "Tomorrow and Tomorrow and Tomorrow": { author: "Gabrielle Zevin", gender: "F" },
        "Freefall": { author: "Chris Miller", gender: "M" },
        "The Crusades": { author: "Thomas Asbridge", gender: "M" },
        "The Fault in Our Stars": { author: "John Green", gender: "M" },
        "Burr": { author: "Gore Vidal", gender: "M" },
        "Five Strangers": { author: "Natalie D. Richards", gender: "F" },
    };

    let patchCount = 0;

    state.months.forEach((month, mIdx) => {
        // Handle dictator-month globalPicks
        if (month.mode === 'dictator' && month.globalPicks && month.globalPicks.book) {
            const book = month.globalPicks.book;
            const match = BOOK_GENDER_MAP[book];
            if (match && !month.globalPicks.bookAuthorGender) {
                month.globalPicks.bookAuthor = match.author;
                month.globalPicks.bookAuthorGender = match.gender;
                patchCount++;
            }
        }

        // Handle regular-month per-user entries
        USERS.forEach(user => {
            const entry = month.entries?.[user]?.book;
            if (!entry) return;
            const title = entry.title;
            if (!title) return;
            const match = BOOK_GENDER_MAP[title];
            if (match && !entry.authorGender) {
                entry.author = entry.author || match.author;
                entry.authorGender = match.gender;
                patchCount++;
            }
        });
    });

    saveData();
    render();
    alert(`Done! Patched ${patchCount} book entries with author gender data.`);
};

// --- Statistics Rendering ---
function getAllRatings() {
    let ratings = [];
    state.months.forEach(month => {
        USERS.forEach(user => {
            MEDIA_TYPES.forEach(type => {
                const entry = month.entries[user][type];
                if (entry && entry.rating) {
                    let title = entry.title;
                    if (month.mode === 'dictator' && month.globalPicks && month.globalPicks[type]) {
                        title = month.globalPicks[type];
                    }
                    if (title) {
                        // Author info: for dictator months, look at globalPicks; for regular, look at entry
                        let author = '';
                        let authorGender = '';
                        if (type === 'book') {
                            if (month.mode === 'dictator' && month.globalPicks) {
                                author = month.globalPicks.bookAuthor || entry.author || '';
                                authorGender = month.globalPicks.bookAuthorGender || entry.authorGender || '';
                            } else {
                                author = entry.author || '';
                                authorGender = entry.authorGender || '';
                            }
                        }
                        const metacritic = lookupMetacriticScore(title, type, entry, month);
                        const imageUrl = (month.mode === 'dictator' && month.globalPicks && month.globalPicks[type + 'Image'])
                            ? month.globalPicks[type + 'Image']
                            : (entry.imageUrl || '');
                        ratings.push({
                            monthId: month.id,
                            monthName: month.name,
                            sortKey: month.sortKey || parseInt(month.id, 10) || 0,
                            year: month.name.split(' ').pop(),
                            user: user,
                            type: type,
                            title: title,
                            imageUrl: imageUrl,
                            rating: parseFloat(entry.rating),
                            metacritic: metacritic,
                            author: author,
                            authorGender: authorGender
                        });
                    }
                }
            });
        });
    });
    return ratings;
}

function isSimilarTitle(titleA, titleB) {
    if (!titleA || !titleB) return false;
    
    const clean = (t) => {
        return t.toLowerCase()
            .replace(/^(the|a|an)\s+/i, '')
            .replace(/[^\w\s]/g, '')
            .replace(/\s+/g, ' ')
            .trim();
    };
    
    const normA = clean(titleA);
    const normB = clean(titleB);
    
    if (normA === normB) return true;
    
    const getWords = (s) => {
        const stops = new Set(['and', 'or', 'of', 'in', 'to', 'for', 'the', 'a', 'an']);
        return s.split(' ').filter(w => w.length > 0 && !stops.has(w));
    };
    
    const wordsA = getWords(normA);
    const wordsB = getWords(normB);
    
    if (wordsA.length === 0 || wordsB.length === 0) return false;
    
    const setA = new Set(wordsA);
    const setB = new Set(wordsB);
    
    if (setA.size === setB.size) {
        let allMatch = true;
        for (let w of setA) {
            if (!setB.has(w)) {
                allMatch = false;
                break;
            }
        }
        if (allMatch) return true;
    }
    return false;
}

window.renderStats = function (personFilter = 'ALL', highLowMediaFilter = 'ALL', avgPersonFilter = 'ALL', avgMediaFilter = 'ALL', dictatorMediaFilter = 'ALL', histPersonFilter = null, histMediaFilter = null, highLowYearFilter = 'ALL', histYearFilter = 'ALL', dictatorYearFilter = 'ALL', genderPersonFilter = 'ALL', highLowMultiFilter = false, metaMediaFilter = 'ALL', metaYearFilter = 'ALL') {
    const ratings = getAllRatings();

    if (histPersonFilter) window.histogramPersonFilter = histPersonFilter;
    if (histMediaFilter) window.histogramMediaFilter = histMediaFilter;
    if (histYearFilter) window.histogramYearFilter = histYearFilter;

    // Filters for High/Low
    let top5Highest = [];
    let top5Lowest = [];

    if (highLowMultiFilter) {
        // Group by item first (across the filtered year and media type raw ratings)
        let rawFiltered = ratings;
        if (highLowMediaFilter !== 'ALL') {
            rawFiltered = rawFiltered.filter(r => r.type === highLowMediaFilter);
        }
        if (highLowYearFilter !== 'ALL') {
            rawFiltered = rawFiltered.filter(r => r.year === highLowYearFilter);
        }

        const grouped = [];
        rawFiltered.forEach(r => {
            let match = grouped.find(g => g.type === r.type && isSimilarTitle(g.title, r.title));
            if (!match) {
                match = {
                    title: r.title,
                    type: r.type,
                    ratingsList: [],
                    users: new Set(),
                    months: new Set()
                };
                grouped.push(match);
            }
            match.ratingsList.push(r.rating);
            match.users.add(r.user);
            match.months.add(r.monthName);
        });

        let aggregatedItems = grouped
            .map(item => {
                const sum = item.ratingsList.reduce((a, b) => a + b, 0);
                const avg = parseFloat((sum / item.ratingsList.length).toFixed(2));
                return {
                    title: item.title,
                    type: item.type,
                    rating: avg,
                    users: Array.from(item.users),
                    months: Array.from(item.months),
                    reviewCount: item.ratingsList.length
                };
            })
            .filter(item => item.reviewCount >= 2);

        if (personFilter !== 'ALL') {
            aggregatedItems = aggregatedItems.filter(item => item.users.includes(personFilter));
        }

        const sortedDesc = [...aggregatedItems].sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
        const sortedAsc = [...aggregatedItems].sort((a, b) => a.rating - b.rating || b.reviewCount - a.reviewCount);
        top5Highest = sortedDesc.slice(0, 5);
        top5Lowest = sortedAsc.slice(0, 5);
    } else {
        let highLowRatings = ratings;
        if (personFilter !== 'ALL') {
            highLowRatings = highLowRatings.filter(r => r.user === personFilter);
        }
        if (highLowMediaFilter !== 'ALL') {
            highLowRatings = highLowRatings.filter(r => r.type === highLowMediaFilter);
        }
        if (highLowYearFilter !== 'ALL') {
            highLowRatings = highLowRatings.filter(r => r.year === highLowYearFilter);
        }

        const sortedDesc = [...highLowRatings].sort((a, b) => b.rating - a.rating);
        const sortedAsc = [...highLowRatings].sort((a, b) => a.rating - b.rating);
        top5Highest = sortedDesc.slice(0, 5);
        top5Lowest = sortedAsc.slice(0, 5);
    }

    // Filter for Averages
    let avgRatings = ratings;
    if (avgPersonFilter !== 'ALL') {
        avgRatings = avgRatings.filter(r => r.user === avgPersonFilter);
    }
    if (avgMediaFilter !== 'ALL') {
        avgRatings = avgRatings.filter(r => r.type === avgMediaFilter);
    }

    let averageScore = 0;
    if (avgRatings.length > 0) {
        const sum = avgRatings.reduce((acc, curr) => acc + curr.rating, 0);
        averageScore = (sum / avgRatings.length).toFixed(1);
    }

    // Dictator Stats Logic
    let bestDictatorItem = null;
    let worstDictatorItem = null;

    state.months.forEach(month => {
        const monthYear = month.name.split(' ').pop();
        if (dictatorYearFilter !== 'ALL' && monthYear !== dictatorYearFilter) return;

        if (month.mode === 'dictator' && month.dictator) {
            MEDIA_TYPES.forEach(type => {
                if (dictatorMediaFilter !== 'ALL' && type !== dictatorMediaFilter) return;

                let itemTotal = 0;
                let itemCount = 0;
                USERS.forEach(user => {
                    const entry = month.entries[user][type];
                    if (entry && entry.rating) {
                        itemTotal += parseFloat(entry.rating);
                        itemCount++;
                    }
                });

                if (itemCount > 0) {
                    const avgScore = itemTotal / itemCount;
                    const itemName = month.globalPicks[type] || 'Unknown Item';

                    if (!bestDictatorItem || avgScore > bestDictatorItem.score) {
                        bestDictatorItem = { dictator: month.dictator, itemName, score: avgScore, type };
                    }
                    if (!worstDictatorItem || avgScore < worstDictatorItem.score) {
                        worstDictatorItem = { dictator: month.dictator, itemName, score: avgScore, type };
                    }
                }
            });
        }
    });

    // Build the user options
    const userOptions = USERS.map(u => `<option value="${u}">${u}</option>`).join('');

    const selPerson = p => p === personFilter ? 'selected' : '';
    const selHighLowMedia = m => m === highLowMediaFilter ? 'selected' : '';
    const selHighLowYear = y => y === highLowYearFilter ? 'selected' : '';
    const selAvgPerson = p => p === avgPersonFilter ? 'selected' : '';
    const selAvgMedia = m => m === avgMediaFilter ? 'selected' : '';
    const selDictatorMedia = m => m === dictatorMediaFilter ? 'selected' : '';
    const selDictatorYear = y => y === dictatorYearFilter ? 'selected' : '';

    const wrappedYears = getAvailableWrappedYears();
    const defaultWrappedYear = wrappedYears[0] || String(new Date().getFullYear());
    const defaultWrappedUser = (currentUser && USERS.includes(currentUser)) ? currentUser : USERS[0];

    const html = `
        <div class="month-header">
            <div class="month-title">
                <h2>1x1x1Club Statistics</h2>
                <div class="month-meta">Aggregated data across all tracked months</div>
            </div>
        </div>

        <div class="user-grid">
            <!-- Year Wrapped Replay Banner -->
            <div class="wrapped-stats-banner">
                <div class="wrapped-stats-banner-text">
                    <div class="wrapped-stats-banner-eyebrow">✨ 1x1x1 Club Exclusive</div>
                    <h3 class="wrapped-stats-banner-title">Your Year Wrapped Is Ready</h3>
                    <div class="wrapped-stats-banner-sub">Swipe through your highest highs, lowest regrets, taste twin, and club critic persona.</div>
                </div>
                <div class="wrapped-stats-banner-controls">
                    <select id="wrapped-stats-year" aria-label="Year Wrapped year">
                        ${wrappedYears.map(y => `<option value="${y}" ${y === defaultWrappedYear ? 'selected' : ''}>${y}</option>`).join('')}
                    </select>
                    <select id="wrapped-stats-user" aria-label="Year Wrapped member">
                        ${USERS.map(u => `<option value="${u}" ${u === defaultWrappedUser ? 'selected' : ''}>${u}</option>`).join('')}
                    </select>
                    <button type="button" class="wrapped-launch-btn" onclick="launchWrappedFromStats()">🎉 Open Wrapped</button>
                </div>
            </div>

            <!-- Top 5 Highest & Lowest Rated Combo -->
            <div class="user-card" style="grid-column: 1 / -1;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap: wrap; gap: 1rem; margin-bottom: 1rem;">
                    <h3 style="margin:0;">Highest & Lowest Rated</h3>
                    <div style="display:flex; gap:1rem; flex-wrap: wrap; align-items: center;">
                        <select id="stat-highlow-year" onchange="updateStats()">
                            <option value="ALL" ${selHighLowYear('ALL')}>All Years</option>
                            <option value="2025" ${selHighLowYear('2025')}>2025</option>
                            <option value="2026" ${selHighLowYear('2026')}>2026</option>
                        </select>
                        <select id="stat-highlow-person" onchange="updateStats()">
                            <option value="ALL" ${selPerson('ALL')}>All Members</option>
                            ${userOptions.replace(/value="([^"]+)"/g, (match, p1) => match + (p1 === personFilter ? ' selected' : ''))}
                        </select>
                        <select id="stat-highlow-media" onchange="updateStats()">
                            <option value="ALL" ${selHighLowMedia('ALL')}>All Media Types</option>
                            <option value="game" ${selHighLowMedia('game')}>Games</option>
                            <option value="movie" ${selHighLowMedia('movie')}>Movies</option>
                            <option value="book" ${selHighLowMedia('book')}>Books</option>
                        </select>
                        <label style="display:flex; align-items:center; gap:0.4rem; font-size:0.85rem; color:var(--text-secondary); cursor:pointer; user-select:none; margin:0;">
                            <input type="checkbox" id="stat-highlow-multi" onchange="updateStats()" ${highLowMultiFilter ? 'checked' : ''} style="width:auto; margin:0;" />
                            Multiple Reviews Only
                        </label>
                    </div>
                </div>
                
                <div style="display:flex; gap: 2rem; flex-wrap: wrap;">
                    <div style="flex:1; min-width: 280px;">
                        <h4 style="color:var(--text-secondary); margin-bottom:0.8rem; border-bottom: 1px solid var(--glass-border); padding-bottom: 0.5rem;">Top 5 Highest</h4>
                        ${top5Highest.length > 0 ? top5Highest.map((item, idx) => {
                            const subText = highLowMultiFilter 
                                ? `${item.type.toUpperCase()} • ${item.reviewCount} reviews (${item.users.join(', ')})`
                                : `${item.type.toUpperCase()} • ${item.user} • ${item.monthName}`;
                            return `
                            <div class="media-item" style="padding: 0.8rem; margin-bottom: 0.5rem;">
                                <div style="display:flex; justify-content:space-between; align-items:center;">
                                    <div>
                                        <span style="color:var(--text-secondary); font-size:0.8rem; font-weight:bold;">#${idx + 1}</span>
                                        <strong>${item.title}</strong>
                                        <div style="font-size:0.8rem; color:var(--text-secondary); margin-top:0.2rem;">${subText}</div>
                                    </div>
                                    <div style="color: ${getRatingColor(item.rating)}; font-weight: 800; font-size: 1.2rem;">${item.rating}</div>
                                </div>
                            </div>
                            `;
                        }).join('') : '<p>No data available yet.</p>'}
                    </div>
                    
                    <div style="flex:1; min-width: 280px;">
                        <h4 style="color:var(--text-secondary); margin-bottom:0.8rem; border-bottom: 1px solid var(--glass-border); padding-bottom: 0.5rem;">Top 5 Lowest</h4>
                        ${top5Lowest.length > 0 ? top5Lowest.map((item, idx) => {
                            const subText = highLowMultiFilter 
                                ? `${item.type.toUpperCase()} • ${item.reviewCount} reviews (${item.users.join(', ')})`
                                : `${item.type.toUpperCase()} • ${item.user} • ${item.monthName}`;
                            return `
                            <div class="media-item" style="padding: 0.8rem; margin-bottom: 0.5rem;">
                                <div style="display:flex; justify-content:space-between; align-items:center;">
                                    <div>
                                        <span style="color:var(--text-secondary); font-size:0.8rem; font-weight:bold;">#${idx + 1}</span>
                                        <strong>${item.title}</strong>
                                        <div style="font-size:0.8rem; color:var(--text-secondary); margin-top:0.2rem;">${subText}</div>
                                    </div>
                                    <div style="color: ${getRatingColor(item.rating)}; font-weight: 800; font-size: 1.2rem;">${item.rating}</div>
                                </div>
                            </div>
                            `;
                        }).join('') : '<p>No data available yet.</p>'}
                    </div>
                </div>
            </div>

            <!-- Average Scores (Centered) -->
            <div class="user-card" style="grid-column: 1 / -1; max-width: 600px; margin: 0 auto; width: 100%;">
                <h3 style="text-align:center;">Average Score</h3>
                <div style="display: flex; gap: 1rem; margin-bottom: 1rem;">
                    <div style="flex:1;">
                        <label style="font-size:0.8rem; color:var(--text-secondary);">Person</label>
                        <select id="stat-avg-person" onchange="updateStats()">
                            <option value="ALL" ${selAvgPerson('ALL')}>All Members</option>
                            ${userOptions.replace(/value="([^"]+)"/g, (match, p1) => match + (p1 === avgPersonFilter ? ' selected' : ''))}
                        </select>
                    </div>
                    <div style="flex:1;">
                        <label style="font-size:0.8rem; color:var(--text-secondary);">Media Type</label>
                        <select id="stat-avg-media" onchange="updateStats()">
                            <option value="ALL" ${selAvgMedia('ALL')}>All Media</option>
                            <option value="game" ${selAvgMedia('game')}>Games</option>
                            <option value="movie" ${selAvgMedia('movie')}>Movies</option>
                            <option value="book" ${selAvgMedia('book')}>Books</option>
                        </select>
                    </div>
                </div>
                
                <div style="text-align: center; color: ${getRatingColor(averageScore)}; font-weight: 900; font-size: 4rem; line-height: 1; margin: 1.5rem 0; text-shadow: 0 4px 12px rgba(0,0,0,0.3);">
                    ${averageScore > 0 ? averageScore : '-'}
                </div>
                <div style="text-align:center; font-size: 0.9rem; color: var(--text-secondary);">
                    Based on ${avgRatings.length} ratings
                </div>
            </div>

            <!-- Chart.js Line Chart -->
            <div class="user-card" style="grid-column: 1 / -1; margin-top: 2rem;">
                <h3 style="text-align:center; margin-bottom: 1rem;">Average Rating Trends Over Time</h3>
                <div style="position: relative; height: 300px; width: 100%;">
                    <canvas id="ratingChart"></canvas>
                </div>
            </div>

            <!-- Histogram Chart -->
            <div class="user-card" style="grid-column: 1 / -1; margin-top: 2rem;">
                <h3 style="text-align:center; margin-bottom: 1rem;">Score Frequency Histogram</h3>
                <div style="display: flex; gap: 1rem; margin-bottom: 1rem; justify-content: center;">
                    <div>
                        <label style="font-size:0.8rem; color:var(--text-secondary);">Person</label>
                        <select id="stat-hist-person" onchange="updateStats()">
                            <option value="ALL">All Members</option>
                            ${userOptions}
                        </select>
                    </div>
                    <div>
                        <label style="font-size:0.8rem; color:var(--text-secondary);">Media</label>
                        <select id="stat-hist-media" onchange="updateStats()">
                            <option value="ALL">All Media</option>
                            <option value="game">Games</option>
                            <option value="movie">Movies</option>
                            <option value="book">Books</option>
                        </select>
                    </div>
                </div>
                <div style="position: relative; height: 300px; width: 100%;">
                    <canvas id="histogramChart"></canvas>
                </div>
            </div>
            
            <!-- Dictator Performance -->
            <div class="user-card" style="grid-column: 1 / -1; margin-top: 2rem;">
                <h2 style="text-align:center; margin-bottom: 1rem;">Dictator Performance</h2>
                 <div style="text-align: center; margin-bottom: 2rem; display: flex; justify-content: center; gap: 1rem; flex-wrap: wrap;">
                     <div>
                         <label style="font-size:0.8rem; color:var(--text-secondary); display:block;">Year</label>
                         <select id="stat-dictator-year" onchange="updateStats()">
                             <option value="ALL" ${selDictatorYear('ALL')}>All Years</option>
                             <option value="2025" ${selDictatorYear('2025')}>2025</option>
                             <option value="2026" ${selDictatorYear('2026')}>2026</option>
                         </select>
                     </div>
                     <div>
                         <label style="font-size:0.8rem; color:var(--text-secondary); display:block;">Media Type</label>
                         <select id="stat-dictator-media" onchange="updateStats()">
                             <option value="ALL" ${selDictatorMedia('ALL')}>All Media</option>
                             <option value="game" ${selDictatorMedia('game')}>Games</option>
                             <option value="movie" ${selDictatorMedia('movie')}>Movies</option>
                             <option value="book" ${selDictatorMedia('book')}>Books</option>
                         </select>
                     </div>
                 </div>
                <div style="display: flex; justify-content: center; gap: 4rem; flex-wrap: wrap;">
                    
                    <!-- Benevolent Dictator -->
                    <div style="display:flex; flex-direction:column; align-items:center; text-align:center; max-width: 250px;">
                        <img src="https://upload.wikimedia.org/wikipedia/commons/e/eb/Lee_Kuan_Yew_1965_Standard_Restoration.jpg" style="width:120px; height:120px; border-radius:50%; object-fit:cover; margin-bottom:1rem; border: 3px solid #4CAF50;">
                        <h3 style="color:#4CAF50; margin:0;">Benevolent Dictator</h3>
                        <p style="color:var(--text-secondary); font-size:0.9rem; margin-top:0.3rem;">Highest rated global pick</p>
                        ${bestDictatorItem ? `
                            <div style="font-size:1.5rem; font-weight:bold; margin-top:1rem;">${bestDictatorItem.dictator}</div>
                            <div style="font-size:1.1rem; color:var(--text-primary); margin-top:0.5rem; font-weight: 600;">${bestDictatorItem.itemName}</div>
                            <div style="color:var(--text-secondary); margin-top:0.2rem;">${bestDictatorItem.score.toFixed(1)}/10 avg score</div>
                        ` : `<div style="margin-top:1rem; color:var(--text-secondary);">No data yet</div>`}
                    </div>

                    <!-- Evil Dictator -->
                    <div style="display:flex; flex-direction:column; align-items:center; text-align:center; max-width: 250px;">
                        <img src="https://upload.wikimedia.org/wikipedia/commons/2/21/Muammar_al-Gaddafi_at_the_AU_summit.jpg" style="width:120px; height:120px; border-radius:50%; object-fit:cover; margin-bottom:1rem; border: 3px solid #F44336;">
                        <h3 style="color:#F44336; margin:0;">Evil Dictator</h3>
                        <p style="color:var(--text-secondary); font-size:0.9rem; margin-top:0.3rem;">Lowest rated global pick</p>
                        ${worstDictatorItem ? `
                            <div style="font-size:1.5rem; font-weight:bold; margin-top:1rem;">${worstDictatorItem.dictator}</div>
                            <div style="font-size:1.1rem; color:var(--text-primary); margin-top:0.5rem; font-weight: 600;">${worstDictatorItem.itemName}</div>
                            <div style="color:var(--text-secondary); margin-top:0.2rem;">${worstDictatorItem.score.toFixed(1)}/10 avg score</div>
                        ` : `<div style="margin-top:1rem; color:var(--text-secondary);">No data yet</div>`}
                    </div>

                </div>
            </div>

            <!-- Books by Author Gender -->
            <div class="user-card" style="grid-column: 1 / -1; margin-top: 2rem;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem; margin-bottom:1.2rem;">
                    <h3 style="margin:0;">📚 Books by Author Gender</h3>
                    <div style="display:flex; gap:0.5rem; align-items:center;">
                        <label style="font-size:0.8rem; color:var(--text-secondary);">Person</label>
                        <select id="stat-gender-person" onchange="updateStats()">
                            <option value="ALL" ${genderPersonFilter === 'ALL' ? 'selected' : ''}>All Members</option>
                            ${USERS.map(u => `<option value="${u}" ${genderPersonFilter === u ? 'selected' : ''}>${u}</option>`).join('')}
                        </select>
                    </div>
                </div>
                ${(() => {
                    let bookRatings = ratings.filter(r => r.type === 'book');
                    if (genderPersonFilter !== 'ALL') bookRatings = bookRatings.filter(r => r.user === genderPersonFilter);

                    const femaleRatings = bookRatings.filter(r => r.authorGender === 'F');
                    const maleRatings = bookRatings.filter(r => r.authorGender === 'M');
                    const femaleCount = femaleRatings.length;
                    const maleCount = maleRatings.length;
                    const unknownCount = bookRatings.filter(r => !r.authorGender).length;
                    const total = femaleCount + maleCount + unknownCount;

                    if (total === 0) return '<p style="color:var(--text-secondary);">No book data available yet.</p>';

                    const femalePct = Math.round((femaleCount / total) * 100);
                    const malePct = Math.round((maleCount / total) * 100);
                    const unknownPct = 100 - femalePct - malePct;

                    const femaleAvg = femaleCount > 0 ? (femaleRatings.reduce((s, r) => s + r.rating, 0) / femaleCount).toFixed(1) : null;
                    const maleAvg = maleCount > 0 ? (maleRatings.reduce((s, r) => s + r.rating, 0) / maleCount).toFixed(1) : null;

                    let gradientStops = '';
                    let cursor = 0;
                    if (femaleCount > 0) { gradientStops += `#f472b6 ${cursor}% ${cursor + femalePct}%, `; cursor += femalePct; }
                    if (maleCount > 0) { gradientStops += `#60a5fa ${cursor}% ${cursor + malePct}%, `; cursor += malePct; }
                    if (unknownPct > 0) { gradientStops += `rgba(255,255,255,0.12) ${cursor}% 100%`; }
                    else { gradientStops = gradientStops.slice(0, -2); }

                    const femaleBooks = [...new Set(femaleRatings.map(r => r.title))];
                    const maleBooks = [...new Set(maleRatings.map(r => r.title))];

                    return `
                        <div style="display:flex; gap:2.5rem; align-items:center; flex-wrap:wrap;">
                            <div style="position:relative; width:160px; height:160px; flex:0 0 auto;">
                                <div style="width:160px; height:160px; border-radius:50%; background:conic-gradient(${gradientStops}); box-shadow:0 0 24px rgba(0,0,0,0.4);"></div>
                                <div style="position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); width:80px; height:80px; border-radius:50%; background:var(--card-bg,#0d1117); display:flex; flex-direction:column; align-items:center; justify-content:center;">
                                    <div style="font-size:1.4rem; font-weight:800;">${total}</div>
                                    <div style="font-size:0.6rem; color:var(--text-secondary);">books</div>
                                </div>
                            </div>
                            <div style="flex:1; min-width:220px; display:flex; flex-direction:column; gap:1rem;">
                                <div>
                                    <div style="display:flex; align-items:center; gap:0.5rem; margin-bottom:0.3rem;">
                                        <div style="width:12px;height:12px;border-radius:3px;background:#f472b6;"></div>
                                        <span style="font-weight:700; color:#f472b6;">Female Authors</span>
                                        <span style="margin-left:auto; font-weight:700; font-size:1.1rem;">${femaleCount} <span style="font-size:0.8rem; color:var(--text-secondary); font-weight:400;">(${femalePct}%)</span></span>
                                        ${femaleAvg ? `<span style="background:rgba(244,114,182,0.15); color:#f472b6; border-radius:6px; padding:0.1rem 0.5rem; font-size:0.85rem; font-weight:600;">avg ${femaleAvg}</span>` : ''}
                                    </div>
                                    ${femaleBooks.length > 0 ? `<div style="font-size:0.75rem; color:var(--text-secondary); padding-left:20px;">${femaleBooks.join(' · ')}</div>` : ''}
                                </div>
                                <div>
                                    <div style="display:flex; align-items:center; gap:0.5rem; margin-bottom:0.3rem;">
                                        <div style="width:12px;height:12px;border-radius:3px;background:#60a5fa;"></div>
                                        <span style="font-weight:700; color:#60a5fa;">Male Authors</span>
                                        <span style="margin-left:auto; font-weight:700; font-size:1.1rem;">${maleCount} <span style="font-size:0.8rem; color:var(--text-secondary); font-weight:400;">(${malePct}%)</span></span>
                                        ${maleAvg ? `<span style="background:rgba(96,165,250,0.15); color:#60a5fa; border-radius:6px; padding:0.1rem 0.5rem; font-size:0.85rem; font-weight:600;">avg ${maleAvg}</span>` : ''}
                                    </div>
                                    ${maleBooks.length > 0 ? `<div style="font-size:0.75rem; color:var(--text-secondary); padding-left:20px;">${maleBooks.slice(0,10).join(' · ')}${maleBooks.length > 10 ? ` +${maleBooks.length-10} more` : ''}</div>` : ''}
                                </div>
                            </div>
                        </div>
                    `;
                })()}
            </div>

            <!-- Metacritic & Goodreads Alignment & Outlier Stats -->
            <div class="user-card" style="grid-column: 1 / -1; margin-top: 2rem;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem; margin-bottom:1.2rem;">
                    <div>
                        <h3 style="margin:0;">🎯 Metacritic & Goodreads Alignment</h3>
                        <div style="font-size:0.8rem; color:var(--text-secondary); margin-top:0.2rem;">How each member's ratings compare to Metacritic (Games/Movies) & Goodreads (Books) (Match = within ±9 pts of score × 10)</div>
                    </div>
                    <div style="display:flex; gap:0.8rem; align-items:center; flex-wrap:wrap;">
                        <div>
                            <label style="font-size:0.75rem; color:var(--text-secondary); display:block;">Year</label>
                            <select id="stat-meta-year" onchange="updateStats()">
                                <option value="ALL" ${metaYearFilter === 'ALL' ? 'selected' : ''}>All Years</option>
                                <option value="2025" ${metaYearFilter === '2025' ? 'selected' : ''}>2025</option>
                                <option value="2026" ${metaYearFilter === '2026' ? 'selected' : ''}>2026</option>
                            </select>
                        </div>
                        <div>
                            <label style="font-size:0.75rem; color:var(--text-secondary); display:block;">Media Type</label>
                            <select id="stat-meta-media" onchange="updateStats()">
                                <option value="ALL" ${metaMediaFilter === 'ALL' ? 'selected' : ''}>All Media</option>
                                <option value="game" ${metaMediaFilter === 'game' ? 'selected' : ''}>Games Only</option>
                                <option value="movie" ${metaMediaFilter === 'movie' ? 'selected' : ''}>Movies Only</option>
                                <option value="book" ${metaMediaFilter === 'book' ? 'selected' : ''}>Books Only</option>
                            </select>
                        </div>
                    </div>
                </div>
                ${(() => {
                    let metaRatings = ratings.filter(r => r.metacritic !== null && r.metacritic !== undefined);
                    if (metaMediaFilter !== 'ALL') metaRatings = metaRatings.filter(r => r.type === metaMediaFilter);
                    if (metaYearFilter !== 'ALL') metaRatings = metaRatings.filter(r => r.year === metaYearFilter);

                    if (metaRatings.length === 0) {
                        return '<p style="color:var(--text-secondary);">No reference comparison data available for this filter.</p>';
                    }

                    const userCardsHtml = USERS.map(u => {
                        const uRatings = metaRatings.filter(r => r.user === u);
                        if (uRatings.length === 0) {
                            return `
                                <div class="meta-stat-user-card">
                                    <div style="display:flex; align-items:center; gap:0.6rem; margin-bottom:0.8rem;">
                                        <div class="avatar" style="width:32px; height:32px; font-size:0.9rem; background:${USER_COLORS[u] || 'var(--accent)'};">${u[0]}</div>
                                        <div style="font-weight:700; font-size:1.1rem;">${u}</div>
                                    </div>
                                    <div style="color:var(--text-secondary); font-size:0.85rem;">No rated items with Metacritic scores yet.</div>
                                </div>
                            `;
                        }

                        let matches = 0;
                        let outliers = 0;
                        let totalSignedDiff = 0;
                        let biggestOutlier = null;

                        uRatings.forEach(r => {
                            const ev = evaluateMetacriticMatch(r.rating, r.metacritic);
                            if (!ev) return;
                            if (ev.isMatch) matches++;
                            else outliers++;
                            totalSignedDiff += ev.diff;
                            if (!biggestOutlier || ev.absDiff > biggestOutlier.absDiff) {
                                biggestOutlier = { ...r, ...ev };
                            }
                        });

                        const total = uRatings.length;
                        const matchPct = Math.round((matches / total) * 100);
                        const avgDiff = totalSignedDiff / total;
                        const avgDiffFormatted = `${avgDiff >= 0 ? '+' : ''}${avgDiff.toFixed(1)}`;
                        const biasLabel = Math.abs(avgDiff) <= 2 ? ' Balanced Critic' : (avgDiff > 0 ? ' Generous (+ vs Meta)' : ' Harsh (- vs Meta)');
                        const biasColor = Math.abs(avgDiff) <= 2 ? '#4ecdc4' : (avgDiff > 0 ? '#4caf50' : '#ff6b6b');

                        return `
                            <div class="meta-stat-user-card">
                                <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:0.8rem;">
                                    <div style="display:flex; align-items:center; gap:0.6rem;">
                                        <div class="avatar" style="width:32px; height:32px; font-size:0.9rem; background:${USER_COLORS[u] || 'var(--accent)'};">${u[0]}</div>
                                        <div>
                                            <div style="font-weight:700; font-size:1.05rem;">${u}</div>
                                            <div style="font-size:0.72rem; color:${biasColor}; font-weight:600;">${biasLabel}</div>
                                        </div>
                                    </div>
                                    <div style="text-align:right;">
                                        <div style="font-size:1.3rem; font-weight:800; color:#66cc33;">${matchPct}%</div>
                                        <div style="font-size:0.7rem; color:var(--text-secondary);">Match Rate</div>
                                    </div>
                                </div>

                                <div style="width:100%; height:8px; background:rgba(255,152,0,0.25); border-radius:4px; overflow:hidden; margin-bottom:0.8rem;">
                                    <div style="width:${matchPct}%; height:100%; background:#66cc33; border-radius:4px;"></div>
                                </div>

                                <div style="display:flex; justify-content:space-between; font-size:0.8rem; color:var(--text-secondary); margin-bottom:0.8rem;">
                                    <span><strong style="color:#66cc33;">${matches}</strong> Matches</span>
                                    <span><strong style="color:#ff9800;">${outliers}</strong> Outliers</span>
                                    <span>Avg Diff: <strong style="color:${biasColor};">${avgDiffFormatted}</strong></span>
                                </div>

                                ${biggestOutlier ? `
                                    <div style="background:var(--media-item-bg); padding:0.6rem 0.75rem; border-radius:8px; border-left:3px solid ${biggestOutlier.isMatch ? '#66cc33' : '#ff9800'}; font-size:0.8rem;">
                                        <div style="color:var(--text-secondary); font-size:0.7rem; text-transform:uppercase; font-weight:700; margin-bottom:0.2rem;">Biggest Outlier</div>
                                        <div style="font-weight:600; color:var(--text-primary); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${biggestOutlier.title}">${biggestOutlier.title}</div>
                                        <div style="display:flex; justify-content:space-between; margin-top:0.25rem; font-size:0.78rem;">
                                            <span>Rated: <strong style="color:${getRatingColor(biggestOutlier.rating)};">${biggestOutlier.rating}/10</strong> (${biggestOutlier.rating * 10})</span>
                                            <span>${biggestOutlier.type === 'book' ? 'GR' : 'Meta'}: <strong style="color:${getMetacriticColor(biggestOutlier.metacritic)};">${biggestOutlier.metacritic}</strong> (${biggestOutlier.diff > 0 ? '+' : ''}${Math.round(biggestOutlier.diff)})</span>
                                        </div>
                                    </div>
                                ` : ''}
                            </div>
                        `;
                    }).join('');

                    return `<div class="meta-stats-grid">${userCardsHtml}</div>`;
                })()}
            </div>

        </div>
    `;

    mainContent.innerHTML = html;

    // Initialize Chart.js
    setTimeout(() => {
        const ctx = document.getElementById('ratingChart');
        if (ctx && window.Chart) {
            // Sort state.months by sortKey chronologically
            const chronologicalMonths = [...state.months].sort((a, b) => (a.sortKey || 0) - (b.sortKey || 0));
            const labels = chronologicalMonths.map(m => m.name);

            // Chart Colors matching the users
            const chartColors = USER_COLORS;

            const datasets = USERS.map(user => {
                const dataPoints = chronologicalMonths.map(month => {
                    let totalRating = 0;
                    let count = 0;

                    MEDIA_TYPES.forEach(type => {
                        const entry = month.entries[user]?.[type];
                        if (entry && entry.rating) {
                            totalRating += parseFloat(entry.rating);
                            count++;
                        }
                    });

                    return count > 0 ? (totalRating / count).toFixed(1) : null;
                });

                return {
                    label: user,
                    data: dataPoints,
                    borderColor: chartColors[user] || '#ffffff',
                    backgroundColor: chartColors[user] || '#ffffff',
                    tension: 0.3,
                    spanGaps: true
                };
            });

            // Destroy previous chart instance if it exists to prevent overlap
            if (window.myRatingChart) {
                window.myRatingChart.destroy();
            }

            window.myRatingChart = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: labels,
                    datasets: datasets
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { labels: { color: '#e6edf3' } }
                    },
                    scales: {
                        y: {
                            beginAtZero: true,
                            max: 10,
                            ticks: { color: '#8b949e' },
                            grid: { color: 'rgba(255,255,255,0.05)' }
                        },
                        x: {
                            ticks: { color: '#8b949e' },
                            grid: { color: 'rgba(255,255,255,0.05)' }
                        }
                    }
                },
                plugins: [{
                    id: 'dictatorLines',
                    beforeDraw(chart, args, options) {
                        const { ctx, chartArea: { top, bottom }, scales: { x } } = chart;
                        chart.data.labels.forEach((label, index) => {
                            const monthInfo = chronologicalMonths[index];
                            if (monthInfo && monthInfo.mode === 'dictator' && monthInfo.dictator) {
                                const xPos = x.getPixelForTick(index);
                                ctx.save();
                                ctx.beginPath();
                                ctx.strokeStyle = USER_COLORS[monthInfo.dictator] || '#ffffff';
                                ctx.lineWidth = 2;
                                ctx.setLineDash([5, 5]);
                                ctx.moveTo(xPos, top);
                                ctx.lineTo(xPos, bottom);
                                ctx.stroke();
                                ctx.restore();
                            }
                        });
                    }
                }]
            });

            // Render Histogram
            const histCtx = document.getElementById('histogramChart');
            if (histCtx) {
                const histPersonF = document.getElementById('stat-hist-person');
                const histMediaF = document.getElementById('stat-hist-media');
                const histYearF = document.getElementById('stat-hist-year');

                if (histPersonF && window.histogramPersonFilter) {
                    histPersonF.value = window.histogramPersonFilter;
                }
                if (histMediaF && window.histogramMediaFilter) {
                    histMediaF.value = window.histogramMediaFilter;
                }
                if (histYearF && window.histogramYearFilter) {
                    histYearF.value = window.histogramYearFilter;
                }

                const histPerson = histPersonF ? histPersonF.value : 'ALL';
                const histMedia = histMediaF ? histMediaF.value : 'ALL';
                const histYear = histYearF ? histYearF.value : 'ALL';

                window.histogramPersonFilter = histPerson;
                window.histogramMediaFilter = histMedia;
                window.histogramYearFilter = histYear;

                let histRatings = ratings;
                if (histPerson !== 'ALL') histRatings = histRatings.filter(r => r.user === histPerson);
                if (histMedia !== 'ALL') histRatings = histRatings.filter(r => r.type === histMedia);
                if (histYear !== 'ALL') histRatings = histRatings.filter(r => r.year === histYear);

                const scoreCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0 };

                histRatings.forEach(r => {
                    const rounded = Math.round(r.rating);
                    if (rounded >= 1 && rounded <= 10) {
                        scoreCounts[rounded]++;
                    }
                });

                const histData = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(s => scoreCounts[s]);
                const histColors = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(s => getRatingColor(s));

                if (window.myHistogramChart) {
                    window.myHistogramChart.destroy();
                }

                window.myHistogramChart = new Chart(histCtx, {
                    type: 'bar',
                    data: {
                        labels: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
                        datasets: [{
                            label: 'Frequency',
                            data: histData,
                            backgroundColor: histColors,
                            borderColor: histColors,
                            borderWidth: 1
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: { display: false }
                        },
                        scales: {
                            y: {
                                beginAtZero: true,
                                ticks: { color: '#8b949e', stepSize: 1 },
                                grid: { color: 'rgba(255,255,255,0.05)' }
                            },
                            x: {
                                ticks: { color: '#8b949e' },
                                grid: { display: false }
                            }
                        }
                    }
                });
            }
        }
    }, 100);
};

window.updateStats = function () {
    const personF = document.getElementById('stat-highlow-person').value;
    const highLowMediaF = document.getElementById('stat-highlow-media').value;
    const avgPersonF = document.getElementById('stat-avg-person').value;
    const avgMediaF = document.getElementById('stat-avg-media').value;
    const dictatorMediaF = document.getElementById('stat-dictator-media').value;

    const histPersonElem = document.getElementById('stat-hist-person');
    const histMediaElem = document.getElementById('stat-hist-media');
    const histPersonF = histPersonElem ? histPersonElem.value : null;
    const histMediaF = histMediaElem ? histMediaElem.value : null;

    const highLowYearElem = document.getElementById('stat-highlow-year');
    const highLowYearF = highLowYearElem ? highLowYearElem.value : 'ALL';

    const histYearElem = document.getElementById('stat-hist-year');
    const histYearF = histYearElem ? histYearElem.value : 'ALL';

    const dictatorYearElem = document.getElementById('stat-dictator-year');
    const dictatorYearF = dictatorYearElem ? dictatorYearElem.value : 'ALL';

    const genderPersonElem = document.getElementById('stat-gender-person');
    const genderPersonF = genderPersonElem ? genderPersonElem.value : 'ALL';

    const highLowMultiElem = document.getElementById('stat-highlow-multi');
    const highLowMultiF = highLowMultiElem ? highLowMultiElem.checked : false;

    const metaMediaElem = document.getElementById('stat-meta-media');
    const metaMediaF = metaMediaElem ? metaMediaElem.value : 'ALL';

    const metaYearElem = document.getElementById('stat-meta-year');
    const metaYearF = metaYearElem ? metaYearElem.value : 'ALL';

    renderStats(personF, highLowMediaF, avgPersonF, avgMediaF, dictatorMediaF, histPersonF, histMediaF, highLowYearF, histYearF, dictatorYearF, genderPersonF, highLowMultiF, metaMediaF, metaYearF);
};

// --- Authentication ---
const loginOverlay = document.getElementById('login-overlay');
const appContainer = document.querySelector('.app-container');
const headerUsernameLabel = document.getElementById('header-username-label');
const logoutBtn = document.getElementById('logout-btn');

let currentUser = localStorage.getItem('mediaTrackerUser');

window.attemptLogin = function () {
    const userInp = document.getElementById('login-username').value.trim();
    const pwdInp = document.getElementById('login-password').value;

    if (!userInp) {
        alert('Please enter your name.');
        return;
    }

    const formattedUser = userInp.charAt(0).toUpperCase() + userInp.slice(1).toLowerCase();

    if (!USERS.includes(formattedUser)) {
        alert('Invalid user. ');
        return;
    }

    if (!pwdInp) {
        alert('Please enter your password.');
        return;
    }

    const email = formattedUser.toLowerCase() + '@1x1x1club.com';

    auth.signInWithEmailAndPassword(email, pwdInp)
        .then(() => {
            currentUser = formattedUser;
            document.getElementById('login-username').value = '';
            document.getElementById('login-password').value = '';

            localStorage.setItem('mediaTrackerUser', currentUser);
            loginOverlay.style.display = 'none';
            appContainer.style.display = 'block';
            headerUsernameLabel.textContent = `User: ${currentUser}`;
            render();
            maybeTriggerOneTimeWrapped();
        })
        .catch((error) => {
            console.error("Login Error:", error);
            alert('Incorrect password or account not set up in Firebase yet.');
        });
};

logoutBtn.addEventListener('click', () => {
    auth.signOut().then(() => {
        currentUser = null;
        wrappedAutoPopupChecked = false;
        closeYearWrapped();
        localStorage.removeItem('mediaTrackerUser');
        appContainer.style.display = 'none';
        loginOverlay.style.display = 'flex';
    }).catch(error => console.error("Logout Error:", error));
});

if (currentUser) {
    loginOverlay.style.display = 'none';
    appContainer.style.display = 'block';
    headerUsernameLabel.textContent = `User: ${currentUser}`;
}

// Initial load triggered by onAuthStateChanged

// --- Scroll Behavior ---
let lastScrollY = window.scrollY;
window.addEventListener('scroll', () => {
    const header = document.querySelector('.glass-header');
    if (!header) return;

    if (window.scrollY > lastScrollY && window.scrollY > 100) {
        // Scrolling down
        header.classList.add('hidden-scroll');
    } else {
        // Scrolling up
        header.classList.remove('hidden-scroll');
    }
    lastScrollY = window.scrollY;
});

// --- Image Auto-Fetch ---
window.autoFetchImage = async function (user, type, isDictatorMode) {
    let title = '';
    if (isDictatorMode) {
        const month = state.months.find(m => m.id === state.currentMonthId);
        title = month.globalPicks[type];
    } else {
        const titleEl = document.getElementById(`edit-${user}-${type}-title`);
        title = titleEl ? titleEl.value.trim() : '';
    }

    const imageEl = document.getElementById(`edit-${user}-${type}-image`);

    if (!title) {
        alert("Please enter a title first to search for an image.");
        return;
    }

    // For books, optionally append author to narrow the search
    let bookQuery = encodeURIComponent(title);
    if (type === 'book' && !isDictatorMode) {
        const authorEl = document.getElementById(`edit-${user}-book-author`);
        if (authorEl && authorEl.value.trim()) {
            bookQuery += '+' + encodeURIComponent(authorEl.value.trim());
        }
    }

    const originalPlaceholder = imageEl.placeholder;
    imageEl.placeholder = "Searching for images...";

    let imageUrls = [];

    try {
        // --- Primary: Google Custom Image Search ---
        try {
            const q = type === 'book' ? bookQuery : encodeURIComponent(title + ' ' + type + ' cover');
            const googleRes = await fetch(`https://www.googleapis.com/customsearch/v1?key=${GOOGLE_SEARCH_KEY}&cx=${GOOGLE_SEARCH_CX}&searchType=image&q=${q}&num=10`);
            const googleData = await googleRes.json();
            if (googleData.items) {
                googleData.items.forEach(item => {
                    if (item.link) imageUrls.push(item.link);
                });
            }
        } catch (e) { console.warn('Google image search failed, using fallbacks.', e); }

        if (type === 'book') {
            const res = await fetch(`https://openlibrary.org/search.json?q=${bookQuery}&limit=10`);
            const data = await res.json();
            if (data.docs) {
                data.docs.forEach(doc => {
                    if (doc.cover_i && !imageUrls.includes(`https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`)) {
                        imageUrls.push(`https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`);
                    }
                });
            }
        } else if (type === 'movie') {
            const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(title)}&entity=movie&limit=10`);
            const data = await res.json();
            if (data.results) {
                data.results.forEach(r => {
                    if (r.artworkUrl100) {
                        imageUrls.push(r.artworkUrl100.replace('100x100bb', '600x600bb'));
                    }
                });
            }

            // Supplement with Wikipedia
            try {
                const wikiRes = await fetch(`https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(title + ' film')}&gsrlimit=5&prop=pageimages&pithumbsize=500&format=json&origin=*`);
                const wikiData = await wikiRes.json();
                if (wikiData.query && wikiData.query.pages) {
                    Object.values(wikiData.query.pages).forEach(p => {
                        if (p.thumbnail && p.thumbnail.source) imageUrls.push(p.thumbnail.source);
                    });
                }
            } catch (e) { }

        } else if (type === 'game') {
            const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(title)}&entity=software&limit=5`);
            const data = await res.json();
            if (data.results) {
                data.results.forEach(r => {
                    let url = r.artworkUrl512 || r.artworkUrl100;
                    if (url) imageUrls.push(url);
                });
            }

            // Supplement with Wikipedia
            try {
                const wikiRes = await fetch(`https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(title + ' video game')}&gsrlimit=5&prop=pageimages&pithumbsize=500&format=json&origin=*`);
                const wikiData = await wikiRes.json();
                if (wikiData.query && wikiData.query.pages) {
                    Object.values(wikiData.query.pages).forEach(p => {
                        if (p.thumbnail && p.thumbnail.source) imageUrls.push(p.thumbnail.source);
                    });
                }
            } catch (e) { }
        }

        // Remove duplicates
        imageUrls = [...new Set(imageUrls)];

        if (imageUrls.length > 0) {
            showImageSelectModal(imageUrls, imageEl.id);
        } else {
            alert(`Couldn't find automatic images for "${title}". You may need to paste a URL manually.`);
        }
    } catch (e) {
        console.error("Error auto-fetching image:", e);
        alert("There was an error trying to fetch the image. Please try manually.");
    } finally {
        imageEl.placeholder = originalPlaceholder;
    }
};

window.showImageSelectModal = function (urls, targetInputId) {
    const modal = document.getElementById('image-select-modal');
    const grid = document.getElementById('image-select-grid');
    grid.innerHTML = '';

    urls.forEach(url => {
        const img = document.createElement('img');
        img.src = url;
        img.style.cssText = 'width: 100%; height: 180px; object-fit: cover; border-radius: 8px; cursor: pointer; border: 2px solid transparent; transition: border 0.2s ease;';
        img.onmouseover = () => img.style.borderColor = 'var(--accent)';
        img.onmouseout = () => img.style.borderColor = 'transparent';
        img.onclick = () => {
            document.getElementById(targetInputId).value = url;
            modal.classList.add('hidden');
        };
        grid.appendChild(img);
    });

    modal.classList.remove('hidden');
};

window.autoFetchGlobalImage = async function (type) {
    const titleEl = document.getElementById(`global-${type}-title`);
    const title = titleEl ? titleEl.value.trim() : '';

    const imageEl = document.getElementById(`global-${type}-image`);

    if (!title) {
        alert("Please enter a title first to search for an image.");
        return;
    }

    // For global book search, check if author title field has content
    let bookQuery = encodeURIComponent(title);
    if (type === 'book') {
        // Try to grab author from the title element label context
        const authorEl = document.querySelector('#global-book-image');
        // We just use the title itself here since global picks don't have a dedicated author field
    }

    const originalPlaceholder = imageEl.placeholder;
    imageEl.placeholder = "Searching for images...";

    let imageUrls = [];

    try {
        // --- Primary: Google Custom Image Search ---
        try {
            const q = encodeURIComponent(title + ' ' + type + ' cover');
            const googleRes = await fetch(`https://www.googleapis.com/customsearch/v1?key=${GOOGLE_SEARCH_KEY}&cx=${GOOGLE_SEARCH_CX}&searchType=image&q=${q}&num=10`);
            const googleData = await googleRes.json();
            if (googleData.items) {
                googleData.items.forEach(item => {
                    if (item.link) imageUrls.push(item.link);
                });
            }
        } catch (e) { console.warn('Google image search failed, using fallbacks.', e); }

        if (type === 'book') {
            const res = await fetch(`https://openlibrary.org/search.json?q=${encodeURIComponent(title)}&limit=10`);
            const data = await res.json();
            if (data.docs) {
                data.docs.forEach(doc => {
                    if (doc.cover_i && !imageUrls.includes(`https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`)) {
                        imageUrls.push(`https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`);
                    }
                });
            }
        } else if (type === 'movie') {
            const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(title)}&entity=movie&limit=10`);
            const data = await res.json();
            if (data.results) {
                data.results.forEach(r => {
                    if (r.artworkUrl100) {
                        imageUrls.push(r.artworkUrl100.replace('100x100bb', '600x600bb'));
                    }
                });
            }
            try {
                const wikiRes = await fetch(`https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(title + ' film')}&gsrlimit=5&prop=pageimages&pithumbsize=500&format=json&origin=*`);
                const wikiData = await wikiRes.json();
                if (wikiData.query && wikiData.query.pages) {
                    Object.values(wikiData.query.pages).forEach(p => {
                        if (p.thumbnail && p.thumbnail.source) imageUrls.push(p.thumbnail.source);
                    });
                }
            } catch (e) { }
        } else if (type === 'game') {
            const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(title)}&entity=software&limit=5`);
            const data = await res.json();
            if (data.results) {
                data.results.forEach(r => {
                    let url = r.artworkUrl512 || r.artworkUrl100;
                    if (url) imageUrls.push(url);
                });
            }
            try {
                const wikiRes = await fetch(`https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(title + ' video game')}&gsrlimit=5&prop=pageimages&pithumbsize=500&format=json&origin=*`);
                const wikiData = await wikiRes.json();
                if (wikiData.query && wikiData.query.pages) {
                    Object.values(wikiData.query.pages).forEach(p => {
                        if (p.thumbnail && p.thumbnail.source) imageUrls.push(p.thumbnail.source);
                    });
                }
            } catch (e) { }
        }

        imageUrls = [...new Set(imageUrls)];

        if (imageUrls.length > 0) {
            showImageSelectModal(imageUrls, imageEl.id);
        } else {
            alert(`Couldn't find automatic images for "${title}". You may need to paste a URL manually.`);
        }
    } catch (e) {
        console.error("Error auto-fetching image:", e);
        alert("There was an error trying to fetch the image. Please try manually.");
    } finally {
        imageEl.placeholder = originalPlaceholder;
    }
};

// --- Metacritic & Goodreads Auto-Fetch ---
window.fetchMetacriticScoreFromWeb = async function (title, type) {
    if (!title || (type !== 'game' && type !== 'movie' && type !== 'book')) return null;

    // 1. Check local dictionary first
    const key = title.toLowerCase().trim();
    const dict = type === 'book' ? GOODREADS_SCORES : METACRITIC_SCORES;
    if (dict[key] !== undefined) return dict[key];
    for (const [k, score] of Object.entries(dict)) {
        if (isSimilarTitle(k, title)) return score;
    }

    if (type === 'book') {
        // 2a. Query Google Custom Search for Goodreads rating (5-star scale -> 100-point scale via × 20)
        try {
            const q = encodeURIComponent(`"${title}" book site:goodreads.com`);
            const res = await fetch(`https://www.googleapis.com/customsearch/v1?key=${GOOGLE_SEARCH_KEY}&cx=${GOOGLE_SEARCH_CX}&q=${q}&num=5`);
            const data = await res.json();
            if (data.items) {
                for (const item of data.items) {
                    const agg = item.pagemap?.aggregaterating?.[0];
                    if (agg && agg.ratingvalue) {
                        const parsed = parseFloat(agg.ratingvalue);
                        if (!isNaN(parsed) && parsed > 0 && parsed <= 5) {
                            return Math.round(parsed * 20);
                        }
                    }
                    const text = `${item.title || ''} ${item.snippet || ''}`;
                    const grPatterns = [
                        /(\d\.\d{1,2})\s*(?:avg\s*rating|average\s*rating|out\s*of\s*5|\/\s*5|stars|rating)/i,
                        /(?:rating|rated)[:\s]+(\d\.\d{1,2})/i,
                        /★\s*(\d\.\d{1,2})/
                    ];
                    for (const pat of grPatterns) {
                        const m = text.match(pat);
                        if (m && m[1]) {
                            const val = parseFloat(m[1]);
                            if (val >= 1 && val <= 5) return Math.round(val * 20);
                        }
                    }
                }
            }
        } catch (e) {
            console.warn('Google search for Goodreads score failed:', e);
        }

        // 3a. Fallback: OpenLibrary Search API ratings_average (5-star scale -> × 20)
        try {
            const olRes = await fetch(`https://openlibrary.org/search.json?title=${encodeURIComponent(title)}&fields=title,ratings_average&limit=5`);
            const olData = await olRes.json();
            if (olData.docs) {
                for (const doc of olData.docs) {
                    if (doc.ratings_average && doc.ratings_average >= 1 && doc.ratings_average <= 5) {
                        return Math.round(doc.ratings_average * 20);
                    }
                }
            }
        } catch (e) {
            console.warn('OpenLibrary fallback for book score failed:', e);
        }

        return null;
    }

    // 2b. Query Google Custom Search for Metacritic score (Games & Movies)
    try {
        const mediaTerm = type === 'game' ? 'game' : 'movie';
        const q = encodeURIComponent(`"${title}" ${mediaTerm} site:metacritic.com`);
        const res = await fetch(`https://www.googleapis.com/customsearch/v1?key=${GOOGLE_SEARCH_KEY}&cx=${GOOGLE_SEARCH_CX}&q=${q}&num=5`);
        const data = await res.json();
        if (data.items) {
            for (const item of data.items) {
                // Check pagemap metatags or aggregaterating if present
                const agg = item.pagemap?.aggregaterating?.[0];
                if (agg && agg.ratingvalue) {
                    const parsed = parseInt(agg.ratingvalue, 10);
                    if (!isNaN(parsed) && parsed > 0 && parsed <= 100) return parsed;
                }
                const text = `${item.title || ''} ${item.snippet || ''}`;
                const patterns = [
                    /Metascore[:\s]+(\d{2,3})/i,
                    /Metacritic(?:\s+Score)?[:\s]+(\d{2,3})/i,
                    /(\d{2})\s*\/\s*100/,
                    /score\s+of\s+(\d{2})/i
                ];
                for (const pat of patterns) {
                    const m = text.match(pat);
                    if (m && m[1]) {
                        const val = parseInt(m[1], 10);
                        if (val >= 10 && val <= 100) return val;
                    }
                }
            }
        }
    } catch (e) {
        console.warn('Google search for Metacritic score failed:', e);
    }

    // 3b. Fallback: Wikipedia reception section / infobox via MediaWiki API
    try {
        const searchSuffix = type === 'game' ? 'video game' : 'film';
        const wikiSearchRes = await fetch(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(title + ' ' + searchSuffix)}&srlimit=3&format=json&origin=*`);
        const wikiSearchData = await wikiSearchRes.json();
        const pages = wikiSearchData.query?.search || [];
        for (const p of pages) {
            const revRes = await fetch(`https://en.wikipedia.org/w/api.php?action=query&prop=revisions&pageids=${p.pageid}&rvprop=content&rvslots=main&format=json&origin=*`);
            const revData = await revRes.json();
            const pageObj = revData.query?.pages?.[p.pageid];
            const wikitext = pageObj?.revisions?.[0]?.slots?.main?.['*'] || '';
            if (wikitext) {
                const mcPatterns = [
                    /\|\s*MC(?:_[A-Z0-9]+)?\s*=\s*(?:\{\{[^}]*?\|)?\s*(\d{2,3})\s*(?:\/\s*100)?/i,
                    /Metacritic[\s\S]{0,200}?(\d{2,3})\s*(?:\/\s*100|out\s+of\s+100)/i,
                    /Metacritic[\s\S]{0,200}?score\s+of\s+(\d{2,3})\b/i
                ];
                for (const pat of mcPatterns) {
                    const m = wikitext.match(pat);
                    if (m && m[1]) {
                        const val = parseInt(m[1], 10);
                        if (val >= 10 && val <= 100) return val;
                    }
                }
            }
        }
    } catch (e) {
        console.warn('Wikipedia fallback for Metacritic score failed:', e);
    }

    return null;
};

window.autoFetchMetacritic = async function (user, type, isDictatorMode) {
    let title = '';
    if (isDictatorMode) {
        const month = state.months.find(m => m.id === state.currentMonthId);
        title = month?.globalPicks?.[type] || '';
    } else {
        const titleEl = document.getElementById(`edit-${user}-${type}-title`);
        title = titleEl ? titleEl.value.trim() : '';
    }
    const metaEl = document.getElementById(`edit-${user}-${type}-metacritic`);
    if (!metaEl) return;

    const sourceName = type === 'book' ? 'Goodreads' : 'Metacritic';
    if (!title) {
        alert(`Please enter a title first to look up its ${sourceName} score.`);
        return;
    }

    const origPlaceholder = metaEl.placeholder;
    metaEl.placeholder = `Searching ${sourceName}...`;
    try {
        const score = await fetchMetacriticScoreFromWeb(title, type);
        if (score !== null) {
            metaEl.value = score;
        } else {
            alert(`Couldn't automatically find a ${sourceName} score for "${title}". You can enter it manually.`);
        }
    } finally {
        metaEl.placeholder = origPlaceholder;
    }
};

window.autoFetchGlobalMetacritic = async function (type) {
    const titleEl = document.getElementById(`global-${type}-title`);
    const metaEl = document.getElementById(`global-${type}-metacritic`);
    if (!titleEl || !metaEl) return;

    const sourceName = type === 'book' ? 'Goodreads' : 'Metacritic';
    const title = titleEl.value.trim();
    if (!title) {
        alert(`Please enter a title first to look up its ${sourceName} score.`);
        return;
    }

    const origPlaceholder = metaEl.placeholder;
    metaEl.placeholder = `Searching ${sourceName}...`;
    try {
        const score = await fetchMetacriticScoreFromWeb(title, type);
        if (score !== null) {
            metaEl.value = score;
        } else {
            alert(`Couldn't automatically find a ${sourceName} score for "${title}". You can enter it manually.`);
        }
    } finally {
        metaEl.placeholder = origPlaceholder;
    }
};

// ===== BADGE SYSTEM =====

const BOOK_PAGE_COUNTS = {
    'lock in': 336, 'locked in': 336, 'the mercy of gods': 304,
    'empire of the damned': 416, 'the last honest man': 336, 'educated': 352,
    'the way of kings': 1007, 'the way of kings (the stormlight archive)': 1007,
    'fury of the gods': 320, 'left hand of darkness': 296, 'the left hand of darkness': 296,
    'dungeon crawler carl': 464,
    'nexus: a brief history of information networks from the stone age to ai': 448, 'nexus': 448,
    'words of radiance': 1087,
    'the kind worth killing': 352, 'claudius the god': 488,
    'american war': 352, 'with the old blood': 326, 'with the old breed': 326,
    'pillars of the earth': 992, 'the pillars of the earth': 992, 'original sin': 352,
    'the fifth season': 468, 'bad mexicans': 368, 'the sequel': 320,
    'king of ashes': 288, 'frankenstein': 216,
    'the house on the cerulean sea': 400, 'the house in the cerulean sea': 400,
    'oathbringer': 1248, 'oathbringer (stormlight chronicles book 3)': 1248,
    'the world according to garp': 609, 'jurassic park': 400, 'the proud tower': 528,
    'tomorrow, tomorrow, and tomorrow': 480, 'tomorrow and tomorrow and tomorrow': 480,
    'ararat': 304, 'the devils': 528,
    'lies of locke lamora': 752, 'the lies of locke lamora': 752,
    'chip wars': 464, 'the crusades': 784, 'anthropocene reviewed': 288, 'burr': 430,
    'mistborn: the final empire': 672, 'mistborn': 672,
};

const MOVIE_RUNTIMES = {
    'hit man': 115, 'sonic 3': 110, 'wicked': 160, 'dark city': 100,
    'nosferatu': 132, 'captain america: brave new world': 119,
    'ministry of ungentlemanly warfare': 120, 'parasite': 132, 'rashomon': 88,
    'the brutalist': 215, 'sinners': 137, 'no other land': 94,
    'how to train your dragon 2': 102, 'heretic': 110, 'friendship': 97,
    'the wild robot': 102, 'mickey 17': 137, 'fantastic four': 130,
    'phoenician scheme': 100, 'naked gun': 101, 'kpop demon hunters': 100,
    'formula 1': 122, 'alien': 116, 'the lighthouse': 110, '28 years later': 115,
    'one battle after another': 161, 'warfare': 95, 'weapons': 95,
    'como agua para chocolate': 105, 'frankenstein': 135, 'the substance': 140,
    'eddington': 148, 'ballerina': 100,
};

// Genre/category sets for non-exclusive achievement badges
const SCIFI_TITLES = new Set([
    'lock in', 'locked in', 'the mercy of gods', 'dungeon crawler carl',
    'the fifth season', 'words of radiance', 'the way of kings', 'oathbringer',
    'oathbringer (stormlight chronicles book 3)', 'nexus',
    'nexus: a brief history of information networks from the stone age to ai',
    'mickey 17', 'the wild robot',
]);
const FANTASY_TITLES = new Set([
    'the way of kings', 'the way of kings (the stormlight archive)',
    'words of radiance', 'oathbringer', 'oathbringer (stormlight chronicles book 3)',
    'mistborn', 'mistborn: the final empire',
    'the lies of locke lamora', 'lies of locke lamora',
    'the devils', 'empire of the damned', 'fury of the gods',
    'king of ashes', 'the fifth season', 'dungeon crawler carl',
    'the house on the cerulean sea', 'the house in the cerulean sea',
]);
const NONFICTION_TITLES = new Set([
    'educated', 'the last honest man', 'bad mexicans', 'with the old breed', 'with the old blood',
    'the proud tower', 'chip wars', 'the crusades', 'anthropocene reviewed',
    'original sin', 'nexus', 'nexus: a brief history of information networks from the stone age to ai',
    'no other land',
]);
const HORROR_TITLES = new Set([
    'ararat', 'frankenstein', 'heretic', 'nosferatu', 'the substance', 'the lighthouse',
    'the kind worth killing',
]);
const SCIFI_MOVIE_TITLES = new Set([
    'alien', 'mickey 17', 'fantastic four', 'sonic 3', 'the wild robot',
    'kpop demon hunters', 'captain america: brave new world',
]);
const ROMANCE_TITLES = new Set([
    'the house on the cerulean sea', 'the house in the cerulean sea',
    'como agua para chocolate', 'wicked', 'tomorrow and tomorrow and tomorrow',
    'tomorrow, tomorrow, and tomorrow',
]);


function badgeLookupPages(t) { return t ? (BOOK_PAGE_COUNTS[t.toLowerCase().trim()] || null) : null; }
function badgeLookupRuntime(t) { return t ? (MOVIE_RUNTIMES[t.toLowerCase().trim()] || null) : null; }

function badgeGetAllEntries() {
    const entries = [];
    state.months.forEach(month => {
        USERS.forEach(user => {
            MEDIA_TYPES.forEach(type => {
                const entry = month.entries?.[user]?.[type];
                if (!entry) return;
                let title = (month.mode === 'dictator' && month.globalPicks) ? month.globalPicks[type] : entry.title;
                if (!title || !entry.rating) return;
                let author = '', authorGender = '';
                if (type === 'book') {
                    if (month.mode === 'dictator' && month.globalPicks) {
                        author = month.globalPicks.bookAuthor || entry.author || '';
                        authorGender = month.globalPicks.bookAuthorGender || entry.authorGender || '';
                    } else {
                        author = entry.author || '';
                        authorGender = entry.authorGender || '';
                    }
                }
                entries.push({ user, type, title, rating: parseFloat(entry.rating), monthName: month.name, author, authorGender });
            });
        });
    });
    return entries;
}

// Returns { competitiveBadges: [{ ...def, holder, stat }], achievementBadges: [{ ...def, holders: [{ user, stat }] }] }
function computeBadges() {
    const entries = badgeGetAllEntries();
    const books  = entries.filter(e => e.type === 'book');
    const movies = entries.filter(e => e.type === 'movie');
    const games  = entries.filter(e => e.type === 'game');

    const competitive = [];
    const achievements = [];

    // ── COMPETITIVE (one or more holders if tied) ────────────────────────────

    // 1. Longest Book
    {
        let max = 0; books.forEach(e => { const p = badgeLookupPages(e.title); if (p > max) max = p; });
        const winners = max > 0 ? books.filter(e => badgeLookupPages(e.title) === max) : [];
        const uniqueWinners = [...new Set(winners.map(w => w.user))];
        const sample = winners[0];
        competitive.push({ id: 'longestBook', icon: '📚', name: 'War & Peace', desc: 'Read the longest book by page count. Shared if multiple people read the same book.', holders: uniqueWinners, stat: sample ? `"${sample.title}" — ${max.toLocaleString()} pages (${sample.monthName})` : null });
    }

    // 2. Shortest Book
    {
        let min = Infinity; books.forEach(e => { const p = badgeLookupPages(e.title); if (p && p < min) min = p; });
        const winners = min !== Infinity ? books.filter(e => badgeLookupPages(e.title) === min) : [];
        const uniqueWinners = [...new Set(winners.map(w => w.user))];
        const sample = winners[0];
        competitive.push({ id: 'shortestBook', icon: '🐦', name: 'Twitter Thread', desc: 'Read the shortest book by page count. Shared if multiple people read the same book.', holders: uniqueWinners, stat: sample ? `"${sample.title}" — ${min.toLocaleString()} pages (${sample.monthName})` : null });
    }

    // 3. Longest Movie
    {
        let max = 0; movies.forEach(e => { const m = badgeLookupRuntime(e.title); if (m > max) max = m; });
        const winners = max > 0 ? movies.filter(e => badgeLookupRuntime(e.title) === max) : [];
        const uniqueWinners = [...new Set(winners.map(w => w.user))];
        const sample = winners[0];
        competitive.push({ id: 'longestMovie', icon: '🎞️', name: 'Butt Numb-a-Thon', desc: 'Watched the longest movie by runtime. Shared if multiple people watched the same movie.', holders: uniqueWinners, stat: sample ? `"${sample.title}" — ${max} min (${sample.monthName})` : null });
    }

    // 4. Shortest Movie
    {
        let min = Infinity; movies.forEach(e => { const m = badgeLookupRuntime(e.title); if (m && m < min) min = m; });
        const winners = min !== Infinity ? movies.filter(e => badgeLookupRuntime(e.title) === min) : [];
        const uniqueWinners = [...new Set(winners.map(w => w.user))];
        const sample = winners[0];
        competitive.push({ id: 'shortestMovie', icon: '⚡', name: 'TikTok Brain', desc: 'Watched shortest movie by runtime. Shared if multiple people watched the same movie.', holders: uniqueWinners, stat: sample ? `"${sample.title}" — ${min} min (${sample.monthName})` : null });
    }

    // 5. Feminist — highest % female authors
    {
        const byUser = {}; USERS.forEach(u => { byUser[u] = { female: 0, total: 0 }; });
        books.forEach(e => { if (e.authorGender) { byUser[e.user].total++; if (e.authorGender === 'F') byUser[e.user].female++; } });
        let maxPct = -1;
        USERS.forEach(u => { const d = byUser[u]; if (d.total < 2) return; const pct = d.female / d.total; if (pct > maxPct) maxPct = pct; });
        const winners = maxPct >= 0 ? USERS.filter(u => byUser[u].total >= 2 && byUser[u].female / byUser[u].total === maxPct).map(u => ({ user: u, ...byUser[u] })) : [];
        const sample = winners[0];
        competitive.push({ id: 'feminist', icon: '✊', name: 'The Feminist', desc: 'Highest % of books by female authors (min 2 rated books with gender data).', holders: winners.map(w => w.user), stat: sample ? `${sample.female} of ${sample.total} books by female authors (${Math.round(maxPct * 100)}%)` : null });
    }
    // 6. Completionist — highest avg game rating
    {
        const byUser = {}; USERS.forEach(u => { byUser[u] = []; });
        games.forEach(e => byUser[e.user].push(e.rating));
        let maxAvg = -1;
        USERS.forEach(u => { if (byUser[u].length < 3) return; const avg = byUser[u].reduce((a,v) => a+v,0)/byUser[u].length; if (avg > maxAvg) maxAvg = avg; });
        const winners = maxAvg >= 0 ? USERS.filter(u => byUser[u].length >= 3 && byUser[u].reduce((a,v) => a+v,0)/byUser[u].length === maxAvg).map(u => ({ user: u, count: byUser[u].length })) : [];
        competitive.push({ id: 'completionist', icon: '🎮', name: 'The Completionist', desc: 'Highest average game rating (min 3 games).', holders: winners.map(w => w.user), stat: winners.length ? `Avg ${maxAvg.toFixed(2)}/10 across ${winners[0].count} games` : null });
    }
    // 7. Cinematheque — highest avg movie rating
    {
        const byUser = {}; USERS.forEach(u => { byUser[u] = []; });
        movies.forEach(e => byUser[e.user].push(e.rating));
        let maxAvg = -1;
        USERS.forEach(u => { if (byUser[u].length < 3) return; const avg = byUser[u].reduce((a,v) => a+v,0)/byUser[u].length; if (avg > maxAvg) maxAvg = avg; });
        const winners = maxAvg >= 0 ? USERS.filter(u => byUser[u].length >= 3 && byUser[u].reduce((a,v) => a+v,0)/byUser[u].length === maxAvg).map(u => ({ user: u, count: byUser[u].length })) : [];
        competitive.push({ id: 'cinematheque', icon: '🎬', name: 'Cinematheque', desc: 'Highest average movie rating (min 3 movies).', holders: winners.map(w => w.user), stat: winners.length ? `Avg ${maxAvg.toFixed(2)}/10 across ${winners[0].count} movies` : null });
    }
    // 8. Literary Critic — highest avg book rating
    {
        const byUser = {}; USERS.forEach(u => { byUser[u] = []; });
        books.forEach(e => byUser[e.user].push(e.rating));
        let maxAvg = -1;
        USERS.forEach(u => { if (byUser[u].length < 3) return; const avg = byUser[u].reduce((a,v) => a+v,0)/byUser[u].length; if (avg > maxAvg) maxAvg = avg; });
        const winners = maxAvg >= 0 ? USERS.filter(u => byUser[u].length >= 3 && byUser[u].reduce((a,v) => a+v,0)/byUser[u].length === maxAvg).map(u => ({ user: u, count: byUser[u].length })) : [];
        competitive.push({ id: 'literaryCritic', icon: '📖', name: 'Literary Critic', desc: 'Highest average book rating (min 3 books).', holders: winners.map(w => w.user), stat: winners.length ? `Avg ${maxAvg.toFixed(2)}/10 across ${winners[0].count} books` : null });
    }
    // 9. Hater — most ratings ≤ 4
    {
        const byUser = {}; USERS.forEach(u => { byUser[u] = 0; });
        entries.forEach(e => { if (e.rating <= 4) byUser[e.user]++; });
        let maxCount = 0; USERS.forEach(u => { if (byUser[u] > maxCount) maxCount = byUser[u]; });
        const winners = maxCount > 0 ? USERS.filter(u => byUser[u] === maxCount) : [];
        competitive.push({ id: 'hater', icon: '👎', name: 'The Hater', desc: 'Most ratings given that were 4 or below. Real tough crowd.', holders: winners, stat: maxCount > 0 ? `${maxCount} low ratings (1–4) given` : null });
    }
    // 10. Stan — most 10/10 ratings
    {
        const byUser = {}; USERS.forEach(u => { byUser[u] = 0; });
        entries.forEach(e => { if (e.rating === 10) byUser[e.user]++; });
        let maxCount = 0; USERS.forEach(u => { if (byUser[u] > maxCount) maxCount = byUser[u]; });
        const winners = maxCount > 0 ? USERS.filter(u => byUser[u] === maxCount) : [];
        competitive.push({ id: 'stan', icon: '⭐', name: 'The Stan', desc: 'Most perfect 10/10 ratings given.', holders: winners, stat: maxCount > 0 ? `${maxCount} perfect 10/10 ratings given` : null });
    }
    // 11. Dictator — most months as dictator
    {
        const byUser = {}; USERS.forEach(u => { byUser[u] = 0; });
        state.months.forEach(m => { if (m.mode === 'dictator' && m.dictator) byUser[m.dictator]++; });
        let maxCount = 0; USERS.forEach(u => { if (byUser[u] > maxCount) maxCount = byUser[u]; });
        const winners = maxCount > 0 ? USERS.filter(u => byUser[u] === maxCount) : [];
        competitive.push({ id: 'dictator', icon: '👑', name: 'The Dictator', desc: 'Has been club dictator most months.', holders: winners, stat: maxCount > 0 ? `Dictator for ${maxCount} month${maxCount !== 1 ? 's' : ''}` : null });
    }
    // 12. Most Controversial
    {
        const byTitle = {};
        entries.forEach(e => { const k = `${e.type}::${e.title.toLowerCase()}`; if (!byTitle[k]) byTitle[k] = []; byTitle[k].push(e); });
        const userDevs = {}; USERS.forEach(u => { userDevs[u] = { total: 0, count: 0 }; });
        Object.values(byTitle).forEach(grp => {
            if (grp.length < 2) return;
            const avg = grp.reduce((a, e) => a + e.rating, 0) / grp.length;
            grp.forEach(e => { userDevs[e.user].total += Math.abs(e.rating - avg); userDevs[e.user].count++; });
        });
        let maxDev = -1;
        USERS.forEach(u => { if (userDevs[u].count < 3) return; const avgDev = userDevs[u].total / userDevs[u].count; if (avgDev > maxDev) maxDev = avgDev; });
        const winners = maxDev >= 0 ? USERS.filter(u => userDevs[u].count >= 3 && userDevs[u].total / userDevs[u].count === maxDev).map(u => ({ user: u, count: userDevs[u].count })) : [];
        competitive.push({ id: 'controversial', icon: '🎲', name: 'Most Controversial', desc: "Ratings deviate most from group average. DIVISIVE.", holders: winners.map(w => w.user), stat: winners.length ? `Avg ${maxDev.toFixed(2)} pts from group mean (${winners[0].count} titles)` : null });
    }


    // ── ACHIEVEMENTS (non-exclusive, multiple earners) ───────────────────────

    // Helper to build holder list
    function achievers(testFn) {
        // testFn(user, entries) → { earned: bool, stat: string } 
        const holders = [];
        USERS.forEach(u => {
            const result = testFn(u, entries, books, movies, games);
            if (result.earned) holders.push({ user: u, stat: result.stat });
        });
        return holders;
    }

    // A. 1,000 Pages Club — read a book over 1,000 pages
    achievements.push({
        id: 'thousandPages', icon: '📰', name: '1,000 Pages Club',
        desc: 'Read a book over 1,000 pages long.',
        holders: achievers((u, _, bks) => {
            const match = bks.filter(e => e.user === u).find(e => (badgeLookupPages(e.title) || 0) >= 1000);
            return { earned: !!match, stat: match ? `"${match.title}" (${badgeLookupPages(match.title).toLocaleString()} pages)` : '' };
        }),
    });

    // B. Sci-Fi Fan — read a sci-fi book
    achievements.push({
        id: 'scifiFan', icon: '🚀', name: 'Sci-Fi Fan',
        desc: 'Read a science fiction book.',
        holders: achievers((u, _, bks) => {
            const match = bks.filter(e => e.user === u).find(e => SCIFI_TITLES.has(e.title.toLowerCase().trim()));
            return { earned: !!match, stat: match ? `"${match.title}"` : '' };
        }),
    });

    // C. Fantasy Fan — read a fantasy book
    achievements.push({
        id: 'fantasyFan', icon: '🧙', name: 'Fantasy Fan',
        desc: 'Read a fantasy book.',
        holders: achievers((u, _, bks) => {
            const match = bks.filter(e => e.user === u).find(e => FANTASY_TITLES.has(e.title.toLowerCase().trim()));
            return { earned: !!match, stat: match ? `"${match.title}"` : '' };
        }),
    });

    // D. Non-Fiction Nerd
    achievements.push({
        id: 'nonFiction', icon: '📰', name: 'Non-Fiction Nerd',
        desc: 'Read a non-fiction book.',
        holders: achievers((u, _, bks) => {
            const match = bks.filter(e => e.user === u).find(e => NONFICTION_TITLES.has(e.title.toLowerCase().trim()));
            return { earned: !!match, stat: match ? `"${match.title}"` : '' };
        }),
    });

    // E. Horror Fan
    achievements.push({
        id: 'horrorFan', icon: '👻', name: 'Horror Fan',
        desc: 'Read or watched a horror title.',
        holders: achievers((u, all) => {
            const match = all.filter(e => e.user === u).find(e => HORROR_TITLES.has(e.title.toLowerCase().trim()));
            return { earned: !!match, stat: match ? `"${match.title}"` : '' };
        }),
    });

    // F. Female Voice — read a book by a female author
    achievements.push({
        id: 'femaleVoice', icon: '✍️', name: 'Female Voice',
        desc: 'Read a book written by a female author.',
        holders: achievers((u, _, bks) => {
            const match = bks.filter(e => e.user === u).find(e => e.authorGender === 'F');
            return { earned: !!match, stat: match ? `"${match.title}"` : '' };
        }),
    });

    // G. Perfect Score — gave a 10/10 rating
    achievements.push({
        id: 'perfectScore', icon: '💯', name: 'Perfect Score',
        desc: 'Gave a perfect 10/10 rating to any media.',
        holders: achievers((u, all) => {
            const match = all.filter(e => e.user === u).find(e => e.rating === 10);
            return { earned: !!match, stat: match ? `"${match.title}" (${match.type})` : '' };
        }),
    });

    // H. Harsh Critic — gave a rating of 3 or below
    achievements.push({
        id: 'harshCritic', icon: '🔥', name: 'Harsh Critic',
        desc: 'Gave a brutal rating of 3 or below.',
        holders: achievers((u, all) => {
            const match = all.filter(e => e.user === u).find(e => e.rating <= 3);
            return { earned: !!match, stat: match ? `"${match.title}" — ${match.rating}/10` : '' };
        }),
    });

    // I. Sci-Fi Movie Fan
    achievements.push({
        id: 'scifiMovie', icon: '🛸', name: 'Sci-Fi Movie Fan',
        desc: 'Watched a sci-fi movie.',
        holders: achievers((u, _, _b, mvs) => {
            const match = mvs.filter(e => e.user === u).find(e => SCIFI_MOVIE_TITLES.has(e.title.toLowerCase().trim()));
            return { earned: !!match, stat: match ? `"${match.title}"` : '' };
        }),
    });

    // J. Dictator Month Survivor — participated in a dictator month
    achievements.push({
        id: 'survivor', icon: '🏴', name: 'Survivor',
        desc: 'Participated in a dictator month (had no say in the picks).',
        holders: achievers((u) => {
            const participated = state.months.some(m => m.mode === 'dictator' && m.entries?.[u]);
            return { earned: participated, stat: participated ? 'Endured the Dictator' : '' };
        }),
    });

    // K. Back to Back — read the same book across 2 months (dictator re-pick, etc.) — OR rated the same person's Dictator pick as the dictator. Actually simpler: participated in a month where score ≥ 9
    achievements.push({
        id: 'masterpiece', icon: '🌟', name: 'Instant Classic',
        desc: 'Gave a 9 or 10 rating to any media.',
        holders: achievers((u, all) => {
            const match = all.filter(e => e.user === u).find(e => e.rating >= 9);
            return { earned: !!match, stat: match ? `"${match.title}" — ${match.rating}/10` : '' };
        }),
    });

    // L. Speed Reader — read 3+ books in a single month (dictator months count)
    achievements.push({
        id: 'speedReader', icon: '⚡', name: 'Speed Reader',
        desc: 'Individually tracked 3 or more books across your history.',
        holders: achievers((u, _, bks) => {
            const count = bks.filter(e => e.user === u).length;
            return { earned: count >= 3, stat: count >= 3 ? `Read ${count} books total` : '' };
        }),
    });

    // M. Romance Fan
    achievements.push({
        id: 'romanceFan', icon: '💖', name: 'Romance Fan',
        desc: 'Read or watched a romance-themed media.',
        holders: achievers((u, all) => {
            const match = all.filter(e => e.user === u).find(e => ROMANCE_TITLES.has(e.title.toLowerCase().trim()));
            return { earned: !!match, stat: match ? `"${match.title}"` : '' };
        }),
    });


    return { competitive, achievements };
}

function renderBadgesPage() {
    const { competitive, achievements } = computeBadges();
    const USER_COLORS_LOCAL = { "Andrew": "#FF6B6B", "Tom": "#4ECDC4", "Ross": "#FFE66D", "Sean": "#845EC2" };

    function medalHtml(icon, earned) {
        return `<div class="badge-medal${earned ? ' earned' : ''}">${icon}</div><div class="badge-ribbon"></div>`;
    }

    function holderChip(user) {
        return `<span class="badge-holder" style="background: ${USER_COLORS_LOCAL[user]}22; border: 1px solid ${USER_COLORS_LOCAL[user]}55; color: ${USER_COLORS_LOCAL[user]};">${user}</span>`;
    }

    // Build competitive cards
    let compHtml = competitive.map(b => {
        const earned = b.holders && b.holders.length > 0;
        const holderChips = earned ? b.holders.map(h => holderChip(h)).join('') : '<div class="badge-locked-label">Not yet awarded</div>';
        return `
        <div class="badge-item ${earned ? 'earned' : 'locked'}">
            ${medalHtml(b.icon, earned)}
            <div class="badge-name">${b.name}</div>
            <div class="badge-holders-container">
                ${holderChips}
            </div>
            ${b.stat && earned ? `<div class="badge-tooltip-stat" style="margin-top: 5px; font-size: 0.75rem; color: #f7c948; font-weight: 600;">${b.stat}</div>` : ''}
            <div class="badge-tooltip">
                <div class="badge-tooltip-title">${b.icon} ${b.name}</div>
                <div class="badge-tooltip-desc">${b.desc}</div>
                ${b.stat ? `<div class="badge-tooltip-stat">${b.stat}</div>` : ''}
            </div>
        </div>`;
    }).join('');


    // Build achievement cards
    let achHtml = achievements.map(b => {
        const earned = b.holders.length > 0;
        const holderChips = b.holders.map(h => `<div style="display: flex; align-items: center; gap: 4px;">${holderChip(h.user)}${h.stat ? `<span style="font-size: 0.7rem; color: #aaa;"> ${h.stat}</span>` : ''}</div>`).join('');
        return `
        <div class="badge-item ${earned ? 'earned' : 'locked'}">
            ${medalHtml(b.icon, earned)}
            <div class="badge-name">${b.name}</div>
            <div class="badge-holders-container">
                ${earned ? holderChips : '<div class="badge-locked-label">Not yet earned by anyone</div>'}
            </div>
            <div class="badge-tooltip">
                <div class="badge-tooltip-title">${b.icon} ${b.name}</div>
                <div class="badge-tooltip-desc">${b.desc}</div>
            </div>
        </div>`;
    }).join('');


    mainContent.innerHTML = `
        <div class="badges-page fade-in">
            <div class="badges-page-header">
                <button class="btn-secondary badges-back-btn" onclick="state.viewMode='month'; render();">← Back</button>
                <div>
                    <h1 class="badges-title">🏅 Club Trophy Case</h1>
                    <p class="badges-subtitle">Dynamic awards based on your media history</p>
                </div>
            </div>

            <div class="badges-section-label">
                <span class="badges-section-icon">🏆</span>
                Competitive Titles
                <span class="badges-section-note">Only one person holds each at a time</span>
            </div>
            <div class="badge-grid">${compHtml}</div>

            <div class="badges-section-label" style="margin-top: 3rem;">
                <span class="badges-section-icon">🎖️</span>
                Achievements
                <span class="badges-section-note">Anyone can earn these</span>
            </div>
            <div class="badge-grid">${achHtml}</div>
        </div>
    `;
}

// Hook badges button into the view system (same pattern as Stats)
const badgesBtn = document.getElementById('badges-btn');
if (badgesBtn) {
    badgesBtn.addEventListener('click', () => {
        state.viewMode = 'badges';
        render();
    });
}

// Patch renderContent to handle badges and wishlist views
const _origRenderContent = renderContent;
renderContent = function() {
    if (state.viewMode === 'badges') {
        renderBadgesPage();
        return;
    }
    if (state.viewMode === 'wishlist') {
        renderWishlistPage();
        return;
    }
    _origRenderContent();
};

// --- Wishlist Feature ---

// Wishlist button listener
const wishlistBtn = document.getElementById('wishlist-btn');
if (wishlistBtn) {
    wishlistBtn.addEventListener('click', () => {
        state.viewMode = 'wishlist';
        render();
    });
}

window.addToWishlist = function(title, type, referredBy, imageUrl, extra) {
    if (!currentUser) return;
    const userWishlist = state.wishlists[currentUser] || [];

    // Dedup check: don't add if same title+type already exists
    const exists = userWishlist.some(item => item.title.toLowerCase() === title.toLowerCase() && item.type === type);
    if (exists) {
        alert(`"${title}" is already on your wishlist!`);
        return;
    }

    const newItem = {
        title: title,
        type: type,
        referredBy: referredBy || null,
        imageUrl: imageUrl || '',
        addedAt: Date.now()
    };
    // Merge extra fields (author, authorGender, platform)
    if (extra) Object.assign(newItem, extra);

    userWishlist.push(newItem);

    state.wishlists[currentUser] = userWishlist;
    db.ref('mediaTrackerState/wishlists/' + currentUser).set(userWishlist);

    // Quick visual feedback
    const feedback = document.createElement('div');
    feedback.textContent = `✓ Added "${title}" to your wishlist`;
    feedback.style.cssText = 'position:fixed; bottom:2rem; left:50%; transform:translateX(-50%); background:rgba(46,160,67,0.9); color:white; padding:0.8rem 1.5rem; border-radius:10px; font-size:0.9rem; z-index:9999; animation:fadeIn 0.3s ease;';
    document.body.appendChild(feedback);
    setTimeout(() => feedback.remove(), 2500);
};

window.removeFromWishlist = function(index) {
    if (!currentUser) return;
    const userWishlist = state.wishlists[currentUser] || [];
    if (index < 0 || index >= userWishlist.length) return;

    userWishlist.splice(index, 1);
    state.wishlists[currentUser] = userWishlist;
    db.ref('mediaTrackerState/wishlists/' + currentUser).set(userWishlist);
    render();
};

// --- Schedule Wishlist Item to a Month ---
window.toggleScheduleDropdown = function(idx) {
    const el = document.getElementById(`schedule-dropdown-${idx}`);
    if (!el) return;
    // Close all other open dropdowns
    document.querySelectorAll('.wishlist-schedule-dropdown').forEach(d => {
        if (d.id !== `schedule-dropdown-${idx}`) d.style.display = 'none';
    });
    el.style.display = el.style.display === 'block' ? 'none' : 'block';
};

// Close schedule dropdowns when clicking outside
document.addEventListener('click', (e) => {
    if (!e.target.closest('.wishlist-schedule-btn') && !e.target.closest('.wishlist-schedule-dropdown')) {
        document.querySelectorAll('.wishlist-schedule-dropdown').forEach(d => d.style.display = 'none');
    }
});

window.scheduleWishlistItem = function(wishlistIndex, monthId) {
    if (!currentUser) return;
    const userWishlist = state.wishlists[currentUser] || [];
    const item = userWishlist[wishlistIndex];
    if (!item) return;

    const month = state.months.find(m => m.id === monthId);
    if (!month) return;

    // Determine the type and slot it into the user's entry for that month
    const type = item.type;
    if (!month.entries[currentUser]) {
        month.entries[currentUser] = {};
        MEDIA_TYPES.forEach(t => {
            month.entries[currentUser][t] = { title: '', imageUrl: '', rating: '', thoughts: '' };
        });
    }

    // For regular months, set the title directly
    if (month.mode === 'regular') {
        month.entries[currentUser][type].title = item.title;
        if (item.imageUrl) month.entries[currentUser][type].imageUrl = item.imageUrl;
        if (type === 'book') {
            if (item.author) month.entries[currentUser][type].author = item.author;
            if (item.authorGender) month.entries[currentUser][type].authorGender = item.authorGender;
        }
        if (type === 'game' && item.platform) {
            month.entries[currentUser][type].platform = item.platform;
        }
    } else if (month.mode === 'dictator' && month.dictator === currentUser) {
        // For dictator months where user is the dictator, set global picks
        if (!month.globalPicks) month.globalPicks = { game: '', movie: '', book: '' };
        month.globalPicks[type] = item.title;
        if (item.imageUrl) month.globalPicks[type + 'Image'] = item.imageUrl;
        if (type === 'book') {
            if (item.author) month.globalPicks.bookAuthor = item.author;
            if (item.authorGender) month.globalPicks.bookAuthorGender = item.authorGender;
        }
    }

    // Mark the wishlist item as scheduled
    item.scheduledFor = month.name;
    item.scheduledMonthId = monthId;

    state.wishlists[currentUser] = userWishlist;
    db.ref('mediaTrackerState/wishlists/' + currentUser).set(userWishlist);
    saveData();
    render();
};

function getScheduleableMonths() {
    if (!currentUser) return [];
    
    const now = new Date();
    const currentSortKey = now.getFullYear() * 100 + (now.getMonth() + 1);
    
    const sortedMonths = [...state.months].sort((a, b) => (a.sortKey || 0) - (b.sortKey || 0));
    return sortedMonths.filter(m => {
        // Only include current or future months
        if ((m.sortKey || 0) < currentSortKey) return false;
        
        // Include regular months
        if (m.mode === 'regular') return true;
        // Include dictator months only if current user is the dictator
        if (m.mode === 'dictator' && m.dictator === currentUser) return true;
        return false;
    });
}

function renderWishlistPage() {
    if (!currentUser) return;
    const userWishlist = state.wishlists[currentUser] || [];

    const columns = [
        { type: 'game', label: 'Games I Want to Play', icon: '🎮' },
        { type: 'movie', label: 'Movies I Want to Watch', icon: '🎬' },
        { type: 'book', label: 'Books I Want to Read', icon: '📚' }
    ];

    const USER_COLORS_WL = { "Andrew": "#FF6B6B", "Tom": "#4ECDC4", "Ross": "#FFE66D", "Sean": "#845EC2" };
    const scheduleableMonths = getScheduleableMonths();

    let columnsHtml = '';
    columns.forEach(col => {
        const items = userWishlist
            .map((item, idx) => ({ ...item, originalIndex: idx }))
            .filter(item => item.type === col.type)
            .sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));

        let itemsHtml = '';
        if (items.length === 0) {
            itemsHtml = `<div class="wishlist-empty">No ${col.type}s on your wishlist yet</div>`;
        } else {
            items.forEach(item => {
                const referralColor = item.referredBy ? (USER_COLORS_WL[item.referredBy] || 'var(--accent)') : '';

                // Schedule dropdown options
                let scheduleOptions = scheduleableMonths.map(m => {
                    const isDictatorMonth = m.mode === 'dictator';
                    return `<button class="wishlist-schedule-dropdown-item" onclick="scheduleWishlistItem(${item.originalIndex}, '${m.id}')">${m.name}${isDictatorMonth ? ' <span class="dictator-tag">(Dictator)</span>' : ''}</button>`;
                }).join('');
                if (!scheduleOptions) scheduleOptions = '<div style="padding:0.5rem; color:var(--text-secondary); font-size:0.85rem;">No eligible months</div>';

                itemsHtml += `
                    <div class="wishlist-item" style="position:relative;">
                        ${item.imageUrl ? `<img src="${item.imageUrl}" alt="" class="wishlist-item-image" />` : ''}
                        <div class="wishlist-item-info">
                            <div class="wishlist-item-title">${item.title}</div>
                            ${item.author ? `<div style="font-size:0.78rem; color:var(--text-secondary); margin-top:0.1rem;">✍ ${item.author}</div>` : ''}
                            ${item.platform ? `<div style="font-size:0.78rem; color:var(--text-secondary); margin-top:0.1rem;">🎮 ${item.platform}</div>` : ''}
                            ${item.referredBy ? `<div class="wishlist-item-referral" style="color: ${referralColor};">📌 Referred by ${item.referredBy}</div>` : ''}
                            ${item.scheduledFor ? `<div class="wishlist-item-scheduled">📅 Scheduled for ${item.scheduledFor}</div>` : ''}
                        </div>
                        <button class="wishlist-schedule-btn" onclick="event.stopPropagation(); toggleScheduleDropdown(${item.originalIndex});" title="Schedule to a month">📅</button>
                        <div id="schedule-dropdown-${item.originalIndex}" class="wishlist-schedule-dropdown" style="display:none;">
                            <div style="padding:0.3rem 0.5rem; font-size:0.75rem; color:var(--text-secondary); border-bottom:1px solid var(--glass-border); margin-bottom:0.3rem;">Schedule to month:</div>
                            ${scheduleOptions}
                        </div>
                        <button class="wishlist-item-remove" onclick="removeFromWishlist(${item.originalIndex})" title="Remove from wishlist">✕</button>
                    </div>
                `;
            });
        }

        // Rich add form — different fields depending on type
        let extraFormFields = '';
        if (col.type === 'book') {
            extraFormFields = `
                <input type="text" id="wishlist-add-${col.type}-author" placeholder="Author name" />
                <select id="wishlist-add-${col.type}-gender">
                    <option value="">Author Gender?</option>
                    <option value="M">Male</option>
                    <option value="F">Female</option>
                </select>
            `;
        } else if (col.type === 'game') {
            extraFormFields = `
                <select id="wishlist-add-${col.type}-platform">
                    <option value="">Played on...</option>
                    <option value="PC (Keyboard)">PC (Keyboard)</option>
                    <option value="PC (Controller)">PC (Controller)</option>
                    <option value="Console - Playstation">Console - Playstation</option>
                    <option value="Console - Nintendo">Console - Nintendo</option>
                    <option value="Console - Xbox">Console - Xbox</option>
                    <option value="Handheld">Handheld</option>
                    <option value="Multiple">Multiple</option>
                </select>
            `;
        }

        columnsHtml += `
            <div class="wishlist-column">
                <div class="wishlist-column-header">
                    <span class="wishlist-column-icon">${col.icon}</span>
                    <span class="wishlist-column-title">${col.label}</span>
                    <span class="wishlist-column-count">${items.length}</span>
                </div>
                <button class="wishlist-toggle-form-btn" onclick="document.getElementById('wishlist-form-${col.type}').classList.toggle('open'); this.classList.toggle('hidden');">+ Add ${col.type.charAt(0).toUpperCase() + col.type.slice(1)}</button>
                <div id="wishlist-form-${col.type}" class="wishlist-rich-form">
                    <input type="text" id="wishlist-add-${col.type}" placeholder="${col.type.charAt(0).toUpperCase() + col.type.slice(1)} title..." />
                    ${extraFormFields}
                    <div style="display:flex; gap:0.5rem;">
                        <input type="text" id="wishlist-add-${col.type}-image" placeholder="Cover Image URL (optional)" style="flex:1; border-top-right-radius:0; border-bottom-right-radius:0;" />
                        <button type="button" class="btn-secondary input-group-btn" style="font-size:0.85rem;" onclick="wishlistFetchImage('${col.type}')" title="Auto-find Image">🔍</button>
                    </div>
                    <div class="wishlist-rich-form-actions">
                        <button class="btn-primary" onclick="manualWishlistAdd('${col.type}')">Add to Wishlist</button>
                        <button class="btn-secondary" onclick="document.getElementById('wishlist-form-${col.type}').classList.remove('open'); document.querySelector('.wishlist-column:nth-child(${columns.indexOf(col) + 1}) .wishlist-toggle-form-btn').classList.remove('hidden');">Cancel</button>
                    </div>
                </div>
                ${itemsHtml}
            </div>
        `;
    });

    mainContent.innerHTML = `
        <div class="wishlist-page fade-in">
            <div class="wishlist-page-header">
                <button class="btn-secondary" style="padding: 0.6rem 1.2rem; font-size: 0.9rem;" onclick="state.viewMode='month'; render();">← Back</button>
                <div>
                    <h1 class="wishlist-title">📋 ${currentUser}'s Wishlist</h1>
                    <p class="wishlist-subtitle">Track what you want to play, watch, and read</p>
                </div>
            </div>
            <div class="wishlist-columns">
                ${columnsHtml}
            </div>
        </div>
    `;
}

window.manualWishlistAdd = function(type) {
    const input = document.getElementById(`wishlist-add-${type}`);
    if (!input) return;
    const title = input.value.trim();
    if (!title) {
        alert('Please enter a title.');
        return;
    }

    const imageEl = document.getElementById(`wishlist-add-${type}-image`);
    const imageUrl = imageEl ? imageEl.value.trim() : '';

    let extra = {};
    if (type === 'book') {
        const authorEl = document.getElementById('wishlist-add-book-author');
        const genderEl = document.getElementById('wishlist-add-book-gender');
        if (authorEl && authorEl.value.trim()) extra.author = authorEl.value.trim();
        if (genderEl && genderEl.value) extra.authorGender = genderEl.value;
    } else if (type === 'game') {
        const platformEl = document.getElementById('wishlist-add-game-platform');
        if (platformEl && platformEl.value) extra.platform = platformEl.value;
    }

    addToWishlist(title, type, null, imageUrl, extra);

    // Clear form
    input.value = '';
    if (imageEl) imageEl.value = '';
    if (type === 'book') {
        const a = document.getElementById('wishlist-add-book-author'); if (a) a.value = '';
        const g = document.getElementById('wishlist-add-book-gender'); if (g) g.value = '';
    } else if (type === 'game') {
        const p = document.getElementById('wishlist-add-game-platform'); if (p) p.value = '';
    }

    // Re-render to show new item
    if (state.viewMode === 'wishlist') render();
};

// Image fetch for wishlist add form — reuses the same Google/OpenLibrary/iTunes logic
window.wishlistFetchImage = async function(type) {
    const titleEl = document.getElementById(`wishlist-add-${type}`);
    const imageEl = document.getElementById(`wishlist-add-${type}-image`);
    if (!titleEl || !imageEl) return;

    let title = titleEl.value.trim();
    if (!title) {
        alert('Please enter a title first to search for an image.');
        return;
    }

    const originalPlaceholder = imageEl.placeholder;
    imageEl.placeholder = 'Searching for images...';

    let imageUrls = [];
    let bookQuery = encodeURIComponent(title);
    if (type === 'book') {
        const authorEl = document.getElementById('wishlist-add-book-author');
        if (authorEl && authorEl.value.trim()) {
            bookQuery += '+' + encodeURIComponent(authorEl.value.trim());
        }
    }

    try {
        // Google Custom Image Search
        try {
            const q = type === 'book' ? bookQuery : encodeURIComponent(title + ' ' + type + ' cover');
            const googleRes = await fetch(`https://www.googleapis.com/customsearch/v1?key=${GOOGLE_SEARCH_KEY}&cx=${GOOGLE_SEARCH_CX}&searchType=image&q=${q}&num=10`);
            const googleData = await googleRes.json();
            if (googleData.items) googleData.items.forEach(item => { if (item.link) imageUrls.push(item.link); });
        } catch (e) { console.warn('Google image search failed.', e); }

        if (type === 'book') {
            const res = await fetch(`https://openlibrary.org/search.json?q=${bookQuery}&limit=10`);
            const data = await res.json();
            if (data.docs) data.docs.forEach(doc => {
                if (doc.cover_i) imageUrls.push(`https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`);
            });
        } else if (type === 'movie') {
            const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(title)}&entity=movie&limit=10`);
            const data = await res.json();
            if (data.results) data.results.forEach(r => {
                if (r.artworkUrl100) imageUrls.push(r.artworkUrl100.replace('100x100bb', '600x600bb'));
            });
        } else if (type === 'game') {
            const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(title)}&entity=software&limit=10`);
            const data = await res.json();
            if (data.results) data.results.forEach(r => {
                if (r.artworkUrl512) imageUrls.push(r.artworkUrl512);
            });
        }
    } catch (e) { console.warn('Image fetch error', e); }

    imageEl.placeholder = originalPlaceholder;

    if (imageUrls.length === 0) {
        alert('No images found. Try a different title or enter a URL manually.');
        return;
    }

    // Show image selection modal (reuse the existing one)
    const grid = document.getElementById('image-select-grid');
    grid.innerHTML = '';
    imageUrls.forEach(url => {
        const img = document.createElement('img');
        img.src = url;
        img.style.cssText = 'width:100%; height:120px; object-fit:cover; border-radius:8px; cursor:pointer; border:2px solid transparent; transition:border-color 0.2s;';
        img.onmouseover = () => img.style.borderColor = 'var(--accent)';
        img.onmouseout = () => img.style.borderColor = 'transparent';
        img.onclick = () => {
            imageEl.value = url;
            document.getElementById('image-select-modal').classList.add('hidden');
        };
        grid.appendChild(img);
    });
    document.getElementById('image-select-modal').classList.remove('hidden');
};

// --- Global Top Search Bar ---
function escapeSearchHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function normalizeSearchString(str) {
    return String(str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/['’`]/g, '')
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function highlightSearchText(text, rawQuery) {
    const rawStr = String(text || '');
    const cleanedTokens = normalizeSearchString(rawQuery)
        .split(' ')
        .filter(t => t.length >= 2);
    if (cleanedTokens.length === 0) return escapeSearchHtml(rawStr);

    // Match on raw text (tolerating optional apostrophes) so HTML entities like &amp; are never split
    const tokenPatterns = cleanedTokens
        .sort((a, b) => b.length - a.length)
        .map(tok => tok.split('').map(ch => ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join("['’`]*"));

    try {
        const regex = new RegExp(`(${tokenPatterns.join('|')})`, 'gi');
        let result = '';
        let lastIndex = 0;
        let match;
        while ((match = regex.exec(rawStr)) !== null) {
            if (match.index > lastIndex) {
                result += escapeSearchHtml(rawStr.slice(lastIndex, match.index));
            }
            result += `<mark class="search-highlight">${escapeSearchHtml(match[0])}</mark>`;
            lastIndex = regex.lastIndex;
            if (match[0].length === 0) regex.lastIndex++;
        }
        if (lastIndex < rawStr.length) {
            result += escapeSearchHtml(rawStr.slice(lastIndex));
        }
        return result;
    } catch (e) {
        return escapeSearchHtml(rawStr);
    }
}

window.buildGlobalSearchRecords = function () {
    const records = [];
    if (!state || !Array.isArray(state.months)) return records;

    const sortedMonths = [...state.months].sort((a, b) => {
        const keyA = a.sortKey || parseInt(a.id, 10) || 0;
        const keyB = b.sortKey || parseInt(b.id, 10) || 0;
        return keyB - keyA;
    });

    sortedMonths.forEach(month => {
        const monthGroups = [];
        const sortKey = month.sortKey || parseInt(month.id, 10) || 0;

        const addOrMergeGroup = (type, title, user, rating, imageUrl, author, isAlsoConsumed, isDictatorPick) => {
            const trimmed = (title || '').trim();
            if (!trimmed) return;
            let group = monthGroups.find(g => g.type === type && isSimilarTitle(g.title, trimmed));
            if (!group) {
                group = {
                    monthId: month.id,
                    monthName: month.name,
                    sortKey,
                    isDictatorMonth: month.mode === 'dictator',
                    dictator: month.dictator || null,
                    isDictatorPick: Boolean(isDictatorPick),
                    type,
                    title: trimmed,
                    imageUrl: imageUrl || '',
                    author: author || '',
                    entries: []
                };
                monthGroups.push(group);
            } else {
                if (!group.imageUrl && imageUrl) group.imageUrl = imageUrl;
                if (!group.author && author) group.author = author;
                if (isDictatorPick) group.isDictatorPick = true;
            }

            if (user) {
                const alreadyAdded = group.entries.some(e => e.user === user && e.isAlsoConsumed === Boolean(isAlsoConsumed));
                if (!alreadyAdded) {
                    group.entries.push({
                        user,
                        rating: rating !== undefined && rating !== null ? String(rating).trim() : '',
                        isAlsoConsumed: Boolean(isAlsoConsumed)
                    });
                }
            }
        };

        if (month.mode === 'dictator' && month.globalPicks) {
            MEDIA_TYPES.forEach(type => {
                const gTitle = (month.globalPicks[type] || '').trim();
                if (!gTitle) return;
                const gImage = month.globalPicks[type + 'Image'] || '';
                const gAuthor = type === 'book' ? (month.globalPicks.bookAuthor || '') : '';
                // Ensure the pick is indexed even if nobody has rated it yet
                addOrMergeGroup(type, gTitle, null, '', gImage, gAuthor, false, true);
                USERS.forEach(user => {
                    const entry = month.entries?.[user]?.[type];
                    if (entry && entry.rating !== undefined && entry.rating !== null && String(entry.rating).trim() !== '') {
                        addOrMergeGroup(type, gTitle, user, entry.rating, gImage || entry.imageUrl, gAuthor, false, true);
                    }
                });
            });
        } else {
            MEDIA_TYPES.forEach(type => {
                USERS.forEach(user => {
                    const entry = month.entries?.[user]?.[type];
                    if (!entry) return;
                    const title = (entry.title || '').trim();
                    if (!title) return;
                    addOrMergeGroup(
                        type,
                        title,
                        user,
                        entry.rating,
                        entry.imageUrl || '',
                        type === 'book' ? (entry.author || '') : '',
                        false,
                        false
                    );
                });
            });
        }

        // Also Consumed entries across all users
        USERS.forEach(user => {
            const alsoList = month.entries?.[user]?.alsoConsumed || [];
            alsoList.forEach(item => {
                if (!item || !item.title) return;
                addOrMergeGroup(
                    item.type || 'other',
                    item.title,
                    user,
                    item.rating,
                    '',
                    '',
                    true,
                    false
                );
            });
        });

        records.push(...monthGroups);
    });

    return records;
};

window.searchGlobalMedia = function (rawQuery) {
    const trimmed = String(rawQuery || '').trim();
    if (trimmed.length < 2) return null;

    const normQuery = normalizeSearchString(trimmed);
    if (!normQuery) return [];
    const queryTokens = normQuery.split(' ').filter(Boolean);

    const records = buildGlobalSearchRecords();
    const matched = [];

    records.forEach(rec => {
        const normTitle = normalizeSearchString(rec.title);
        const normAuthor = normalizeSearchString(rec.author);
        const titleWords = normTitle.split(' ').filter(Boolean);

        let score = 0;
        if (normTitle === normQuery) {
            score = 120;
        } else if (normTitle.startsWith(normQuery)) {
            score = 100;
        } else if (titleWords.some(w => w.startsWith(normQuery))) {
            score = 85;
        } else if (normTitle.includes(normQuery)) {
            score = 70;
        } else if (queryTokens.length > 0 && queryTokens.every(tok => normTitle.includes(tok))) {
            score = 55;
        } else if (normAuthor && (normAuthor.includes(normQuery) || (queryTokens.length > 0 && queryTokens.every(tok => normAuthor.includes(tok))))) {
            score = 35;
        }

        if (score > 0) {
            matched.push({ ...rec, matchScore: score });
        }
    });

    matched.sort((a, b) => b.matchScore - a.matchScore || b.sortKey - a.sortKey);
    return matched;
};

let globalSearchActiveIndex = -1;
let globalSearchCurrentResults = [];

function hideGlobalSearchDropdown() {
    const resultsEl = document.getElementById('global-search-results');
    if (resultsEl) resultsEl.classList.add('hidden');
    globalSearchActiveIndex = -1;
}

window.jumpToSearchResult = function (monthId, usersCsv) {
    const month = state.months.find(m => m.id === monthId);
    if (!month) return;

    state.currentMonthId = monthId;
    state.viewMode = 'month';

    const inputEl = document.getElementById('global-search-input');
    const clearBtn = document.getElementById('global-search-clear');
    if (inputEl) {
        inputEl.value = '';
        inputEl.blur();
    }
    if (clearBtn) clearBtn.classList.add('hidden');
    hideGlobalSearchDropdown();

    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });

    const targetUsers = (usersCsv || '').split(',').filter(Boolean);
    if (targetUsers.length > 0) {
        setTimeout(() => {
            targetUsers.forEach(u => {
                const card = document.getElementById(`user-card-${u}`);
                if (card) {
                    card.classList.remove('search-target-highlight');
                    void card.offsetWidth;
                    card.classList.add('search-target-highlight');
                    setTimeout(() => card.classList.remove('search-target-highlight'), 2400);
                }
            });
        }, 60);
    }
};

function renderGlobalSearchResults(rawQuery) {
    const resultsEl = document.getElementById('global-search-results');
    if (!resultsEl) return;

    const matches = searchGlobalMedia(rawQuery);
    if (matches === null) {
        globalSearchCurrentResults = [];
        hideGlobalSearchDropdown();
        return;
    }

    const MAX_RESULTS = 15;
    globalSearchCurrentResults = matches.slice(0, MAX_RESULTS);
    globalSearchActiveIndex = -1;

    if (globalSearchCurrentResults.length === 0) {
        resultsEl.innerHTML = `<div class="global-search-empty">No one has tracked "<strong>${escapeSearchHtml(rawQuery.trim())}</strong>" yet.</div>`;
        resultsEl.classList.remove('hidden');
        return;
    }

    const typeIconMap = { game: '🎮', movie: '🎬', book: '📕', tv: '📺', other: '✨' };

    const itemsHtml = globalSearchCurrentResults.map((item, idx) => {
        const icon = typeIconMap[item.type] || '✨';
        const thumbHtml = item.imageUrl
            ? `<img src="${escapeSearchHtml(item.imageUrl)}" alt="" class="global-search-thumb" />`
            : `<div class="global-search-thumb-placeholder">${icon}</div>`;

        const highlightedTitle = highlightSearchText(item.title, rawQuery);
        const authorHtml = item.author
            ? `<span style="font-size:0.75rem; color:var(--text-secondary); white-space:nowrap;">by ${highlightSearchText(item.author, rawQuery)}</span>`
            : '';

        const monthLabel = item.isDictatorPick
            ? `👑 ${escapeSearchHtml(item.monthName)}`
            : `📅 ${escapeSearchHtml(item.monthName)}`;
        const monthPillClass = item.isDictatorPick ? 'global-search-month-pill dictator-pill' : 'global-search-month-pill';

        let chipsHtml = '';
        if (item.entries.length > 0) {
            chipsHtml = item.entries.map(e => {
                const userColor = USER_COLORS[e.user] || 'var(--accent)';
                const ratingHtml = e.rating
                    ? `<span class="global-search-rating-val" style="color:${getRatingColor(e.rating)};">${escapeSearchHtml(e.rating)}/10</span>`
                    : `<span style="color:var(--text-secondary); font-style:italic; font-size:0.74rem;">Unrated</span>`;
                const alsoTag = e.isAlsoConsumed ? `<span class="global-search-also-tag">(Also)</span>` : '';
                return `
                    <span class="global-search-score-chip">
                        <span class="global-search-user-dot" style="background:${userColor};"></span>
                        <span class="global-search-user-name">${escapeSearchHtml(e.user)}</span>
                        ${ratingHtml}
                        ${alsoTag}
                    </span>
                `;
            }).join('');
        } else if (item.isDictatorPick) {
            chipsHtml = `<span style="font-size:0.76rem; color:var(--text-secondary); font-style:italic;">Dictator pick (${escapeSearchHtml(item.dictator || 'Club')}) · No ratings yet</span>`;
        }

        const usersCsv = item.entries.map(e => e.user).join(',');

        return `
            <button type="button" class="global-search-item" data-search-idx="${idx}" onclick="jumpToSearchResult('${escapeSearchHtml(item.monthId)}', '${escapeSearchHtml(usersCsv)}')">
                ${thumbHtml}
                <div class="global-search-item-body">
                    <div class="global-search-item-top">
                        <div class="global-search-title-group">
                            <span class="global-search-title" title="${escapeSearchHtml(item.title)}">${highlightedTitle}</span>
                            <span class="global-search-type-tag">${escapeSearchHtml(item.type)}</span>
                            ${authorHtml}
                        </div>
                        <span class="${monthPillClass}">${monthLabel}</span>
                    </div>
                    <div class="global-search-scores-row">
                        ${chipsHtml}
                    </div>
                </div>
                <span class="global-search-arrow" aria-hidden="true">→</span>
            </button>
        `;
    }).join('');

    const footerHtml = matches.length > MAX_RESULTS
        ? `<div class="global-search-footer">Showing top ${MAX_RESULTS} of ${matches.length} matches — keep typing to narrow down</div>`
        : `<div class="global-search-footer">Click any listing to open that month</div>`;

    resultsEl.innerHTML = itemsHtml + footerHtml;
    resultsEl.classList.remove('hidden');
}

(function initGlobalSearch() {
    const wrapper = document.getElementById('global-search-wrapper');
    const inputEl = document.getElementById('global-search-input');
    const clearBtn = document.getElementById('global-search-clear');
    const resultsEl = document.getElementById('global-search-results');
    if (!wrapper || !inputEl || !resultsEl) return;

    const updateActiveHighlight = () => {
        const items = resultsEl.querySelectorAll('.global-search-item');
        items.forEach((el, idx) => {
            el.classList.toggle('active', idx === globalSearchActiveIndex);
            if (idx === globalSearchActiveIndex) {
                el.scrollIntoView({ block: 'nearest' });
            }
        });
    };

    inputEl.addEventListener('input', () => {
        const val = inputEl.value;
        if (clearBtn) clearBtn.classList.toggle('hidden', val.length === 0);
        renderGlobalSearchResults(val);
    });

    inputEl.addEventListener('focus', () => {
        if (inputEl.value.trim().length >= 2) {
            renderGlobalSearchResults(inputEl.value);
        }
    });

    inputEl.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            hideGlobalSearchDropdown();
            inputEl.blur();
            return;
        }
        if (resultsEl.classList.contains('hidden') || globalSearchCurrentResults.length === 0) return;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            globalSearchActiveIndex = (globalSearchActiveIndex + 1) % globalSearchCurrentResults.length;
            updateActiveHighlight();
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            globalSearchActiveIndex = (globalSearchActiveIndex - 1 + globalSearchCurrentResults.length) % globalSearchCurrentResults.length;
            updateActiveHighlight();
        } else if (e.key === 'Enter') {
            e.preventDefault();
            const targetIdx = globalSearchActiveIndex >= 0 ? globalSearchActiveIndex : 0;
            const chosen = globalSearchCurrentResults[targetIdx];
            if (chosen) {
                jumpToSearchResult(chosen.monthId, chosen.entries.map(x => x.user).join(','));
            }
        }
    });

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            inputEl.value = '';
            clearBtn.classList.add('hidden');
            hideGlobalSearchDropdown();
            inputEl.focus();
        });
    }

    document.addEventListener('click', (e) => {
        if (!wrapper.contains(e.target)) {
            hideGlobalSearchDropdown();
        }
    });
})();

// --- Year Wrapped Story Experience ---
let wrappedActiveState = {
    isOpen: false,
    user: null,
    year: null,
    slides: [],
    currentIndex: 0,
    data: null,
    touchStartX: null,
    touchStartY: null
};
let wrappedAutoPopupChecked = false;

window.getAvailableWrappedYears = function () {
    const yearSet = new Set();
    if (state && Array.isArray(state.months)) {
        state.months.forEach(m => {
            if (m && m.name) {
                const yr = m.name.split(' ').pop();
                if (/^\d{4}$/.test(yr)) yearSet.add(yr);
            }
        });
    }
    const years = Array.from(yearSet).sort((a, b) => Number(b) - Number(a));
    if (years.length === 0) years.push(String(new Date().getFullYear()));
    return years;
};

window.computeYearWrappedData = function (user, year) {
    const allRatings = getAllRatings();
    const yearRatings = allRatings.filter(r => r.year === String(year));
    const userRatings = yearRatings.filter(r => r.user === user);
    const othersRatings = yearRatings.filter(r => r.user !== user);

    // Count Also Consumed items in this year
    let alsoConsumedCount = 0;
    (state.months || []).forEach(m => {
        const mYear = m.name ? m.name.split(' ').pop() : '';
        if (mYear === String(year)) {
            alsoConsumedCount += (m.entries?.[user]?.alsoConsumed || []).length;
        }
    });

    const countsByType = { game: 0, movie: 0, book: 0 };
    const avgsByType = { game: null, movie: null, book: null };
    const topByType = { game: null, movie: null, book: null };

    MEDIA_TYPES.forEach(type => {
        const typeItems = userRatings.filter(r => r.type === type);
        countsByType[type] = typeItems.length;
        if (typeItems.length > 0) {
            avgsByType[type] = typeItems.reduce((s, r) => s + r.rating, 0) / typeItems.length;
            const maxRating = Math.max(...typeItems.map(r => r.rating));
            const topTies = typeItems
                .filter(r => r.rating === maxRating)
                .sort((a, b) => (b.imageUrl ? 1 : 0) - (a.imageUrl ? 1 : 0) || (b.sortKey || 0) - (a.sortKey || 0));
            topByType[type] = {
                ...topTies[0],
                tiedCount: topTies.length - 1
            };
        }
    });

    const userAvg = userRatings.length > 0
        ? userRatings.reduce((s, r) => s + r.rating, 0) / userRatings.length
        : 0;
    const othersAvg = othersRatings.length > 0
        ? othersRatings.reduce((s, r) => s + r.rating, 0) / othersRatings.length
        : 0;

    // Percentage difference vs rest of the club
    const pctDiffVsOthers = (othersAvg > 0 && userRatings.length > 0)
        ? ((userAvg - othersAvg) / othersAvg) * 100
        : 0;

    // Member leaderboard for this year
    const memberAverages = USERS.map(u => {
        const ur = yearRatings.filter(r => r.user === u);
        return {
            user: u,
            count: ur.length,
            avg: ur.length > 0 ? ur.reduce((s, r) => s + r.rating, 0) / ur.length : null
        };
    }).filter(m => m.avg !== null).sort((a, b) => b.avg - a.avg);

    const userRankIndex = memberAverages.findIndex(m => m.user === user);
    const totalRankedMembers = memberAverages.length;

    // Lowest rated item overall
    let lowestItem = null;
    if (userRatings.length > 0) {
        const minRating = Math.min(...userRatings.map(r => r.rating));
        const lowTies = userRatings
            .filter(r => r.rating === minRating)
            .sort((a, b) => (b.imageUrl ? 1 : 0) - (a.imageUrl ? 1 : 0) || (b.sortKey || 0) - (a.sortKey || 0));
        lowestItem = { ...lowTies[0], tiedCount: lowTies.length - 1 };
    }

    const tensCount = userRatings.filter(r => r.rating === 10).length;
    const highCount = userRatings.filter(r => r.rating >= 9).length;
    const lowCount = userRatings.filter(r => r.rating <= 4).length;

    // Favorite medium (highest average)
    let favoriteMedium = null;
    MEDIA_TYPES.forEach(type => {
        if (avgsByType[type] !== null) {
            if (!favoriteMedium || avgsByType[type] > favoriteMedium.avg) {
                favoriteMedium = { type, avg: avgsByType[type], count: countsByType[type] };
            }
        }
    });

    // Metacritic & Goodreads Alignment for this year
    const metaRatings = userRatings.filter(r => r.metacritic !== null && r.metacritic !== undefined);
    let metaMatches = 0;
    let metaSignedSum = 0;
    let biggestOutlier = null;
    metaRatings.forEach(r => {
        const ev = evaluateMetacriticMatch(r.rating, r.metacritic);
        if (!ev) return;
        if (ev.isMatch) metaMatches++;
        metaSignedSum += ev.diff;
        if (!biggestOutlier || ev.absDiff > biggestOutlier.absDiff) {
            biggestOutlier = { ...r, ...ev };
        }
    });
    const metaTotal = metaRatings.length;
    const metaMatchPct = metaTotal > 0 ? Math.round((metaMatches / metaTotal) * 100) : null;
    const metaAvgDiff = metaTotal > 0 ? (metaSignedSum / metaTotal) : 0;

    // Taste Twin & Arch-Nemesis (compare on shared titles in this year; fallback to overall avg)
    const peerComparisons = USERS.filter(u => u !== user).map(otherUser => {
        const otherItems = yearRatings.filter(r => r.user === otherUser);
        let sharedDiffSum = 0;
        let sharedCount = 0;
        let biggestClash = null;

        userRatings.forEach(ur => {
            const match = otherItems.find(or => or.type === ur.type && isSimilarTitle(or.title, ur.title));
            if (match) {
                const diff = Math.abs(ur.rating - match.rating);
                sharedDiffSum += diff;
                sharedCount++;
                if (!biggestClash || diff > biggestClash.diff) {
                    biggestClash = {
                        title: ur.title,
                        type: ur.type,
                        userRating: ur.rating,
                        otherRating: match.rating,
                        diff
                    };
                }
            }
        });

        const otherAvg = otherItems.length > 0
            ? otherItems.reduce((s, r) => s + r.rating, 0) / otherItems.length
            : null;

        return {
            user: otherUser,
            sharedCount,
            avgDiff: sharedCount > 0 ? sharedDiffSum / sharedCount : (otherAvg !== null ? Math.abs(userAvg - otherAvg) : null),
            usedFallback: sharedCount === 0,
            biggestClash
        };
    }).filter(p => p.avgDiff !== null);

    let tasteTwin = null;
    let archNemesis = null;
    if (peerComparisons.length > 0) {
        const sharedPeers = peerComparisons.filter(p => !p.usedFallback);
        const pool = sharedPeers.length >= 2 ? sharedPeers : peerComparisons;
        const sortedByClosest = [...pool].sort((a, b) => a.avgDiff - b.avgDiff || b.sharedCount - a.sharedCount);
        tasteTwin = sortedByClosest[0];
        if (sortedByClosest.length > 1) {
            archNemesis = sortedByClosest[sortedByClosest.length - 1];
        }
    }

    // Determine playful Critic Persona
    let persona;
    if (userRankIndex === totalRankedMembers - 1 && totalRankedMembers >= 2 && pctDiffVsOthers <= -3) {
        persona = {
            emoji: '🪓',
            title: 'The Velvet Hammer',
            quip: `Harsh, honest, and impossible to bribe. If you hand out a 9, the club stops everything and listens.`
        };
    } else if (userRankIndex === 0 && totalRankedMembers >= 2 && (pctDiffVsOthers >= 3 || tensCount >= 3)) {
        persona = {
            emoji: '🎉',
            title: 'The Hype Machine',
            quip: `Pure positive vibes. You came to enjoy yourself, hand out 9s and 10s, and make everyone else's picks look good.`
        };
    } else if (metaMatchPct !== null && metaTotal >= 4 && metaMatchPct <= 45) {
        persona = {
            emoji: '🌶️',
            title: 'Certified Contrarian',
            quip: `Critics? Never heard of 'em. You march to the beat of your own hot takes and refuse to apologize.`
        };
    } else if (metaMatchPct !== null && metaTotal >= 4 && metaMatchPct >= 75) {
        persona = {
            emoji: '🧐',
            title: 'The Critic Whisperer',
            quip: `Metacritic and Goodreads basically copy off your homework. Suspiciously refined taste.`
        };
    } else if (favoriteMedium && favoriteMedium.type === 'game' && countsByType.game >= 2) {
        persona = {
            emoji: '🕹️',
            title: 'The Pixel Paladin',
            quip: `Movies and books are cool, sure, but nothing beats a controller in hand and a solid boss fight.`
        };
    } else if (favoriteMedium && favoriteMedium.type === 'movie' && countsByType.movie >= 2) {
        persona = {
            emoji: '🍿',
            title: 'The Certified Cinephile',
            quip: `You live for cinema. You probably already have a Letterboxd review drafted in your head.`
        };
    } else if (favoriteMedium && favoriteMedium.type === 'book' && countsByType.book >= 2) {
        persona = {
            emoji: '📚',
            title: 'The Literary Connoisseur',
            quip: `Everyone else is mashing buttons while you're casually crushing thousand-page epics.`
        };
    } else {
        persona = {
            emoji: '⚖️',
            title: 'The Balanced Oracle',
            quip: `Cool, calm, and calibrated right at the heart of the 1x1x1 Club. The tie-breaker everyone trusts.`
        };
    }

    return {
        user,
        year: String(year),
        totalRated: userRatings.length,
        alsoConsumedCount,
        countsByType,
        avgsByType,
        topByType,
        lowestItem,
        userAvg,
        othersAvg,
        pctDiffVsOthers,
        memberAverages,
        userRankIndex,
        totalRankedMembers,
        tensCount,
        highCount,
        lowCount,
        favoriteMedium,
        metaTotal,
        metaMatches,
        metaMatchPct,
        metaAvgDiff,
        biggestOutlier,
        tasteTwin,
        archNemesis,
        persona
    };
};

function buildWrappedSlides(data) {
    const slides = [];
    const safeUser = escapeSearchHtml(data.user);
    const safeYear = escapeSearchHtml(data.year);
    const userColor = USER_COLORS[data.user] || '#ff6b6b';

    // Slide 0: Dramatic Intro
    slides.push({
        theme: 0,
        html: `
            <div class="wrapped-eyebrow">✨ 1x1x1 Club Official Unofficial Report</div>
            <div class="wrapped-big-title">${safeUser}'s ${safeYear} Wrapped</div>
            <div class="wrapped-subtext">Another year of questionable Dictator picks, hot takes, and unsolicited reviews. Let's look at the receipts.</div>
            <div class="wrapped-hero-number">${data.userAvg.toFixed(1)}<span style="font-size:0.42em; opacity:0.75;">/10</span></div>
            <div class="wrapped-subtext" style="font-size:0.84rem; opacity:0.85;">Your overall ${safeYear} average across <strong>${data.totalRated}</strong> rated items${data.alsoConsumedCount > 0 ? ` (+${data.alsoConsumedCount} also consumed)` : ''}.</div>
            <div class="wrapped-stat-pills">
                <div class="wrapped-stat-pill">
                    <div class="wrapped-stat-pill-num">🎮 ${data.countsByType.game}</div>
                    <div class="wrapped-stat-pill-label">Games</div>
                </div>
                <div class="wrapped-stat-pill">
                    <div class="wrapped-stat-pill-num">🎬 ${data.countsByType.movie}</div>
                    <div class="wrapped-stat-pill-label">Movies</div>
                </div>
                <div class="wrapped-stat-pill">
                    <div class="wrapped-stat-pill-num">📕 ${data.countsByType.book}</div>
                    <div class="wrapped-stat-pill-label">Books</div>
                </div>
            </div>
        `
    });

    // Slide 1: Highest Score Per Product Type
    const renderTopPickRow = (type, icon, label) => {
        const item = data.topByType[type];
        if (!item) {
            return `
                <div class="wrapped-pick-row" style="opacity:0.65;">
                    <div class="wrapped-pick-thumb-fallback">${icon}</div>
                    <div class="wrapped-pick-info">
                        <div class="wrapped-pick-cat">${label}</div>
                        <div class="wrapped-pick-title">No ${label.toLowerCase()} rated yet</div>
                    </div>
                </div>
            `;
        }
        const thumb = item.imageUrl
            ? `<img src="${escapeSearchHtml(item.imageUrl)}" alt="" class="wrapped-pick-thumb" />`
            : `<div class="wrapped-pick-thumb-fallback">${icon}</div>`;
        const tieText = item.tiedCount > 0 ? ` · +${item.tiedCount} tied` : '';
        return `
            <div class="wrapped-pick-row">
                ${thumb}
                <div class="wrapped-pick-info">
                    <div class="wrapped-pick-cat">${icon} Top ${label}</div>
                    <div class="wrapped-pick-title" title="${escapeSearchHtml(item.title)}">${escapeSearchHtml(item.title)}</div>
                    <div class="wrapped-pick-meta">${escapeSearchHtml(item.monthName)}${tieText}</div>
                </div>
                <div class="wrapped-pick-score" style="color:${getRatingColor(item.rating)};">${item.rating}/10</div>
            </div>
        `;
    };

    slides.push({
        theme: 1,
        html: `
            <div class="wrapped-eyebrow">🏆 Your Crown Jewels</div>
            <div class="wrapped-big-title">You gave your highest score to...</div>
            <div class="wrapped-picks-stack">
                ${renderTopPickRow('game', '🎮', 'Game')}
                ${renderTopPickRow('movie', '🎬', 'Movie')}
                ${renderTopPickRow('book', '📕', 'Book')}
            </div>
        `
    });

    // Slide 2: Hall of Shame (Lowest Rated Item)
    if (data.lowestItem) {
        const low = data.lowestItem;
        const lowIcon = low.type === 'game' ? '🎮' : low.type === 'movie' ? '🎬' : '📕';
        const roastLine = low.rating <= 3
            ? `"You visibly aged waiting for this to be over. Truly traumatic."`
            : low.rating <= 5
                ? `"Not quite a crime against humanity, just aggressively mid."`
                : `"Honestly? Even your lowest pick was pretty solid. Total softie."`;
        const lowThumb = low.imageUrl
            ? `<img src="${escapeSearchHtml(low.imageUrl)}" alt="" style="width:74px; height:98px; object-fit:cover; border-radius:10px; box-shadow:0 8px 20px rgba(0,0,0,0.45); flex-shrink:0;" />`
            : `<div style="width:74px; height:98px; border-radius:10px; background:rgba(255,255,255,0.12); display:flex; align-items:center; justify-content:center; font-size:2.2rem; flex-shrink:0;">${lowIcon}</div>`;

        slides.push({
            theme: 2,
            html: `
                <div class="wrapped-eyebrow">💀 Hall of Shame</div>
                <div class="wrapped-big-title">Your lowest-rated regret of ${safeYear}</div>
                <div class="wrapped-glass-card" style="display:flex; gap:1rem; align-items:center;">
                    ${lowThumb}
                    <div style="min-width:0; flex:1;">
                        <div style="font-size:0.72rem; font-weight:800; text-transform:uppercase; letter-spacing:0.08em; opacity:0.75;">${lowIcon} ${escapeSearchHtml(low.type)} · ${escapeSearchHtml(low.monthName)}</div>
                        <div style="font-size:1.15rem; font-weight:800; margin:0.25rem 0; line-height:1.2;">${escapeSearchHtml(low.title)}</div>
                        <div style="font-size:1.75rem; font-weight:800; color:${getRatingColor(low.rating)}; line-height:1.1;">${low.rating}/10</div>
                        ${low.tiedCount > 0 ? `<div style="font-size:0.74rem; opacity:0.75; margin-top:0.15rem;">(Tied with ${low.tiedCount} other ${low.tiedCount === 1 ? 'regret' : 'regrets'})</div>` : ''}
                    </div>
                </div>
                <div class="wrapped-subtext" style="margin-top:0.95rem; font-style:italic; text-align:center;">${roastLine}</div>
            `
        });
    }

    // Slide 3: Comparative Stats vs. Everyone Else
    const absPct = Math.abs(data.pctDiffVsOthers).toFixed(1);
    let clubHeadline = `You rated right on par with everyone else!`;
    let clubSub = `Zero drama, perfectly calibrated to the 1x1x1 Club hive mind.`;
    if (data.othersAvg > 0) {
        if (data.pctDiffVsOthers <= -0.5) {
            clubHeadline = `You rated ${absPct}% lower than everyone else, on average.`;
            clubSub = `Tough crowd! While the rest of the club averaged ${data.othersAvg.toFixed(2)}/10, you kept the bar high at ${data.userAvg.toFixed(2)}/10.`;
        } else if (data.pctDiffVsOthers >= 0.5) {
            clubHeadline = `You rated ${absPct}% higher than everyone else, on average.`;
            clubSub = `Spreading the love! While the rest of the club averaged ${data.othersAvg.toFixed(2)}/10, you cruised at ${data.userAvg.toFixed(2)}/10.`;
        }
    }

    const leaderboardHtml = data.memberAverages.map((m, idx) => {
        const isMe = m.user === data.user;
        const widthPct = Math.max(10, Math.min(100, (m.avg / 10) * 100));
        const fillColor = isMe ? '#ffffff' : (USER_COLORS[m.user] || 'rgba(255,255,255,0.55)');
        return `
            <div class="wrapped-bar-row">
                <div class="wrapped-bar-label-row" style="${isMe ? 'color:#ffffff;' : 'opacity:0.85;'}">
                    <span>#${idx + 1} ${escapeSearchHtml(m.user)}${isMe ? ' (You)' : ''}</span>
                    <span>${m.avg.toFixed(2)}/10</span>
                </div>
                <div class="wrapped-bar-track">
                    <div class="wrapped-bar-fill" style="width:${widthPct}%; background:${fillColor};"></div>
                </div>
            </div>
        `;
    }).join('');

    slides.push({
        theme: 3,
        html: `
            <div class="wrapped-eyebrow">📊 You vs. The Club</div>
            <div class="wrapped-big-title" style="font-size:clamp(1.4rem, 4.4vw, 1.85rem);">${clubHeadline}</div>
            <div class="wrapped-subtext" style="font-size:0.86rem;">${clubSub}</div>
            <div class="wrapped-glass-card">
                ${leaderboardHtml || '<div style="font-size:0.85rem; opacity:0.8;">Not enough club data yet.</div>'}
            </div>
        `
    });

    // Slide 4: Metacritic & Goodreads Alignment (if data exists)
    if (data.metaTotal > 0) {
        const biasNote = Math.abs(data.metaAvgDiff) <= 2
            ? `You were basically locked in sync with professional critics (${data.metaAvgDiff >= 0 ? '+' : ''}${data.metaAvgDiff.toFixed(1)} pts avg diff).`
            : data.metaAvgDiff > 0
                ? `On average, you rated +${data.metaAvgDiff.toFixed(1)} pts higher than Metacritic & Goodreads.`
                : `On average, you rated ${data.metaAvgDiff.toFixed(1)} pts harsher than Metacritic & Goodreads.`;

        const outlier = data.biggestOutlier;
        const outlierSource = outlier && outlier.type === 'book' ? 'Goodreads' : 'Metacritic';
        const outlierCard = outlier ? `
            <div class="wrapped-glass-card">
                <div style="font-size:0.7rem; font-weight:800; text-transform:uppercase; letter-spacing:0.08em; opacity:0.78; margin-bottom:0.3rem;">🌶️ Your Spiciest Hot Take</div>
                <div style="font-weight:800; font-size:1rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeSearchHtml(outlier.title)}</div>
                <div style="display:flex; justify-content:space-between; margin-top:0.4rem; font-size:0.84rem;">
                    <span>You: <strong style="color:${getRatingColor(outlier.rating)};">${outlier.rating}/10</strong> (${outlier.rating * 10})</span>
                    <span>${outlierSource}: <strong>${outlier.metacritic}</strong> (${outlier.diff > 0 ? '+' : ''}${Math.round(outlier.diff)} pts)</span>
                </div>
            </div>
        ` : '';

        slides.push({
            theme: 4,
            html: `
                <div class="wrapped-eyebrow">🎯 Critics vs. You</div>
                <div class="wrapped-hero-number">${data.metaMatchPct}%</div>
                <div class="wrapped-big-title" style="font-size:1.35rem; margin-bottom:0.35rem;">Metacritic & Goodreads Match Rate</div>
                <div class="wrapped-subtext" style="font-size:0.85rem;">${biasNote}</div>
                ${outlierCard}
            `
        });
    }

    // Slide 5: Taste Twin & Arch-Nemesis
    if (data.tasteTwin) {
        const twin = data.tasteTwin;
        const nemesis = data.archNemesis;
        const twinDesc = twin.usedFallback
            ? `Closest overall ${safeYear} scoring average (only ${twin.avgDiff.toFixed(2)} pts apart).`
            : `Across ${twin.sharedCount} shared ${twin.sharedCount === 1 ? 'title' : 'titles'}, you only differed by ${twin.avgDiff.toFixed(2)} pts on average.`;
        const nemesisDesc = nemesis
            ? (nemesis.usedFallback
                ? `Furthest overall ${safeYear} scoring average (${nemesis.avgDiff.toFixed(2)} pts apart).`
                : `Clashed by an average of ${nemesis.avgDiff.toFixed(2)} pts across ${nemesis.sharedCount} shared ${nemesis.sharedCount === 1 ? 'title' : 'titles'}.`)
            : '';
        const clashQuote = nemesis && nemesis.biggestClash && nemesis.biggestClash.diff >= 1
            ? `<div style="margin-top:0.35rem; font-size:0.76rem; color:rgba(255,255,255,0.82); background:rgba(0,0,0,0.22); padding:0.35rem 0.55rem; border-radius:8px;">Biggest beef: <strong>${escapeSearchHtml(nemesis.biggestClash.title)}</strong> (You: ${nemesis.biggestClash.userRating} vs ${escapeSearchHtml(nemesis.user)}: ${nemesis.biggestClash.otherRating})</div>`
            : '';

        slides.push({
            theme: 5,
            html: `
                <div class="wrapped-eyebrow">🤝 Club Chemistry</div>
                <div class="wrapped-big-title" style="font-size:1.65rem;">Your Soulmate & Your Nemesis</div>
                <div class="wrapped-versus-grid">
                    <div class="wrapped-versus-card">
                        <div style="font-size:0.7rem; font-weight:800; text-transform:uppercase; letter-spacing:0.08em; color:#6ee7b7;">👯 Taste Twin</div>
                        <div style="font-size:1.35rem; font-weight:800; margin:0.15rem 0;">${escapeSearchHtml(twin.user)}</div>
                        <div style="font-size:0.82rem; opacity:0.86;">${twinDesc}</div>
                    </div>
                    ${nemesis ? `
                        <div class="wrapped-versus-card">
                            <div style="font-size:0.7rem; font-weight:800; text-transform:uppercase; letter-spacing:0.08em; color:#fda4af;">⚔️ Arch-Nemesis</div>
                            <div style="font-size:1.35rem; font-weight:800; margin:0.15rem 0;">${escapeSearchHtml(nemesis.user)}</div>
                            <div style="font-size:0.82rem; opacity:0.86;">${nemesisDesc}</div>
                            ${clashQuote}
                        </div>
                    ` : ''}
                </div>
            `
        });
    }

    // Slide 6: Your Official Club Persona (The Gag Reveal)
    const favMedLabel = data.favoriteMedium
        ? `${data.favoriteMedium.type === 'game' ? '🎮 Games' : data.favoriteMedium.type === 'movie' ? '🎬 Movies' : '📕 Books'} (${data.favoriteMedium.avg.toFixed(1)} avg)`
        : 'All Media';

    slides.push({
        theme: 6,
        html: `
            <div style="text-align:center;">
                <div class="wrapped-eyebrow">🎭 Your ${safeYear} Club Archetype</div>
                <div class="wrapped-persona-emoji">${data.persona.emoji}</div>
                <div class="wrapped-big-title">${escapeSearchHtml(data.persona.title)}</div>
                <div class="wrapped-subtext" style="max-width:340px; margin:0 auto;">${escapeSearchHtml(data.persona.quip)}</div>
                <div class="wrapped-stat-pills" style="grid-template-columns: repeat(2, 1fr); margin-top:1.2rem;">
                    <div class="wrapped-stat-pill">
                        <div class="wrapped-stat-pill-num" style="font-size:1.05rem;">${favMedLabel}</div>
                        <div class="wrapped-stat-pill-label">Favorite Medium</div>
                    </div>
                    <div class="wrapped-stat-pill">
                        <div class="wrapped-stat-pill-num" style="font-size:1.05rem;">⭐ ${data.tensCount} Perfect 10${data.tensCount === 1 ? '' : 's'}</div>
                        <div class="wrapped-stat-pill-label">${data.lowCount} Brutal (≤4)</div>
                    </div>
                </div>
            </div>
        `
    });

    // Slide 7: Shareable Summary Receipt
    const vsClubShort = data.othersAvg > 0
        ? `${data.pctDiffVsOthers >= 0 ? '+' : ''}${data.pctDiffVsOthers.toFixed(1)}% vs club`
        : `${data.userAvg.toFixed(1)}/10 avg`;

    slides.push({
        theme: 7,
        html: `
            <div class="wrapped-eyebrow">✨ That's a Wrap, ${safeUser}!</div>
            <div class="wrapped-big-title" style="font-size:1.55rem; margin-bottom:0.25rem;">${data.persona.emoji} ${escapeSearchHtml(data.persona.title)}</div>
            <div class="wrapped-summary-list">
                <div class="wrapped-summary-row">
                    <span class="wrapped-summary-key">🎮 Top Game</span>
                    <span class="wrapped-summary-val">${data.topByType.game ? `${escapeSearchHtml(data.topByType.game.title)} (${data.topByType.game.rating}/10)` : '—'}</span>
                </div>
                <div class="wrapped-summary-row">
                    <span class="wrapped-summary-key">🎬 Top Movie</span>
                    <span class="wrapped-summary-val">${data.topByType.movie ? `${escapeSearchHtml(data.topByType.movie.title)} (${data.topByType.movie.rating}/10)` : '—'}</span>
                </div>
                <div class="wrapped-summary-row">
                    <span class="wrapped-summary-key">📕 Top Book</span>
                    <span class="wrapped-summary-val">${data.topByType.book ? `${escapeSearchHtml(data.topByType.book.title)} (${data.topByType.book.rating}/10)` : '—'}</span>
                </div>
                <div class="wrapped-summary-row">
                    <span class="wrapped-summary-key">📊 Club Diff</span>
                    <span class="wrapped-summary-val">${data.userAvg.toFixed(2)}/10 (${vsClubShort})</span>
                </div>
                ${data.metaMatchPct !== null ? `
                <div class="wrapped-summary-row">
                    <span class="wrapped-summary-key">🎯 Critic Match</span>
                    <span class="wrapped-summary-val">${data.metaMatchPct}% (${data.metaMatches}/${data.metaTotal})</span>
                </div>` : ''}
                ${data.tasteTwin ? `
                <div class="wrapped-summary-row">
                    <span class="wrapped-summary-key">👯 Taste Twin</span>
                    <span class="wrapped-summary-val">${escapeSearchHtml(data.tasteTwin.user)}</span>
                </div>` : ''}
            </div>
            <button type="button" id="wrapped-copy-btn" class="wrapped-copy-btn" onclick="copyWrappedSummary()">📋 Copy Recap for Group Chat</button>
        `
    });

    return slides;
}

function renderWrappedModalFrame() {
    const modal = document.getElementById('year-wrapped-modal');
    if (!modal || !wrappedActiveState.isOpen) return;

    const { slides, currentIndex, user, year } = wrappedActiveState;
    const slide = slides[currentIndex];
    if (!slide) return;

    const progressHtml = slides.map((_, idx) => {
        const cls = idx < currentIndex ? 'done' : (idx === currentIndex ? 'active' : '');
        return `<div class="wrapped-progress-seg ${cls}" onclick="wrappedGoToSlide(${idx})" title="Slide ${idx + 1}"></div>`;
    }).join('');

    const isFirst = currentIndex === 0;
    const isLast = currentIndex === slides.length - 1;

    modal.innerHTML = `
        <div class="wrapped-story-card wrapped-theme-${slide.theme}" id="wrapped-story-card" onclick="event.stopPropagation()">
            <div class="wrapped-top-chrome">
                <div class="wrapped-progress-bar">${progressHtml}</div>
                <div class="wrapped-header-row">
                    <div class="wrapped-brand-pill">✨ 1x1x1 WRAPPED · ${escapeSearchHtml(year)} · ${escapeSearchHtml(user)}</div>
                    <button type="button" class="wrapped-close-btn" onclick="closeYearWrapped()" title="Close" aria-label="Close">✕</button>
                </div>
            </div>

            <div class="wrapped-slide-body">
                ${slide.html}
            </div>

            <div class="wrapped-footer">
                <button type="button" class="wrapped-nav-btn" onclick="wrappedPrevSlide()" ${isFirst ? 'disabled' : ''}>← Back</button>
                <div>
                    <div class="wrapped-slide-counter" style="text-align:center;">${currentIndex + 1} / ${slides.length}</div>
                    <div class="wrapped-swipe-hint">Swipe or use ← →</div>
                </div>
                ${isLast
                    ? `<button type="button" class="wrapped-nav-btn wrapped-next-primary" onclick="closeYearWrapped()">Done ✓</button>`
                    : `<button type="button" class="wrapped-nav-btn wrapped-next-primary" onclick="wrappedNextSlide()">Next →</button>`
                }
            </div>
        </div>
    `;

    // Wire touch swipe on the freshly rendered card
    const cardEl = document.getElementById('wrapped-story-card');
    if (cardEl) {
        cardEl.addEventListener('touchstart', (e) => {
            if (!e.touches || e.touches.length === 0) return;
            wrappedActiveState.touchStartX = e.touches[0].clientX;
            wrappedActiveState.touchStartY = e.touches[0].clientY;
        }, { passive: true });

        cardEl.addEventListener('touchend', (e) => {
            if (wrappedActiveState.touchStartX === null || !e.changedTouches || e.changedTouches.length === 0) return;
            const dx = e.changedTouches[0].clientX - wrappedActiveState.touchStartX;
            const dy = e.changedTouches[0].clientY - wrappedActiveState.touchStartY;
            wrappedActiveState.touchStartX = null;
            wrappedActiveState.touchStartY = null;
            if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
                if (dx < 0) wrappedNextSlide();
                else wrappedPrevSlide();
            }
        }, { passive: true });
    }
}

window.openYearWrapped = function (user, year, isAutoPopup = false) {
    const targetUser = user || currentUser || USERS[0];
    const availYears = getAvailableWrappedYears();
    const targetYear = String(year || availYears[0] || new Date().getFullYear());

    const data = computeYearWrappedData(targetUser, targetYear);
    if (!data || data.totalRated === 0) {
        if (!isAutoPopup) {
            alert(`${targetUser} doesn't have any rated items in ${targetYear} yet!`);
        }
        return false;
    }

    if (isAutoPopup) {
        try {
            localStorage.setItem(`wrappedSeen_${targetYear}_${targetUser}`, '1');
        } catch (e) { }
    }

    wrappedActiveState = {
        isOpen: true,
        user: targetUser,
        year: targetYear,
        slides: buildWrappedSlides(data),
        currentIndex: 0,
        data,
        touchStartX: null,
        touchStartY: null
    };

    const modal = document.getElementById('year-wrapped-modal');
    if (!modal) return false;
    modal.onclick = () => closeYearWrapped();
    renderWrappedModalFrame();
    modal.classList.remove('hidden');
    return true;
};

window.closeYearWrapped = function () {
    wrappedActiveState.isOpen = false;
    const modal = document.getElementById('year-wrapped-modal');
    if (modal) {
        modal.classList.add('hidden');
        modal.innerHTML = '';
    }
};

window.wrappedNextSlide = function () {
    if (!wrappedActiveState.isOpen) return;
    if (wrappedActiveState.currentIndex < wrappedActiveState.slides.length - 1) {
        wrappedActiveState.currentIndex++;
        renderWrappedModalFrame();
    } else {
        closeYearWrapped();
    }
};

window.wrappedPrevSlide = function () {
    if (!wrappedActiveState.isOpen) return;
    if (wrappedActiveState.currentIndex > 0) {
        wrappedActiveState.currentIndex--;
        renderWrappedModalFrame();
    }
};

window.wrappedGoToSlide = function (idx) {
    if (!wrappedActiveState.isOpen) return;
    if (idx >= 0 && idx < wrappedActiveState.slides.length) {
        wrappedActiveState.currentIndex = idx;
        renderWrappedModalFrame();
    }
};

window.launchWrappedFromStats = function () {
    const yearEl = document.getElementById('wrapped-stats-year');
    const userEl = document.getElementById('wrapped-stats-user');
    const year = yearEl ? yearEl.value : getAvailableWrappedYears()[0];
    const user = userEl ? userEl.value : (currentUser || USERS[0]);
    openYearWrapped(user, year, false);
};

window.copyWrappedSummary = function () {
    const d = wrappedActiveState.data;
    if (!d) return;
    const vsText = d.othersAvg > 0
        ? `${Math.abs(d.pctDiffVsOthers).toFixed(1)}% ${d.pctDiffVsOthers >= 0 ? 'higher' : 'lower'} than the club avg`
        : `${d.userAvg.toFixed(2)}/10 avg`;
    const lines = [
        `✨ ${d.user}'s ${d.year} 1x1x1 Club Wrapped ✨`,
        `${d.persona.emoji} Persona: ${d.persona.title}`,
        `📊 Avg Score: ${d.userAvg.toFixed(2)}/10 (${vsText})`,
        d.topByType.game ? `🎮 Top Game: ${d.topByType.game.title} (${d.topByType.game.rating}/10)` : null,
        d.topByType.movie ? `🎬 Top Movie: ${d.topByType.movie.title} (${d.topByType.movie.rating}/10)` : null,
        d.topByType.book ? `📕 Top Book: ${d.topByType.book.title} (${d.topByType.book.rating}/10)` : null,
        d.lowestItem ? `💀 Lowest Regret: ${d.lowestItem.title} (${d.lowestItem.rating}/10)` : null,
        d.metaMatchPct !== null ? `🎯 Critic Match Rate: ${d.metaMatchPct}%` : null,
        d.tasteTwin ? `👯 Taste Twin: ${d.tasteTwin.user}` : null,
        d.archNemesis ? `⚔️ Arch-Nemesis: ${d.archNemesis.user}` : null
    ].filter(Boolean).join('\n');

    const btn = document.getElementById('wrapped-copy-btn');
    const showCopied = () => {
        if (btn) {
            const orig = btn.textContent;
            btn.textContent = '✓ Copied to Clipboard!';
            setTimeout(() => { if (btn) btn.textContent = orig; }, 2000);
        }
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(lines).then(showCopied).catch(() => {
            alert(lines);
        });
    } else {
        alert(lines);
    }
};

function maybeTriggerOneTimeWrapped() {
    if (wrappedAutoPopupChecked || !currentUser || !state.months || state.months.length === 0) return;

    const availYears = getAvailableWrappedYears();
    // Pick the most recent year in which the logged-in user has at least 1 rating
    const allRatings = getAllRatings();
    const targetYear = availYears.find(yr => allRatings.some(r => r.year === yr && r.user === currentUser));
    if (!targetYear) return;

    const seenKey = `wrappedSeen_${targetYear}_${currentUser}`;
    try {
        if (localStorage.getItem(seenKey)) {
            wrappedAutoPopupChecked = true;
            return;
        }
    } catch (e) { }

    wrappedAutoPopupChecked = true;
    setTimeout(() => {
        // Don't interrupt if login overlay is visible or another modal is already open
        const loginEl = document.getElementById('login-overlay');
        if (loginEl && loginEl.style.display !== 'none') return;
        if (!wrappedActiveState.isOpen) {
            openYearWrapped(currentUser, targetYear, true);
        }
    }, 650);
}

// Keyboard navigation for Year Wrapped modal
document.addEventListener('keydown', (e) => {
    if (!wrappedActiveState.isOpen) return;
    if (e.key === 'Escape') {
        e.preventDefault();
        closeYearWrapped();
    } else if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        wrappedNextSlide();
    } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        wrappedPrevSlide();
    }
});
