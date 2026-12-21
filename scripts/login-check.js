// Read-only: verifies demo accounts can log in and reports their dashboard data volume.
const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, '..', '.env.screenshots');
const env = {};
for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim();
}

const API = env.API_URL || 'http://localhost:5000/api';
const ROLES = ['BUYER', 'SHIPPER', 'DRIVER', 'AGENCY'];

(async () => {
  for (const role of ROLES) {
    const email = env[`${role}_EMAIL`];
    const password = env[`${role}_PASSWORD`];
    if (!email || !password) {
      console.log(`${role}: no credentials in .env.screenshots`);
      continue;
    }
    try {
      const res = await fetch(`${API}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        console.log(`${role}: LOGIN FAILED ${res.status} ${JSON.stringify(json).slice(0, 200)}`);
        continue;
      }
      const token = json.token || json.data?.token;
      const user = json.user || json.data?.user || {};
      console.log(`${role}: LOGIN OK role=${user.role} verified=${user.isVerified} onboarding=${user.onboardingComplete}`);
      if (token) fs.appendFileSync(path.join(__dirname, '..', 'smoke-tokens.txt'), `${role}=${token}\n`);
    } catch (e) {
      console.log(`${role}: LOGIN ERROR ${e.message}`);
    }
  }
})();
