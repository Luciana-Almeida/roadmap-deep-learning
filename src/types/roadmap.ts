export type RoadmapCategory =
  | 'prereq_python'
  | 'math'
  | 'data'
  | 'ml_basics'
  | 'supervised'
  | 'unsupervised'
  | 'evaluation'
  | 'reinforcement'
  | 'deep_learning'
  | 'architectures'
  | 'attention_transformers'
  | 'advanced_nlp';

export type RoadmapItemStatus = 'pending' | 'in_progress' | 'completed';

export interface RoadmapSubtopic {
  id: string;
  name: string;
  nameEn?: string;
  completed?: boolean;
}

export interface RoadmapNode {
  id: string;
  title: string;
  titleEn: string;
  category: RoadmapCategory;
  group: string; // e.g. "Cálculo", "Álgebra Linear", "Classificação", "Deep Learning"
  description: string;
  importance: 'fundamental' | 'essencial' | 'avancado';
  suggestedSubjectCode?: string; // e.g. 'MCD', 'RNA', 'AM', 'DEEP-NLP', 'EST-IA'
  keywords: string[]; // for matching against user lessons
  subtopics: RoadmapSubtopic[];
  externalLinks?: { title: string; url: string }[];
}

export interface RoadmapSection {
  id: RoadmapCategory;
  name: string;
  subtitle: string;
  color: string;
  nodes: RoadmapNode[];
}

export interface ProjectStep {
  id: string;
  code: string; // ex: "3a", "p1-2" — rótulo curto usado na UI
  title: string;
  description: string;
  hintCategory?: RoadmapCategory; // sugestão visual de módulo relacionado; não bloqueia nada
}

export interface LegalAIProject {
  id: string;
  title: string;
  shortDescription: string;
  objective: string;
  requiredSkills: string[];
  deliverable: string;
  afterRoadmapStage: RoadmapCategory;
  linkedSubjectCodes: string[];
  steps?: ProjectStep[];
}

