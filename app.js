
// StudySprint - Smart Study Planner

const form = document.getElementById("studyForm");

const dateInput = document.getElementById("date");
const subjectInput = document.getElementById("subject");
const minutesInput = document.getElementById("minutes");
const confidenceInput = document.getElementById("confidence");

const dashboard = document.getElementById("dashboard");
const historyBox = document.getElementById("history");

const SUBJECTS = [
    "Maths", "Science", "English",
    "Social Studies", "Computer"
];

let sessions = JSON.parse(
    localStorage.getItem("studySessions") || "[]"
);

let weeklyGoal = Number(
    localStorage.getItem("weeklyGoal") || 10
);

let editingId = null;

// Get today's date in local time
function todayString() {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

dateInput.value = todayString();
dateInput.max = todayString();

// Save records
function saveData() {
    localStorage.setItem(
        "studySessions",
        JSON.stringify(sessions)
    );
}

// Check valid calendar dates
function validDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const [y, m, d] = value.split("-").map(Number);
    const check = new Date(y, m - 1, d);

    return check.getFullYear() === y &&
        check.getMonth() === m - 1 &&
        check.getDate() === d &&
        value <= todayString();
}

// Get the last 7 days, including today
function isLastSevenDays(date) {
    const today = new Date(todayString() + "T00:00:00");
    const sessionDate = new Date(date + "T00:00:00");

    const difference =
        (today - sessionDate) / 86400000;

    return difference >= 0 && difference < 7;
}

// Format minutes as hours
function formatHours(minutes) {
    return (minutes / 60).toFixed(1) + " hrs";
}

// Add or update a study session
form.addEventListener("submit", function(event) {
    event.preventDefault();

    const date = dateInput.value;
    const subject = subjectInput.value;
    const minutes = Number(minutesInput.value);
    const confidence = Number(confidenceInput.value);

    if (!validDate(date)) {
        alert("Please enter a valid date, not in the future.");
        return;
    }

    if (!SUBJECTS.includes(subject)) {
        alert("Please select a subject.");
        return;
    }

    if (!Number.isInteger(minutes) || minutes <= 0) {
        alert("Minutes must be a positive whole number.");
        return;
    }

    if (!Number.isInteger(confidence) ||
        confidence < 1 || confidence > 5) {
        alert("Confidence must be between 1 and 5.");
        return;
    }

    if (editingId !== null) {
        sessions = sessions.map(session =>
            session.id === editingId
                ? { ...session, date, subject, minutes, confidence }
                : session
        );

        editingId = null;
    } else {
        sessions.push({
            id: Date.now().toString(),
            date,
            subject,
            minutes,
            confidence
        });
    }

    saveData();
    form.reset();
    dateInput.value = todayString();

    document.getElementById("submitButton").textContent =
        "Add Session";

    document.getElementById("cancelEdit").hidden = true;

    render();
});

// Set up edit cancellation
const cancelButton = document.createElement("button");
cancelButton.type = "button";
cancelButton.id = "cancelEdit";
cancelButton.textContent = "Cancel Edit";
cancelButton.hidden = true;
form.appendChild(cancelButton);

cancelButton.addEventListener("click", function() {
    editingId = null;
    form.reset();
    dateInput.value = todayString();

    document.getElementById("submitButton").textContent =
        "Add Session";

    cancelButton.hidden = true;
});

// Calculate dashboard information
function renderDashboard() {
    const recent = sessions.filter(
        s => isLastSevenDays(s.date)
    );

    const totalMinutes = recent.reduce(
        (sum, s) => sum + s.minutes, 0
    );

    // Average confidence for each subject
    const averages = {};

    sessions.forEach(s => {
        if (!averages[s.subject]) {
            averages[s.subject] = {
                total: 0,
                count: 0
            };
        }

        averages[s.subject].total += s.confidence;
        averages[s.subject].count++;
    });

    let weakest = "Not enough data";
    let lowestAverage = Infinity;

    Object.entries(averages).forEach(([subject, data]) => {
        const average = data.total / data.count;

        if (average < lowestAverage) {
            lowestAverage = average;
            weakest = subject;
        }
    });

    // Weekly subject chart
    let chart = "";

    SUBJECTS.forEach(subject => {
        const minutes = recent
            .filter(s => s.subject === subject)
            .reduce((sum, s) => sum + s.minutes, 0);

        const percentage = totalMinutes > 0
            ? (minutes / totalMinutes) * 100
            : 0;

        chart += `
            <p><strong>${subject}</strong> -
            ${formatHours(minutes)}</p>
            <div style="background:#e5e7eb;height:12px;border-radius:10px;">
                <div style="background:#4338ca;
                    width:${percentage}%;height:12px;
                    border-radius:10px;"></div>
            </div>
        `;
    });

    // Smart alerts
    const scienceSessions = sessions.filter(
        s => s.subject === "Science"
    );

    let scienceAlert = "";

    if (scienceSessions.length === 0) {
        scienceAlert =
            "You haven't studied Science yet. Time to revise it!";
    } else {
        const latestScience = scienceSessions
            .map(s => s.date)
            .sort()
            .pop();

        const days = Math.floor(
            (new Date(todayString() + "T00:00:00") -
            new Date(latestScience + "T00:00:00")) / 86400000
        );

        if (days >= 3) {
            scienceAlert =
                `You haven't studied Science for ${days} days. Time to revise it!`;
        }
    }

    const remaining = Math.max(
        0, weeklyGoal * 60 - totalMinutes
    );

    const goalAlert = remaining > 0
        ? `You're ${formatHours(remaining)} short of this week's target.`
        : "Congratulations! You reached your weekly study goal!";

    const progress = weeklyGoal > 0
        ? Math.min(100, totalMinutes / (weeklyGoal * 60) * 100)
        : 0;

    dashboard.innerHTML = `
        <h3>Weekly Study Hours: ${formatHours(totalMinutes)}</h3>

        <h3>Weekly Goal: ${weeklyGoal} hours</h3>

        <form id="goalForm">
            <label>Set weekly goal (hours)</label>
            <input type="number" id="goalInput"
                min="0.1" step="0.1"
                value="${weeklyGoal}" required>
            <button type="submit">Save Goal</button>
        </form>

        <h3>Goal Progress: ${progress.toFixed(0)}%</h3>

        <div style="background:#e5e7eb;height:18px;border-radius:10px;">
            <div style="background:#16a34a;width:${progress}%;
                height:18px;border-radius:10px;"></div>
        </div>

        <h3>Study Time by Subject (Last 7 Days)</h3>
        ${chart}

        <h3>Weakest Subject</h3>
        <p>${weakest}</p>

        <h3>Smart Alerts</h3>
        ${scienceAlert ? `<p>${scienceAlert}</p>` : ""}
        <p>${goalAlert}</p>
    `;

    document.getElementById("goalForm")
        .addEventListener("submit", function(event) {
            event.preventDefault();

            const value = Number(
                document.getElementById("goalInput").value
            );

            if (!Number.isFinite(value) || value <= 0) {
                alert("Enter a positive weekly goal.");
                return;
            }

            weeklyGoal = value;
            localStorage.setItem("weeklyGoal", weeklyGoal);
            render();
        });
}

// Edit and delete records
function renderHistory() {
    historyBox.innerHTML = `
        <h3>Find Study Sessions</h3>

        <label>Filter by subject</label>
        <select id="filterSubject">
            <option value="">All Subjects</option>
            ${SUBJECTS.map(s =>
                `<option value="${s}">${s}</option>`
            ).join("")}
        </select>

        <label>From date</label>
        <input type="date" id="filterFrom">

        <label>To date</label>
        <input type="date" id="filterTo">

        <div id="records"></div>
    `;

    const subjectFilter =
        document.getElementById("filterSubject");
    const fromFilter = document.getElementById("filterFrom");
    const toFilter = document.getElementById("filterTo");
    const records = document.getElementById("records");

    function showRecords() {
        const filtered = sessions
            .filter(s =>
                !subjectFilter.value ||
                s.subject === subjectFilter.value
            )
            .filter(s =>
                !fromFilter.value || s.date >= fromFilter.value
            )
            .filter(s =>
                !toFilter.value || s.date <= toFilter.value
            )
            .sort((a, b) =>
                b.date.localeCompare(a.date) ||
                b.id.localeCompare(a.id)
            );

        records.innerHTML = filtered.length
            ? filtered.map(s => `
                <div style="border-bottom:1px solid #ddd;
                    padding:12px 0;">
                    <strong>${s.subject}</strong>
                    <p>${s.date} | ${s.minutes} minutes</p>
                    <p>Confidence: ${s.confidence}/5</p>
                    <button data-edit="${s.id}">Edit</button>
                    <button data-delete="${s.id}"
                        style="background:#dc2626;">Delete</button>
                </div>
            `).join("")
            : "<p>No study sessions found.</p>";
    }

    subjectFilter.addEventListener("change", showRecords);
    fromFilter.addEventListener("change", showRecords);
    toFilter.addEventListener("change", showRecords);

    records.addEventListener("click", function(event) {
        const editId = event.target.dataset.edit;
        const deleteId = event.target.dataset.delete;

        if (editId) {
            const session = sessions.find(s => s.id === editId);

            if (!session) return;

            editingId = editId;
            dateInput.value = session.date;
            subjectInput.value = session.subject;
            minutesInput.value = session.minutes;
            confidenceInput.value = session.confidence;

            document.getElementById("submitButton").textContent =
                "Update Session";

            cancelButton.hidden = false;
            form.scrollIntoView({ behavior: "smooth" });
        }

        if (deleteId) {
            if (confirm("Delete this study session?")) {
                sessions = sessions.filter(
                    s => s.id !== deleteId
                );

                if (editingId === deleteId) {
                    editingId = null;
                    form.reset();
                    dateInput.value = todayString();
                    cancelButton.hidden = true;
                    document.getElementById("submitButton")
                        .textContent = "Add Session";
                }

                saveData();
                render();
            }
        }
    });

    showRecords();
}

// Add button ID to existing form
const submitButton = form.querySelector(
    'button[type="submit"]'
);

submitButton.id = "submitButton";

// Render the complete app
function render() {
    renderDashboard();
    renderHistory();
}

render();
