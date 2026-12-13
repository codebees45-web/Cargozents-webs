const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

// Never launch WhatsApp/Puppeteer inside tests.
// Plain functions (not jest.fn) so `resetMocks: true` cannot wipe them.
jest.mock('../src/utils/whatsappClient', () => ({
  initWhatsApp: () => Promise.resolve(null),
  sendWhatsApp: () => Promise.resolve(false),
  getWhatsAppStatus: () => ({ isReady: false }),
}));

// Don't send real emails from tests
jest.mock('../src/utils/sendEmail', () => () => Promise.resolve());

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();

  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }

  // MongoDB driver 7 loads `os` with a dynamic import(), which Jest cannot do
  await mongoose.connect(mongoServer.getUri(), { runtimeAdapters: { os: require('os') } });
}, 120000); // first run may download the MongoDB binary

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

afterEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany();
  }
});
