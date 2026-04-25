// ============================================
// TESTWERK DOCUMENT MODEL
// The complete TypeScript type definitions
// for the .twk file format
// ============================================

// --- METADATA ---

export interface DocumentMetadata {
  subject: string
  grade: string
  date: string
  teacher: string
  schoolYear: string
  type: TestType
  school: string
  totalPoints: number
  estimatedTime: number
}

export type TestType =
  | 'Schulaufgabe'
  | 'Stegreifaufgabe'
  | 'Kurzarbeit'
  | 'Test'
  | 'Probearbeit'
  | 'Vergleichsarbeit'
  | 'Lernzielkontrolle'

// --- HEADER ---

export interface HeaderBlock {
  schoolLogo?: string
  schoolName: string
  teacherName: string
  variables: HeaderVariables
  layout: 'logo-left' | 'centered' | 'minimal'
}

export interface HeaderVariables {
  subject: string
  grade: string
  date: string
  type: TestType
  schoolYear: string
  totalPoints: number
  estimatedTime: number
  teacher: string
}

// --- BLOCKS ---

export type Block =
  | TaskBlock
  | TextBlock
  | SectionBlock
  | PageBreakBlock

export type BlockType =
  | 'task'
  | 'text'
  | 'section'
  | 'pagebreak'

export interface BaseBlock {
  id: string
  type: BlockType
  locked: boolean
  comment?: CommentBlock
}

// --- TASK BLOCK ---

export interface TaskBlock extends BaseBlock {
  type: 'task'
  number: number
  title?: string
  points: number
  estimatedTime?: number
  content: ContentElement[]
  subtasks: SubTaskBlock[]
  answerField?: AnswerFieldBlock
  solution?: string
  difficultyLevel?: 1 | 2 | 3 | 4 | 5
  bloomLevel?: BloomLevel
}

export interface SubTaskBlock {
  id: string
  label: string
  points: number
  content: ContentElement[]
  answerField?: AnswerFieldBlock
  solution?: string
  estimatedTime?: number
}

// --- CONTENT ELEMENTS ---

export type ContentElement =
  | TextContent
  | ImageContent
  | DiagramContent
  | FormulaContent
  | TableContent

export interface TextContent {
  type: 'text'
  html: string
}

export interface ImageContent {
  type: 'image'
  src: string
  caption?: string
  source?: string
  width?: number
}

export interface DiagramContent {
  type: 'diagram'
  svg: string
  caption?: string
  aiGenerated: boolean
}

export interface FormulaContent {
  type: 'formula'
  latex: string
}

export interface TableContent {
  type: 'table'
  rows: number
  cols: number
  cells: string[][]
  hasInputFields: boolean
}

// --- ANSWER FIELD ---

export interface AnswerFieldBlock {
  fieldType: 'lines' | 'grid' | 'free'
  height: number
  autoSize: boolean
}

// --- OTHER BLOCKS ---

export interface TextBlock extends BaseBlock {
  type: 'text'
  html: string
}

export interface SectionBlock extends BaseBlock {
  type: 'section'
  title: string
  resetNumbering: boolean
}

export interface PageBreakBlock extends BaseBlock {
  type: 'pagebreak'
}

// --- COMMENTS ---

export interface CommentBlock {
  id: string
  text: string
  label: CommentLabel
  createdAt: string
}

export type CommentLabel =
  | 'Schwierigkeit'
  | 'Quelle'
  | 'Notiz'
  | 'TODO'

// --- GRADING ---

export interface GradingKey {
  totalPoints: number
  passingThreshold: number
  grades: GradeEntry[]
  scale: 'bavarian' | 'points'
}

export interface GradeEntry {
  grade: string
  minPoints: number
  maxPoints: number
  minPercent: number
}

// --- BLOOM TAXONOMY ---

export type BloomLevel =
  | 'Erinnern'
  | 'Verstehen'
  | 'Anwenden'
  | 'Analysieren'
  | 'Bewerten'
  | 'Erschaffen'

// --- ROOT DOCUMENT ---

export interface TestwerkDocument {
  version: string
  metadata: DocumentMetadata
  header: HeaderBlock
  blocks: Block[]
  pointSummary: number
  gradingKey: GradingKey
  solution?: TestwerkDocument
  createdAt: string
  updatedAt: string
  authorId: string
}
