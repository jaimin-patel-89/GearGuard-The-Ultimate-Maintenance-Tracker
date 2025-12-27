import express from 'express';
import pool from './database.js';
import path from 'path';
import { fileURLToPath } from 'url';

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));

app.use(express.json());
app.use(express.static('public'));

/* ===============================
   1. EQUIPMENT ROUTES
================================ */

// GET ALL (For Dropdown) - Only functional assets [cite: 8, 76]
app.get('/api/equipment', async (req, res) => {
    try {
        const [rows] = await pool.query(
            'SELECT id, name FROM equipment WHERE is_functional = 1'
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET SINGLE (Auto-Fill Logic) - Fetches Category/Team [cite: 40, 41]
app.get('/api/equipment/:id', async (req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT e.*, t.name AS team_name 
             FROM equipment e
             LEFT JOIN teams t ON e.default_team_id = t.id
             WHERE e.id = ?`,
            [req.params.id]
        );
        if (rows.length === 0) return res.status(404).json({ message: 'Not found' });
        res.json(rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/* ===============================
   2. MAINTENANCE REQUEST ROUTES
================================ */

// CREATE REQUEST (Flow 1 & 2) [cite: 38, 46]
app.post('/api/requests', async (req, res) => {
    const { subject, equipment_id, team_id, request_type, scheduled_date } = req.body;
    try {
        const [result] = await pool.query(
            `INSERT INTO maintenance_requests 
             (subject, equipment_id, team_id, request_type, scheduled_date, stage) 
             VALUES (?, ?, ?, ?, ?, 'New')`,
            [subject, equipment_id, team_id, request_type, scheduled_date]
        );
        res.status(201).json({ id: result.insertId, message: 'Created' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET ALL (For Kanban Board) [cite: 53, 55]
app.get('/api/requests', async (req, res) => {
    try {
        const [rows] = await pool.query(`
            SELECT r.*, e.name AS equipment_name, t.name AS team_name
            FROM maintenance_requests r
            JOIN equipment e ON r.equipment_id = e.id
            LEFT JOIN teams t ON r.team_id = t.id
        `);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET PREVENTIVE ONLY (For Calendar View) [cite: 61, 62]
app.get('/api/requests/preventive', async (req, res) => {
    try {
        const [rows] = await pool.query(
            "SELECT * FROM maintenance_requests WHERE request_type = 'Preventive'"
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/* ===============================
   3. WORKFLOW & SMART FEATURES
================================ */

// UPDATE STAGE, DURATION, AND SCRAP LOGIC [cite: 45, 57, 74, 76]
app.patch('/api/requests/:id/stage', async (req, res) => {
    const { stage, duration_hours } = req.body;
    const requestId = req.params.id;

    try {
        // Update stage and recording hours spent [cite: 35, 45]
        await pool.query(
            'UPDATE maintenance_requests SET stage = ?, duration_hours = ? WHERE id = ?',
            [stage, duration_hours || 0, requestId]
        );

        // SCRAP LOGIC: If moved to Scrap, mark equipment as dead [cite: 74, 76]
        if (stage === 'Scrap') {
            const [[reqRow]] = await pool.query(
                'SELECT equipment_id FROM maintenance_requests WHERE id = ?',
                [requestId]
            );
            await pool.query(
                'UPDATE equipment SET is_functional = 0 WHERE id = ?',
                [reqRow.equipment_id]
            );
        }
        res.json({ message: `Updated to ${stage}` });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// SMART BUTTON COUNT [cite: 69, 71, 73]
app.get('/api/equipment/:id/count', async (req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT COUNT(*) AS count FROM maintenance_requests 
             WHERE equipment_id = ? AND stage != 'Repaired' AND stage != 'Scrap'`,
            [req.params.id]
        );
        res.json(rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/* ===============================
   START SERVER
================================ */
const PORT = 3000;
app.listen(PORT, () => {
    console.log(`GearGuard Server running at http://localhost:${PORT}`);
});