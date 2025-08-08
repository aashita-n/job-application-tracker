const express = require('express');
const { pool } = require('../db/database');
const auth = require('../middleware/auth');
const { cacheJobFilter, getCachedJobFilter, checkRateLimit, setReminder } = require('../redis/redis');

const router = express.Router();

// Get all jobs with optional filtering
router.get('/', auth, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { status, company, search } = req.query;
    
    // Create cache key from query parameters
    const cacheKey = JSON.stringify({ status, company, search });
    
    // Check cache first
    const cachedData = await getCachedJobFilter(userId, cacheKey);
    if (cachedData) {
      return res.json(cachedData);
    }

    let query = 'SELECT * FROM jobs WHERE user_id = $1';
    const params = [userId];
    let paramIndex = 2;

    if (status) {
      query += ` AND status = $${paramIndex}`;
      params.push(status);
      paramIndex++;
    }

    if (company) {
      query += ` AND company ILIKE $${paramIndex}`;
      params.push(`%${company}%`);
      paramIndex++;
    }

    if (search) {
      query += ` AND (title ILIKE $${paramIndex} OR company ILIKE $${paramIndex} OR notes ILIKE $${paramIndex})`;
      params.push(`%${search}%`);
    }

    query += ' ORDER BY created_at DESC';

    const result = await pool.query(query, params);
    
    // Cache the result
    await cacheJobFilter(userId, cacheKey, result.rows);
    
    res.json(result.rows);
  } catch (error) {
    console.error('Get jobs error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Add new job
router.post('/', auth, async (req, res) => {
  try {
    const userId = req.user.userId;
    
    // Check rate limit
    const canProceed = await checkRateLimit(userId);
    if (!canProceed) {
      return res.status(429).json({ message: 'Rate limit exceeded. Try again later.' });
    }

    const { title, company, location, job_type, deadline, notes } = req.body;

    const result = await pool.query(
      'INSERT INTO jobs (user_id, title, company, location, job_type, deadline, notes) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *',
      [userId, title, company, location, job_type, deadline, notes]
    );

    res.status(201).json({
      message: 'Job added successfully',
      job: result.rows[0]
    });
  } catch (error) {
    console.error('Add job error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Update job
router.put('/:id', auth, async (req, res) => {
  try {
    const userId = req.user.userId;
    const jobId = req.params.id;
    const { title, company, location, status, job_type, deadline, notes } = req.body;

    const result = await pool.query(
      'UPDATE jobs SET title = $1, company = $2, location = $3, status = $4, job_type = $5, deadline = $6, notes = $7 WHERE id = $8 AND user_id = $9 RETURNING *',
      [title, company, location, status, job_type, deadline, notes, jobId, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Job not found' });
    }

    res.json({
      message: 'Job updated successfully',
      job: result.rows[0]
    });
  } catch (error) {
    console.error('Update job error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Delete job
router.delete('/:id', auth, async (req, res) => {
  try {
    const userId = req.user.userId;
    const jobId = req.params.id;

    const result = await pool.query(
      'DELETE FROM jobs WHERE id = $1 AND user_id = $2 RETURNING *',
      [jobId, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Job not found' });
    }

    res.json({ message: 'Job deleted successfully' });
  } catch (error) {
    console.error('Delete job error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Set reminder
router.post('/:id/reminder', auth, async (req, res) => {
  try {
    const userId = req.user.userId;
    const jobId = req.params.id;
    const { deadline } = req.body;

    // Verify job exists and belongs to user
    const jobResult = await pool.query(
      'SELECT * FROM jobs WHERE id = $1 AND user_id = $2',
      [jobId, userId]
    );

    if (jobResult.rows.length === 0) {
      return res.status(404).json({ message: 'Job not found' });
    }

    await setReminder(userId, jobId, deadline);

    res.json({ message: 'Reminder set successfully' });
  } catch (error) {
    console.error('Set reminder error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Dashboard stats
router.get('/stats', auth, async (req, res) => {
  try {
    const userId = req.user.userId;

    // Get job counts by status
    const statusCounts = await pool.query(`
      SELECT status, COUNT(*) as count 
      FROM jobs 
      WHERE user_id = $1 
      GROUP BY status
    `, [userId]);

    // Get total jobs
    const totalJobs = await pool.query(
      'SELECT COUNT(*) as total FROM jobs WHERE user_id = $1',
      [userId]
    );

    // Get recent jobs
    const recentJobs = await pool.query(
      'SELECT * FROM jobs WHERE user_id = $1 ORDER BY created_at DESC LIMIT 5',
      [userId]
    );

    res.json({
      totalJobs: parseInt(totalJobs.rows[0].total),
      statusCounts: statusCounts.rows,
      recentJobs: recentJobs.rows
    });
  } catch (error) {
    console.error('Stats error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;