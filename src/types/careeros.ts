export type CareerModuleId =
  | 'overview'
  | 'discover'
  | 'roadmap'
  | 'learn'
  | 'showcase'
  | 'opportunities'
  | 'identity'
  | 'jobs'
  | 'studio';

export interface SkillItem {
  id: string;
  name: string;
  category: 'Core' | 'Technical' | 'Design' | 'Tooling' | 'Soft';
  level: number; // 1 to 5
  verifiedBy?: string;
}

export interface StudentProfile {
  name: string;
  email: string;
  university: string;
  degree: string;
  graduationYear: string;
  location: string;
  targetRole: string;
  interests: string[];
  goals: string;
  githubUsername: string;
  linkedinUrl: string;
  headline: string;
  summary: string;
  avatarUrl: string;
  skills: SkillItem[];
  onboardingCompleted: boolean;
}

export interface AptitudeAnswers {
  workStyle: string;
  problemPreference: string;
  learningPace: string;
  teamEnvironment: string;
  impactFocus: string;
}

export interface CareerRecommendation {
  id: string;
  title: string;
  matchPercent: number;
  whyItFits: string;
  typicalSalaryRange: string;
  growthOutlook: string;
  requiredSkills: string[];
  missingSkills: string[];
  firstStep: string;
}

export interface RoadmapTask {
  id: string;
  title: string;
  type: 'learn' | 'build' | 'apply' | 'network';
  estimatedHours: number;
  done: boolean;
}

export interface RoadmapPhase {
  id: string;
  phaseLabel: string;
  title: string;
  focusOutcome: string;
  weeklyGoal: string;
  tasks: RoadmapTask[];
}

export interface RoadmapState {
  horizon: '3m' | '6m' | '12m';
  targetRole: string;
  lastAdaptedAt: string;
  adaptationNote: string;
  phases: RoadmapPhase[];
}

export interface SkillGapItem {
  skill: string;
  currentLevel: number;
  targetLevel: number;
  priority: 'High' | 'Medium' | 'Foundational';
  reason: string;
}

export interface LearningResource {
  id: string;
  title: string;
  provider: string;
  type: 'Course' | 'Certification' | 'Documentation' | 'Project Lab';
  cost: 'Free' | 'Freemium' | 'Paid';
  duration: string;
  skillGained: string;
  url: string;
  status: 'planned' | 'in_progress' | 'completed';
}

export interface ProjectItem {
  id: string;
  title: string;
  tagline: string;
  description: string;
  techStack: string[];
  architecturePlan: string[];
  githubUrl: string;
  liveUrl: string;
  imageUrl: string;
  publishedToPortfolio: boolean;
  aiFeedback?: {
    strengths: string[];
    improvements: string[];
    recruiterImpact: string;
  };
}

export interface OpportunityItem {
  id: string;
  title: string;
  organizer: string;
  category: 'Hackathon' | 'Competition' | 'Workshop' | 'Fellowship';
  deadline: string;
  eventDate: string;
  format: 'Remote' | 'Hybrid' | 'In-Person';
  requiredSkills: string[];
  matchReason: string;
  matchScore: number;
  url: string;
  saved: boolean;
  reminderSet: boolean;
}

export interface ResumeExperience {
  id: string;
  role: string;
  organization: string;
  period: string;
  bullets: string[];
}

export interface IdentityState {
  resumeExperiences: ResumeExperience[];
  linkedinHeadline: string;
  linkedinAbout: string;
  linkedinSuggestions: string[];
  portfolioAccent: string;
  portfolioBio: string;
  portfolioBannerUrl: string;
  githubAnalysis?: {
    username: string;
    publicRepos: number;
    topLanguages: string[];
    strengths: string[];
    recommendations: string[];
    analyzedAt: string;
  };
}

export interface JobListing {
  id: string;
  title: string;
  company: string;
  location: string;
  type: 'Internship' | 'New Grad' | 'Full-Time';
  postedDate: string;
  compensation: string;
  requiredSkills: string[];
  description: string;
  applied: boolean;
  saved: boolean;
}

export interface JdMatchResult {
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  tailoredBullets: string[];
  actionPlan: string;
}

export interface InterviewTurn {
  id: string;
  role: 'interviewer' | 'candidate';
  content: string;
  feedback?: {
    clarityScore: number;
    technicalDepth: number;
    strengths: string;
    improvement: string;
  };
}

export interface VisualStudioAsset {
  id: string;
  label: string;
  url: string;
  source: 'starter' | 'uploaded' | 'edited';
}

export interface CareerOSState {
  profile: StudentProfile;
  aptitude: AptitudeAnswers;
  recommendations: CareerRecommendation[];
  roadmap: RoadmapState;
  skillGaps: SkillGapItem[];
  learningResources: LearningResource[];
  projects: ProjectItem[];
  opportunities: OpportunityItem[];
  identity: IdentityState;
  jobs: JobListing[];
}
