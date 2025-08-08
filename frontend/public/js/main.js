class JobTracker {
    constructor() {
        this.token = localStorage.getItem('token');
        this.currentUser = JSON.parse(localStorage.getItem('user') || '{}');
        this.jobs = [];
        this.init();
    }

    init() {
        this.setupEventListeners();
        if (this.token) {
            this.showMainApp();
            this.loadDashboard();
        } else {
            this.showAuth();
        }
    }

    setupEventListeners() {
        // Auth events
        document.getElementById('login-form').addEventListener('submit', this.handleLogin.bind(this));
        document.getElementById('signup-fonrm-element').addEventListener('submit', this.handleSignup.bind(this));
        document.getElementById('show-signup').addEventListener('click', this.showSignupForm.bind(this));
        document.getElementById('show-login').addEventListener('click', this.showLoginForm.bind(this));
        document.getElementById('logout').addEventListener('click', this.handleLogout.bind(this));

        // Navigation events
        document.getElementById('show-dashboard').addEventListener('click', this.showDashboard.bind(this));
        document.getElementById('show-jobs').addEventListener('click', this.showJobs.bind(this));
        document.getElementById('show-add-job').addEventListener('click', this.showAddJob.bind(this));

        // Job events
        document.getElementById('add-job-form').addEventListener('submit', this.handleAddJob.bind(this));
        document.getElementById('apply-filters').addEventListener('click', this.applyFilters.bind(this));
    }

    // API calls
    async apiCall(url, options = {}) {
        const config = {
            headers: {
                'Content-Type': 'application/json',
                ...(this.token && { Authorization: `Bearer ${this.token}` })
            },
            ...options
        };

        try {
            const response = await fetch(`/api${url}`, config);
            const data = await response.json();
            
            if (!response.ok) {
                throw new Error(data.message || 'Something went wrong');
            }
            
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    }

    // Auth methods
    async handleLogin(e) {
        e.preventDefault();
        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;

        try {
            const data = await this.apiCall('/auth/login', {
                method: 'POST',
                body: JSON.stringify({ email, password })
            });

            this.token = data.token;
            this.currentUser = data.user;
            localStorage.setItem('token', this.token);
            localStorage.setItem('user', JSON.stringify(this.currentUser));
            
            this.showMainApp();
            this.loadDashboard();
        } catch (error) {
            alert(error.message);
        }
    }

    async handleSignup(e) {
        e.preventDefault();
        const name = document.getElementById('signup-name').value;
        const email = document.getElementById('signup-email').value;
        const password = document.getElementById('signup-password').value;

        try {
            const data = await this.apiCall('/auth/signup', {
                method: 'POST',
                body: JSON.stringify({ name, email, password })
            });

            this.token = data.token;
            this.currentUser = data.user;
            localStorage.setItem('token', this.token);
            localStorage.setItem('user', JSON.stringify(this.currentUser));
            
            this.showMainApp();
            this.loadDashboard();
        } catch (error) {
            alert(error.message);
        }
    }

    handleLogout() {
        this.token = null;
        this.currentUser = {};
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        this.showAuth();
    }

    // UI methods
    showAuth() {
        document.getElementById('auth-section').style.display = 'block';
        document.getElementById('main-app').style.display = 'none';
    }

    showMainApp() {
        document.getElementById('auth-section').style.display = 'none';
        document.getElementById('main-app').style.display = 'block';
    }

    showSignupForm() {
        document.getElementById('login-form').parentElement.style.display = 'none';
        document.getElementById('signup-form').style.display = 'block';
    }

    showLoginForm() {
        document.getElementById('signup-form').style.display = 'none';
        document.getElementById('login-form').parentElement.style.display = 'block';
    }

    showDashboard() {
        this.hideAllSections();
        document.getElementById('dashboard-section').style.display = 'block';
        this.loadDashboard();
    }

    showJobs() {
        this.hideAllSections();
        document.getElementById('jobs-section').style.display = 'block';
        this.loadJobs();
    }

    showAddJob() {
        this.hideAllSections();
        document.getElementById('add-job-section').style.display = 'block';
    }

    hideAllSections() {
        document.getElementById('dashboard-section').style.display = 'none';
        document.getElementById('jobs-section').style.display = 'none';
        document.getElementById('add-job-section').style.display = 'none';
    }

    // Dashboard methods
    async loadDashboard() {
        try {
            const stats = await this.apiCall('/jobs/stats');
            this.renderDashboard(stats);
        } catch (error) {
            console.error('Error loading dashboard:', error);
        }
    }

    renderDashboard(stats) {
        document.getElementById('total-jobs').textContent = stats.totalJobs;
        
        // Reset counts
        document.getElementById('applied-count').textContent = '0';
        document.getElementById('interview-count').textContent = '0';
        document.getElementById('offer-count').textContent = '0';
        
        // Set status counts
        stats.statusCounts.forEach(item => {
            const element = document.getElementById(`${item.status}-count`);
            if (element) {
                element.textContent = item.count;
            }
        });

        // Render recent jobs
        const recentJobsHtml = stats.recentJobs.map(job => `
            <div class="job-item">
                <div class="job-header">
                    <div>
                        <span class="job-title">${job.title}</span>
                        <span class="job-company">at ${job.company}</span>
                    </div>
                    <span class="job-status status-${job.status}">${job.status}</span>
                </div>
                <p><strong>Location:</strong> ${job.location || 'Not specified'}</p>
                <p><strong>Type:</strong> ${job.job_type || 'Not specified'}</p>
                <p><strong>Added:</strong> ${new Date(job.created_at).toLocaleDateString()}</p>
            </div>
        `).join('');

        document.getElementById('recent-jobs-list').innerHTML = recentJobsHtml;
    }

    // Job methods
    async loadJobs(filters = {}) {
        try {
            const queryParams = new URLSearchParams(filters).toString();
            const jobs = await this.apiCall(`/jobs${queryParams ? '?' + queryParams : ''}`);
            this.jobs = jobs;
            this.renderJobs();
        } catch (error) {
            console.error('Error loading jobs:', error);
        }
    }

    renderJobs() {
        const jobsHtml = this.jobs.map(job => `
            <div class="job-item">
                <div class="job-header">
                    <div>
                        <span class="job-title">${job.title}</span>
                        <span class="job-company">at ${job.company}</span>
                    </div>
                    <span class="job-status status-${job.status}">${job.status}</span>
                </div>
                <p><strong>Location:</strong> ${job.location || 'Not specified'}</p>
                <p><strong>Type:</strong> ${job.job_type || 'Not specified'}</p>
                <p><strong>Deadline:</strong> ${job.deadline ? new Date(job.deadline).toLocaleDateString() : 'Not set'}</p>
                <p><strong>Notes:</strong> ${job.notes || 'None'}</p>
                <p><strong>Added:</strong> ${new Date(job.created_at).toLocaleDateString()}</p>
                
                <div class="job-actions">
                    <button class="edit-btn" onclick="app.editJob(${job.id})">Edit</button>
                    <button class="delete-btn" onclick="app.deleteJob(${job.id})">Delete</button>
                    <button onclick="app.setReminder(${job.id})">Set Reminder</button>
                </div>
            </div>
        `).join('');

        document.getElementById('jobs-list').innerHTML = jobsHtml;
    }

    async handleAddJob(e) {
        e.preventDefault();
        
        const jobData = {
            title: document.getElementById('job-title').value,
            company: document.getElementById('job-company').value,
            location: document.getElementById('job-location').value,
            job_type: document.getElementById('job-type').value,
            deadline: document.getElementById('job-deadline').value,
            notes: document.getElementById('job-notes').value
        };

        try {
            await this.apiCall('/jobs', {
                method: 'POST',
                body: JSON.stringify(jobData)
            });

            alert('Job added successfully!');
            document.getElementById('add-job-form').reset();
            this.showJobs();
        } catch (error) {
            alert(error.message);
        }
    }

    async editJob(jobId) {
        const job = this.jobs.find(j => j.id === jobId);
        if (!job) return;

        const newStatus = prompt('Enter new status (applied/interview/rejected/offer):', job.status);
        if (!newStatus || !['applied', 'interview', 'rejected', 'offer'].includes(newStatus)) {
            return;
        }

        try {
            await this.apiCall(`/jobs/${jobId}`, {
                method: 'PUT',
                body: JSON.stringify({ ...job, status: newStatus })
            });

            alert('Job updated successfully!');
            this.loadJobs();
        } catch (error) {
            alert(error.message);
        }
    }

    async deleteJob(jobId) {
        if (!confirm('Are you sure you want to delete this job?')) return;

        try {
            await this.apiCall(`/jobs/${jobId}`, {
                method: 'DELETE'
            });

            alert('Job deleted successfully!');
            this.loadJobs();
        } catch (error) {
            alert(error.message);
        }
    }

    async setReminder(jobId) {
        console.log('setReminder called for jobId:', jobId);
        const job = this.jobs.find(j => j.id === jobId);
        if (!job) {
            console.error('Job not found for reminder:', jobId);
            alert('Job not found.');
            return;
        }

        const deadline = prompt('Enter reminder date (YYYY-MM-DD):', job.deadline || '');
        if (!deadline) {
            alert('Reminder date is required.');
            return;
        }

        // Validate date format YYYY-MM-DD
        const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
        if (!dateRegex.test(deadline)) {
            alert('Invalid date format. Please use YYYY-MM-DD.');
            return;
        }

        try {
            const response = await this.apiCall(`/jobs/${jobId}/reminder`, {
                method: 'POST',
                body: JSON.stringify({ deadline })
            });

            alert(response.message || 'Reminder set successfully!');
        } catch (error) {
            console.error('Error setting reminder:', error);
            alert(error.message || 'Failed to set reminder.');
        }
    }

    applyFilters() {
        const filters = {
            status: document.getElementById('filter-status').value,
            company: document.getElementById('filter-company').value,
            search: document.getElementById('search-jobs').value
        };

        // Remove empty filters
        Object.keys(filters).forEach(key => {
            if (!filters[key]) delete filters[key];
        });

        this.loadJobs(filters);
    }
}

// Initialize app
const app = new JobTracker();