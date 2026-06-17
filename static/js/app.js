/**
 * BigQuery Release Pulse - Frontend Logic
 */

// Global State
let allEntries = [];
let activeTypeFilter = 'all';
let searchQuery = '';
let currentTweetDetails = null; // Store info about the update currently being tweet-configured

// DOM Elements
const elements = {
    timeline: document.getElementById('timeline'),
    loadingState: document.getElementById('loading-state'),
    errorState: document.getElementById('error-state'),
    errorMessage: document.getElementById('error-message'),
    emptyState: document.getElementById('empty-state'),
    refreshBtn: document.getElementById('refresh-btn'),
    refreshIcon: document.getElementById('refresh-icon'),
    refreshText: document.getElementById('refresh-text'),
    retryBtn: document.getElementById('retry-btn'),
    lastUpdated: document.getElementById('last-updated'),
    searchInput: document.getElementById('search-input'),
    clearSearch: document.getElementById('clear-search'),
    filterPills: document.querySelectorAll('.filter-pill'),
    resetFiltersBtn: document.getElementById('reset-filters-btn'),
    
    // Stats
    statTotalDays: document.getElementById('stat-total-days'),
    statFeatures: document.getElementById('stat-features'),
    statAnnouncements: document.getElementById('stat-announcements'),
    statIssues: document.getElementById('stat-issues'),
    
    // Modal Elements
    tweetModal: document.getElementById('tweet-modal'),
    modalPreviewDate: document.getElementById('modal-preview-date'),
    modalPreviewBadge: document.getElementById('modal-preview-badge'),
    modalPreviewContent: document.getElementById('modal-preview-content'),
    tweetTextarea: document.getElementById('tweet-textarea'),
    charCount: document.getElementById('char-count'),
    closeModalBtn: document.getElementById('close-modal-btn'),
    modalCancelBtn: document.getElementById('modal-cancel-btn'),
    modalTweetBtn: document.getElementById('modal-tweet-btn'),
    tagChips: document.querySelectorAll('.tag-chip'),
    
    // Toast
    toast: document.getElementById('toast'),
    toastMessage: document.getElementById('toast-message')
};

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    fetchReleaseNotes(false);
    setupEventListeners();
});

// Event Listeners
function setupEventListeners() {
    // Refresh & Retry
    elements.refreshBtn.addEventListener('click', () => fetchReleaseNotes(true));
    elements.retryBtn.addEventListener('click', () => fetchReleaseNotes(true));
    elements.resetFiltersBtn.addEventListener('click', resetFilters);
    
    // Search
    elements.searchInput.addEventListener('input', handleSearchInput);
    elements.clearSearch.addEventListener('click', () => {
        elements.searchInput.value = '';
        elements.clearSearch.classList.add('hidden');
        searchQuery = '';
        filterAndRenderTimeline();
    });

    // Type Filter Pills
    elements.filterPills.forEach(pill => {
        pill.addEventListener('click', (e) => {
            elements.filterPills.forEach(p => p.classList.remove('active'));
            const targetPill = e.currentTarget;
            targetPill.classList.add('active');
            activeTypeFilter = targetPill.getAttribute('data-type');
            filterAndRenderTimeline();
        });
    });

    // Modal Close
    elements.closeModalBtn.addEventListener('click', closeTweetModal);
    elements.modalCancelBtn.addEventListener('click', closeTweetModal);
    elements.tweetModal.addEventListener('click', (e) => {
        if (e.target === elements.tweetModal) closeTweetModal();
    });

    // Textarea character counting
    elements.tweetTextarea.addEventListener('input', updateCharCount);

    // Hashtag Suggestion Chips
    elements.tagChips.forEach(chip => {
        chip.addEventListener('click', () => {
            const tag = chip.getAttribute('data-tag');
            insertHashtag(tag);
        });
    });

    // Confirm Tweet Post
    elements.modalTweetBtn.addEventListener('click', handleTweetPost);
}

// Fetch Data from Server
async function fetchReleaseNotes(force = false) {
    showState('loading');
    setRefreshLoading(true);
    
    const url = force ? '/api/release-notes?force=true' : '/api/release-notes';
    
    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        
        if (data.error) {
            throw new Error(data.error);
        }
        
        allEntries = data.entries || [];
        
        // Update stats and last updated timestamp
        updateStats();
        updateLastUpdatedTime(data.source);
        
        // Filter and display
        filterAndRenderTimeline();
        
        if (force) {
            showToast('Release notes successfully updated!');
        }
    } catch (error) {
        console.error('Fetch error:', error);
        elements.errorMessage.textContent = error.message || 'Could not connect to the release notes service.';
        showState('error');
        showToast('Error loading updates.', 'error');
    } finally {
        setRefreshLoading(false);
    }
}

// Set loading state on refresh button
function setRefreshLoading(isLoading) {
    if (isLoading) {
        elements.refreshIcon.classList.add('spinning');
        elements.refreshText.textContent = 'Refreshing...';
        elements.refreshBtn.disabled = true;
    } else {
        elements.refreshIcon.classList.remove('spinning');
        elements.refreshText.textContent = 'Refresh';
        elements.refreshBtn.disabled = false;
    }
}

// Show active UI state
function showState(state) {
    elements.loadingState.classList.add('hidden');
    elements.errorState.classList.add('hidden');
    elements.emptyState.classList.add('hidden');
    elements.timeline.classList.add('hidden');
    
    if (state === 'loading') {
        elements.loadingState.classList.remove('hidden');
    } else if (state === 'error') {
        elements.errorState.classList.remove('hidden');
    } else if (state === 'empty') {
        elements.emptyState.classList.remove('hidden');
    } else if (state === 'timeline') {
        elements.timeline.classList.remove('hidden');
    }
}

// Handle search input with debouncing helper (implicit)
function handleSearchInput(e) {
    searchQuery = e.target.value.trim().toLowerCase();
    if (searchQuery.length > 0) {
        elements.clearSearch.classList.remove('hidden');
    } else {
        elements.clearSearch.classList.add('hidden');
    }
    filterAndRenderTimeline();
}

// Reset Search & Type filters
function resetFilters() {
    elements.searchInput.value = '';
    elements.clearSearch.classList.add('hidden');
    searchQuery = '';
    
    elements.filterPills.forEach(p => p.classList.remove('active'));
    document.querySelector('.filter-pill[data-type="all"]').classList.add('active');
    activeTypeFilter = 'all';
    
    filterAndRenderTimeline();
}

// Parse dates/relative time if necessary, otherwise use Google's formatted title
function formatRelativeDate(dateStr) {
    // Google release notes dates look like "June 16, 2026"
    return dateStr;
}

// Calculate Stats from Feed
function updateStats() {
    let featureCount = 0;
    let announcementCount = 0;
    let issueCount = 0;
    
    allEntries.forEach(entry => {
        entry.sub_updates.forEach(sub => {
            const type = sub.type.toLowerCase();
            if (type.includes('feature')) {
                featureCount++;
            } else if (type.includes('announcement')) {
                announcementCount++;
            } else if (type.includes('issue') || type.includes('bug') || type.includes('fix')) {
                issueCount++;
            }
        });
    });
    
    elements.statTotalDays.textContent = allEntries.length;
    elements.statFeatures.textContent = featureCount;
    elements.statAnnouncements.textContent = announcementCount;
    elements.statIssues.textContent = issueCount;
}

// Display last fetched timestamp
function updateLastUpdatedTime(source) {
    const now = new Date();
    const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const sourceLabel = source === 'cache' ? ' (cached)' : '';
    elements.lastUpdated.textContent = `Last synced: ${timeString}${sourceLabel}`;
}

// Filter and Render Release Notes
function filterAndRenderTimeline() {
    elements.timeline.innerHTML = '';
    let matchCount = 0;
    
    allEntries.forEach((entry, entryIndex) => {
        // Filter the sub_updates for this specific day
        const filteredSubUpdates = entry.sub_updates.filter(sub => {
            // 1. Type Filter
            let typeMatches = false;
            const typeLower = sub.type.toLowerCase();
            
            if (activeTypeFilter === 'all') {
                typeMatches = true;
            } else if (activeTypeFilter === 'feature') {
                typeMatches = typeLower.includes('feature');
            } else if (activeTypeFilter === 'announcement') {
                typeMatches = typeLower.includes('announcement');
            } else if (activeTypeFilter === 'issue') {
                typeMatches = typeLower.includes('issue') || typeLower.includes('bug') || typeLower.includes('fix');
            } else if (activeTypeFilter === 'other') {
                // If it's none of the above
                typeMatches = !typeLower.includes('feature') && 
                              !typeLower.includes('announcement') && 
                              !typeLower.includes('issue') && 
                              !typeLower.includes('bug') && 
                              !typeLower.includes('fix');
            }
            
            // 2. Search Keyword Filter
            let keywordMatches = false;
            if (!searchQuery) {
                keywordMatches = true;
            } else {
                const textContent = sub.text.toLowerCase();
                const typeText = sub.type.toLowerCase();
                const dateText = entry.date.toLowerCase();
                keywordMatches = textContent.includes(searchQuery) || 
                                 typeText.includes(searchQuery) || 
                                 dateText.includes(searchQuery);
            }
            
            return typeMatches && keywordMatches;
        });
        
        if (filteredSubUpdates.length > 0) {
            matchCount += filteredSubUpdates.length;
            
            // Create a Day container
            const dayBlock = document.createElement('div');
            dayBlock.className = 'day-block';
            dayBlock.style.animationDelay = `${entryIndex * 0.05}s`;
            
            // Header for the Day
            const dayHeader = document.createElement('div');
            dayHeader.className = 'day-header';
            
            const dayTitle = document.createElement('h3');
            dayTitle.className = 'day-title';
            dayTitle.textContent = formatRelativeDate(entry.date);
            
            const dayLine = document.createElement('div');
            dayLine.className = 'day-line';
            
            dayHeader.appendChild(dayTitle);
            dayHeader.appendChild(dayLine);
            dayBlock.appendChild(dayHeader);
            
            // Add individual cards for sub-updates on this day
            filteredSubUpdates.forEach((sub, subIndex) => {
                const card = createSubUpdateCard(entry, sub, entryIndex, subIndex);
                dayBlock.appendChild(card);
            });
            
            elements.timeline.appendChild(dayBlock);
        }
    });
    
    if (matchCount === 0) {
        showState('empty');
    } else {
        showState('timeline');
    }
}

// Helper to create HTML Card for each release note section
function createSubUpdateCard(entry, sub, entryIndex, subIndex) {
    const card = document.createElement('article');
    
    // Class names based on type
    const typeLower = sub.type.toLowerCase();
    let cardTypeClass = 'other';
    if (typeLower.includes('feature')) cardTypeClass = 'feature';
    else if (typeLower.includes('announcement')) cardTypeClass = 'announcement';
    else if (typeLower.includes('issue') || typeLower.includes('bug') || typeLower.includes('fix')) cardTypeClass = 'issue';
    
    card.className = `sub-update-card ${cardTypeClass}`;
    
    // Structure
    const headerRow = document.createElement('div');
    headerRow.className = 'card-header-row';
    
    const badge = document.createElement('span');
    badge.className = `badge ${cardTypeClass}`;
    badge.textContent = sub.type;
    headerRow.appendChild(badge);
    
    // Tweet button
    const tweetBtnContainer = document.createElement('div');
    tweetBtnContainer.className = 'tweet-btn-container';
    
    const tweetBtn = document.createElement('button');
    tweetBtn.className = 'btn-card-tweet';
    tweetBtn.innerHTML = `<i class="fa-brands fa-x-twitter"></i> Tweet`;
    
    // Event listener to open modal with pre-configured tweet
    tweetBtn.addEventListener('click', () => {
        openTweetModal(entry, sub);
    });
    
    tweetBtnContainer.appendChild(tweetBtn);
    headerRow.appendChild(tweetBtnContainer);
    card.appendChild(headerRow);
    
    // Body HTML Content
    const body = document.createElement('div');
    body.className = 'card-body';
    body.innerHTML = sub.html;
    
    // Ensure all links open in a new window
    body.querySelectorAll('a').forEach(link => {
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
        // Prevent clicking links from triggering card selection if we build it later
        link.addEventListener('click', (e) => e.stopPropagation());
    });
    
    card.appendChild(body);
    
    return card;
}

// Open Tweet Modal & Populate Content
function openTweetModal(entry, sub) {
    currentTweetDetails = { entry, sub };
    
    elements.modalPreviewDate.textContent = entry.date;
    elements.modalPreviewBadge.textContent = sub.type;
    
    // Apply styling to preview badge
    elements.modalPreviewBadge.className = 'preview-badge';
    const typeLower = sub.type.toLowerCase();
    if (typeLower.includes('feature')) elements.modalPreviewBadge.classList.add('text-feature');
    else if (typeLower.includes('announcement')) elements.modalPreviewBadge.classList.add('text-announcement');
    else if (typeLower.includes('issue') || typeLower.includes('bug') || typeLower.includes('fix')) elements.modalPreviewBadge.classList.add('text-issue');
    
    elements.modalPreviewContent.textContent = sub.text;
    
    // Pre-populate tweet composition text
    const defaultText = generateDefaultTweetText(entry.date, sub.type, sub.text, entry.link);
    elements.tweetTextarea.value = defaultText;
    
    // Show Modal
    elements.tweetModal.classList.remove('hidden');
    // Allow animation delay
    setTimeout(() => {
        elements.tweetModal.classList.add('active');
        elements.tweetTextarea.focus();
        updateCharCount();
    }, 50);
}

function closeTweetModal() {
    elements.tweetModal.classList.remove('active');
    setTimeout(() => {
        elements.tweetModal.classList.add('hidden');
        currentTweetDetails = null;
    }, 300);
}

// Generate optimized pre-populated tweet within limits
function generateDefaultTweetText(date, type, text, link) {
    const typePrefix = `BigQuery [${type}] (${date}): `;
    const suffix = `\n\n#GCP #BigQuery\n${link}`;
    
    // Standard link counts as 23 characters on Twitter, but standard text length check is simple.
    // Let's account for maximum characters: 280
    // Suffix characters: newline + newline + tags + newline + link (23 chars)
    // We should compute actual allowed characters for the main body
    const placeholderLinkLength = 23; // X/Twitter counts all links as 23 chars
    const baseTextLength = typePrefix.length + "\n\n#GCP #BigQuery\n".length + placeholderLinkLength;
    const maxBodyLength = 280 - baseTextLength;
    
    let bodyText = text;
    if (bodyText.length > maxBodyLength) {
        bodyText = bodyText.substring(0, maxBodyLength - 3) + '...';
    }
    
    return `${typePrefix}${bodyText}${suffix}`;
}

// Character counter utility taking into account Twitter link sizing rules
function calculateTwitterTextLength(text) {
    // Regex for URLs
    const urlRegex = /https?:\/\/[^\s]+/g;
    let length = text.replace(urlRegex, '').length;
    
    // Add 23 characters for each URL matched
    const urls = text.match(urlRegex);
    if (urls) {
        length += urls.length * 23;
    }
    
    return length;
}

function updateCharCount() {
    const text = elements.tweetTextarea.value;
    const length = calculateTwitterTextLength(text);
    
    elements.charCount.textContent = length;
    
    // Color code indicator
    elements.charCount.classList.remove('warning', 'danger');
    if (length > 280) {
        elements.charCount.classList.add('danger');
        elements.modalTweetBtn.disabled = true;
    } else {
        elements.modalTweetBtn.disabled = false;
        if (length > 250) {
            elements.charCount.classList.add('warning');
        }
    }
}

// Insert Hashtag at current cursor position or end
function insertHashtag(tag) {
    const text = elements.tweetTextarea.value;
    
    // If tag already exists, don't duplicate
    if (text.includes(tag)) {
        showToast(`Tag ${tag} is already in the tweet.`);
        return;
    }
    
    // Let's parse text: split into body and links/hashtags or just append before the link
    const lines = text.split('\n');
    let inserted = false;
    
    // Find the line containing the hashtags (usually the second to last line or contains GCP)
    for (let i = 0; i < lines.length; i++) {
        if (lines[i].includes('#GCP') || lines[i].includes('#BigQuery')) {
            lines[i] = lines[i] + ' ' + tag;
            inserted = true;
            break;
        }
    }
    
    if (inserted) {
        elements.tweetTextarea.value = lines.join('\n');
    } else {
        // Fallback: Append before URL link (last line)
        if (lines.length > 1 && lines[lines.length - 1].startsWith('http')) {
            lines.splice(lines.length - 1, 0, tag);
            elements.tweetTextarea.value = lines.join('\n');
        } else {
            elements.tweetTextarea.value = text + '\n' + tag;
        }
    }
    
    elements.tweetTextarea.focus();
    updateCharCount();
}

// Final Tweet Web Intent Trigger
function handleTweetPost() {
    const text = elements.tweetTextarea.value;
    const length = calculateTwitterTextLength(text);
    
    if (length > 280) {
        showToast("Tweet exceeds 280 character limit!", "error");
        return;
    }
    
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'width=550,height=420,toolbar=no,menubar=no,scrollbars=yes');
    
    closeTweetModal();
    showToast("Opening X/Twitter to share your update!");
}

// Show clean temporary Toast Message
let toastTimeout;
function showToast(message, type = 'success') {
    clearTimeout(toastTimeout);
    
    elements.toastMessage.textContent = message;
    elements.toast.className = 'toast'; // Reset
    
    if (type === 'error') {
        elements.toast.style.borderColor = 'var(--color-issue)';
        elements.toast.style.boxShadow = 'var(--shadow-lg), 0 0 15px rgba(239, 68, 68, 0.25)';
    } else {
        elements.toast.style.borderColor = 'var(--accent-blue)';
        elements.toast.style.boxShadow = 'var(--shadow-lg), var(--glow-blue)';
    }
    
    elements.toast.classList.add('active');
    
    toastTimeout = setTimeout(() => {
        elements.toast.classList.remove('active');
    }, 3500);
}
