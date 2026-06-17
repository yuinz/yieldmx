import { GoogleAuth } from 'google-auth-library';
import fs from 'fs';

const serviceAccountPath = './gen-lang-client-0794599289-firebase-adminsdk-fbsvc-5809d7c80e.json';
const rulesPath = './firestore.rules';

if (!fs.existsSync(serviceAccountPath)) {
  console.error('Service account key file not found!');
  process.exit(1);
}

if (!fs.existsSync(rulesPath)) {
  console.error('firestore.rules file not found!');
  process.exit(1);
}

// Load service account
const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));
const projectId = serviceAccount.project_id;
const databaseId = 'ai-studio-cd63622d-4afa-4d7c-845b-ac1e9465f9d7';

console.log(`Project ID: ${projectId}`);
console.log(`Database ID: ${databaseId}`);

const rulesSource = fs.readFileSync(rulesPath, 'utf8');

async function deploy() {
  try {
    // 1. Get OAuth2 Access Token using google-auth-library
    console.log('Fetching access token using google-auth-library...');
    const auth = new GoogleAuth({
      credentials: {
        client_email: serviceAccount.client_email,
        private_key: serviceAccount.private_key,
      },
      scopes: ['https://www.googleapis.com/auth/cloud-platform']
    });

    const client = await auth.getClient();
    const tokenRes = await client.getAccessToken();
    const token = tokenRes.token;
    
    if (!token) {
      throw new Error('Failed to retrieve OAuth2 access token.');
    }
    console.log('Access token retrieved.');

    // 2. Create Ruleset
    console.log('Creating new Ruleset...');
    const rulesetRes = await fetch(`https://firebaserules.googleapis.com/v1/projects/${projectId}/rulesets`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        source: {
          files: [
            {
              name: 'firestore.rules',
              content: rulesSource
            }
          ]
        }
      })
    });

    if (!rulesetRes.ok) {
      const errText = await rulesetRes.text();
      throw new Error(`Failed to create ruleset: ${rulesetRes.statusText} (${errText})`);
    }

    const rulesetData = await rulesetRes.json();
    const rulesetName = rulesetData.name;
    console.log(`Ruleset created successfully: ${rulesetName}`);

    // 3. Release ruleset
    const releaseName = `projects/${projectId}/releases/cloud.firestore/${databaseId}`;
    console.log(`Patching release ${releaseName} with wrapped release body and updateMask=rulesetName...`);

    const patchRes = await fetch(`https://firebaserules.googleapis.com/v1/${releaseName}?updateMask=rulesetName`, {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        release: {
          name: releaseName,
          rulesetName: rulesetName
        }
      })
    });

    if (!patchRes.ok) {
      const errText = await patchRes.text();
      throw new Error(`Failed to patch release: ${patchRes.statusText} (${errText})`);
    }

    console.log('Release updated and deployed successfully!');
    console.log('Firestore Security Rules deployed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Deployment failed:', error);
    process.exit(1);
  }
}

deploy();
