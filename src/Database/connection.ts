import pg from 'pg'
const { Pool } = pg

export async function testConnection() {
  console.log("Testing database connection definition");
  if (!process.env.PGUSER || !process.env.PGPASSWORD || !process.env.PGHOST || !process.env.PGPORT || !process.env.PGDATABASE) {
    console.log("Env variable missing");
    throw 1;
  }

  const pool = new Pool({
    user: process.env.PGUSER,
    password: process.env.PGPASSWORD,
    host: process.env.PGHOST,
    port: Number(process.env.PGPORT),
    database: process.env.PGDATABASE,
  })
  console.log("Database definition succeed");

  console.log("==============");
  console.log("==============");
  console.log("==============");
  pool.connect((err, client, release) => {
    if (err) {
        console.error('Error connecting to the database', err);
        return false;
    }
    console.log('Connected to the database');
    release();
    return true;
  });
  console.log("la suite")
//   console.log("Testing database request");
//   const testDb = async () => {
//     try {
//       const res = await pool.query('SELECT NOW()');
//       return res;
//     } catch (err) {
//       console.log("ERROR CATCHED :")
//       console.log(typeof err);
//       switch (err.code) {
//         case "ECONNREFUSED":
//           console.log("Invalid port");
//           break;
//
//         case "EBUSY":
//           console.log("Invalid hostname");
//           break;
//
//         case "idk":
//           console.log("Invalid password");
//           break;
//
//         case "28000":
//           console.log("Invalid user");
//           break;
//
//         case "3D000":
//           console.log("Invalid database");
//           break;
//       }
//       return 1;
//     }
//   }
//   const res = await testDb();
//   if (res == 1) {
//     return false;
//   }
//   console.log("PARSED RESULT : ");
//   console.log(await res.rows[0].now);
//   await pool.end()
  return true;
}
