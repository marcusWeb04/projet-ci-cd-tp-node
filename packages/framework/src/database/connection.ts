import pg from 'pg'
const { Pool } = pg
import type { DatabaseConfig } from '../config/types.ts';
export async function testConnection(databaseConfig: DatabaseConfig): Promise<boolean> {
  console.log("Testing database definition :");
  const pool = new Pool({
    user: databaseConfig.user,
    password: databaseConfig.password,
    host: databaseConfig.host,
    port: databaseConfig.port,
    database: databaseConfig.database,
  })
  console.log("Database definition succeed");

  console.log("Testing database connection :");

  const connect = async () => {
    try {
      await pool.connect();
      console.log('Connected to the database');
      return true;
    } catch (err) {
      console.log(`Failed to connect to the database: ${err}`);
      const code = (err as NodeJS.ErrnoException).code;
      switch (code) {
        case "ECONNREFUSED":
          console.log("Invalid port");
          break;

        case "EBUSY":
          console.log("Invalid hostname");
          break;

        case "idk":
          console.log("Invalid password");
          break;

        case "28000":
          console.log("Invalid user");
          break;

        case "3D000":
          console.log("Invalid database");
          break;
      }
      return false;
    }
  };
  
  return connect();
}
