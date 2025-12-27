
import mysql from 'mysql2/promise';

// Configure your MySQL connection details here
const dbConfig = {
    host: 'localhost',
    user: 'root',      
    password: 'adminroot123',      
    database: 'gearguard_db'
};

const pool = mysql.createPool(dbConfig);

// Helper function to initialize tables based on GearGuard specs
async function initializeDatabase() {
    try {
        const connection = await pool.getConnection();

        // 1. Create Teams Table [cite: 22, 23]
        await connection.query(`
            CREATE TABLE IF NOT EXISTS teams (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(255) NOT NULL
            )
        `);

        // 2. Create Equipment Table [cite: 16, 17, 18, 11, 12]
        await connection.query(`
            CREATE TABLE IF NOT EXISTS equipment (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                serial_number VARCHAR(100),
                purchase_date DATE,
                warranty_info TEXT,
                location VARCHAR(255),
                department VARCHAR(100),
                employee_owner VARCHAR(255),
                default_team_id INT,
                is_functional TINYINT(1) DEFAULT 1,
                FOREIGN KEY (default_team_id) REFERENCES teams(id)
            )
        `);

        // 3. Create Maintenance Requests Table [cite: 28, 29, 31, 34, 35, 55]
        await connection.query(`
            CREATE TABLE IF NOT EXISTS maintenance_requests (
                id INT AUTO_INCREMENT PRIMARY KEY,
                subject VARCHAR(255) NOT NULL,
                equipment_id INT NOT NULL,
                team_id INT,
                request_type ENUM('Corrective', 'Preventive') NOT NULL,
                stage ENUM('New', 'In Progress', 'Repaired', 'Scrap') DEFAULT 'New',
                scheduled_date DATETIME,
                duration_hours FLOAT DEFAULT 0.0,
                FOREIGN KEY (equipment_id) REFERENCES equipment(id),
                FOREIGN KEY (team_id) REFERENCES teams(id)
            )
        `);

        console.log("Database initialized successfully.");
        connection.release();
    } catch (err) {
        console.error("Error initializing database:", err);
    }
}

initializeDatabase();

export default pool;