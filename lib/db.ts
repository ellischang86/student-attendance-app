import mysql from 'mysql2/promise';

const pool = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: 'mysql', // change this
  database: 'db_nlk', // change this
  waitForConnections: true,
  connectionLimit: 10,
});

export default pool;