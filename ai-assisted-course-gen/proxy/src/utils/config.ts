import 'dotenv/config';

const PORT = process.env.PORT;
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const GITLAB_API_URL = process.env.GITLAB_API_URL
const GITLAB_TOKEN = process.env.GITLAB_TOKEN
const GITLAB_PROJECT_ID = process.env.GITLAB_PROJECT_ID;
const VLE_API_KEY = process.env.VLE_API_KEY
const VLE_API_DOMAIN = process.env.VLE_API_DOMAIN

export { PORT, ANTHROPIC_API_KEY, OPENAI_API_KEY, GITLAB_API_URL, GITLAB_TOKEN, GITLAB_PROJECT_ID, VLE_API_KEY, VLE_API_DOMAIN };