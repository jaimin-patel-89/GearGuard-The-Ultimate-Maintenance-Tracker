let statusChart = null;
let typeChart = null;
let calendarObj = null;

// FIXED: Defined switchView to match your HTML buttons
window.switchView = function(viewId) {
    // 1. Hide all views
    document.querySelectorAll('.page-view').forEach(view => {
        view.classList.remove('active');
    });
    
    // 2. Show the selected view
    // Note: your HTML IDs are 'view-dashboard', 'view-maintenance', 'view-calendar-view'
    const targetId = 'view-' + viewId;
    const selectedPage = document.getElementById(targetId);
    
    if (selectedPage) {
        selectedPage.classList.add('active');
    }

    // 3. Trigger specific logic
    if (viewId === 'dashboard') initDashboard();
    if (viewId === 'calendar-view' && calendarObj) {
        setTimeout(() => {
            calendarObj.updateSize(); // Refresh size
            calendarObj.render();
        }, 200);
    }
};

// 1. DASHBOARD LOGIC
async function initDashboard() {
    try {
        const res = await fetch('/api/requests');
        const data = await res.json();

        // Count logic (matching your card IDs)
        const counts = {
            total: data.length,
            open: data.filter(r => r.stage === 'New' || r.stage === 'In Progress').length,
            corr: data.filter(r => r.request_type === 'Corrective').length,
            prev: data.filter(r => r.request_type === 'Preventive').length,
            stages: {
                new: data.filter(r => r.stage === 'New').length,
                progress: data.filter(r => r.stage === 'In Progress').length,
                repaired: data.filter(r => r.stage === 'Repaired').length,
                scrap: data.filter(r => r.stage === 'Scrap').length
            }
        };

        // Update Stat Cards (IDs fixed to match your HTML)
        document.getElementById('stat-total-equip').innerText = counts.total;
        document.getElementById('stat-open-req').innerText = counts.open;
        document.getElementById('stat-corrective').innerText = counts.corr;
        document.getElementById('stat-preventive').innerText = counts.prev;

        // Charts
        const ctxStatus = document.getElementById('statusChart').getContext('2d');
        if (statusChart) statusChart.destroy();
        statusChart = new Chart(ctxStatus, {
            type: 'bar',
            data: {
                labels: ['New', 'In Progress', 'Repaired', 'Scrap'],
                datasets: [{ 
                    label: 'Status', 
                    data: [counts.stages.new, counts.stages.progress, counts.stages.repaired, counts.stages.scrap], 
                    backgroundColor: '#00A09D' 
                }]
            },
            options: { responsive: true, maintainAspectRatio: false }
        });

        const ctxType = document.getElementById('typeChart').getContext('2d');
        if (typeChart) typeChart.destroy();
        typeChart = new Chart(ctxType, {
            type: 'pie',
            data: {
                labels: ['Corrective', 'Preventive'],
                datasets: [{ 
                    data: [counts.corr, counts.prev], 
                    backgroundColor: ['#dc3545', '#28a745'] 
                }]
            },
            options: { responsive: true, maintainAspectRatio: false }
        });

    } catch (err) { console.error("Dashboard error:", err); }
}

// 2. CALENDAR LOGIC
function setupCalendar() {
    const calendarEl = document.getElementById('calendar'); // FIXED ID
    if (!calendarEl) return;

    calendarObj = new FullCalendar.Calendar(calendarEl, {
        initialView: 'dayGridMonth',
        headerToolbar: { left: 'prev,next today', center: 'title', right: 'dayGridMonth,timeGridWeek' },
        events: async function(info, successCallback) {
            try {
                const res = await fetch('/api/requests');
                const data = await res.json();
                successCallback(data.map(r => ({
                    title: r.subject,
                    start: r.scheduled_date,
                    color: r.request_type === 'Preventive' ? '#28a745' : '#dc3545'
                })));
            } catch(e) { console.error(e); }
        }
    });
    calendarObj.render();
}

// 3. MAIN INITIALIZATION
document.addEventListener('DOMContentLoaded', () => {
    setupCalendar();
    
    const equipmentSelect = document.getElementById('equipmentSelect');
    const teamNameInput = document.getElementById('teamName');
    const teamIdInput = document.getElementById('teamId');
    const maintenanceForm = document.getElementById('maintenanceForm');

    // 1. Load Equipment Dropdown
const loadEquipment = () => {
    // Check if element exists to avoid "Cannot set innerHTML of null"
    if (!equipmentSelect) return; 

    fetch('http://localhost:3000/api/equipment')
        .then(res => {
            if (!res.ok) throw new Error('Network response was not ok');
            return res.json();
        })
        .then(data => {
            equipmentSelect.innerHTML = '<option value="" disabled selected>-- Choose Equipment --</option>';
            data.forEach(item => {
                const opt = document.createElement('option');
                opt.value = item.id;
                // Ensure 'item.name' matches your MySQL column name
                opt.textContent = item.name || "Unnamed Asset"; 
                equipmentSelect.appendChild(opt);
            });
        })
        .catch(err => console.error("Error loading equipment:", err));
};

// 2. Auto-Fill Team logic with enhanced error handling
if (equipmentSelect) {
    equipmentSelect.addEventListener('change', async (e) => {
        const id = e.target.value;
        if (!id) return;

        // Provide visual feedback
        if (teamNameInput) teamNameInput.value = "Fetching team...";

        try {
            const res = await fetch(`http://localhost:3000/api/equipment/${id}`);
            if (!res.ok) throw new Error('Failed to fetch team data');
            
            const data = await res.json();
            
            // Check if inputs exist before assigning values
            if (teamNameInput) teamNameInput.value = data.team_name || 'No Team Assigned';
            if (teamIdInput) teamIdInput.value = data.default_team_id || '';
        } catch (err) {
            console.error("Auto-fill error:", err);
            if (teamNameInput) teamNameInput.value = "Error loading team";
        }
    });
}

// Call the function
loadEquipment();

    // Form Submission (Using combined date/time logic)
    maintenanceForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const dateVal = document.getElementById('scheduledDateOnly').value;
        const timeVal = document.getElementById('scheduledTimeOnly').value;
        const mysqlDateTime = `${dateVal} ${timeVal}:00`;

        const body = {
            subject: document.getElementById('subject').value,
            equipment_id: equipmentSelect.value,
            team_id: teamIdInput.value,
            request_type: document.getElementById('requestType').value,
            scheduled_date: mysqlDateTime
        };

        const res = await fetch('/api/requests', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });

        if (res.ok) {
            alert('Maintenance Request logged successfully!');
            location.reload();
        }
    });

    // Load Kanban Cards
    fetch('/api/requests')
        .then(res => res.json())
        .then(requests => {
            requests.forEach(req => {
                const column = document.getElementById(req.stage);
                if (column) {
                    const card = document.createElement('div');
                    card.className = `card ${req.request_type.toLowerCase()}`;
                    
                    const isOverdue = new Date(req.scheduled_date) < new Date() && req.stage !== 'Repaired';
                    if (isOverdue) card.classList.add('overdue');

                    card.innerHTML = `
                        <div class="card-type">${req.request_type}</div>
                        <strong>${req.subject}</strong>
                        <small>Asset: ${req.equipment_name}</small>
                        <small>Team: ${req.team_name}</small>
                        <div class="card-date">${new Date(req.scheduled_date).toLocaleString()}</div>
                    `;
                    column.querySelector('.cards').appendChild(card);
                }
            });
        });
});