document.addEventListener('DOMContentLoaded', () => {
    // --- State ---
    let students = [];
    let chartsInitialized = false;
    let myScatterChart = null;
    let myPieChart = null;
    
    // --- UI Elements ---
    const navItems = document.querySelectorAll('.nav-item');
    const tabContents = document.querySelectorAll('.tab-content');
    
    const form = document.getElementById('prediction-form');
    const submitBtnElem = document.getElementById('submit-btn');
    const btnText = submitBtnElem.querySelector('.btn-text');
    const spinner = submitBtnElem.querySelector('.spinner');
    
    const resultCard = document.getElementById('result-card');
    const resetBtn = document.getElementById('reset-btn');
    const circularProgress = document.querySelector('.circular-progress');
    const valueContainer = document.querySelector('.value-container');
    const riskBadge = document.getElementById('risk-badge');
    const probText = document.getElementById('prob-text');
    
    const tableBody = document.getElementById('table-body');
    const totalPredsElem = document.getElementById('total-preds');
    const highRiskCountElem = document.getElementById('high-risk-count');
    const exportBtn = document.getElementById('export-btn');
    const searchInput = document.getElementById('search-input');

    // --- Tab Navigation ---
    navItems.forEach(item => {
        item.addEventListener('click', () => {
            // Remove active classes
            navItems.forEach(nav => nav.classList.remove('active'));
            tabContents.forEach(tab => tab.classList.remove('active'));
            
            // Add active to clicked target
            item.classList.add('active');
            const targetId = item.getAttribute('data-target');
            document.getElementById(targetId).classList.add('active');
            
            // Specific tab logic
            if (targetId === 'charts-tab' && !chartsInitialized && students.length > 0) {
                initCharts();
                chartsInitialized = true;
            }
            if (targetId === 'records-tab' || targetId === 'dashboard-tab' || targetId === 'charts-tab') {
                fetchStudents();
            }
        });
    });

    // --- Form Submission ---
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        // Show Loading UI
        submitBtnElem.disabled = true;
        btnText.textContent = "Analyzing...";
        spinner.classList.remove('hidden');
        resultCard.classList.add('hidden');
        
        const payload = {
            gpa: document.getElementById('gpa').value,
            attendance: document.getElementById('attendance').value,
            backlogs: document.getElementById('backlogs').value,
            study_hours: document.getElementById('study_hours').value
        };

        try {
            const response = await fetch('/predict', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            
            const data = await response.json();
            
            if (data.success) {
                showResult(data.probability, data.risk_level);
            } else {
                alert(`Error: ${data.error}`);
            }
        } catch (error) {
            alert('Failed to connect to the server');
        } finally {
            submitBtnElem.disabled = false;
            btnText.textContent = "Calculate Risk";
            spinner.classList.add('hidden');
        }
    });

    // --- Result UI ---
    function showResult(prob, riskLevel) {
        form.classList.add('hidden');
        resultCard.classList.remove('hidden');
        
        // Ensure prob is nicely rounded
        prob = parseFloat(prob).toFixed(1);
        
        let color = '';
        riskBadge.className = 'risk-badge'; // reset
        
        if (riskLevel === 'Low') {
            color = 'var(--risk-low)';
            riskBadge.classList.add('risk-low');
        } else if (riskLevel === 'Medium') {
            color = 'var(--risk-medium)';
            riskBadge.classList.add('risk-medium');
        } else {
            color = 'var(--risk-high)';
            riskBadge.classList.add('risk-high');
        }
        
        riskBadge.textContent = `${riskLevel} Risk`;
        probText.textContent = `${prob}%`;
        
        // Animate circular progress
        let progressValue = 0;
        const speed = 15;
        
        const progress = setInterval(() => {
            progressValue++;
            valueContainer.textContent = `${progressValue}%`;
            circularProgress.style.background = `conic-gradient(
                ${color} ${progressValue * 3.6}deg,
                var(--bg-dark) ${progressValue * 3.6}deg
            )`;
            if (progressValue >= prob) {
                valueContainer.textContent = `${prob}%`;
                clearInterval(progress);
            }
        }, speed);
        
        // Refresh data context
        fetchStudents();
    }

    // --- Reset Form ---
    resetBtn.addEventListener('click', () => {
        form.reset();
        resultCard.classList.add('hidden');
        form.classList.remove('hidden');
        circularProgress.style.background = `conic-gradient(var(--primary) 0deg, var(--bg-dark) 0deg)`;
        valueContainer.textContent = "0%";
    });

    // --- Fetch Data ---
    async function fetchStudents() {
        try {
            const res = await fetch('/students');
            const data = await res.json();
            students = data;
            
            updateDashboardStats();
            renderTable();
            
            if (document.getElementById('charts-tab').classList.contains('active')) {
                initCharts();
            }
        } catch (error) {
            console.error("Failed to fetch students");
        }
    }

    // --- Stats & Table ---
    function updateDashboardStats() {
        totalPredsElem.textContent = students.length;
        const highRisk = students.filter(s => s.risk_level === 'High').length;
        highRiskCountElem.textContent = highRisk;
    }

    function renderTable(dataToRender = students) {
        tableBody.innerHTML = '';
        dataToRender.forEach(s => {
            const tr = document.createElement('tr');
            
            let badgeClass = '';
            if (s.risk_level === 'Low') badgeClass = 'risk-low';
            if (s.risk_level === 'Medium') badgeClass = 'risk-medium';
            if (s.risk_level === 'High') badgeClass = 'risk-high';
            
            tr.innerHTML = `
                <td>#${s.id}</td>
                <td>${s.gpa.toFixed(2)}</td>
                <td>${s.attendance.toFixed(1)}%</td>
                <td>${s.backlogs}</td>
                <td>${s.study_hours}h</td>
                <td>${s.dropout_probability.toFixed(1)}%</td>
                <td><span class="risk-badge ${badgeClass}" style="margin:0; padding: 4px 8px; font-size: 0.8rem;">${s.risk_level}</span></td>
                <td>${s.created_at.split(' ')[0]}</td>
            `;
            tableBody.appendChild(tr);
        });
    }

    // --- Charts ---
    function initCharts() {
        if (!students || students.length === 0) return;
        
        // Prepare Data
        let low = 0, med = 0, high = 0;
        const scatterData = [];
        
        students.forEach(s => {
            if (s.risk_level === 'Low') low++;
            else if (s.risk_level === 'Medium') med++;
            else high++;
            
            scatterData.push({ x: s.gpa, y: s.dropout_probability });
        });
        
        // CSS Variable Helper
        const getStyle = name => getComputedStyle(document.body).getPropertyValue(name).trim();

        Chart.defaults.color = getStyle('--text-muted');
        Chart.defaults.font.family = getStyle('--font-stack');

        // Risk Pie Chart
        const pieCtx = document.getElementById('riskChart').getContext('2d');
        if(myPieChart) myPieChart.destroy();
        myPieChart = new Chart(pieCtx, {
            type: 'doughnut',
            data: {
                labels: ['Low Risk', 'Medium Risk', 'High Risk'],
                datasets: [{
                    data: [low, med, high],
                    backgroundColor: [ getStyle('--risk-low'), getStyle('--risk-medium'), getStyle('--risk-high') ],
                    borderWidth: 0,
                    hoverOffset: 4
                }]
            },
            options: { cutout: '70%', responsive: true, plugins: { legend: { position: 'bottom' } } }
        });

        // Scatter Chart (GPA vs Prob)
        const scatterCtx = document.getElementById('scatterChart').getContext('2d');
        if(myScatterChart) myScatterChart.destroy();
        myScatterChart = new Chart(scatterCtx, {
            type: 'scatter',
            data: {
                datasets: [{
                    label: 'Students',
                    data: scatterData,
                    backgroundColor: getStyle('--primary'),
                    borderColor: getStyle('--primary-hover'),
                }]
            },
            options: {
                responsive: true,
                scales: {
                    x: { title: { display: true, text: 'Semester GPA' }, min: 0, max: 10, grid: { color: 'rgba(255,255,255,0.05)' } },
                    y: { title: { display: true, text: 'Dropout Probability (%)' }, min: 0, max: 100, grid: { color: 'rgba(255,255,255,0.05)' } }
                }
            }
        });
    }

    // --- CSV Export ---
    exportBtn.addEventListener('click', () => {
        if (students.length === 0) return alert('No records to export');
        
        const headers = ['ID', 'GPA', 'Attendance', 'Backlogs', 'Study_Hours', 'Probability', 'Risk_Level', 'Date'];
        const csvRows = [headers.join(',')];
        
        students.forEach(s => {
            csvRows.push([
                s.id, s.gpa, s.attendance, s.backlogs, s.study_hours, 
                s.dropout_probability, s.risk_level, s.created_at
            ].join(','));
        });
        
        const blob = new Blob([csvRows.join('\n')], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.setAttribute('hidden', '');
        a.setAttribute('href', url);
        a.setAttribute('download', 'student_dropout_predictions.csv');
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    });

    // --- Search Functionality ---
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const term = e.target.value.toLowerCase();
            const filtered = students.filter(s => {
                return (
                    s.id.toString().includes(term) ||
                    s.risk_level.toLowerCase().includes(term) ||
                    s.gpa.toString().includes(term) ||
                    s.created_at.includes(term)
                );
            });
            renderTable(filtered);
        });
    }

    // Initial fetch
    fetchStudents();
});
