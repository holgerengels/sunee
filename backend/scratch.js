const { MongoClient } = require('mongodb');
async function run() {
    const client = new MongoClient('mongodb://admin:password@localhost:27017/sunee?authSource=admin');
    await client.connect();
    const db = client.db('sunee');
    const doc = await db.collection('readings').findOne({ source: { $regex: '^ecoflow_' } }, { sort: { timestamp: -1 } });
    console.log(JSON.stringify(doc, null, 2));
    await client.close();
}
run().catch(console.dir);
