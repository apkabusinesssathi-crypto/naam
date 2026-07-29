const defaultSettings = {
  dailyGoal: 2000,
  masterGoal: 100000000,
  theme: "light",
};

const quotes = [
  "राधे नाम ही सबसे बड़ा धन है।",
  "एक नाम भी व्यर्थ नहीं जाता।",
  "सतत जाप से मन शुद्ध होता है।",
  "राधे, हर चरण में विश्वास रखो।",
  "नाम जाप से भीतर की शांति मिलती है।",
];

class StorageService {
  constructor() {
    this.settingsKey = "radhe-naam-settings";
    this.activeKey = "radhe-naam-active";
    this.sessionsKey = "radhe-naam-sessions";
    this.summariesKey = "radhe-naam-summaries";
  }

  async init() {
    return true;
  }

  async saveSettings(settings) {
    try {
      localStorage.setItem(this.settingsKey, JSON.stringify(settings));
    } catch {}
  }

  async loadSettings() {
    try {
      const raw = localStorage.getItem(this.settingsKey);
      if (!raw) return { ...defaultSettings };
      const parsed = JSON.parse(raw);
      return { ...defaultSettings, ...parsed };
    } catch {
      return { ...defaultSettings };
    }
  }

  async saveActiveSession(session) {
    try {
      localStorage.setItem(this.activeKey, JSON.stringify(session));
    } catch {}
    return session;
  }

  async loadActiveSession() {
    try {
      const raw = localStorage.getItem(this.activeKey);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  async clearActiveSession() {
    try {
      localStorage.removeItem(this.activeKey);
    } catch {}
  }

  async saveSession(session) {
    try {
      const sessions = await this.getSessions();
      const filtered = sessions.filter((item) => item.id !== session.id);
      const next = [session, ...filtered];
      localStorage.setItem(this.sessionsKey, JSON.stringify(next));
    } catch {}
    return session;
  }

  async getSessions() {
    try {
      const raw = localStorage.getItem(this.sessionsKey);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  async getDailySummaries() {
    try {
      const raw = localStorage.getItem(this.summariesKey);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  async saveDailySummary(summary) {
    try {
      const summaries = await this.getDailySummaries();
      const filtered = summaries.filter((item) => item.date !== summary.date);
      const next = [...filtered, summary].sort((a, b) => a.date.localeCompare(b.date));
      localStorage.setItem(this.summariesKey, JSON.stringify(next));
    } catch {}
    return summary;
  }
}

class App {
  constructor() {
    this.storage = new StorageService();
    this.settings = { ...defaultSettings };
    this.state = {
      activeSession: null,
      sessions: [],
      summaries: [],
      currentCount: 0,
      reportTab: "daily",
      timer: null,
    };
    this.refs = {};
    this.bindDom();
  }

  bindDom() {
    this.refs.currentCount = document.getElementById("currentCount");
    this.refs.startButton = document.getElementById("startButton");
    this.refs.pauseButton = document.getElementById("pauseButton");
    this.refs.resetButton = document.getElementById("resetButton");
    this.refs.editTargetButton = document.getElementById("editTargetButton");
    this.refs.editDailyGoalButton = document.getElementById("editDailyGoalButton");
    this.refs.editMasterGoalButton = document.getElementById("editMasterGoalButton");
    this.refs.themeSelect = document.getElementById("themeSelect");
    this.refs.statusBadge = document.getElementById("statusBadge");
    this.refs.quoteText = document.getElementById("quoteText");
    this.refs.sessionCount = document.getElementById("sessionCount");
    this.refs.targetValue = document.getElementById("targetValue");
    this.refs.progressRing = document.getElementById("progressRing");
    this.refs.todayCountCard = document.getElementById("todayCountCard");
    this.refs.todayGoalCard = document.getElementById("todayGoalCard");
    this.refs.lifetimeCard = document.getElementById("lifetimeCard");
    this.refs.remainingCard = document.getElementById("remainingCard");
    this.refs.sessionCard = document.getElementById("sessionCard");
    this.refs.streakCard = document.getElementById("streakCard");
    this.refs.bestDayCard = document.getElementById("bestDayCard");
    this.refs.averageCard = document.getElementById("averageCard");
    this.refs.reportTabs = document.getElementById("reportTabs");
    this.refs.reportContent = document.getElementById("reportContent");
    this.refs.historySearch = document.getElementById("historySearch");
    this.refs.historyList = document.getElementById("historyList");
  }

  async init() {
    await this.storage.init();
    this.settings = await this.storage.loadSettings();
    this.applyTheme(this.settings.theme);

    if (this.refs.themeSelect) {
      this.refs.themeSelect.value = this.settings.theme || "light";
    }

    const [sessions, summaries, active] = await Promise.all([
      this.storage.getSessions(),
      this.storage.getDailySummaries(),
      this.storage.loadActiveSession(),
    ]);

    this.state.sessions = sessions.sort((a, b) => b.startTime - a.startTime);
    this.state.summaries = summaries.sort((a, b) => a.date.localeCompare(b.date));
    this.state.activeSession = active ? { ...active } : null;
    this.state.currentCount = this.state.activeSession?.count || 0;

    this.bindEvents();
    this.render();

    if (this.state.activeSession && !this.state.activeSession.isPaused) {
      this.startTimer();
    }
  }

  bindEvents() {
    if (this.refs.startButton) this.refs.startButton.addEventListener("click", () => this.startSession());
    if (this.refs.pauseButton) this.refs.pauseButton.addEventListener("click", () => this.pauseSession());
    if (this.refs.resetButton) this.refs.resetButton.addEventListener("click", () => this.resetSession());
    if (this.refs.editTargetButton) this.refs.editTargetButton.addEventListener("click", () => this.editTarget());
    if (this.refs.editDailyGoalButton) this.refs.editDailyGoalButton.addEventListener("click", () => this.editDailyGoal());
    if (this.refs.editMasterGoalButton) this.refs.editMasterGoalButton.addEventListener("click", () => this.editMasterGoal());

    if (this.refs.themeSelect) {
      this.refs.themeSelect.addEventListener("change", (event) => {
        this.settings.theme = event.target.value;
        this.applyTheme(this.settings.theme);
        this.storage.saveSettings(this.settings);
      });
    }

    if (this.refs.reportTabs) {
      this.refs.reportTabs.addEventListener("click", (event) => {
        const button = event.target.closest("[data-tab]");
        if (!button) return;
        this.state.reportTab = button.dataset.tab;
        this.renderReport();
        this.updateTabState();
      });
    }

    if (this.refs.historySearch) {
      this.refs.historySearch.addEventListener("input", () => this.renderHistory());
    }
  }

  applyTheme(theme) {
    document.body.dataset.theme = theme || "light";
    this.settings.theme = theme || "light";
  }

  async startSession() {
    if (!this.state.activeSession) {
      this.state.activeSession = {
        id: this.uuid(),
        startTime: Date.now(),
        endTime: null,
        target: this.settings.dailyGoal,
        completedCount: 0,
        pauseCount: 0,
        durationMs: 0,
        count: 0,
        isPaused: false,
        lastTickAt: Date.now(),
      };
      this.state.currentCount = 0;
    } else {
      this.state.activeSession.isPaused = false;
      this.state.activeSession.lastTickAt = Date.now();
    }

    this.state.currentCount = this.state.activeSession.count || 0;
    this.startTimer();
    await this.storage.saveActiveSession(this.state.activeSession);
    this.render();
  }

  async pauseSession() {
    if (!this.state.activeSession || this.state.activeSession.isPaused) return;
    clearInterval(this.state.timer);
    this.state.activeSession.isPaused = true;
    this.state.activeSession.pauseCount += 1;
    this.state.currentCount = this.state.activeSession.count || 0;
    await this.storage.saveActiveSession(this.state.activeSession);
    this.render();
  }

  async resetSession() {
    if (!this.state.activeSession && this.state.currentCount === 0) return;
    clearInterval(this.state.timer);
    await this.storage.clearActiveSession();
    this.state.activeSession = null;
    this.state.currentCount = 0;
    this.render();
  }

  async editTarget() {
    const value = prompt("Set target count", this.settings.dailyGoal);
    if (value === null) return;
    const numeric = Number(value);
    if (!Number.isFinite(numeric) || numeric <= 0) return;
    this.settings.dailyGoal = Math.floor(numeric);
    await this.storage.saveSettings(this.settings);
    if (this.state.activeSession) {
      this.state.activeSession.target = this.settings.dailyGoal;
      await this.storage.saveActiveSession(this.state.activeSession);
    }
    this.render();
  }

  async editDailyGoal() {
    const value = prompt("Set daily goal", this.settings.dailyGoal);
    if (value === null) return;
    const numeric = Number(value);
    if (!Number.isFinite(numeric) || numeric <= 0) return;
    this.settings.dailyGoal = Math.floor(numeric);
    await this.storage.saveSettings(this.settings);
    this.render();
  }

  async editMasterGoal() {
    const value = prompt("Set master lifetime goal", this.settings.masterGoal);
    if (value === null) return;
    const numeric = Number(value);
    if (!Number.isFinite(numeric) || numeric <= 0) return;
    this.settings.masterGoal = Math.floor(numeric);
    await this.storage.saveSettings(this.settings);
    this.render();
  }

  startTimer() {
    clearInterval(this.state.timer);
    this.state.timer = setInterval(() => {
      this.tick();
    }, 1000);
  }

  async tick() {
    if (!this.state.activeSession || this.state.activeSession.isPaused) return;

    this.state.activeSession.count += 1;
    this.state.currentCount = this.state.activeSession.count;
    this.state.activeSession.durationMs += 1000;
    this.state.activeSession.lastTickAt = Date.now();

    if (this.state.activeSession.count >= this.state.activeSession.target) {
      await this.finishSession();
      return;
    }

    await this.storage.saveActiveSession(this.state.activeSession);
    this.render();
  }

  async finishSession() {
    clearInterval(this.state.timer);
    if (!this.state.activeSession) return;

    const session = { ...this.state.activeSession };
    session.endTime = Date.now();
    session.completed = true;
    session.completedCount = session.count;
    session.status = "completed";

    await this.storage.saveSession(session);
    await this.updateDailySummary(session);
    await this.storage.clearActiveSession();

    this.state.sessions = [session, ...this.state.sessions.filter((item) => item.id !== session.id)];
    this.state.activeSession = null;
    this.state.currentCount = 0;

    this.render();
  }

  async updateDailySummary(session) {
    const date = this.dateKey(new Date(session.startTime));
    const existing = this.state.summaries.find((item) => item.date === date);
    const summary = {
      date,
      totalNaam: (existing?.totalNaam || 0) + session.completedCount,
      sessions: (existing?.sessions || 0) + 1,
      durationMs: (existing?.durationMs || 0) + session.durationMs,
    };

    await this.storage.saveDailySummary(summary);
    this.state.summaries = this.state.summaries.filter((item) => item.date !== date);
    this.state.summaries.push(summary);
    this.state.summaries.sort((a, b) => a.date.localeCompare(b.date));
  }

  render() {
    this.renderCounter();
    this.renderDashboard();
    this.renderReport();
    this.renderHistory();
    this.renderQuote();
    this.syncControlState();
    this.updateTabState();
  }

  syncControlState() {
    if (!this.refs.startButton || !this.refs.pauseButton || !this.refs.statusBadge) return;

    if (!this.state.activeSession) {
      this.refs.startButton.textContent = "Start";
      this.refs.pauseButton.textContent = "Pause";
      this.refs.statusBadge.textContent = "Ready";
      return;
    }

    if (this.state.activeSession.isPaused) {
      this.refs.startButton.textContent = "Resume";
      this.refs.pauseButton.textContent = "Paused";
      this.refs.statusBadge.textContent = "Paused";
    } else {
      this.refs.startButton.textContent = "Running";
      this.refs.pauseButton.textContent = "Pause";
      this.refs.statusBadge.textContent = "Counting";
    }
  }

  renderCounter() {
    const displayCount = this.state.activeSession ? this.state.activeSession.count : this.state.currentCount;

    if (this.refs.currentCount) this.refs.currentCount.textContent = displayCount.toLocaleString();
    if (this.refs.sessionCount) this.refs.sessionCount.textContent = displayCount.toLocaleString();
    if (this.refs.targetValue) this.refs.targetValue.textContent = this.settings.dailyGoal.toLocaleString();

    const progress = Math.min(100, (displayCount / this.settings.dailyGoal) * 100);
    if (this.refs.progressRing) {
      this.refs.progressRing.style.setProperty("--progress", progress);
    }
  }

  renderDashboard() {
    const todayDate = this.dateKey(new Date());
    const todaySummary = this.state.summaries.find((item) => item.date === todayDate) || { totalNaam: 0, sessions: 0 };
    const activeToday = this.state.activeSession && this.isSameDay(this.state.activeSession.startTime, new Date()) ? this.state.activeSession.count : 0;
    const todayTotal = (todaySummary.totalNaam || 0) + activeToday;

    const lifetimeTotal =
      this.state.sessions.reduce((sum, session) => sum + (session.completedCount || 0), 0) +
      (this.state.activeSession ? this.state.activeSession.count : 0);
    const remaining = Math.max(0, this.settings.masterGoal - lifetimeTotal);

    if (this.refs.todayCountCard) this.refs.todayCountCard.textContent = todayTotal.toLocaleString();
    if (this.refs.todayGoalCard) this.refs.todayGoalCard.textContent = this.settings.dailyGoal.toLocaleString();
    if (this.refs.lifetimeCard) this.refs.lifetimeCard.textContent = lifetimeTotal.toLocaleString();
    if (this.refs.remainingCard) this.refs.remainingCard.textContent = remaining.toLocaleString();
    if (this.refs.sessionCard) this.refs.sessionCard.textContent = (this.state.activeSession ? this.state.activeSession.count : 0).toLocaleString();
    if (this.refs.streakCard) this.refs.streakCard.textContent = this.computeStreak().toString();
    if (this.refs.bestDayCard) this.refs.bestDayCard.textContent = this.computeBestDay().toLocaleString();
    if (this.refs.averageCard) this.refs.averageCard.textContent = this.computeAveragePerDay().toLocaleString();
  }

  renderQuote() {
    const today = this.dateKey(new Date());
    const index = this.hashCode(today) % quotes.length;
    if (this.refs.quoteText) this.refs.quoteText.textContent = quotes[index];
  }

  renderReport() {
    const tab = this.state.reportTab;
    let html = "";

    if (tab === "daily") {
      const today = this.dateKey(new Date());
      const summary = this.state.summaries.find((item) => item.date === today) || { totalNaam: 0, sessions: 0, durationMs: 0 };
      const todayCount = (summary.totalNaam || 0) + (this.state.activeSession && this.isSameDay(this.state.activeSession.startTime, new Date()) ? this.state.activeSession.count : 0);
      html = `
        <div class="report-card">
          <strong>Today</strong>
          <p>Total Naam: ${todayCount.toLocaleString()}</p>
          <p>Sessions: ${(summary.sessions || 0) + (this.state.activeSession && this.isSameDay(this.state.activeSession.startTime, new Date()) ? 1 : 0)}</p>
          <p>Time spent: ${this.formatDuration(summary.durationMs || 0)}</p>
          <p>Completion: ${this.formatPercent(todayCount, this.settings.dailyGoal)}%</p>
        </div>
      `;
    } else if (tab === "weekly") {
      const week = this.weekSummary();
      html = `
        <div class="report-card">
          <strong>Week</strong>
          <p>Total Naam: ${week.total.toLocaleString()}</p>
          <p>Average: ${week.average.toLocaleString()}</p>
          <p>Best Day: ${week.bestDay.toLocaleString()}</p>
          <p>Worst Day: ${week.worstDay.toLocaleString()}</p>
        </div>
      `;
    } else if (tab === "monthly") {
      const month = this.monthSummary();
      html = `
        <div class="report-card">
          <strong>Month</strong>
          <p>Total Naam: ${month.total.toLocaleString()}</p>
          <p>Average: ${month.average.toLocaleString()}</p>
          <p>Best Day: ${month.bestDay.toLocaleString()}</p>
          <p>Worst Day: ${month.worstDay.toLocaleString()}</p>
        </div>
      `;
    } else if (tab === "yearly") {
      const year = this.yearSummary();
      html = `
        <div class="report-card">
          <strong>Year</strong>
          <p>Total Naam: ${year.total.toLocaleString()}</p>
          <p>Average: ${year.average.toLocaleString()}</p>
          <p>Best Day: ${year.bestDay.toLocaleString()}</p>
          <p>Worst Day: ${year.worstDay.toLocaleString()}</p>
        </div>
      `;
    } else {
      const life = this.lifetimeSummary();
      html = `
        <div class="report-card">
          <strong>Lifetime</strong>
          <p>Total Naam: ${life.total.toLocaleString()}</p>
          <p>Average per day: ${life.average.toLocaleString()}</p>
          <p>Best Day: ${life.bestDay.toLocaleString()}</p>
          <p>Days since started: ${life.daysSinceStarted}</p>
        </div>
      `;
    }

    if (this.refs.reportContent) {
      this.refs.reportContent.innerHTML = html;
    }
  }

  renderHistory() {
    if (!this.refs.historyList || !this.refs.historySearch) return;

    const query = this.refs.historySearch.value.trim().toLowerCase();
    const sessions = this.state.sessions.filter((session) => {
      const haystack = `${this.formatDate(new Date(session.startTime))} ${session.completedCount} ${session.id}`.toLowerCase();
      return haystack.includes(query);
    });

    if (!sessions.length) {
      this.refs.historyList.innerHTML = "<div class='empty-state'>No history yet.</div>";
      return;
    }

    this.refs.historyList.innerHTML = `
      <div class="history-list">
        ${sessions.slice(0, 20).map((session) => `
          <div class="history-item">
            <div>
              <strong>${this.formatDate(new Date(session.startTime))}</strong>
              <div class="meta">${this.formatDuration(session.durationMs || 0)} • ${session.completedCount.toLocaleString()} Naam</div>
            </div>
            <div class="meta">${session.target.toLocaleString()} target</div>
          </div>
        `).join("")}
      </div>
    `;
  }

  computeStreak() {
    const dates = new Set(this.state.summaries.map((item) => item.date));
    let streak = 0;
    for (let i = 0; i < 365; i += 1) {
      const day = new Date();
      day.setDate(day.getDate() - i);
      const key = this.dateKey(day);
      if (dates.has(key)) {
        streak += 1;
      } else {
        break;
      }
    }
    return streak;
  }

  computeBestDay() {
    return this.state.summaries.reduce((best, item) => {
      return item.totalNaam > best ? item.totalNaam : best;
    }, 0);
  }

  computeAveragePerDay() {
    if (!this.state.summaries.length) return 0;
    const total = this.state.summaries.reduce((sum, item) => sum + item.totalNaam, 0);
    return Math.round(total / this.state.summaries.length);
  }

  weekSummary() {
    const now = new Date();
    const last7 = [];
    for (let i = 6; i >= 0; i -= 1) {
      const day = new Date(now);
      day.setDate(now.getDate() - i);
      const key = this.dateKey(day);
      const summary = this.state.summaries.find((item) => item.date === key);
      last7.push(summary?.totalNaam || 0);
    }
    const total = last7.reduce((sum, value) => sum + value, 0);
    return {
      total,
      average: Math.round(total / 7),
      bestDay: Math.max(...last7),
      worstDay: Math.min(...last7),
    };
  }

  monthSummary() {
    const now = new Date();
    const month = now.getMonth();
    const year = now.getFullYear();
    const summaries = this.state.summaries.filter((item) => {
      const [y, m] = item.date.split("-").map(Number);
      return y === year && m - 1 === month;
    });
    const total = summaries.reduce((sum, item) => sum + item.totalNaam, 0);
    return {
      total,
      average: Math.round(total / Math.max(1, summaries.length)),
      bestDay: summaries.reduce((best, item) => Math.max(best, item.totalNaam), 0),
      worstDay: summaries.reduce((worst, item) => Math.min(worst, item.totalNaam), 0),
    };
  }

  yearSummary() {
    const now = new Date();
    const year = now.getFullYear();
    const summaries = this.state.summaries.filter((item) => Number(item.date.slice(0, 4)) === year);
    const total = summaries.reduce((sum, item) => sum + item.totalNaam, 0);
    return {
      total,
      average: Math.round(total / Math.max(1, summaries.length)),
      bestDay: summaries.reduce((best, item) => Math.max(best, item.totalNaam), 0),
      worstDay: summaries.reduce((worst, item) => Math.min(worst, item.totalNaam), 0),
    };
  }

  lifetimeSummary() {
    const total = this.state.summaries.reduce((sum, item) => sum + item.totalNaam, 0);
    const earliest = this.state.summaries[0]?.date;
    const daysSinceStarted = earliest ? Math.max(1, Math.floor((Date.now() - new Date(earliest).getTime()) / (1000 * 60 * 60 * 24)) + 1) : 0;
    return {
      total,
      average: Math.round(total / Math.max(1, daysSinceStarted)),
      bestDay: this.computeBestDay(),
      daysSinceStarted,
    };
  }

  updateTabState() {
    if (!this.refs.reportTabs) return;
    this.refs.reportTabs.querySelectorAll(".tab").forEach((button) => {
      button.classList.toggle("active", button.dataset.tab === this.state.reportTab);
    });
  }

  hashCode(value) {
    let hash = 0;
    for (let i = 0; i < value.length; i += 1) {
      hash = (hash << 5) - hash + value.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash);
  }

  isSameDay(timestamp, date) {
    const first = new Date(timestamp);
    const second = new Date(date);
    return first.getFullYear() === second.getFullYear() &&
      first.getMonth() === second.getMonth() &&
      first.getDate() === second.getDate();
  }

  dateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  formatDate(date) {
    return new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric" }).format(date);
  }

  formatDuration(ms) {
    if (!ms) return "0s";
    const sec = Math.floor(ms / 1000);
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return [h > 0 ? `${h}h` : "", m > 0 ? `${m}m` : "", s > 0 ? `${s}s` : ""].filter(Boolean).join(" ");
  }

  formatPercent(value, total) {
    if (!total) return "0";
    return ((value / total) * 100).toFixed(1);
  }

  uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return `session-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }
}

window.addEventListener("DOMContentLoaded", async () => {
  const app = new App();
  await app.init();
  window.app = app;
});