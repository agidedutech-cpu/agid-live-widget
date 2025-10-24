<script>
    //<![CDATA[
    // Professional Live Matches Widget for Blogger - No Duplication
    class LiveMatchesWidget {
        constructor() {
            this.matches = [];
            this.filteredMatches = [];
            this.updateInterval = null;
            this.currentViewMode = 'timing'; // 'timing' or 'league'
            this.uniqueMatchIds = new Set();
            this.resizeTimeout = null;
            this.currentDayOffset = 0; // 0 = today, -1 = yesterday, +1 = tomorrow
            this.lazyLoadLimit = 10; // Number of matches to show initially
            this.visibleMatches = {}; // Track visible matches per section
            this.dayCheckInterval = null; // For automatic day progression
            this.lastKnownDate = new Date(); // Track the last known date for day progression
        }
        
        init() {
            console.log('Initializing Live Matches Widget...');
            this.extractMatches();
            this.filterMatchesForDay(this.currentDayOffset);
            this.renderWidget();
            this.setupTabFiltering();
            this.setupDayTabFiltering();
            this.setupViewModeToggle();
            this.setupResizeListener();
            this.startAutoUpdates();
            this.startDayProgressionCheck(); // Start checking for day changes
        }
        
        extractMatches() {
            const matchContainers = document.querySelectorAll('.match-data-container');
            this.matches = [];
            
            matchContainers.forEach(container => {
                const matchElements = container.querySelectorAll('.match-data');
                
                matchElements.forEach(el => {
                    const matchId = el.getAttribute('data-id');
                    
                    // Skip if we've already seen this ID to prevent duplicates
                    if (this.uniqueMatchIds.has(matchId)) {
                        console.warn(`Duplicate match ID detected: ${matchId}. Skipping.`);
                        return;
                    }
                    
                    this.uniqueMatchIds.add(matchId);
                    
                    const match = {
                        id: matchId,
                        team1: el.getAttribute('data-team1') || '',
                        team2: el.getAttribute('data-team2') || '',
                        logo1: el.getAttribute('data-logo1') || '',
                        logo2: el.getAttribute('data-logo2') || '',
                        score: el.getAttribute('data-score') || '0 - 0',
                        startTime: el.getAttribute('data-start'),
                        endTime: el.getAttribute('data-end'),
                        broadcast: (el.getAttribute('data-broadcast') || '').split(',').map(b => b.trim()),
                        type: el.getAttribute('data-type') || 'Friendly',
                        streamUrl: el.getAttribute('data-stream') || '#',
                        status: 'upcoming',
                        minute: ''
                    };
                    
                    if (match.team1 && match.team2 && match.startTime) {
                        this.matches.push(match);
                    }
                });
            });
            
            console.log(`Found ${this.matches.length} unique matches`);
        }
        
        filterMatchesForDay(dayOffset) {
            const now = new Date();
            const targetDate = new Date(now);
            targetDate.setDate(now.getDate() + dayOffset);
            
            const startOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 0, 0, 0, 0);
            const endOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 23, 59, 59, 999);
            
            this.filteredMatches = this.matches.filter(match => {
                const matchStartTime = new Date(match.startTime);
                // Only include matches that start on the target day
                return matchStartTime >= startOfDay && matchStartTime <= endOfDay;
            });
            
            console.log(`Filtered to ${this.filteredMatches.length} matches for day offset: ${dayOffset} (${this.getDayDisplayName(dayOffset)})`);
            
            // Reset lazy loading when day changes
            this.resetLazyLoading();
        }
        
        resetLazyLoading() {
            this.visibleMatches = {
                'all-matches-list': this.lazyLoadLimit,
                'live-matches-list': this.lazyLoadLimit,
                'upcoming-matches-list': this.lazyLoadLimit,
                'finished-matches-list': this.lazyLoadLimit
            };
        }
        
        getDayDisplayName(dayOffset) {
            const now = new Date();
            const targetDate = new Date(now);
            targetDate.setDate(now.getDate() + dayOffset);
            
            const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
            return targetDate.toLocaleDateString('en-US', options);
        }
        
        getDayTabName(dayOffset) {
            if (dayOffset === -1) return 'Yesterday';
            if (dayOffset === 0) return 'Today';
            if (dayOffset === 1) return 'Tomorrow';
            return `Day ${dayOffset}`;
        }
        
        renderWidget() {
            const widgetContainer = document.getElementById('live-matches-widget');
            if (!widgetContainer) return;
            
            widgetContainer.innerHTML = this.generateWidgetHTML();
            this.updateAllDisplays();
        }
        
        generateWidgetHTML() {
            const todayFormatted = this.getDayDisplayName(this.currentDayOffset);
            
            return `
            <div class="live-matches-container">
                <h2 class="boxstitle">Today's Important Matches</h2>
                <div class="current-date-display">${todayFormatted}</div>
                
               <!-- Day Tabs -->
<div class="day-tabs">
    <button class="day-tab ${this.currentDayOffset === -1 ? 'active' : ''}" data-day="-1">Yesterday</button>
    <button class="day-tab ${this.currentDayOffset === 0 ? 'active' : ''}" data-day="0">Today</button>
    <button class="day-tab ${this.currentDayOffset === 1 ? 'active' : ''}" data-day="1">Tomorrow</button>
</div>
                
                <div class="view-mode-selector">
                    <button class="view-mode-btn active" data-mode="timing">
                        <i class="fas fa-clock"></i> Sort by Time
                    </button>
                    <button class="view-mode-btn" data-mode="league">
                        <i class="fas fa-trophy"></i> Group by League
                    </button>
                </div>
                
                <div class="live-matches-tabs">
                    <button class="live-matches-tab active" data-tab="all">All Matches</button>
                    <button class="live-matches-tab" data-tab="live">Live Now</button>
                    <button class="live-matches-tab" data-tab="upcoming">Upcoming</button>
                    <button class="live-matches-tab" data-tab="finished">Finished</button>
                </div>
                
                <div class="live-matches-section active" id="all-matches-section" data-section="all">
                    <h2 class="live-matches-section-title">All Matches</h2>
                    <div class="live-matches-list" id="all-matches-list">
                        <div class="loading">
                            <div class="loading-spinner"></div>
                            <div>Loading matches...</div>
                        </div>
                    </div>
                    <div class="lazy-load-container" id="all-lazy-load"></div>
                </div>
                
                <div class="live-matches-section" id="live-matches-section" data-section="live">
                    <h2 class="live-matches-section-title">Live Matches <span class="live-indicator">LIVE</span></h2>
                    <div class="live-matches-list" id="live-matches-list"></div>
                    <div class="lazy-load-container" id="live-lazy-load"></div>
                </div>
                
                <div class="live-matches-section" id="upcoming-matches-section" data-section="upcoming">
                    <h2 class="live-matches-section-title">Upcoming Matches</h2>
                    <div class="live-matches-list" id="upcoming-matches-list"></div>
                    <div class="lazy-load-container" id="upcoming-lazy-load"></div>
                </div>
                
                <div class="live-matches-section" id="finished-matches-section" data-section="finished">
                    <h2 class="live-matches-section-title">Finished Matches</h2>
                    <div class="live-matches-list" id="finished-matches-list"></div>
                    <div class="lazy-load-container" id="finished-lazy-load"></div>
                </div>
            </div>`;
        }
        
        updateAllDisplays() {
            // Check if day progression is needed
            this.checkDayProgression();
            
            // Re-filter matches for current day offset
            this.filterMatchesForDay(this.currentDayOffset);
            
            const now = new Date();
            const categorizedMatches = {
                all: [],
                live: [],
                upcoming: [],
                finished: []
            };
            
            // Categorize each match into EXACTLY ONE category
            this.filteredMatches.forEach(match => {
                const startTime = new Date(match.startTime);
                const endTime = new Date(match.endTime);
                const timeToStart = (startTime - now) / (1000 * 60);
                const timeToEnd = (endTime - now) / (1000 * 60);
                
                match.displayTime = this.formatDisplayTime(startTime);
                
                // Assign match to exactly ONE category
                if (timeToStart <= 0 && timeToEnd > 0) {
                    // Match is LIVE
                    match.status = 'live';
                    const minutesPassed = Math.floor((now - startTime) / (1000 * 60));
                    match.minute = Math.min(90, Math.max(1, minutesPassed)) + "'";
                    categorizedMatches.live.push(match);
                } else if (timeToStart > 0) {
                    // Match is UPCOMING
                    match.status = timeToStart <= 30 ? 'soon' : 'upcoming';
                    match.minute = timeToStart <= 30 ? 'SOON' : '';
                    categorizedMatches.upcoming.push(match);
                } else {
                    // Match is FINISHED
                    match.status = 'finished';
                    match.minute = 'FT';
                    categorizedMatches.finished.push(match);
                }
                
                // Every match goes to 'all' category
                categorizedMatches.all.push(match);
            });
            
            // Sort all categories by start time
            Object.keys(categorizedMatches).forEach(key => {
                categorizedMatches[key].sort(this.sortByStartTime);
            });
            
            // Render each section with LAZY LOADING
            if (this.currentViewMode === 'league') {
                this.renderGroupedMatchesSection('all-matches-list', categorizedMatches.all);
            } else {
                this.renderMatchesSectionWithLazyLoad('all-matches-list', categorizedMatches.all);
            }
            
            this.renderMatchesSectionWithLazyLoad('live-matches-list', categorizedMatches.live);
            this.renderMatchesSectionWithLazyLoad('upcoming-matches-list', categorizedMatches.upcoming);
            this.renderMatchesSectionWithLazyLoad('finished-matches-list', categorizedMatches.finished);
            
            // Update section visibility
            this.updateSectionVisibility({
                live: categorizedMatches.live.length,
                upcoming: categorizedMatches.upcoming.length,
                finished: categorizedMatches.finished.length
            });
            
            // Update date display
            const todayFormatted = this.getDayDisplayName(this.currentDayOffset);
            const dateElement = document.querySelector('.current-date-display');
            if (dateElement) {
                dateElement.textContent = todayFormatted;
            }
            
            // Update day tabs active state
            this.updateDayTabs();
            
            // Trigger stream info update
            if (typeof updateStreamInfo === 'function') {
                updateStreamInfo();
            }
        }
        
        // Lazy loading implementation
        renderMatchesSectionWithLazyLoad(containerId, matches) {
            const container = document.getElementById(containerId);
            const lazyLoadContainer = document.getElementById(containerId.replace('-list', '-lazy-load'));
            if (!container) return;
            
            if (matches.length === 0) {
                container.innerHTML = '<div class="no-matches">No matches found in this category</div>';
                if (lazyLoadContainer) lazyLoadContainer.innerHTML = '';
                return;
            }
            
            // Get current visible limit
            const currentLimit = this.visibleMatches[containerId] || this.lazyLoadLimit;
            const matchesToShow = matches.slice(0, currentLimit);
            
            const html = matchesToShow.map(match => this.createMatchCard(match)).join('');
            container.innerHTML = html;
            
            // Show/hide load more button
            if (lazyLoadContainer) {
                if (matches.length > currentLimit) {
                    lazyLoadContainer.innerHTML = `
                        <button class="load-more-btn" data-container="${containerId}">
                            Load More Matches (${currentLimit}/${matches.length})
                            <i class="fas fa-chevron-down"></i>
                        </button>
                    `;
                    
                    // Add event listener
                    const loadMoreBtn = lazyLoadContainer.querySelector('.load-more-btn');
                    if (loadMoreBtn) {
                        loadMoreBtn.addEventListener('click', () => this.loadMoreMatches(containerId));
                    }
                } else {
                    lazyLoadContainer.innerHTML = '';
                }
            }
        }
        
        // Load more matches function
        loadMoreMatches(containerId) {
            // Increase the visible limit
            this.visibleMatches[containerId] = (this.visibleMatches[containerId] || this.lazyLoadLimit) + this.lazyLoadLimit;
            
            // Re-render the specific section
            this.updateAllDisplays();
        }
        
        // FIXED: Automatic day progression check
        checkDayProgression() {
            const now = new Date();
            const currentDate = now.toDateString();
            const lastKnownDate = this.lastKnownDate.toDateString();
            
            // Check if date has changed (new day)
            if (currentDate !== lastKnownDate) {
                console.log('Day changed detected! Updating day tabs...');
                
                // Update the last known date
                this.lastKnownDate = now;
                
                // Always reset to Today tab when day changes
                if (this.currentDayOffset !== 0) {
                    this.currentDayOffset = 0;
                    console.log('Automatically switched to Today tab due to day change');
                }
                
                // Force re-filtering and re-rendering
                this.filterMatchesForDay(this.currentDayOffset);
            }
        }
        
        // FIXED: Update day tabs visually
        updateDayTabs() {
            const dayTabs = document.querySelectorAll('.day-tab');
            dayTabs.forEach(tab => {
                const dayOffset = parseInt(tab.getAttribute('data-day'));
                if (dayOffset === this.currentDayOffset) {
                    tab.classList.add('active');
                } else {
                    tab.classList.remove('active');
                }
            });
        }
        
        // FIXED: Start day progression checking
        startDayProgressionCheck() {
            // Store initial date
            this.lastKnownDate = new Date();
            
            this.dayCheckInterval = setInterval(() => {
                this.checkDayProgression();
            }, 30000); // Check every 30 seconds
        }
        
        // FIXED: Setup day tab filtering with proper event handling
        setupDayTabFiltering() {
            // Use event delegation for better performance
            document.addEventListener('click', (e) => {
                if (e.target.classList.contains('day-tab')) {
                    const dayOffset = parseInt(e.target.getAttribute('data-day'));
                    
                    // Only update if different day is selected
                    if (dayOffset !== this.currentDayOffset) {
                        this.currentDayOffset = dayOffset;
                        this.updateAllDisplays();
                    }
                }
            });
        }
        
        sortByStartTime(a, b) {
            const timeA = new Date(a.startTime).getTime();
            const timeB = new Date(b.startTime).getTime();
            return timeA - timeB;
        }
        
        renderMatchesSection(containerId, matches) {
            const container = document.getElementById(containerId);
            if (!container) return;
            
            if (matches.length === 0) {
                container.innerHTML = '<div class="no-matches">No matches found in this category</div>';
                return;
            }
            
            const html = matches.map(match => this.createMatchCard(match)).join('');
            container.innerHTML = html;
        }
        
        renderGroupedMatchesSection(containerId, matches) {
            const container = document.getElementById(containerId);
            if (!container) return;
            
            if (matches.length === 0) {
                container.innerHTML = '<div class="no-matches">No matches found in this category</div>';
                return;
            }
            
            // Group matches by type/league
            const groupedMatches = {};
            matches.forEach(match => {
                const type = match.type.toUpperCase();
                
                if (!groupedMatches[type]) {
                    groupedMatches[type] = [];
                }
                groupedMatches[type].push(match);
            });
            
            // Sort groups and matches within groups
            const sortedGroups = Object.keys(groupedMatches).sort();
            let html = '';
            
            sortedGroups.forEach(groupType => {
                const groupMatches = groupedMatches[groupType];
                
                // Sort matches within group by start time
                groupMatches.sort(this.sortByStartTime);
                
                // Add group header
                html += '<div class="league-group">';
                html += `<div class="league-group-header">${this.getLeagueDisplayName(groupType)}</div>`;
                html += '<div class="league-group-matches">';
                
                // Add matches for this group
                html += groupMatches.map(match => this.createMatchCard(match)).join('');
                
                html += '</div></div>';
            });
            
            container.innerHTML = html;
        }
        
        getLeagueDisplayName(type) {
            const leagueNames = {
                'FRIENDLY': 'International Friendly',
                'WCQ': 'World Cup Qualifiers',
                'UCL': 'UEFA Champions League',
                'UEL': 'UEFA Europa League',
                'PL': 'Premier League',
                'LALIGA': 'La Liga',
                'SERIEA': 'Serie A',
                'BUNDESLIGA': 'Bundesliga',
                'LIGUE1': 'Ligue 1'
            };
            
            return leagueNames[type] || type;
        }
        
        createMatchCard(match) {
            const statusClass = `status-${match.status}`;
            const statusText = match.status.toUpperCase();
            
            const broadcastHTML = match.broadcast
                .filter(b => b.trim())
                .map(b => `<div class="broadcast-item">${b.trim()}</div>`)
                .join('');
            
            // Check if device is mobile
            const isMobile = window.innerWidth <= 768;
            
            if (isMobile) {
                // Mobile layout with individual team scores
                const scores = match.score.split(' - ');
                const team1Score = scores[0] || '0';
                const team2Score = scores[1] || '0';
                
                return `
                <div class="match-event" data-match-id="${match.id}" data-status="${match.status}">
                    <div class="match-header">
                        <div class="match-title">${match.team1} vs ${match.team2}</div>
                        <span class="match-type ${match.type.replace(/\s+/g, '-').toLowerCase()}">${match.type.toUpperCase()}</span>
                    </div>
                    <div class="match-content">
                        <a href="${match.streamUrl}" class="match-link" title="Watch ${match.team1} vs ${match.team2}"></a>
                        <div class="team-container">
                            <div class="team">
                                <div class="team-logo">
                                    <img src="${match.logo1}" alt="${match.team1}" onerror="this.src='https://via.placeholder.com/80/1a1a1a/ffffff?text=TEAM'" />
                                </div>
                                <div class="team-name">${match.team1}</div>
                                <div class="team-score">${team1Score}</div>
                            </div>
                            <div class="match-info">
                                <div class="match-time">${match.displayTime}</div>
                                <div class="match-score">${match.score}</div>
                                <div class="match-status ${statusClass}">${statusText}</div>
                                ${match.minute ? `<div class="match-minute">${match.minute}</div>` : ''}
                            </div>
                            <div class="team">
                                <div class="team-score">${team2Score}</div>
                                <div class="team-name">${match.team2}</div>
                                <div class="team-logo">
                                    <img src="${match.logo2}" alt="${match.team2}" onerror="this.src='https://via.placeholder.com/80/1a1a1a/ffffff?text=TEAM'" />
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="match-footer">
                        <div class="match-broadcast">${broadcastHTML}</div>
                    </div>
                </div>`;
            } else {
                // Desktop layout (original structure)
                return `
                <div class="match-event" data-match-id="${match.id}" data-status="${match.status}">
                    <div class="match-header">
                        <div class="match-title">${match.team1} vs ${match.team2}</div>
                        <span class="match-type ${match.type.replace(/\s+/g, '-').toLowerCase()}">${match.type.toUpperCase()}</span>
                    </div>
                    <div class="match-content">
                        <a href="${match.streamUrl}" class="match-link" title="Watch ${match.team1} vs ${match.team2}"></a>
                        <div class="team-container">
                            <div class="team">
                                <div class="team-logo">
                                    <img src="${match.logo1}" alt="${match.team1}" onerror="this.src='https://via.placeholder.com/80/1a1a1a/ffffff?text=TEAM'" />
                                </div>
                                <div class="team-name">${match.team1}</div>
                            </div>
                            <div class="match-info">
                                <div class="match-time">${match.displayTime}</div>
                                <div class="match-score">${match.score}</div>
                                <div class="match-status ${statusClass}">${statusText}</div>
                                ${match.minute ? `<div class="match-minute">${match.minute}</div>` : ''}
                            </div>
                            <div class="team">
                                <div class="team-logo">
                                    <img src="${match.logo2}" alt="${match.team2}" onerror="this.src='https://via.placeholder.com/80/1a1a1a/ffffff?text=TEAM'" />
                                </div>
                                <div class="team-name">${match.team2}</div>
                            </div>
                        </div>
                    </div>
                    <div class="match-footer">
                        <div class="match-broadcast">${broadcastHTML}</div>
                    </div>
                </div>`;
            }
        }
        
        formatDisplayTime(date) {
            const d = new Date(date);
            let hours = d.getHours();
            const minutes = d.getMinutes();
            const ampm = hours >= 12 ? 'PM' : 'AM';
            
            hours = hours % 12;
            hours = hours ? hours : 12;
            const formattedMinutes = minutes < 10 ? '0' + minutes : minutes;
            
            return `${hours}:${formattedMinutes} ${ampm}`;
        }
        
        updateSectionVisibility(counts) {
            const liveSection = document.getElementById('live-matches-section');
            const upcomingSection = document.getElementById('upcoming-matches-section');
            const finishedSection = document.getElementById('finished-matches-section');
            
            if (liveSection) {
                liveSection.style.display = counts.live > 0 ? 'block' : 'none';
                const liveIndicator = liveSection.querySelector('.live-indicator');
                if (liveIndicator) {
                    liveIndicator.style.display = counts.live > 0 ? 'inline-flex' : 'none';
                }
            }
            if (upcomingSection) upcomingSection.style.display = counts.upcoming > 0 ? 'block' : 'none';
            if (finishedSection) finishedSection.style.display = counts.finished > 0 ? 'block' : 'none';
        }
        
        setupTabFiltering() {
            const tabs = document.querySelectorAll('.live-matches-tab');
            const sections = document.querySelectorAll('.live-matches-section');
            
            tabs.forEach(tab => {
                tab.addEventListener('click', () => {
                    const targetTab = tab.getAttribute('data-tab');
                    
                    tabs.forEach(t => t.classList.remove('active'));
                    tab.classList.add('active');
                    
                    sections.forEach(section => {
                        section.classList.remove('active');
                        if (section.getAttribute('data-section') === targetTab) {
                            section.classList.add('active');
                        }
                    });
                });
            });
        }
        
        setupViewModeToggle() {
            setTimeout(() => {
                const viewModeButtons = document.querySelectorAll('.view-mode-btn');
                
                viewModeButtons.forEach(button => {
                    button.addEventListener('click', () => {
                        const mode = button.getAttribute('data-mode');
                        
                        viewModeButtons.forEach(btn => btn.classList.remove('active'));
                        button.classList.add('active');
                        
                        this.currentViewMode = mode;
                        this.updateAllDisplays();
                    });
                });
            }, 100);
        }
        
        setupResizeListener() {
            window.addEventListener('resize', () => {
                // Debounce the resize event to prevent excessive re-renders
                clearTimeout(this.resizeTimeout);
                this.resizeTimeout = setTimeout(() => {
                    this.updateAllDisplays();
                }, 250);
            });
        }
        
        startAutoUpdates() {
            this.updateInterval = setInterval(() => {
                this.updateAllDisplays();
            }, 30000); // Update every 30 seconds
        }
        
        // Cleanup intervals when needed
        destroy() {
            if (this.updateInterval) clearInterval(this.updateInterval);
            if (this.dayCheckInterval) clearInterval(this.dayCheckInterval);
        }
    }

    // Rest of your existing Stream Info functions remain the same...
    // Stream Info Integration Functions
    function updateStreamInfo() {
        // Check if LiveMatchesWidget is available and has matches
        if (typeof LiveMatchesWidget !== 'undefined' && window.liveMatchesWidgetInstance) {
            const widget = window.liveMatchesWidgetInstance;
            
            // Get the first match (you can modify this logic to get specific matches)
            if (widget.filteredMatches && widget.filteredMatches.length > 0) {
                const match = widget.filteredMatches[0]; // Get first match
                
                // Update the stream info section
                const infoCard = document.querySelector('.info-card');
                
                if (infoCard) {
                    // Update match details
                    infoCard.innerHTML = `
                        <h4>Stream Details</h4>
                        <p><strong>Match:</strong> ${match.team1} vs ${match.team2}</p>
                        <p><strong>Competition:</strong> ${match.type}</p>
                        <p><strong>Kick-off:</strong> ${match.displayTime}</p>
                        <p><strong>Status:</strong> <span id="matchStatus">${match.status.charAt(0).toUpperCase() + match.status.slice(1)}</span></p>
                    `;
                }
            }
        } else {
            // Fallback: Try to extract from page title or other elements
            updateStreamInfoFromPage();
        }
    }

    // Fallback function to extract match info from page content
    function updateStreamInfoFromPage() {
        const infoCard = document.querySelector('.info-card');
        if (!infoCard) return;
        
        // Try to get match info from various sources
        let matchInfo = {
            teams: 'Nottingham Forest vs Chelsea', // Default fallback
            competition: 'Premier League',
            time: '12:30 GMT',
            status: 'Live'
        };
        
        // Try to extract from page title
        const pageTitle = document.title;
        if (pageTitle.includes('vs')) {
            const vsIndex = pageTitle.indexOf('vs');
            matchInfo.teams = pageTitle.substring(0, vsIndex + 2).trim();
        }
        
        // Update the info card
        infoCard.innerHTML = `
            <h4>Stream Details</h4>
            <p><strong>Match:</strong> ${matchInfo.teams}</p>
            <p><strong>Competition:</strong> ${matchInfo.competition}</p>
            <p><strong>Kick-off:</strong> ${matchInfo.time}</p>
            <p><strong>Status:</strong> <span id="matchStatus">${matchInfo.status}</span></p>
        `;
    }

    // Function to initialize the stream info integration
    function initializeStreamInfoIntegration() {
        // Wait for LiveMatchesWidget to be initialized
        const checkWidget = setInterval(() => {
            if (typeof LiveMatchesWidget !== 'undefined' && window.liveMatchesWidgetInstance) {
                clearInterval(checkWidget);
                
                // Update stream info immediately
                updateStreamInfo();
                
                // Set up periodic updates (every 30 seconds)
                setInterval(updateStreamInfo, 30000);
                
                console.log('Stream info integration initialized');
            }
        }, 1000);
        
        // Fallback: If widget doesn't load within 10 seconds, use page content
        setTimeout(() => {
            if (!window.liveMatchesWidgetInstance) {
                clearInterval(checkWidget);
                updateStreamInfoFromPage();
                console.log('Using fallback stream info from page content');
            }
        }, 10000);
    }

    // Initialize when DOM is ready
    document.addEventListener('DOMContentLoaded', () => {
        const widget = new LiveMatchesWidget();
        widget.init();
        
        // Store the widget instance globally for access
        window.liveMatchesWidgetInstance = widget;
        
        // Initialize stream info integration
        initializeStreamInfoIntegration();
    });
//]]>
</script>
