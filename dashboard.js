// Global variable to store all fetched applications
let allApplications = [];
let currentGradeLevel = '7'; 

// --- MODAL ELEMENTS ---
const detailsModal = document.getElementById('details-modal');
const closeModalBtn = document.querySelector('.close-btn');
const modalApproveBtn = document.getElementById('modal-approve-btn');
const modalRejectBtn = document.getElementById('modal-reject-btn');
const modalDeleteBtn = document.getElementById('modal-delete-btn'); 

// Run this code when the page loads
document.addEventListener('DOMContentLoaded', () => {
    addLogoutListener();
    addTabListeners();
    addFilterListeners(); 
    addModalListeners(); 
    simulateDataLoad(); 
});

// --- Event Listeners ---
function addLogoutListener() {
    document.getElementById('logout-btn').addEventListener('click', () => {
        // Since admin login is temporary/hardcoded, just redirect
        window.location.href = 'index.html';
    });
}

function addTabListeners() {
    document.querySelectorAll('.tab-button').forEach(button => {
        button.addEventListener('click', (e) => {
            document.querySelector('.tab-button.active').classList.remove('active');
            e.target.classList.add('active');
            currentGradeLevel = e.target.getAttribute('data-grade');
            applyFiltersAndDisplay();
        });
    });
}

function addFilterListeners() {
    document.getElementById('name-search').addEventListener('input', applyFiltersAndDisplay);
    document.getElementById('status-filter').addEventListener('change', applyFiltersAndDisplay);
}

// --- Modal Listeners (Fixed) ---
function addModalListeners() {
    closeModalBtn.onclick = function() { detailsModal.style.display = 'none'; }
    window.onclick = function(event) {
        if (event.target == detailsModal) {
            detailsModal.style.display = 'none';
        }
    }
    
    modalApproveBtn.addEventListener('click', () => {
        const appId = modalApproveBtn.getAttribute('data-id');
        updateStatus(appId, 'Approved');
    });

    modalRejectBtn.addEventListener('click', () => {
        const appId = modalRejectBtn.getAttribute('data-id');
        updateStatus(appId, 'Rejected');
        // Note: The modal will close automatically after status update is confirmed/reloaded
    });

    modalDeleteBtn.addEventListener('click', () => {
        const appId = modalDeleteBtn.getAttribute('data-id');
        const app = allApplications.find(a => a.id == appId);
        if (app && confirm(`Are you sure you want to PERMANENTLY delete the application for ${app.first_name} ${app.last_name} (ID: ${appId})? This will also delete their login account.`)) {
            deleteApplication(appId);
        }
    });
}


// --- DISPLAY & FILTERING ---
function applyFiltersAndDisplay() {
    const tableBody = document.getElementById('applications-tbody');
    const nameSearchTerm = document.getElementById('name-search').value.toLowerCase();
    const statusFilterValue = document.getElementById('status-filter').value;

    let filteredApplications = allApplications.filter(app => {
        const matchesGrade = app.grade_level == currentGradeLevel;
        const fullName = `${app.first_name} ${app.last_name}`.toLowerCase();
        const matchesName = fullName.includes(nameSearchTerm);
        const matchesStatus = statusFilterValue === 'All' || app.status === statusFilterValue;

        return matchesGrade && matchesName && matchesStatus;
    });

    displayApplications(filteredApplications);
}

function displayApplications(applications) {
    const tableBody = document.getElementById('applications-tbody');
    tableBody.innerHTML = '';

    if (applications.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="6">No applications found for this grade and filter.</td></tr>';
        return;
    }

    applications.forEach(app => {
        const row = tableBody.insertRow();
        row.innerHTML = `
            <td>${app.first_name} ${app.last_name}</td>
            <td>${app.email}</td>
            <td>Grade ${app.grade_level}</td>
            <td><span class="status-pill status-${app.status.toLowerCase()}">${app.status}</span></td>
            <td>${new Date(app.created_at).toLocaleDateString()}</td>
            <td><button class="view-btn" data-id="${app.id}">View Details</button></td>
        `;

        row.querySelector('.view-btn').addEventListener('click', (e) => {
            // Find the full application object to pass to the modal
            showDetailsModal(e.target.getAttribute('data-id'));
        });
    });
}

async function showDetailsModal(applicationId) {
    const detailsBody = document.getElementById('application-details');
    detailsBody.innerHTML = 'Fetching details...';
    detailsModal.style.display = 'block';

    try {
        const response = await fetch(`http://localhost:3000/get-application-details?applicationId=${applicationId}`);
        const data = await response.json();

        if (data.success) {
            const app = data.application;
            
            // Format Document Links
            const formatFileLink = (path, name) => {
                if (!path) return `N/A`;
                // Assuming files are served from /uploads/
                const url = `http://localhost:3000/${path.replace(/\\/g, '/')}`; 
                return `<a href="${url}" target="_blank" class="document-link">${name} (View)</a>`;
            };

            // Format Birthdate
            const birthdate = new Date(app.birthdate).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
            
            // Format Status Pill
            const statusPill = `<span class="status-pill status-${app.status.toLowerCase()}">${app.status}</span>`;

            // Display Username and Password (Crucial for admin management)
            const credentialsSection = app.student_username && app.student_password ? `
                <h3 class="section-title">Login Credentials</h3>
                <p><strong>Username:</strong> <span>${app.student_username}</span></p>
                <p><strong>Password:</strong> <span class="password-text">${app.student_password}</span></p>
                <hr>
            ` : '';

            detailsBody.innerHTML = `
                <h3 class="section-title">Application Status: ${statusPill}</h3>
                
                ${credentialsSection}

                <h3 class="section-title">Personal Information</h3>
                <p><strong>Full Name:</strong> <span>${app.first_name} ${app.middle_name || ''} ${app.last_name}</span></p>
                <p><strong>Birthdate:</strong> <span>${birthdate}</span></p>
                <p><strong>Grade Level Applied:</strong> <span>Grade ${app.grade_level}</span></p>
                <p><strong>Email:</strong> <span>${app.email}</span></p>
                <p><strong>Phone:</strong> <span>${app.phone}</span></p>
                <p><strong>Address:</strong> <span>${app.current_address}</span></p>
                <p><strong>Last School Attended:</strong> <span>${app.school_attended}</span></p>

                <h3 class="section-title">Parent/Guardian Details</h3>
                <p><strong>Name:</strong> <span>${app.parent_name}</span></p>
                <p><strong>Contact:</strong> <span>${app.parent_contact}</span></p>

                <h3 class="section-title">Submitted Documents</h3>
                <p>${formatFileLink(app.card_path, 'School Card (Previous Grade)')}</p>
                <p>${formatFileLink(app.psa_path, 'PSA (Birth Certificate) Original')}</p>
                <p>${formatFileLink(app.f137_path, 'FORM 137/SF10 (Academic Records)')}</p>
                <p>${formatFileLink(app.brgy_cert_path, 'Barangay Certificate Original')}</p>
            `;

            // Update modal buttons with current application ID
            modalApproveBtn.setAttribute('data-id', applicationId);
            modalRejectBtn.setAttribute('data-id', applicationId);
            modalDeleteBtn.setAttribute('data-id', applicationId);

            // Hide/show action buttons based on status
            modalApproveBtn.style.display = app.status !== 'Approved' ? 'inline-block' : 'none';
            modalRejectBtn.style.display = app.status !== 'Rejected' ? 'inline-block' : 'none';

        } else {
            detailsBody.innerHTML = `<p class="error-message">Error: ${data.message}</p>`;
        }

    } catch (error) {
        console.error('Network Error fetching details:', error);
        detailsBody.innerHTML = `<p class="error-message">Connection error. Could not fetch application details.</p>`;
    }
}

// --- DATA ACTIONS ---
async function updateStatus(applicationId, newStatus) {
    const originalStatus = allApplications.find(a => a.id == applicationId)?.status;
    const appIndex = allApplications.findIndex(a => a.id == applicationId);
    
    // Optimistically update the local data immediately
    if (appIndex !== -1) {
        allApplications[appIndex].status = newStatus;
    }

    try {
        const response = await fetch('http://localhost:3000/update-status', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ applicationId, status: newStatus })
        });
        const data = await response.json();

        if (data.success) {
            // Success - update UI
            updateQuickStats();
            applyFiltersAndDisplay(); 
            detailsModal.style.display = 'none'; // Close the modal
        } else {
            alert(`Error updating status: ${data.message}`);
            // Revert local data on failure
            if (appIndex !== -1) allApplications[appIndex].status = originalStatus;
        }

    } catch (error) {
        console.error('Network Error updating status:', error);
        alert('Network error. Status may not have been saved.');
        // Revert local data on failure
        if (appIndex !== -1) allApplications[appIndex].status = originalStatus;
    }
}

async function deleteApplication(applicationId) {
    try {
        const response = await fetch('http://localhost:3000/delete-application', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ applicationId })
        });
        const data = await response.json();

        if (data.success) {
            alert(data.message);
            // Remove from local array and refresh UI
            allApplications = allApplications.filter(app => app.id != applicationId);
            updateQuickStats();
            applyFiltersAndDisplay(); 
            detailsModal.style.display = 'none';
        } else {
            alert(`Error deleting application: ${data.message}`);
        }

    } catch (error) {
        console.error('Network Error deleting application:', error);
        alert('Network error. Could not delete application.');
    }
}


// --- STATS AND DATA LOADING ---
function updateQuickStats() {
    document.getElementById('stat-total').textContent = allApplications.length;
    document.getElementById('stat-pending').textContent = allApplications.filter(a => a.status === 'Pending').length;
    document.getElementById('stat-approved').textContent = allApplications.filter(a => a.status === 'Approved').length;
    document.getElementById('stat-rejected').textContent = allApplications.filter(a => a.status === 'Rejected').length; // Includes rejected/waitlisted
}

async function simulateDataLoad() {
    const tableBody = document.getElementById('applications-tbody');
    tableBody.innerHTML = '<tr><td colspan="6">Loading applications...</td></tr>';

    try {
        const response = await fetch('http://localhost:3000/get-applications');
        const data = await response.json();

        if (data.success) {
            allApplications = data.applications;
        } else {
            tableBody.innerHTML = '<tr><td colspan="6">Error loading applications from server.</td></tr>';
            return;
        }
        
        updateQuickStats();
        applyFiltersAndDisplay(); 
        
    } catch (error) {
        console.error('Error connecting to server:', error);
        tableBody.innerHTML = '<tr><td colspan="6">Connection error. Please ensure Node.js server is running.</td></tr>';
    }
}