import { MongoClient, ServerApiVersion } from 'mongodb';

const uri = process.env.MONGODB_URI;
const dbName = process.env.DB_NAME;

export const collections = {
  SPA: 'spa',
  USERS: 'users',
  BOOKINGS: 'bookings',
};

const globalForMongo = globalThis;

const client =
  globalForMongo._mongoClient ||
  new MongoClient(uri, {
    serverApi: {
      version: ServerApiVersion.v1,
      strict: true,
      deprecationErrors: true,
    },
  });

if (process.env.NODE_ENV !== 'production') {
  globalForMongo._mongoClient = client;
}

export const dbConnect = (cname) => {
  return client.db(dbName).collection(cname);
};
