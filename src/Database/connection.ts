import pg from 'pg'
const { Pool } = pg

export async function testConnection(): Promise<boolean> {
  console.log("Testing env var definition :");
  if (!process.env.PGUSER || !process.env.PGPASSWORD || !process.env.PGHOST || !process.env.PGPORT || !process.env.PGDATABASE) {
    console.log("Env variable missing");
    throw 1;
  }

  console.log("Testing database definition :");
  const pool = new Pool({
    user: process.env.PGUSER,
    password: process.env.PGPASSWORD,
    host: process.env.PGHOST,
    port: Number(process.env.PGPORT),
    database: process.env.PGDATABASE,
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
