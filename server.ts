import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { WebSocketServer, WebSocket } from 'ws';
import {
  FunctionDeclaration,
  LiveServerMessage,
  Modality,
} from '@google/genai';
import {
  editImageWithNanoBanana,
  generateStructuredJson,
  getGeminiClient,
  parseGeminiError,
  Type,
} from './server/gemini';
import { INITIAL_CAREEROS_STATE } from './server/seedData';
import { CareerOSState } from './src/types/careeros';

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STATE_FILE = path.join(DATA_DIR, 'careeros-state.json');

function ensureStateFile(): CareerOSState {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STATE_FILE)) {
    fs.writeFileSync(STATE_FILE, JSON.stringify(INITIAL_CAREEROS_STATE, null, 2), 'utf-8');
    return structuredClone(INITIAL_CAREEROS_STATE);
  }
  try {
    const raw = fs.readFileSync(STATE_FILE, 'utf-8');
    return JSON.parse(raw) as CareerOSState;
  } catch {
    fs.writeFileSync(STATE_FILE, JSON.stringify(INITIAL_CAREEROS_STATE, null, 2), 'utf-8');
    return structuredClone(INITIAL_CAREEROS_STATE);
  }
}

function saveStateFile(state: CareerOSState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  // --- State Persistence API ---
  app.get('/api/state', (_req, res) => {
    const state = ensureStateFile();
    res.json(state);
  });

  app.put('/api/state', (req, res) => {
    const nextState = req.body as CareerOSState;
    if (!nextState || !nextState.profile) {
      res.status(400).json({ error: 'Invalid CareerOS state payload.' });
      return;
    }
    saveStateFile(nextState);
    res.json(nextState);
  });

  app.post('/api/state/reset', (_req, res) => {
    const reset = structuredClone(INITIAL_CAREEROS_STATE);
    saveStateFile(reset);
    res.json(reset);
  });

  // --- 1. Discover: AI Career Discovery ---
  app.post('/api/discover/recommend', async (req, res) => {
    try {
      const { profile, aptitude } = req.body;
      const result = await generateStructuredJson<{
        recommendations: CareerOSState['recommendations'];
      }>({
        systemInstruction:
          'You are CareerOS Discovery Engine, an expert university career advisor and engineering talent strategist. Recommend 3 distinct, realistic career paths grounded strictly in the student profile and aptitude answers.',
        prompt: `Student Profile: ${JSON.stringify(profile)}\nAptitude Assessment: ${JSON.stringify(aptitude)}\nReturn 3 ranked career recommendations with realistic matchPercent (50-98), clear whyItFits explanation, salary range, growth outlook, requiredSkills, missingSkills compared to their current skills, and a concrete firstStep.`,
        schema: {
          type: Type.OBJECT,
          properties: {
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  title: { type: Type.STRING },
                  matchPercent: { type: Type.NUMBER },
                  whyItFits: { type: Type.STRING },
                  typicalSalaryRange: { type: Type.STRING },
                  growthOutlook: { type: Type.STRING },
                  requiredSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                  missingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                  firstStep: { type: Type.STRING },
                },
                required: [
                  'id',
                  'title',
                  'matchPercent',
                  'whyItFits',
                  'typicalSalaryRange',
                  'growthOutlook',
                  'requiredSkills',
                  'missingSkills',
                  'firstStep',
                ],
              },
            },
          },
          required: ['recommendations'],
        },
      });
      res.json(result);
    } catch (err) {
      const parsed = parseGeminiError(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  // --- 2. Roadmap: Personalized Career Planner ---
  app.post('/api/roadmap/generate', async (req, res) => {
    try {
      const { profile, horizon, currentRoadmap, completedCount, totalCount } = req.body;
      const result = await generateStructuredJson<{
        adaptationNote: string;
        phases: CareerOSState['roadmap']['phases'];
      }>({
        systemInstruction:
          'You are CareerOS Roadmap Planner. Build actionable, structured career roadmaps with realistic weekly goals and concrete tasks tailored to the horizon (3m, 6m, or 12m) and student progress.',
        prompt: `Target Role: ${profile.targetRole}\nHorizon: ${horizon}\nStudent Skills: ${JSON.stringify(profile.skills)}\nGoals: ${profile.goals}\nPrevious Progress: ${completedCount ?? 0} of ${totalCount ?? 0} tasks completed.\nPrevious Roadmap Context: ${JSON.stringify(currentRoadmap?.phases?.map((p: { title: string }) => p.title) ?? [])}\nGenerate 3 structured phases with 3 concrete tasks each (type one of: learn, build, apply, network) and a concise adaptationNote explaining how this plan adapts to their current progress.`,
        schema: {
          type: Type.OBJECT,
          properties: {
            adaptationNote: { type: Type.STRING },
            phases: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  phaseLabel: { type: Type.STRING },
                  title: { type: Type.STRING },
                  focusOutcome: { type: Type.STRING },
                  weeklyGoal: { type: Type.STRING },
                  tasks: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        id: { type: Type.STRING },
                        title: { type: Type.STRING },
                        type: { type: Type.STRING },
                        estimatedHours: { type: Type.NUMBER },
                        done: { type: Type.BOOLEAN },
                      },
                      required: ['id', 'title', 'type', 'estimatedHours', 'done'],
                    },
                  },
                },
                required: ['id', 'phaseLabel', 'title', 'focusOutcome', 'weeklyGoal', 'tasks'],
              },
            },
          },
          required: ['adaptationNote', 'phases'],
        },
      });
      res.json(result);
    } catch (err) {
      const parsed = parseGeminiError(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  // --- 3. Learn & Upskill: Skill Gap & Course Plan ---
  app.post('/api/learn/analyze', async (req, res) => {
    try {
      const { profile } = req.body;
      const result = await generateStructuredJson<{
        skillGaps: CareerOSState['skillGaps'];
        learningResources: CareerOSState['learningResources'];
      }>({
        systemInstruction:
          'You are CareerOS Curriculum Architect. Perform a precise skill gap analysis against the student targetRole and recommend high-signal learning resources, prioritizing reputable free resources (official docs, MIT OCW, DeepLearning.AI, freeCodeCamp, Coursera audit, MDN).',
        prompt: `Target Role: ${profile.targetRole}\nCurrent Skills: ${JSON.stringify(profile.skills)}\nGoals: ${profile.goals}\nIdentify 4 skill gaps and 4 concrete learning resources (at least 3 Free) mapped directly to closing those gaps. Keep URLs real, reputable top-level documentation or course catalog links.`,
        schema: {
          type: Type.OBJECT,
          properties: {
            skillGaps: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  skill: { type: Type.STRING },
                  currentLevel: { type: Type.NUMBER },
                  targetLevel: { type: Type.NUMBER },
                  priority: { type: Type.STRING },
                  reason: { type: Type.STRING },
                },
                required: ['skill', 'currentLevel', 'targetLevel', 'priority', 'reason'],
              },
            },
            learningResources: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  title: { type: Type.STRING },
                  provider: { type: Type.STRING },
                  type: { type: Type.STRING },
                  cost: { type: Type.STRING },
                  duration: { type: Type.STRING },
                  skillGained: { type: Type.STRING },
                  url: { type: Type.STRING },
                  status: { type: Type.STRING },
                },
                required: [
                  'id',
                  'title',
                  'provider',
                  'type',
                  'cost',
                  'duration',
                  'skillGained',
                  'url',
                  'status',
                ],
              },
            },
          },
          required: ['skillGaps', 'learningResources'],
        },
      });
      res.json(result);
    } catch (err) {
      const parsed = parseGeminiError(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  // --- 4. Build & Showcase: Project Idea Generator & Feedback ---
  app.post('/api/projects/idea', async (req, res) => {
    try {
      const { profile, skillGaps, focusTopic } = req.body;
      const result = await generateStructuredJson<{
        title: string;
        tagline: string;
        description: string;
        techStack: string[];
        architecturePlan: string[];
      }>({
        systemInstruction:
          'You are CareerOS Project Architect. Generate portfolio-worthy software/product project blueprints that close real skill gaps and impress engineering hiring managers.',
        prompt: `Target Role: ${profile.targetRole}\nInterests: ${profile.interests.join(', ')}\nSkill Gaps: ${JSON.stringify(skillGaps)}\nFocus Topic: ${focusTopic || 'Open to best high-impact idea'}\nGenerate 1 concrete, realistic project with title, tagline, description, 4-5 item techStack, and 4-step architecturePlan.`,
        schema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            tagline: { type: Type.STRING },
            description: { type: Type.STRING },
            techStack: { type: Type.ARRAY, items: { type: Type.STRING } },
            architecturePlan: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['title', 'tagline', 'description', 'techStack', 'architecturePlan'],
        },
      });
      res.json(result);
    } catch (err) {
      const parsed = parseGeminiError(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  app.post('/api/projects/feedback', async (req, res) => {
    try {
      const { project, targetRole } = req.body;
      const result = await generateStructuredJson<{
        strengths: string[];
        improvements: string[];
        recruiterImpact: string;
      }>({
        systemInstruction:
          'You are a Principal Engineer reviewing a student portfolio project for hiring signal.',
        prompt: `Target Role: ${targetRole}\nProject: ${JSON.stringify(project)}\nProvide 2-3 specific strengths, 2-3 actionable engineering/documentation improvements, and a concise recruiterImpact assessment.`,
        schema: {
          type: Type.OBJECT,
          properties: {
            strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
            improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
            recruiterImpact: { type: Type.STRING },
          },
          required: ['strengths', 'improvements', 'recruiterImpact'],
        },
      });
      res.json(result);
    } catch (err) {
      const parsed = parseGeminiError(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  // --- 5. Opportunities: Hackathons, Competitions, Workshops ---
  app.post('/api/opportunities/recommend', async (req, res) => {
    try {
      const { profile } = req.body;
      const result = await generateStructuredJson<{
        opportunities: CareerOSState['opportunities'];
      }>({
        systemInstruction:
          'You are CareerOS Opportunity Scout. Recommend realistic upcoming hackathons, competitions, workshops, and fellowships tailored to a student profile in late 2026 / early 2027.',
        prompt: `Student Profile: ${JSON.stringify(profile)}\nGenerate 4 tailored opportunities (Hackathon, Competition, Workshop, Fellowship) with realistic deadlines in Dec 2026–Feb 2027, requiredSkills, matchReason, and matchScore (75-97). Set saved=false and reminderSet=false.`,
        schema: {
          type: Type.OBJECT,
          properties: {
            opportunities: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  title: { type: Type.STRING },
                  organizer: { type: Type.STRING },
                  category: { type: Type.STRING },
                  deadline: { type: Type.STRING },
                  eventDate: { type: Type.STRING },
                  format: { type: Type.STRING },
                  requiredSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                  matchReason: { type: Type.STRING },
                  matchScore: { type: Type.NUMBER },
                  url: { type: Type.STRING },
                  saved: { type: Type.BOOLEAN },
                  reminderSet: { type: Type.BOOLEAN },
                },
                required: [
                  'id',
                  'title',
                  'organizer',
                  'category',
                  'deadline',
                  'eventDate',
                  'format',
                  'requiredSkills',
                  'matchReason',
                  'matchScore',
                  'url',
                  'saved',
                  'reminderSet',
                ],
              },
            },
          },
          required: ['opportunities'],
        },
      });
      res.json(result);
    } catch (err) {
      const parsed = parseGeminiError(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  // --- 6. Professional Identity: Resume, LinkedIn, GitHub ---
  app.post('/api/identity/optimize', async (req, res) => {
    try {
      const { profile, projects, experiences } = req.body;
      const result = await generateStructuredJson<{
        professionalSummary: string;
        linkedinHeadline: string;
        linkedinAbout: string;
        linkedinSuggestions: string[];
        improvedBullets: { experienceId: string; bullets: string[] }[];
      }>({
        systemInstruction:
          'You are CareerOS Executive Career Brand Strategist. Write concise, metric-driven resume summaries, ATS-friendly impact bullets, and high-converting LinkedIn copy.',
        prompt: `Profile: ${JSON.stringify(profile)}\nProjects: ${JSON.stringify(projects)}\nExperiences: ${JSON.stringify(experiences)}\nOptimize their professionalSummary, linkedinHeadline, linkedinAbout, 3 specific linkedinSuggestions, and rewrite improvedBullets for each experienceId.`,
        schema: {
          type: Type.OBJECT,
          properties: {
            professionalSummary: { type: Type.STRING },
            linkedinHeadline: { type: Type.STRING },
            linkedinAbout: { type: Type.STRING },
            linkedinSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
            improvedBullets: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  experienceId: { type: Type.STRING },
                  bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['experienceId', 'bullets'],
              },
            },
          },
          required: [
            'professionalSummary',
            'linkedinHeadline',
            'linkedinAbout',
            'linkedinSuggestions',
            'improvedBullets',
          ],
        },
      });
      res.json(result);
    } catch (err) {
      const parsed = parseGeminiError(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  app.post('/api/identity/github', async (req, res) => {
    try {
      const { username, targetRole } = req.body;
      const cleanUser = String(username || '').trim().replace(/^@/, '');
      if (!cleanUser) {
        res.status(400).json({ error: 'Please provide a GitHub username.' });
        return;
      }

      let publicRepos = 0;
      let repoSummary: { name: string; language: string | null; stars: number; description: string | null }[] = [];
      let githubNotice = '';

      try {
        const userResp = await fetch(`https://api.github.com/users/${encodeURIComponent(cleanUser)}`, {
          headers: { 'User-Agent': 'CareerOS-App' },
        });
        if (userResp.ok) {
          const userData = (await userResp.json()) as { public_repos?: number };
          publicRepos = userData.public_repos ?? 0;
          const reposResp = await fetch(
            `https://api.github.com/users/${encodeURIComponent(cleanUser)}/repos?sort=updated&per_page=8`,
            { headers: { 'User-Agent': 'CareerOS-App' } }
          );
          if (reposResp.ok) {
            const reposData = (await reposResp.json()) as Array<{
              name: string;
              language: string | null;
              stargazers_count: number;
              description: string | null;
            }>;
            repoSummary = reposData.map((r) => ({
              name: r.name,
              language: r.language,
              stars: r.stargazers_count,
              description: r.description,
            }));
          }
        } else {
          githubNotice = `GitHub lookup returned HTTP ${userResp.status} for "${cleanUser}". Analysis is based on username context and target role.`;
        }
      } catch {
        githubNotice = 'Unable to reach GitHub REST API from sandbox; providing portfolio audit guidance for target role.';
      }

      const aiAudit = await generateStructuredJson<{
        topLanguages: string[];
        strengths: string[];
        recommendations: string[];
      }>({
        systemInstruction:
          'You are a Senior Engineering Manager auditing a candidate GitHub portfolio.',
        prompt: `GitHub Username: ${cleanUser}\nTarget Role: ${targetRole}\nPublic Repos Count: ${publicRepos}\nRepos Sample: ${JSON.stringify(repoSummary)}\nNote: ${githubNotice}\nProvide topLanguages, 3 strengths (or baseline observations if empty), and 3 concrete recommendations to make their GitHub stand out to recruiters.`,
        schema: {
          type: Type.OBJECT,
          properties: {
            topLanguages: { type: Type.ARRAY, items: { type: Type.STRING } },
            strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['topLanguages', 'strengths', 'recommendations'],
        },
      });

      res.json({
        username: cleanUser,
        publicRepos: publicRepos || repoSummary.length,
        ...aiAudit,
        analyzedAt: new Date().toISOString().slice(0, 10),
        notice: githubNotice || undefined,
      });
    } catch (err) {
      const parsed = parseGeminiError(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  // --- 7. Internships & Jobs: JD Match & Mock Interview ---
  app.post('/api/jobs/match', async (req, res) => {
    try {
      const { profile, projects, experiences, jobDescription } = req.body;
      const result = await generateStructuredJson<{
        matchScore: number;
        matchedSkills: string[];
        missingSkills: string[];
        tailoredBullets: string[];
        actionPlan: string;
      }>({
        systemInstruction:
          'You are CareerOS Technical Recruiter & ATS Matcher. Compare the candidate profile against the provided job description accurately without inflating scores.',
        prompt: `Candidate Profile: ${JSON.stringify(profile)}\nProjects: ${JSON.stringify(projects)}\nExperiences: ${JSON.stringify(experiences)}\nJob Description:\n${jobDescription}\nReturn matchScore (0-100), matchedSkills, missingSkills, 3 tailoredBullets ready to paste into a resume, and a concise actionPlan.`,
        schema: {
          type: Type.OBJECT,
          properties: {
            matchScore: { type: Type.NUMBER },
            matchedSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            missingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            tailoredBullets: { type: Type.ARRAY, items: { type: Type.STRING } },
            actionPlan: { type: Type.STRING },
          },
          required: ['matchScore', 'matchedSkills', 'missingSkills', 'tailoredBullets', 'actionPlan'],
        },
      });
      res.json(result);
    } catch (err) {
      const parsed = parseGeminiError(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  app.post('/api/jobs/interview', async (req, res) => {
    try {
      const { profile, roleTitle, company, history, candidateAnswer } = req.body;
      const result = await generateStructuredJson<{
        feedback?: {
          clarityScore: number;
          technicalDepth: number;
          strengths: string;
          improvement: string;
        };
        nextQuestion: string;
      }>({
        systemInstruction:
          'You are a Principal Engineer conducting a structured technical and behavioral mock interview. Evaluate the candidate answer rigorously if provided, then ask the next realistic follow-up or interview question.',
        prompt: `Role: ${roleTitle} at ${company}\nCandidate Skills: ${JSON.stringify(profile.skills)}\nPrior Transcript: ${JSON.stringify(history)}\nLatest Candidate Answer: ${candidateAnswer || '(Starting interview — provide opening question only and omit feedback)'}\nProvide constructive feedback on the latest answer (if present, clarityScore 1-10, technicalDepth 1-10, strengths, improvement) and a crisp nextQuestion.`,
        schema: {
          type: Type.OBJECT,
          properties: {
            feedback: {
              type: Type.OBJECT,
              properties: {
                clarityScore: { type: Type.NUMBER },
                technicalDepth: { type: Type.NUMBER },
                strengths: { type: Type.STRING },
                improvement: { type: Type.STRING },
              },
              required: ['clarityScore', 'technicalDepth', 'strengths', 'improvement'],
            },
            nextQuestion: { type: Type.STRING },
          },
          required: ['nextQuestion'],
        },
      });
      res.json(result);
    } catch (err) {
      const parsed = parseGeminiError(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  // --- 8. Visual Studio: Nano Banana Point-and-Edit ---
  app.post('/api/visual-studio/edit', async (req, res) => {
    try {
      const {
        imageBase64,
        mimeType,
        instruction,
        regionDescription,
        xPercent,
        yPercent,
        radiusPercent,
        model,
      } = req.body;

      if (!imageBase64 || !instruction) {
        res.status(400).json({ error: 'Image data and edit instruction are required.' });
        return;
      }

      const edited = await editImageWithNanoBanana({
        base64Data: imageBase64,
        mimeType: mimeType || 'image/jpeg',
        instruction,
        regionDescription,
        xPercent,
        yPercent,
        radiusPercent,
        model: model === 'gemini-nano-banana-2.1' ? 'gemini-nano-banana-2.1' : 'gemini-3.1-flash-lite-image',
      });

      res.json(edited);
    } catch (err) {
      const parsed = parseGeminiError(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  // --- HTTP + WebSocket Server (Vite Dev or Prod Static) ---
  const server = http.createServer(app);

  // Gemini Live API WebSocket bridge on /live
  const wss = new WebSocketServer({ server, path: '/live' });

  wss.on('connection', async (clientWs: WebSocket) => {
    let liveSession: Awaited<ReturnType<ReturnType<typeof getGeminiClient>['live']['connect']>> | null = null;
    let latestCleanImage: { data: string; mimeType: string } | null = null;
    let latestPointer: { x: number; y: number; radius: number } = { x: 50, y: 50, radius: 18 };
    let selectedNanoModel: 'gemini-3.1-flash-lite-image' | 'gemini-nano-banana-2.1' =
      'gemini-3.1-flash-lite-image';

    const sendToClient = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    try {
      const ai = getGeminiClient();

      const applyImageEditTool: FunctionDeclaration = {
        name: 'apply_image_edit',
        description:
          'Edits the pointed region of the current picture using Nano Banana when the user asks to change, recolor, replace, add, or remove something at their pointer.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            edit_instruction: {
              type: Type.STRING,
              description: 'Exact visual change requested by the user for the pointed area.',
            },
            region_description: {
              type: Type.STRING,
              description: 'Brief description of what is located at the pointed marker in the image.',
            },
            x_percent: {
              type: Type.NUMBER,
              description: 'Horizontal coordinate percentage (0-100) from left.',
            },
            y_percent: {
              type: Type.NUMBER,
              description: 'Vertical coordinate percentage (0-100) from top.',
            },
          },
          required: ['edit_instruction', 'region_description'],
        },
      };

      liveSession = await ai.live.connect({
        model: 'gemini-3.8-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          tools: [{ functionDeclarations: [applyImageEditTool] }],
          systemInstruction:
            'You are the CareerOS Visual Studio voice assistant. The user is looking at a picture and pointing at a specific location marked by a cobalt crosshair reticle (and you also receive exact normalized coordinates). Listen carefully to what they want changed at the pointed spot. When they ask to edit or modify part of the picture, call the apply_image_edit tool immediately with a clear edit_instruction, region_description, x_percent, and y_percent, and give a short spoken confirmation. Keep responses concise, natural, and helpful.',
        },
        callbacks: {
          onopen: () => {
            sendToClient({ type: 'ready' });
          },
          onmessage: (message: LiveServerMessage) => {
            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              sendToClient({ type: 'input_transcript', text: content.inputTranscription.text });
            }
            if (content?.outputTranscription?.text) {
              sendToClient({ type: 'output_transcript', text: content.outputTranscription.text });
            }
            if (content?.interrupted) {
              sendToClient({ type: 'interrupted' });
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                sendToClient({ type: 'audio', data: part.inlineData.data });
              }
            }

            const functionCalls = message.toolCall?.functionCalls ?? [];
            for (const call of functionCalls) {
              if (call.name === 'apply_image_edit') {
                const args = (call.args ?? {}) as {
                  edit_instruction?: string;
                  region_description?: string;
                  x_percent?: number;
                  y_percent?: number;
                };
                const instruction = args.edit_instruction || 'Apply requested visual edit';
                const regionDescription = args.region_description || 'pointed region';
                const xPercent =
                  typeof args.x_percent === 'number' ? args.x_percent : latestPointer.x;
                const yPercent =
                  typeof args.y_percent === 'number' ? args.y_percent : latestPointer.y;

                sendToClient({
                  type: 'editing',
                  instruction,
                  regionDescription,
                  xPercent,
                  yPercent,
                });

                void (async () => {
                  if (!latestCleanImage) {
                    const errMsg = 'No source image frame available to edit.';
                    sendToClient({ type: 'edit_error', error: errMsg });
                    liveSession?.sendToolResponse({
                      functionResponses: [
                        {
                          id: call.id,
                          name: call.name,
                          response: { success: false, error: errMsg },
                        },
                      ],
                    });
                    return;
                  }

                  try {
                    const edited = await editImageWithNanoBanana({
                      base64Data: latestCleanImage.data,
                      mimeType: latestCleanImage.mimeType,
                      instruction,
                      regionDescription,
                      xPercent,
                      yPercent,
                      radiusPercent: latestPointer.radius,
                      model: selectedNanoModel,
                    });

                    // Update cached clean image for chained edits
                    const match = edited.imageDataUrl.match(/^data:(.+?);base64,(.+)$/);
                    if (match) {
                      latestCleanImage = { mimeType: match[1], data: match[2] };
                    }

                    sendToClient({
                      type: 'edited_image',
                      imageUrl: edited.imageDataUrl,
                      instruction,
                      regionDescription,
                      xPercent,
                      yPercent,
                    });

                    liveSession?.sendToolResponse({
                      functionResponses: [
                        {
                          id: call.id,
                          name: call.name,
                          response: {
                            success: true,
                            message: `Applied edit "${instruction}" at (${Math.round(xPercent)}%, ${Math.round(yPercent)}%).`,
                          },
                        },
                      ],
                    });
                  } catch (editErr) {
                    const parsed = parseGeminiError(editErr);
                    sendToClient({ type: 'edit_error', error: parsed.message });
                    liveSession?.sendToolResponse({
                      functionResponses: [
                        {
                          id: call.id,
                          name: call.name,
                          response: { success: false, error: parsed.message },
                        },
                      ],
                    });
                  }
                })();
              }
            }
          },
          onerror: (err) => {
            const parsed = parseGeminiError(err);
            sendToClient({ type: 'error', error: parsed.message });
          },
          onclose: () => {
            sendToClient({ type: 'closed' });
          },
        },
      });
    } catch (err) {
      const parsed = parseGeminiError(err);
      sendToClient({ type: 'error', error: parsed.message });
      clientWs.close();
      return;
    }

    clientWs.on('message', (raw) => {
      if (!liveSession) return;
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          audio?: string;
          video?: string;
          text?: string;
          cleanImageBase64?: string;
          cleanMimeType?: string;
          pointer?: { x: number; y: number; radius: number };
          model?: 'gemini-3.1-flash-lite-image' | 'gemini-nano-banana-2.1';
        };

        if (msg.type === 'audio' && msg.audio) {
          liveSession.sendRealtimeInput({
            audio: { data: msg.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (msg.type === 'video' && msg.video) {
          liveSession.sendRealtimeInput({
            video: { data: msg.video, mimeType: 'image/jpeg' },
          });
        } else if (msg.type === 'text' && msg.text) {
          liveSession.sendRealtimeInput({ text: msg.text });
        } else if (msg.type === 'context') {
          if (msg.cleanImageBase64) {
            latestCleanImage = {
              data: msg.cleanImageBase64,
              mimeType: msg.cleanMimeType || 'image/jpeg',
            };
          }
          if (msg.pointer) {
            latestPointer = msg.pointer;
          }
          if (msg.model) {
            selectedNanoModel = msg.model;
          }
        }
      } catch {
        // Ignore malformed WS frame
      }
    });

    clientWs.on('close', () => {
      try {
        liveSession?.close();
      } catch {
        // Ignore close error
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`CareerOS server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
