const { MongoClient } = require('mongodb');

const uri = 'mongodb+srv://s4072800:pyd1jIfFQDWtCNDD@aviationacademyclusture.b0orsx2.mongodb.net/';
const client = new MongoClient(uri);
let db;

async function connectToDatabase() {
  try {
    await client.connect();
    db = client.db('AviationAcademyAppDb'); // Your DB name
    console.log('Connected to MongoDB');
  } catch (err) {
    console.error('MongoDB connection error:', err);
  }
}

function getDb() {
  if (!db) throw new Error('Database not connected');
  return db;
}

module.exports = { connectToDatabase, getDb };
