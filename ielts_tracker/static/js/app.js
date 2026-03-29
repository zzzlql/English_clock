/**
 * IELTS English Clock - Main Application JavaScript
 */

// ===== State Management =====
const AppState = {
    currentPage: 'dashboard',
    data: null,
    achievements: [],
    allAchievements: [],
    calendar: {
        currentDate: new Date()
    },
    isLoading: false,
    cache: {
        data: null,
        achievements: null,
        timestamp: {}
    }
};

// ===== Cache Management =====
const CacheManager = {
    CACHE_DURATION: 5 * 60 * 1000, // 5 minutes

    set(key, value) {
        AppState.cache[key] = value;
        AppState.cache.timestamp[key] = Date.now();
    },

    get(key) {
        const timestamp = AppState.cache.timestamp[key];
        if (!timestamp || Date.now() - timestamp > this.CACHE_DURATION) {
            return null;
        }
        return AppState.cache[key];
    },

    clear(key) {
        delete AppState.cache[key];
        delete AppState.cache.timestamp[key];
    },

    clearAll() {
        AppState.cache = { data: null, achievements: null, timestamp: {} };
    }
};

// ===== Loading State Management =====
const LoadingManager = {
    show() {
        AppState.isLoading = true;
        const loader = document.getElementById('loadingIndicator');
        if (loader) loader.style.display = 'flex';
    },

    hide() {
        AppState.isLoading = false;
        const loader = document.getElementById('loadingIndicator');
        if (loader) loader.style.display = 'none';
    }
};

// ===== API Helpers =====
const API = {
    async get(url, useCache = true) {
        const cacheKey = url;
        if (useCache) {
            const cached = CacheManager.get(cacheKey);
            if (cached) return cached;
        }

        try {
            LoadingManager.show();
            const response = await fetch(url);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const data = await response.json();
            if (useCache) CacheManager.set(cacheKey, data);
            return data;
        } catch (error) {
            console.error(`API GET error: ${url}`, error);
            throw error;
        } finally {
            LoadingManager.hide();
        }
    },

    async post(url, data = {}) {
        try {
            LoadingManager.show();
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(data)
            });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const result = await response.json();
            CacheManager.clearAll();
            return result;
        } catch (error) {
            console.error(`API POST error: ${url}`, error);
            throw error;
        } finally {
            LoadingManager.hide();
        }
    },

    async delete(url) {
        try {
            LoadingManager.show();
            const response = await fetch(url, {
                method: 'DELETE'
            });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const result = await response.json();
            CacheManager.clearAll();
            return result;
        } catch (error) {
            console.error(`API DELETE error: ${url}`, error);
            throw error;
        } finally {
            LoadingManager.hide();
        }
    }
};

// ===== Toast Notification Manager =====
const Toast = {
    show(message, type = 'info', duration = 3000) {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.textContent = message;
        toast.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 12px 20px;
            background: ${type === 'success' ? '#22c55e' : type === 'error' ? '#ef4444' : '#3b82f6'};
            color: white;
            border-radius: 8px;
            box-shadow: 0 4px 6px rgba(0,0,0,0.1);
            z-index: 9999;
            animation: slideIn 0.3s ease;
        `;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), duration);
    },

    success(message) { this.show(message, 'success'); },
    error(message) { this.show(message, 'error'); },
    info(message) { this.show(message, 'info'); }
};

// ===== Utility Functions =====
function formatDate(date = new Date()) {
    const options = { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' };
    return date.toLocaleDateString('zh-CN', options);
}

function getWeekDates() {
    const dates = [];
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        dates.push(date);
    }
    return dates;
}

function generateHeatmap() {
    const container = document.getElementById('heatmapContainer');
    if (!container) return;

    container.innerHTML = '';
    const checkInHistory = AppState.data?.check_in_history || [];
    const today = new Date();

    // Generate last 90 days
    for (let i = 89; i >= 0; i--) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        const dateStr = date.toISOString().split('T')[0];
        const dayDiv = document.createElement('div');
        dayDiv.className = 'heatmap-day';
        dayDiv.title = dateStr;

        // Check if this date is in check-in history
        const isCheckedIn = checkInHistory.includes(dateStr);
        const dayOfWeek = date.getDay();

        // Weekend highlighting
        if (dayOfWeek === 0 || dayOfWeek === 6) {
            dayDiv.style.opacity = '0.7';
        }

        if (isCheckedIn) {
            // Random intensity for visual variety
            const intensity = Math.floor(Math.random() * 3) + 2;
            dayDiv.classList.add(`level-${intensity}`);
        } else {
            dayDiv.classList.add('level-0');
        }

        container.appendChild(dayDiv);
    }
}

// ===== Page Navigation =====
function setupNavigation() {
    const navItems = document.querySelectorAll('.nav-item');

    navItems.forEach(item => {
        item.addEventListener('click', () => {
            const page = item.dataset.page;

            // Update nav state
            navItems.forEach(n => n.classList.remove('active'));
            item.classList.add('active');

            // Update page visibility
            document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
            document.getElementById(page).classList.add('active');

            AppState.currentPage = page;

            // Load page-specific data
            loadPageData(page);
        });
    });
}

function loadPageData(page) {
    switch (page) {
        case 'dashboard':
            loadDashboard();
            break;
        case 'mistakes':
            loadMistakes();
            break;
        case 'statistics':
            loadStatistics();
            break;
        case 'achievements':
            loadAchievements();
            break;
    }
}

// ===== Dashboard Functions =====
function loadDashboard() {
    if (!AppState.data) return;

    // Update date display
    const dateDisplay = document.querySelector('.date-display');
    if (dateDisplay) {
        dateDisplay.textContent = formatDate();
    }

    // Update streak - 立即更新数字
    const streakNumber = document.getElementById('streakNumber');
    if (streakNumber) {
        streakNumber.textContent = AppState.data.streak.current;
        // 添加动画效果
        streakNumber.style.transition = 'transform 0.3s ease';
        streakNumber.style.transform = 'scale(1.1)';
        setTimeout(() => {
            streakNumber.style.transform = 'scale(1)';
        }, 300);
    }

    // Update stats
    updateDashboardStats();

    // Update streak history
    updateStreakHistory();

    // Check if already checked in today
    updateCheckinButton();

    // Load achievements preview
    loadAchievementsPreview();

    // Load calendar
    loadCalendar();
}

function updateDashboardStats() {
    const stats = AppState.data.stats;

    const totalCheckinsEl = document.getElementById('totalCheckins');
    const wordsLearnedEl = document.getElementById('wordsLearned');
    const studyMinutesEl = document.getElementById('studyMinutes');
    const mistakeCountEl = document.getElementById('mistakeCount');

    if (totalCheckinsEl) {
        totalCheckinsEl.textContent = stats.total_check_ins;
        // 添加数字变化动画
        totalCheckinsEl.style.transition = 'transform 0.3s ease';
        totalCheckinsEl.style.transform = 'scale(1.1)';
        setTimeout(() => {
            totalCheckinsEl.style.transform = 'scale(1)';
        }, 300);
    }
    if (wordsLearnedEl) wordsLearnedEl.textContent = stats.words_learned;
    if (studyMinutesEl) studyMinutesEl.textContent = stats.total_study_minutes;
    if (mistakeCountEl) mistakeCountEl.textContent = AppState.data.mistakes.length;

    // 更新连续打卡天数
    const streakNumber = document.getElementById('streakNumber');
    if (streakNumber) {
        streakNumber.textContent = AppState.data.streak.current;
    }
}

function updateStreakHistory() {
    const container = document.getElementById('streakHistory');
    if (!container) return;

    container.innerHTML = '';
    const weekDates = getWeekDates();
    const checkInHistory = AppState.data.check_in_history || [];

    const dayNames = ['日', '一', '二', '三', '四', '五', '六'];

    weekDates.forEach(date => {
        const dateStr = date.toISOString().split('T')[0];
        const dayDiv = document.createElement('div');
        dayDiv.className = 'streak-day';
        dayDiv.textContent = dayNames[date.getDay()];

        if (checkInHistory.includes(dateStr)) {
            dayDiv.classList.add('active');
        }

        container.appendChild(dayDiv);
    });
}

function updateCheckinButton() {
    const btn = document.getElementById('checkinBtn');
    const checkinIcon = document.getElementById('checkinIcon');
    const checkinText = document.getElementById('checkinText');
    const checkinSuccess = document.getElementById('checkinSuccess');

    const today = new Date().toISOString().split('T')[0];
    const isCheckedIn = AppState.data.check_in_history.includes(today);

    if (isCheckedIn) {
        // 已打卡状态：隐藏按钮，显示成功标记
        if (btn) {
            btn.style.display = 'none';
        }
        if (checkinIcon) {
            checkinIcon.style.display = 'none';
        }
        if (checkinText) {
            checkinText.style.display = 'none';
        }
        if (checkinSuccess) {
            checkinSuccess.style.display = 'flex';
        }
    } else {
        // 未打卡状态：显示正常按钮
        if (btn) {
            btn.style.display = 'flex';
            btn.disabled = false;
        }
        if (checkinIcon) {
            checkinIcon.textContent = '✨';
            checkinIcon.style.fontSize = '48px';
        }
        if (checkinText) {
            checkinText.textContent = '今日打卡';
            checkinText.style.color = 'var(--text-secondary)';
        }
        if (checkinSuccess) {
            checkinSuccess.style.display = 'none';
        }
    }
}

function loadAchievementsPreview() {
    const container = document.getElementById('achievementsPreview');
    if (!container) return;

    const unlockedIds = AppState.data.achievements || [];

    if (unlockedIds.length === 0) {
        container.innerHTML = '<p class="empty-state">暂无成就，继续努力！</p>';
        return;
    }

    const allAchievements = [
        {'id': 'first_checkin', 'name': '初次打卡', 'desc': '完成第一次打卡', 'icon': '🎉'},
        {'id': 'streak_3', 'name': '三日连击', 'desc': '连续打卡 3 天', 'icon': '🔥'},
        {'id': 'streak_7', 'name': '周坚持者', 'desc': '连续打卡 7 天', 'icon': '⭐'},
        {'id': 'streak_14', 'name': '半月冠军', 'desc': '连续打卡 14 天', 'icon': '🏆'},
        {'id': 'streak_30', 'name': '月度传奇', 'desc': '连续打卡 30 天', 'icon': '👑'},
        {'id': 'checkin_10', 'name': '十次成就', 'desc': '累计打卡 10 次', 'icon': '💪'},
        {'id': 'checkin_50', 'name': '五十次里程碑', 'desc': '累计打卡 50 次', 'icon': '🌟'},
        {'id': 'checkin_100', 'name': '百日学士', 'desc': '累计打卡 100 次', 'icon': '🎓'},
    ];

    const unlocked = allAchievements.filter(a => unlockedIds.includes(a.id));
    const recent = unlocked.slice(-3).reverse();

    container.innerHTML = recent.map(a => {
        return '<div class="achievement-preview-item unlocked">' +
            '<span class="achievement-preview-icon">' + a.icon + '</span>' +
            '<div class="achievement-preview-info">' +
            '<div class="achievement-preview-name">' + a.name + '</div>' +
            '<div class="achievement-preview-desc">' + a.desc + '</div>' +
            '</div></div>';
    }).join('');
}

// ===== Calendar Functions =====
function loadCalendar() {
    const container = document.getElementById('calendarDays');
    const monthLabel = document.getElementById('calendarMonth');
    if (!container || !monthLabel) return;

    const { currentDate } = AppState.calendar;
    const checkInHistory = AppState.data.check_in_history || [];

    // Get year and month
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    // Update month label
    monthLabel.textContent = `${year}年${month + 1}月`;

    // Get first day of month and total days
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();

    // Get today's date for highlighting (use local date)
    const today = new Date();
    const todayStr = formatDateToYYYYMMDD(today);

    // Clear container
    container.innerHTML = '';

    // Add empty cells for days before first day
    for (let i = 0; i < firstDay; i++) {
        const emptyCell = document.createElement('div');
        emptyCell.className = 'calendar-day empty';
        container.appendChild(emptyCell);
    }

    // Add day cells
    for (let day = 1; day <= totalDays; day++) {
        const date = new Date(year, month, day);
        const dateStr = formatDateToYYYYMMDD(date);
        const dayCell = document.createElement('div');
        dayCell.className = 'calendar-day';

        const isCheckedIn = checkInHistory.includes(dateStr);
        const isToday = dateStr === todayStr;

        if (isCheckedIn) {
            dayCell.classList.add('checked-in');
        }
        if (isToday) {
            dayCell.classList.add('today');
        }

        dayCell.textContent = day;
        dayCell.title = dateStr;
        container.appendChild(dayCell);
    }
}

// Helper function to format date as YYYY-MM-DD using local time
function formatDateToYYYYMMDD(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function setupCalendar() {
    const prevBtn = document.getElementById('prevMonth');
    const nextBtn = document.getElementById('nextMonth');

    if (prevBtn) {
        prevBtn.addEventListener('click', () => {
            // 切换到上个月
            AppState.calendar.currentDate.setMonth(AppState.calendar.currentDate.getMonth() - 1);
            loadCalendar();
        });
    }

    if (nextBtn) {
        nextBtn.addEventListener('click', () => {
            // 切换到下个月
            const threeMonthsAgo = new Date();
            threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

            if (AppState.calendar.currentDate >= threeMonthsAgo) {
                AppState.calendar.currentDate.setMonth(AppState.calendar.currentDate.getMonth() + 1);
                loadCalendar();
            } else {
                alert('最多只能查看过去 3 个月的记录');
            }
        });
    }
}

// ===== Check-in Function =====
function setupCheckin() {
    const btn = document.getElementById('checkinBtn');
    if (!btn) return;

    btn.addEventListener('click', async () => {
        // 防止重复点击
        if (btn.disabled || btn.style.display === 'none') return;

        try {
            // 先禁用按钮防止重复点击
            btn.disabled = true;

            const result = await API.post('/api/checkin');

            // 无论成功还是失败，都重新加载数据
            AppState.data = await API.get('/api/data', false);

            if (result.success) {
                Toast.success(result.message);
                // Show success animation first
                showSuccessOverlay(result);

                // Update UI with fresh data
                setTimeout(() => {
                    updateCheckinButton();
                    updateDashboardStats();
                    updateStreakHistory();
                    loadAchievementsPreview();
                }, 500);
            } else {
                Toast.info(result.message);
                // 已经打卡过了，直接更新 UI
                updateCheckinButton();
                updateDashboardStats();
            }
        } catch (error) {
            console.error('Check-in error:', error);
            Toast.error('打卡失败，请重试');
            btn.disabled = false;
        }
    });
}

function showSuccessOverlay(result) {
    const overlay = document.getElementById('successOverlay');
    const streakCount = document.getElementById('successStreakCount');
    const achievementsContainer = document.getElementById('successAchievements');

    if (streakCount) streakCount.textContent = result.streak;

    const allAchievements = [
        {'id': 'first_checkin', 'name': '初次打卡', 'desc': '完成第一次打卡', 'icon': '🎉'},
        {'id': 'streak_3', 'name': '三日连击', 'desc': '连续打卡 3 天', 'icon': '🔥'},
        {'id': 'streak_7', 'name': '周坚持者', 'desc': '连续打卡 7 天', 'icon': '⭐'},
        {'id': 'streak_14', 'name': '半月冠军', 'desc': '连续打卡 14 天', 'icon': '🏆'},
        {'id': 'streak_30', 'name': '月度传奇', 'desc': '连续打卡 30 天', 'icon': '👑'},
        {'id': 'checkin_10', 'name': '十次成就', 'desc': '累计打卡 10 次', 'icon': '💪'},
        {'id': 'checkin_50', 'name': '五十次里程碑', 'desc': '累计打卡 50 次', 'icon': '🌟'},
        {'id': 'checkin_100', 'name': '百日学士', 'desc': '累计打卡 100 次', 'icon': '🎓'},
    ];

    // Show new achievements
    if (result.new_achievements && result.new_achievements.length > 0) {
        achievementsContainer.innerHTML = result.new_achievements.map(a => {
            const achievement = allAchievements.find(ac => ac.id === a.id);
            return '<div class="success-achievement">' +
                '<span class="success-achievement-icon">' + (achievement ? achievement.icon : '🏆') + '</span>' +
                '<div class="success-achievement-info">' +
                '<div class="success-achievement-name">' + (achievement ? achievement.name : a.name) + '</div>' +
                '<div class="success-achievement-desc">' + (achievement ? achievement.desc : a.desc) + '</div>' +
                '</div></div>';
        }).join('');
    } else {
        if (achievementsContainer) achievementsContainer.innerHTML = '';
    }

    // Show overlay
    overlay.classList.add('active');

    // Create confetti
    createConfetti();

    // Auto hide after 3 seconds
    setTimeout(() => {
        overlay.classList.remove('active');
    }, 4000);
}

function createConfetti() {
    const container = document.getElementById('confettiContainer');
    if (!container) return;
    container.innerHTML = '';

    const colors = ['#6366f1', '#ec4899', '#22c55e', '#fbbf24', '#14b8a6', '#ef4444'];

    for (let i = 0; i < 50; i++) {
        const confetti = document.createElement('div');
        confetti.className = 'confetti';
        confetti.style.left = Math.random() * 100 + '%';
        confetti.style.background = colors[Math.floor(Math.random() * colors.length)];
        confetti.style.animationDelay = Math.random() * 0.5 + 's';
        confetti.style.transform = 'rotate(' + (Math.random() * 360) + 'deg)';

        // Random shape
        if (Math.random() > 0.5) {
            confetti.style.borderRadius = '50%';
        }

        container.appendChild(confetti);
    }
}

// ===== Mistakes Functions =====
function loadMistakes() {
    const container = document.getElementById('mistakesList');
    if (!container) return;

    const mistakes = AppState.data.mistakes || [];

    if (mistakes.length === 0) {
        container.innerHTML = '<div class="empty-state">' +
            '<span class="empty-icon">📝</span>' +
            '<p>暂无错题记录</p></div>';
        return;
    }

    container.innerHTML = mistakes.map(m => {
        return '<div class="mistake-item" data-category="' + m.category + '" data-id="' + m.id + '">' +
            '<div class="mistake-header">' +
            '<span class="mistake-category ' + m.category + '">' + getCategoryName(m.category) + '</span>' +
            '<div class="mistake-actions">' +
            '<button class="action-btn" onclick="reviewMistake(\'' + m.id + '\')">' +
            (m.reviewed ? '✓ 已复习' : '标记复习') +
            '</button>' +
            '<button class="action-btn delete" onclick="deleteMistake(\'' + m.id + '\')">删除</button>' +
            '</div></div>' +
            '<div class="mistake-content">' +
            '<div class="mistake-question">' + escapeHtml(m.question) + '</div>' +
            '<div class="mistake-answers">' +
            '<div class="mistake-answer user">' +
            '<div class="mistake-answer-label">你的答案</div>' +
            escapeHtml(m.user_answer) +
            '</div>' +
            '<div class="mistake-answer correct">' +
            '<div class="mistake-answer-label">正确答案</div>' +
            escapeHtml(m.correct_answer) +
            '</div></div>' +
            (m.explanation ? '<div class="mistake-explanation"><strong>解析：</strong>' + escapeHtml(m.explanation) + '</div>' : '') +
            '</div>' +
            '<div class="mistake-meta">' +
            '<span class="mistake-date">📅 ' + m.created_at + '</span>' +
            '<span class="review-status ' + (m.reviewed ? 'reviewed' : '') + '">' +
            (m.reviewed ? '✓' : '○') + ' 复习 ' + (m.review_count || 0) + ' 次' +
            '</span></div></div>';
    }).reverse().join('');
}

function getCategoryName(category) {
    const names = {
        'word': '📝 单词',
        'reading': '📖 阅读',
        'listening': '🎧 听力',
        'writing': '✍️ 写作',
        'speaking': '🎤 口语'
    };
    return names[category] || category;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function setupMistakes() {
    // Filter tabs
    const filterTabs = document.querySelectorAll('.filter-tab');
    filterTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            filterTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');

            const filter = tab.dataset.filter;
            const items = document.querySelectorAll('.mistake-item');

            items.forEach(item => {
                if (filter === 'all' || item.dataset.category === filter) {
                    item.style.display = 'block';
                } else {
                    item.style.display = 'none';
                }
            });
        });
    });

    // Add mistake modal
    const addBtn = document.getElementById('addMistakeBtn');
    const modal = document.getElementById('addMistakeModal');
    const closeBtn = document.getElementById('closeModalBtn');
    const cancelBtn = document.getElementById('cancelMistakeBtn');
    const saveBtn = document.getElementById('saveMistakeBtn');

    if (addBtn) {
        addBtn.addEventListener('click', () => {
            modal.classList.add('active');
        });
    }

    function closeModal() {
        modal.classList.remove('active');
        const form = document.getElementById('addMistakeForm');
        if (form) form.reset();
    }

    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (cancelBtn) cancelBtn.addEventListener('click', closeModal);

    // Word lookup functionality
    const lookupBtn = document.getElementById('lookupWordBtn');
    const wordInput = document.getElementById('mistakeWord');
    const categorySelect = document.getElementById('mistakeCategory');
    const questionInput = document.getElementById('mistakeQuestion');
    const wordResult = document.getElementById('wordResult');
    const wordPronunciation = document.getElementById('wordPronunciation');
    const wordDefinition = document.getElementById('wordDefinition');

    // Auto-fill question when word is looked up
    async function lookupWord() {
        const word = wordInput.value.trim();
        if (!word) {
            alert('请输入要查询的单词');
            return;
        }

        lookupBtn.disabled = true;
        lookupBtn.textContent = '查询中...';
        wordResult.style.display = 'none';

        try {
            // Use backend proxy to avoid CORS issues
            const response = await fetch(`/api/lookup-word?word=${encodeURIComponent(word)}`);
            const data = await response.json();

            if (data.success) {
                // Got result - display Chinese translation, phonetic, and examples
                let displayText = '';

                if (data.phonetic) {
                    wordPronunciation.textContent = `音标: ${data.phonetic}`;
                } else {
                    wordPronunciation.textContent = '';
                }

                // Format definition with examples
                let definitionText = data.definition || '';

                // Add examples if available
                if (data.examples && data.examples.length > 0) {
                    definitionText += '\n\n例句:';
                    data.examples.forEach(example => {
                        if (example.en && example.zh) {
                            definitionText += `\n  • ${example.en}\n    ${example.zh}`;
                        } else {
                            definitionText += `\n  • ${example.en || example}`;
                        }
                    });
                }

                wordDefinition.textContent = definitionText;
                wordResult.style.display = 'block';

                // Auto-fill question and answers
                if (!questionInput.value) {
                    questionInput.value = word;
                }
                if (!document.getElementById('mistakeUserAnswer').value) {
                    document.getElementById('mistakeUserAnswer').value = '待填写';
                }
                if (!document.getElementById('mistakeCorrectAnswer').value) {
                    // Use Chinese definition for correct answer
                    document.getElementById('mistakeCorrectAnswer').value = data.definition || '待填写';
                }
            } else {
                // No result found
                wordPronunciation.textContent = '暂无法自动查询';
                wordDefinition.textContent = data.error || '未找到该单词';
                wordResult.style.display = 'block';
            }
        } catch (error) {
            console.error('Word lookup error:', error);
            Toast.error('查询失败，请检查网络连接');
            wordResult.style.display = 'block';
        } finally {
            lookupBtn.disabled = false;
            lookupBtn.textContent = '查询';
        }
    }

    if (lookupBtn) {
        lookupBtn.addEventListener('click', lookupWord);
    }

    // Lookup on Enter key
    if (wordInput) {
        wordInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                lookupWord();
            }
        });
    }

    // Show/hide word fields based on category
    function updateCategoryFields() {
        const category = categorySelect.value;
        const wordField = wordInput.closest('.form-group');
        if (category === 'word') {
            wordField.style.display = 'block';
        } else {
            wordField.style.display = 'none';
            wordResult.style.display = 'none';
        }
    }

    if (categorySelect) {
        categorySelect.addEventListener('change', updateCategoryFields);
        // Initialize
        updateCategoryFields();
    }

    if (saveBtn) {
        saveBtn.addEventListener('click', async () => {
            const category = document.getElementById('mistakeCategory').value;
            const question = document.getElementById('mistakeQuestion').value;
            const userAnswer = document.getElementById('mistakeUserAnswer').value;
            const correctAnswer = document.getElementById('mistakeCorrectAnswer').value;
            const explanation = document.getElementById('mistakeExplanation').value;

            if (!question || !userAnswer || !correctAnswer) {
                Toast.info('请填写必填项');
                return;
            }

            try {
                await API.post('/api/mistake', {
                    category,
                    question,
                    user_answer: userAnswer,
                    correct_answer: correctAnswer,
                    explanation
                });

                Toast.success('错题已保存');
                // Reload data
                AppState.data = await API.get('/api/data', false);
                loadMistakes();
                closeModal();
                updateDashboardStats();
            } catch (error) {
                console.error('Save mistake error:', error);
                Toast.error('保存失败，请重试');
            }
        });
    }

    // Close modal on backdrop click
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target.classList.contains('modal-backdrop')) {
                closeModal();
            }
        });
    }
}

// Global functions for onclick handlers
window.reviewMistake = async function(id) {
    try {
        await API.post('/api/mistake/' + id + '/review');
        Toast.success('已标记为复习');
        AppState.data = await API.get('/api/data', false);
        loadMistakes();
    } catch (error) {
        console.error('Review mistake error:', error);
        Toast.error('操作失败，请重试');
    }
};

window.deleteMistake = async function(id) {
    if (!confirm('确定要删除这道错题吗？')) return;

    try {
        await API.delete('/api/mistake/' + id);
        Toast.success('已删除');
        AppState.data = await API.get('/api/data', false);
        loadMistakes();
        updateDashboardStats();
    } catch (error) {
        console.error('Delete mistake error:', error);
        Toast.error('删除失败，请重试');
    }
};

// ===== Statistics Functions =====
function loadStatistics() {
    if (!AppState.data) return;

    const stats = AppState.data.stats;
    const streak = AppState.data.streak;

    const statTotalCheckinsEl = document.getElementById('statTotalCheckins');
    const statLongestStreakEl = document.getElementById('statLongestStreak');
    const statStudyMinutesEl = document.getElementById('statStudyMinutes');
    const statWordsLearnedEl = document.getElementById('statWordsLearned');

    if (statTotalCheckinsEl) statTotalCheckinsEl.textContent = stats.total_check_ins;
    if (statLongestStreakEl) statLongestStreakEl.textContent = streak.longest;
    if (statStudyMinutesEl) statStudyMinutesEl.textContent = stats.total_study_minutes;
    if (statWordsLearnedEl) statWordsLearnedEl.textContent = stats.words_learned;

    // Generate heatmap
    generateHeatmap();

    // Update efficiency bars (mock data for now)
    updateEfficiencyBars();

    // Setup action buttons
    setupStatsActions();
}

function updateEfficiencyBars() {
    const mistakes = AppState.data.mistakes || [];

    // Count mistakes by category
    const counts = {
        listening: 0,
        reading: 0,
        writing: 0,
        speaking: 0
    };

    mistakes.forEach(m => {
        if (counts[m.category] !== undefined) {
            counts[m.category]++;
        }
    });

    // Calculate total for percentage
    const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;

    // Update bars (inverse - more mistakes = lower progress)
    const categories = ['listening', 'reading', 'writing', 'speaking'];
    categories.forEach(cat => {
        const percentage = Math.round(100 - (counts[cat] / total) * 100);
        const fill = document.querySelector('.' + cat + '-fill');
        const value = document.getElementById(cat + 'Progress');

        if (fill && value) {
            setTimeout(() => {
                fill.style.width = percentage + '%';
                value.textContent = percentage + '%';
            }, 100);
        }
    });
}

function setupStatsActions() {
    const viewReportBtn = document.getElementById('viewReportBtn');
    const exportDataBtn = document.getElementById('exportDataBtn');

    if (viewReportBtn) {
        viewReportBtn.addEventListener('click', async () => {
            try {
                const response = await API.get('/api/report', false);
                if (response.success) {
                    showReportModal(response.report);
                } else {
                    Toast.error('生成报告失败');
                }
            } catch (error) {
                console.error('Report error:', error);
                Toast.error('生成报告失败');
            }
        });
    }

    if (exportDataBtn) {
        exportDataBtn.addEventListener('click', () => {
            try {
                window.location.href = '/api/export';
                Toast.success('数据导出中...');
            } catch (error) {
                console.error('Export error:', error);
                Toast.error('导出失败');
            }
        });
    }
}

function showReportModal(report) {
    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
        <div class="modal-content" style="max-width: 500px;">
            <div class="modal-header">
                <h2>📊 周学习报告</h2>
                <button class="modal-close" onclick="this.closest('.modal-backdrop').remove()">✕</button>
            </div>
            <div class="modal-body" style="padding: 20px;">
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
                    <div style="background: var(--bg-card); padding: 12px; border-radius: 8px;">
                        <div style="font-size: 12px; color: var(--text-muted);">本周打卡</div>
                        <div style="font-size: 24px; font-weight: bold; color: var(--primary-color);">${report.week_checkins}</div>
                    </div>
                    <div style="background: var(--bg-card); padding: 12px; border-radius: 8px;">
                        <div style="font-size: 12px; color: var(--text-muted);">当前连续</div>
                        <div style="font-size: 24px; font-weight: bold; color: var(--success-color);">${report.current_streak}</div>
                    </div>
                    <div style="background: var(--bg-card); padding: 12px; border-radius: 8px;">
                        <div style="font-size: 12px; color: var(--text-muted);">学习时长</div>
                        <div style="font-size: 24px; font-weight: bold; color: var(--warning-color);">${report.total_study_minutes}</div>
                    </div>
                    <div style="background: var(--bg-card); padding: 12px; border-radius: 8px;">
                        <div style="font-size: 12px; color: var(--text-muted);">正确率</div>
                        <div style="font-size: 24px; font-weight: bold; color: var(--accent-color);">${report.accuracy}%</div>
                    </div>
                </div>
                <div style="margin-top: 16px; padding: 12px; background: var(--bg-card); border-radius: 8px; font-size: 14px;">
                    <p>📚 学习词汇: ${report.words_learned}</p>
                    <p>❓ 做题数: ${report.questions_answered}</p>
                    <p>🎯 成就数: ${report.achievements_count}</p>
                    <p>📌 错题数: ${report.mistakes_count}</p>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
    });
}

// ===== Achievements Functions =====
function loadAchievements() {
    const container = document.getElementById('achievementsGrid');
    if (!container) return;

    const unlockedIds = AppState.data.achievements || [];

    const allAchievements = [
        {'id': 'first_checkin', 'name': '初次打卡', 'desc': '完成第一次打卡', 'icon': '🎉'},
        {'id': 'streak_3', 'name': '三日连击', 'desc': '连续打卡 3 天', 'icon': '🔥'},
        {'id': 'streak_7', 'name': '周坚持者', 'desc': '连续打卡 7 天', 'icon': '⭐'},
        {'id': 'streak_14', 'name': '半月冠军', 'desc': '连续打卡 14 天', 'icon': '🏆'},
        {'id': 'streak_30', 'name': '月度传奇', 'desc': '连续打卡 30 天', 'icon': '👑'},
        {'id': 'checkin_10', 'name': '十次成就', 'desc': '累计打卡 10 次', 'icon': '💪'},
        {'id': 'checkin_50', 'name': '五十次里程碑', 'desc': '累计打卡 50 次', 'icon': '🌟'},
        {'id': 'checkin_100', 'name': '百日学士', 'desc': '累计打卡 100 次', 'icon': '🎓'},
    ];

    // Update stats
    const unlockedCountEl = document.getElementById('unlockedCount');
    const totalCountEl = document.getElementById('totalCount');
    const completionRateEl = document.getElementById('completionRate');

    if (unlockedCountEl) unlockedCountEl.textContent = unlockedIds.length;
    if (totalCountEl) totalCountEl.textContent = allAchievements.length;
    if (completionRateEl) completionRateEl.textContent =
        Math.round((unlockedIds.length / allAchievements.length) * 100) + '%';

    container.innerHTML = allAchievements.map(a => {
        const unlocked = unlockedIds.includes(a.id);
        return '<div class="achievement-card ' + (unlocked ? 'unlocked' : 'locked') + '">' +
            '<div class="achievement-card-icon">' + a.icon + '</div>' +
            '<div class="achievement-card-name">' + a.name + '</div>' +
            '<div class="achievement-card-desc">' + a.desc + '</div>' +
            '<div class="achievement-card-status">' +
            (unlocked ? '✓ 已解锁' : '🔒 未解锁') +
            '</div></div>';
    }).join('');
}

// ===== Initialize Application =====
async function initApp() {
    try {
        // Load initial data
        AppState.data = await API.get('/api/data', true);

        // Setup UI
        setupNavigation();
        setupCheckin();
        setupMistakes();
        setupCalendar();

        // Load initial page
        loadDashboard();

        // Set initial date
        const dateDisplay = document.querySelector('.date-display');
        if (dateDisplay) {
            dateDisplay.textContent = formatDate();
        }

        console.log('IELTS English Clock initialized successfully!');
    } catch (error) {
        console.error('Failed to initialize app:', error);
        Toast.error('应用初始化失败，请刷新页面重试');
    }
}

// Start the application when DOM is ready
document.addEventListener('DOMContentLoaded', initApp);
